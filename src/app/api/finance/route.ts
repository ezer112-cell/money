import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import { INITIAL_FINANCE_DATA } from "@/data/initialFinance";
import { CoupleFinanceData, normalizeFinanceData } from "@/types/finance";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const LOCAL_FILE_PATH = path.join(process.cwd(), "data", "finance.json");
const DEFAULT_GITHUB_FILE_PATH = "data/finance.json";

interface GitHubEnvConfig {
  token: string;
  owner: string;
  repo: string;
  branch: string;
  filePath: string;
}

function getGitHubEnvConfig(): GitHubEnvConfig | null {
  const token = (process.env.FINANCE_GITHUB_TOKEN || process.env.GITHUB_TOKEN || "").trim();
  const owner = (process.env.FINANCE_GITHUB_OWNER || process.env.GITHUB_OWNER || "ezer112-cell").trim();
  const repo = (process.env.FINANCE_GITHUB_REPO || process.env.GITHUB_REPO || "money").trim();
  const branch = (process.env.FINANCE_GITHUB_BRANCH || process.env.GITHUB_BRANCH || "main").trim();
  const filePath = (process.env.FINANCE_GITHUB_FILE_PATH || DEFAULT_GITHUB_FILE_PATH).trim();

  if (!token || !owner || !repo) {
    return null;
  }
  return { token, owner, repo, branch, filePath };
}

async function readLocalFinanceFile(): Promise<CoupleFinanceData | null> {
  try {
    const content = await fs.readFile(LOCAL_FILE_PATH, "utf-8");
    const parsed = JSON.parse(content) as CoupleFinanceData;
    if (parsed && Array.isArray(parsed.flowItems) && Array.isArray(parsed.salaries)) {
      return parsed;
    }
  } catch {
    // ignore if file does not exist yet
  }
  return null;
}

function migrateLoadedData(parsed: CoupleFinanceData): CoupleFinanceData {
  const normalized = normalizeFinanceData(parsed);
  // v3 가계부(ledgerEntries) 도입 이전 저장 파일이라면 기존 Tab1/Tab2 데이터는 유지하면서 초기 가계부 예시와 월별 참고 지출만 채워줌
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

  return {
    ...normalized,
    monthlySavings,
    ledgerEntries,
  };
}

/**
 * GET /api/finance
 * 1) GitHub 동기화 환경변수가 설정되어 있으면 GitHub 저장소에서 최신 data/finance.json을 실시간 조회
 * 2) 그렇지 않으면 로컬 data/finance.json 조회, 없으면 INITIAL_FINANCE_DATA 반환
 */
export async function GET() {
  const gh = getGitHubEnvConfig();

  if (gh) {
    try {
      const res = await fetch(
        `https://api.github.com/repos/${gh.owner}/${gh.repo}/contents/${gh.filePath}?ref=${gh.branch}&t=${Date.now()}`,
        {
          headers: {
            Accept: "application/vnd.github.v3+json",
            Authorization: `Bearer ${gh.token}`,
            "Cache-Control": "no-cache",
          },
          cache: "no-store",
        }
      );

      if (res.ok) {
        const payload = await res.json();
        if (payload?.content) {
          const decoded = Buffer.from(payload.content, "base64").toString("utf-8");
          const parsed = JSON.parse(decoded) as CoupleFinanceData;
          if (parsed && Array.isArray(parsed.flowItems)) {
            const migrated = migrateLoadedData(parsed);
            return NextResponse.json({
              data: migrated,
              source: "github-live",
              githubConfigured: true,
              githubRepo: `${gh.owner}/${gh.repo}`,
              updatedAt: migrated.updatedAt || new Date().toISOString(),
            });
          }
        }
      }
    } catch {
      // Fall back to local file
    }
  }

  const localData = await readLocalFinanceFile();
  const resolved = localData ? migrateLoadedData(localData) : INITIAL_FINANCE_DATA;
  return NextResponse.json({
    data: resolved,
    source: localData ? "local-file" : "initial-seed",
    githubConfigured: Boolean(gh),
    githubRepo: gh ? `${gh.owner}/${gh.repo}` : null,
    updatedAt: resolved.updatedAt,
  });
}

/**
 * POST /api/finance
 * 1) 로컬 data/finance.json 파일에 즉시 영구 저장 (로컬 PC 실행 시 새로고침/재시작 후에도 유지)
 * 2) GitHub 환경변수가 설정된 경우 GitHub Contents API로 data/finance.json 자동 커밋
 *    -> 다른 기기(모바일/PC/배우자 폰)에서도 즉시 최신 데이터 조회 가능
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      data?: CoupleFinanceData;
      commitMessage?: string;
    };

    if (!body?.data || !Array.isArray(body.data.flowItems) || !Array.isArray(body.data.salaries)) {
      return NextResponse.json(
        { error: "유효한 자산 관리 데이터가 아닙니다." },
        { status: 400 }
      );
    }

    const nowIso = new Date().toISOString();
    const nextData: CoupleFinanceData = {
      ...body.data,
      updatedAt: nowIso,
    };

    const jsonString = JSON.stringify(nextData, null, 2) + "\n";

    // 1. 로컬 파일 저장 시도
    let savedLocally = false;
    try {
      await fs.mkdir(path.dirname(LOCAL_FILE_PATH), { recursive: true });
      await fs.writeFile(LOCAL_FILE_PATH, jsonString, "utf-8");
      savedLocally = true;
    } catch {
      // Vercel 서버리스 환경 등 읽기 전용 FS에서는 무시하고 GitHub API로 저장
    }

    // 2. GitHub Contents API 동기화 (환경변수가 설정된 경우)
    const gh = getGitHubEnvConfig();
    if (!gh) {
      return NextResponse.json({
        ok: true,
        source: savedLocally ? "local-file" : "memory-only",
        savedLocally,
        syncedToGitHub: false,
        githubConfigured: false,
        data: nextData,
        updatedAt: nowIso,
      });
    }

    const apiUrl = `https://api.github.com/repos/${gh.owner}/${gh.repo}/contents/${gh.filePath}`;
    const headers = {
      Accept: "application/vnd.github.v3+json",
      Authorization: `Bearer ${gh.token}`,
      "Content-Type": "application/json",
    };

    let existingSha: string | undefined;
    const getRes = await fetch(`${apiUrl}?ref=${gh.branch}`, {
      headers,
      cache: "no-store",
    });
    if (getRes.ok) {
      const existing = await getRes.json();
      existingSha = existing.sha;
    }

    const commitMessage =
      body.commitMessage || `Update couple finance data (${nowIso.slice(0, 16).replace("T", " ")})`;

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

    if (!putRes.ok) {
      const errText = await putRes.text();
      return NextResponse.json(
        {
          ok: savedLocally,
          savedLocally,
          syncedToGitHub: false,
          githubConfigured: true,
          error: `GitHub 동기화 실패 (${putRes.status})`,
          details: errText,
          data: nextData,
          updatedAt: nowIso,
        },
        { status: savedLocally ? 200 : 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      source: "github-live",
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
        error: "저장 처리 중 오류가 발생했습니다.",
        details: err instanceof Error ? err.message : String(err),
      },
      { status: 500 }
    );
  }
}
