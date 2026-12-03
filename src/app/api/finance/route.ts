import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import { execFile } from "child_process";
import { promisify } from "util";
import { INITIAL_FINANCE_DATA } from "@/data/initialFinance";
import { CoupleFinanceData, normalizeFinanceData } from "@/types/finance";

const execFileAsync = promisify(execFile);

export const dynamic = "force-dynamic";
export const revalidate = 0;

const LOCAL_FILE_PATH = path.join(process.cwd(), "data", "finance.json");
const DEFAULT_GITHUB_FILE_PATH = "data/finance.json";

interface GitHubRepoInfo {
  token: string;
  owner: string;
  repo: string;
  branch: string;
  filePath: string;
  tokenSource: "env" | "header" | "none";
}

function getGitHubConfig(request?: Request): GitHubRepoInfo {
  const envToken = (
    process.env.FINANCE_GITHUB_TOKEN ||
    process.env.GITHUB_TOKEN ||
    ""
  ).trim();
  const headerToken = (request?.headers.get("x-github-token") || "").trim();
  const token = envToken || headerToken;
  const tokenSource: "env" | "header" | "none" = envToken
    ? "env"
    : headerToken
    ? "header"
    : "none";

  const owner = (
    process.env.FINANCE_GITHUB_OWNER ||
    process.env.GITHUB_OWNER ||
    "ezer112-cell"
  ).trim();
  const repo = (
    process.env.FINANCE_GITHUB_REPO ||
    process.env.GITHUB_REPO ||
    "money"
  ).trim();
  const branch = (
    process.env.FINANCE_GITHUB_BRANCH ||
    process.env.GITHUB_BRANCH ||
    "main"
  ).trim();
  const filePath = (
    process.env.FINANCE_GITHUB_FILE_PATH || DEFAULT_GITHUB_FILE_PATH
  ).trim();

  return { token, owner, repo, branch, filePath, tokenSource };
}

async function readLocalFinanceFile(): Promise<CoupleFinanceData | null> {
  try {
    const content = await fs.readFile(LOCAL_FILE_PATH, "utf-8");
    const parsed = JSON.parse(content) as CoupleFinanceData;
    if (
      parsed &&
      Array.isArray(parsed.flowItems) &&
      Array.isArray(parsed.salaries)
    ) {
      return parsed;
    }
  } catch {
    // ignore if file does not exist yet
  }
  return null;
}

function migrateLoadedData(parsed: CoupleFinanceData): CoupleFinanceData {
  const normalized = normalizeFinanceData(parsed);
  const hasLedgerKey = Array.isArray(parsed.ledgerEntries);
  const ledgerEntries = hasLedgerKey
    ? normalized.ledgerEntries || []
    : INITIAL_FINANCE_DATA.ledgerEntries || [];

  const monthlySavings = (normalized.monthlySavings || []).map((m) => {
    if (m.manualExpense !== undefined) return m;
    const seedMonth = INITIAL_FINANCE_DATA.monthlySavings.find(
      (s) => s.month === m.month
    );
    return {
      ...m,
      manualExpense: seedMonth?.manualExpense,
    };
  });

  const budgetVarianceNotes =
    parsed.budgetVarianceNotes &&
    Object.keys(parsed.budgetVarianceNotes).length > 0
      ? parsed.budgetVarianceNotes
      : !hasLedgerKey
      ? INITIAL_FINANCE_DATA.budgetVarianceNotes || {}
      : {};

  return {
    ...normalized,
    monthlySavings,
    ledgerEntries,
    budgetVarianceNotes,
  };
}

async function fetchFromGitHub(
  gh: GitHubRepoInfo
): Promise<CoupleFinanceData | null> {
  // 1) GitHub Contents API (실시간, 캐시 지연 없음)
  try {
    const headers: Record<string, string> = {
      Accept: "application/vnd.github.v3+json",
      "Cache-Control": "no-cache",
    };
    if (gh.token) {
      headers.Authorization = `Bearer ${gh.token}`;
    }

    const res = await fetch(
      `https://api.github.com/repos/${gh.owner}/${gh.repo}/contents/${gh.filePath}?ref=${gh.branch}&t=${Date.now()}`,
      { headers, cache: "no-store" }
    );

    if (res.ok) {
      const payload = await res.json();
      if (payload?.content) {
        const decoded = Buffer.from(payload.content, "base64").toString(
          "utf-8"
        );
        const parsed = JSON.parse(decoded) as CoupleFinanceData;
        if (parsed && Array.isArray(parsed.flowItems)) {
          return parsed;
        }
      }
    }
  } catch {
    // fallback to raw URL below
  }

  // 2) Public raw.githubusercontent.com fallback (rate limit 우회)
  try {
    const rawRes = await fetch(
      `https://raw.githubusercontent.com/${gh.owner}/${gh.repo}/${gh.branch}/${gh.filePath}?t=${Date.now()}`,
      { cache: "no-store" }
    );
    if (rawRes.ok) {
      const parsed = (await rawRes.json()) as CoupleFinanceData;
      if (parsed && Array.isArray(parsed.flowItems)) {
        return parsed;
      }
    }
  } catch {
    // offline or private repo without token
  }

  return null;
}

function getTimestampMs(iso?: string): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? 0 : ms;
}

async function pushDataFileWithLocalGit(
  commitMessage: string
): Promise<{ ok: boolean; error?: string }> {
  const cwd = process.cwd();
  try {
    await execFileAsync("git", ["add", "--", "data/finance.json"], {
      cwd,
      timeout: 15000,
    });

    // 변경된 내용이 있을 때만 data/finance.json 단독 커밋 (다른 작업 파일은 건드리지 않음)
    let hasChanges = false;
    try {
      await execFileAsync(
        "git",
        ["diff", "--cached", "--quiet", "--", "data/finance.json"],
        { cwd, timeout: 10000 }
      );
    } catch {
      hasChanges = true;
    }

    if (hasChanges) {
      await execFileAsync(
        "git",
        ["commit", "--only", "-m", commitMessage, "--", "data/finance.json"],
        { cwd, timeout: 15000 }
      );
    }

    await execFileAsync("git", ["push", "origin", "main"], {
      cwd,
      timeout: 25000,
    });

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

async function putFileToGitHub(
  gh: GitHubRepoInfo,
  jsonString: string,
  commitMessage: string
): Promise<{ ok: boolean; status: number; errText?: string }> {
  const apiUrl = `https://api.github.com/repos/${gh.owner}/${gh.repo}/contents/${gh.filePath}`;
  const headers = {
    Accept: "application/vnd.github.v3+json",
    Authorization: `Bearer ${gh.token}`,
    "Content-Type": "application/json",
  };

  for (let attempt = 0; attempt < 2; attempt++) {
    let existingSha: string | undefined;
    const getRes = await fetch(
      `${apiUrl}?ref=${gh.branch}&t=${Date.now()}`,
      {
        headers,
        cache: "no-store",
      }
    );
    if (getRes.ok) {
      const existing = await getRes.json();
      existingSha = existing.sha;
    }

    const putRes = await fetch(apiUrl, {
      method: "PUT",
      headers,
      body: JSON.stringify({
        message: commitMessage,
        content: Buffer.from(jsonString, "utf-8").toString("base64"),
        branch: gh.branch,
        ...(existingSha ? { sha: existingSha } : {}),
      }),
    });

    if (putRes.ok) {
      return { ok: true, status: putRes.status };
    }

    // 409 SHA conflict -> retry once with fresh SHA
    if (putRes.status === 409 && attempt === 0) {
      continue;
    }

    const errText = await putRes.text();
    return { ok: false, status: putRes.status, errText };
  }

  return { ok: false, status: 500, errText: "Unexpected retry exhaustion" };
}

/**
 * GET /api/finance
 * - GitHub 저장소(ezer112-cell/money)와 로컬 data/finance.json을 모두 확인해
 *   더 최신(updatedAt 기준) 데이터를 반환합니다.
 * - Vercel 배포 환경에서는 GitHub의 최신 data/finance.json을 즉시 읽어 모든 사람이 동일한 최신 화면을 봅니다.
 */
export async function GET(request: Request) {
  const gh = getGitHubConfig(request);
  const isVercel = Boolean(process.env.VERCEL);

  const [githubData, localData] = await Promise.all([
    fetchFromGitHub(gh),
    readLocalFinanceFile(),
  ]);

  let chosen: CoupleFinanceData | null = null;
  let source = "initial-seed";

  if (githubData && localData) {
    const ghTime = getTimestampMs(githubData.updatedAt);
    const localTime = getTimestampMs(localData.updatedAt);
    // Vercel에서는 항상 GitHub 실시간본 우선, 로컬 PC에서는 최신 타임스탬프 우선
    if (isVercel || ghTime > localTime) {
      chosen = githubData;
      source = "github-live";
    } else {
      chosen = localData;
      source = "local-file";
    }
  } else if (githubData) {
    chosen = githubData;
    source = "github-live";
  } else if (localData) {
    chosen = localData;
    source = "local-file";
  }

  const resolved = chosen ? migrateLoadedData(chosen) : INITIAL_FINANCE_DATA;

  return NextResponse.json({
    data: resolved,
    source,
    isVercel,
    githubConfigured: Boolean(gh.token),
    serverTokenConfigured: gh.tokenSource === "env",
    githubRepo: `${gh.owner}/${gh.repo}`,
    updatedAt: resolved.updatedAt,
  });
}

/**
 * POST /api/finance
 * 1) 로컬 PC 환경이면 data/finance.json에 즉시 영구 저장
 * 2) GitHub 토큰(Vercel 환경변수 또는 헤더)이 있으면 GitHub Contents API로 즉시 커밋
 *    -> 모든 기기(PC/폰/배우자)에서 새로고침만 하면 바로 동일한 최신 데이터 조회 가능
 * 3) Vercel 환경에서 토큰이 없어 아무 곳에도 저장하지 못한 경우, 가짜 성공을 주지 않고 503 안내 반환!
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      data?: CoupleFinanceData;
      commitMessage?: string;
      testOnly?: boolean;
      pushToGitHub?: boolean;
    };

    const gh = getGitHubConfig(request);
    const isVercel = Boolean(process.env.VERCEL);

    // 연결 테스트 요청 처리
    if (body?.testOnly) {
      if (!gh.token) {
        return NextResponse.json(
          {
            ok: false,
            error: "GitHub 토큰이 입력되지 않았습니다.",
          },
          { status: 400 }
        );
      }
      const res = await fetch(
        `https://api.github.com/repos/${gh.owner}/${gh.repo}`,
        {
          headers: {
            Accept: "application/vnd.github.v3+json",
            Authorization: `Bearer ${gh.token}`,
          },
          cache: "no-store",
        }
      );
      if (!res.ok) {
        return NextResponse.json(
          {
            ok: false,
            error: `GitHub 인증 실패 (${res.status}) — 토큰과 저장소 권한을 확인해 주세요.`,
          },
          { status: 401 }
        );
      }
      const repoJson = await res.json();
      const canPush = Boolean(repoJson?.permissions?.push);
      return NextResponse.json({
        ok: true,
        canPush,
        repo: `${gh.owner}/${gh.repo}`,
        message: canPush
          ? `${gh.owner}/${gh.repo} 저장소 쓰기 권한이 확인되었습니다!`
          : `저장소 읽기는 가능하지만 쓰기(Contents: Read and write) 권한이 없습니다.`,
      });
    }

    if (
      !body?.data ||
      !Array.isArray(body.data.flowItems) ||
      !Array.isArray(body.data.salaries)
    ) {
      return NextResponse.json(
        { error: "유효한 자산 관리 데이터가 아닙니다." },
        { status: 400 }
      );
    }

    const nowIso = new Date().toISOString();
    const nextData: CoupleFinanceData = {
      ...normalizeFinanceData(body.data),
      updatedAt: nowIso,
    };

    const jsonString = JSON.stringify(nextData, null, 2) + "\n";

    // 1. 로컬 파일 저장 시도 (로컬 PC 실행 시 성공, Vercel 서버리스에서는 read-only)
    let savedLocally = false;
    try {
      await fs.mkdir(path.dirname(LOCAL_FILE_PATH), { recursive: true });
      await fs.writeFile(LOCAL_FILE_PATH, jsonString, "utf-8");
      savedLocally = true;
    } catch {
      savedLocally = false;
    }

    const commitMessage =
      body.commitMessage ||
      `Update couple finance data (${nowIso.slice(0, 16).replace("T", " ")})`;

    // 2. GitHub 토큰이 없는 경우:
    // - 로컬 PC에서 [저장] 버튼을 직접 누른 경우(pushToGitHub=true): 로컬 git으로 data/finance.json 자동 커밋+푸시!
    // - Vercel 웹 환경에서는 토큰이 필요하므로 안내 반환
    if (!gh.token) {
      if (!savedLocally) {
        return NextResponse.json(
          {
            ok: false,
            needsGitHubToken: true,
            isVercel,
            savedLocally: false,
            syncedToGitHub: false,
            githubConfigured: false,
            githubRepo: `${gh.owner}/${gh.repo}`,
            error:
              "배포된 웹페이지에서 GitHub 저장소에 커밋하려면 GitHub 토큰 연결이 필요합니다. 상단 [동기화 설정]에서 토큰을 1회 연결해 주세요.",
          },
          { status: 503 }
        );
      }

      if (body.pushToGitHub && !isVercel) {
        const gitRes = await pushDataFileWithLocalGit(commitMessage);
        return NextResponse.json({
          ok: true,
          source: gitRes.ok ? "github-live" : "local-file",
          isVercel,
          savedLocally: true,
          syncedToGitHub: gitRes.ok,
          syncedViaLocalGit: gitRes.ok,
          githubConfigured: false,
          githubRepo: `${gh.owner}/${gh.repo}`,
          ...(gitRes.ok
            ? {}
            : { warning: `로컬 저장 완료 (GitHub 자동 푸시 실패: ${gitRes.error})` }),
          data: nextData,
          updatedAt: nowIso,
        });
      }

      return NextResponse.json({
        ok: true,
        source: "local-file",
        isVercel,
        savedLocally: true,
        syncedToGitHub: false,
        githubConfigured: false,
        githubRepo: `${gh.owner}/${gh.repo}`,
        data: nextData,
        updatedAt: nowIso,
      });
    }

    const putResult = await putFileToGitHub(gh, jsonString, commitMessage);

    if (!putResult.ok) {
      return NextResponse.json(
        {
          ok: savedLocally,
          savedLocally,
          syncedToGitHub: false,
          githubConfigured: true,
          githubRepo: `${gh.owner}/${gh.repo}`,
          error: `GitHub 저장 실패 (${putResult.status}) — 토큰의 Contents 쓰기 권한을 확인해 주세요.`,
          details: putResult.errText,
          data: nextData,
          updatedAt: nowIso,
        },
        { status: savedLocally ? 200 : 502 }
      );
    }

    return NextResponse.json({
      ok: true,
      source: "github-live",
      isVercel,
      savedLocally,
      syncedToGitHub: true,
      githubConfigured: true,
      githubRepo: `${gh.owner}/${gh.repo}`,
      data: nextData,
      updatedAt: nowIso,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: "저장 처리 중 오류가 발생했습니다.",
        details: err instanceof Error ? err.message : String(err),
      },
      { status: 500 }
    );
  }
}
