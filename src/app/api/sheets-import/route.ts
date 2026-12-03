import { NextResponse } from "next/server";
import {
  DEFAULT_LEDGER_CATEGORIES,
  LedgerCategoryConfig,
  LedgerEntry,
  Owner,
} from "@/types/finance";
import {
  clampToExistingTaxonomy,
  classifyExpenseSmart,
} from "@/utils/ledgerClassifier";

export const dynamic = "force-dynamic";

interface ParsedRawRow {
  date: string;
  description: string;
  paidAmount: number; // 만원 단위
  rawOwner: string;
  extraHints: string; // B·D열 여부와 무관하게 행에 들어있는 모든 텍스트 단서
  memo: string;
}

function parseSpreadsheetIdAndGid(url: string): {
  spreadsheetId: string;
  gid: string;
} | null {
  const match = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (!match) return null;
  const gidMatch = url.match(/[?&#]gid=([0-9]+)/);
  return {
    spreadsheetId: match[1],
    gid: gidMatch ? gidMatch[1] : "0",
  };
}

function parseDelimitedText(text: string): string[][] {
  const cleaned = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
  if (!cleaned) return [];
  const firstLine = cleaned.split("\n")[0] || "";
  const isTsv = firstLine.includes("\t");

  if (isTsv) {
    return cleaned
      .split("\n")
      .map((line) => line.split("\t").map((cell) => cell.trim()));
  }

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(cell.trim());
        cell = "";
      } else if (ch === "\n") {
        row.push(cell.trim());
        rows.push(row);
        row = [];
        cell = "";
      } else {
        cell += ch;
      }
    }
  }
  row.push(cell.trim());
  if (row.some((c) => c !== "")) rows.push(row);
  return rows;
}

function isDateLike(s: string): boolean {
  const v = (s || "").trim();
  return (
    /^\d{4}[-./년\s]+\d{1,2}[-./월\s]+\d{1,2}/.test(v) ||
    /^\d{1,2}[-./월\s]+\d{1,2}일?$/.test(v)
  );
}

function parseKoreanAmountToManwon(raw: string): number {
  if (!raw) return 0;
  const trimmed = raw.trim();
  // 날짜 문자열을 금액으로 오인하지 않도록 차단
  if (isDateLike(trimmed)) return 0;

  const s = trimmed.replace(/[,₩원\s]/g, "");
  const isManExplicit = s.includes("만");
  // 숫자와 소수점/부호 외 문자 비중이 크면(예: "302-1204", "010-1234") 금액 아님
  if (/^\d+-\d+/.test(s)) return 0;
  const numStr = s.replace(/[^0-9.-]/g, "");
  if (!numStr || numStr === "-" || numStr === ".") return 0;

  const num = Number(numStr);
  if (!Number.isFinite(num) || num === 0) return 0;
  const abs = Math.abs(num);
  if (isManExplicit) {
    return Math.round(abs * 100) / 100;
  }
  // 1,000원 이상 숫자는 원 단위로 보고 만원으로 자동 변환 (예: 45,000 -> 4.5만원)
  if (abs >= 1000) {
    return Math.round((abs / 10000) * 100) / 100;
  }
  return Math.round(abs * 100) / 100;
}

function normalizeDate(
  raw: string,
  defaultYear: number,
  defaultMonth: number
): string {
  const s = (raw || "").trim();
  const full = s.match(/(\d{4})[-./\s년]+(\d{1,2})[-./\s월]+(\d{1,2})/);
  if (full) {
    return `${full[1]}-${full[2].padStart(2, "0")}-${full[3].padStart(2, "0")}`;
  }
  const md = s.match(/(\d{1,2})[-./\s월]+(\d{1,2})/);
  if (md) {
    const m = Number(md[1]);
    const d = Number(md[2]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${defaultYear}-${String(m).padStart(2, "0")}-${String(d).padStart(
        2,
        "0"
      )}`;
    }
  }
  return `${defaultYear}-${String(defaultMonth).padStart(2, "0")}-01`;
}

/**
 * B·D열 위치에 의존하지 않고, 어떤 형식의 시트/카드내역/표가 들어와도
 * 날짜 · 내용 · 금액 · 기타 단서를 자유롭게 추출합니다.
 */
function extractFlexibleRows(
  grid: string[][],
  defaultYear: number,
  defaultMonth: number
): ParsedRawRow[] {
  if (grid.length === 0) return [];

  let headerIdx = -1;
  let dateCol = -1;
  let descCol = -1;
  let amountCol = -1;
  let ownerCol = -1;
  let memoCol = -1;

  for (let i = 0; i < Math.min(8, grid.length); i++) {
    const row = grid[i];
    const joined = row.join(" ");
    if (
      /날짜|일자|일시|거래일|승인일|date/i.test(joined) ||
      (/내용|내역|적요|사용처|가맹점|상호|품목/.test(joined) &&
        /금액|지출|결제|출금|승인금액|이용금액|amount/i.test(joined))
    ) {
      headerIdx = i;
      row.forEach((cell, idx) => {
        const c = cell.replace(/\s+/g, "");
        if (dateCol < 0 && /날짜|일자|일시|거래일|승인일|date/i.test(c))
          dateCol = idx;
        else if (
          descCol < 0 &&
          /내용|내역|적요|사용처|가맹점|상호|품목|항목명/.test(c)
        )
          descCol = idx;
        else if (
          amountCol < 0 &&
          /금액|지출|결제|출금|승인금액|이용금액|합계|amount/i.test(c)
        )
          amountCol = idx;
        else if (ownerCol < 0 && /결제자|명의|사용자|담당|카드명/.test(c))
          ownerCol = idx;
        else if (memoCol < 0 && /메모|비고|특이|정산/.test(c)) memoCol = idx;
      });
      break;
    }
  }

  const startIdx = headerIdx >= 0 ? headerIdx + 1 : 0;
  const rows: ParsedRawRow[] = [];

  for (let i = startIdx; i < grid.length; i++) {
    const r = grid[i];
    if (!r || r.every((c) => !c)) continue;

    // 1. 날짜 열 자동 탐지
    let detectedDateCol = dateCol;
    if (detectedDateCol < 0 || !isDateLike(r[detectedDateCol] || "")) {
      const foundDateIdx = r.findIndex((c) => isDateLike(c));
      if (foundDateIdx >= 0) detectedDateCol = foundDateIdx;
    }

    // 2. 금액 열 자동 탐지
    let detectedAmtCol = amountCol;
    let amt =
      detectedAmtCol >= 0
        ? parseKoreanAmountToManwon(r[detectedAmtCol] || "")
        : 0;
    if (amt <= 0) {
      for (let j = r.length - 1; j >= 0; j--) {
        if (j === detectedDateCol) continue;
        const candidate = parseKoreanAmountToManwon(r[j] || "");
        if (candidate > 0) {
          amt = candidate;
          detectedAmtCol = j;
          break;
        }
      }
    }

    if (amt <= 0) continue;

    // 3. 내용(사용처) 및 행 내 모든 텍스트 단서 수집 (열 위치 무관!)
    const nonNumericTexts: string[] = [];
    r.forEach((cell, idx) => {
      const v = (cell || "").trim();
      if (!v) return;
      if (idx === detectedDateCol || idx === detectedAmtCol) return;
      if (/^[\d,₩원.\-\s]+$/.test(v)) return;
      nonNumericTexts.push(v);
    });

    const desc =
      (descCol >= 0 ? (r[descCol] || "").trim() : "") ||
      nonNumericTexts[0] ||
      "가계부 지출";

    if (
      /^(합계|총합|소계|총계|월합계|총지출|총금액)$/.test(
        desc.replace(/\s+/g, "")
      )
    ) {
      continue;
    }

    const extraHints = nonNumericTexts.filter((t) => t !== desc).join(" ");

    rows.push({
      date: normalizeDate(
        detectedDateCol >= 0 ? r[detectedDateCol] || "" : "",
        defaultYear,
        defaultMonth
      ),
      description: desc,
      paidAmount: amt,
      rawOwner: ownerCol >= 0 ? (r[ownerCol] || "").trim() : "",
      extraHints,
      memo: memoCol >= 0 ? (r[memoCol] || "").trim() : "",
    });
  }

  return rows.slice(0, 120);
}

async function classifyWithGemini(
  rows: ParsedRawRow[],
  categories: LedgerCategoryConfig[],
  apiKey: string
): Promise<LedgerEntry[] | null> {
  const taxonomyDesc = categories
    .map(
      (c) =>
        `- 카테고리 "${c.name}": 허용된 구분 목록 [${c.subCategories
          .map((s) => `"${s.name}"`)
          .join(", ")}]`
    )
    .join("\n");

  const compactInput = rows.map((r, i) => ({
    idx: i,
    date: r.date,
    desc: r.description,
    hints: r.extraHints,
    amountManwon: r.paidAmount,
    ownerHint: r.rawOwner,
    memo: r.memo,
  }));

  const prompt = `당신은 한국 부부(은영=아내, 진수=남편)의 가계부 자동 분류 AI입니다.
아래 지출 내역들을 반드시 [허용된 기존 카테고리 및 구분 목록] 안에서만 정확히 분류해 JSON 배열로만 반환하세요.

[허용된 기존 카테고리 및 구분 목록 — 절대로 새 카테고리나 새 구분을 만들어내지 마세요!]
${taxonomyDesc}

[엄격한 분류 규칙]
1. category와 subCategory는 반드시 위 목록에 정확히 존재하는 문자열 중에서만 선택하세요. 새로운 항목을 추가하거나 이름을 변형하지 마세요.
2. 시트의 열 위치(B·D열 등)에 상관없이 거래 내용(desc), 힌트(hints), 메모(memo)의 의미를 판단해 가장 적절한 기존 (category, subCategory)를 고르세요.
3. owner는 "eunyoung" | "jinsu" | "shared" 중 하나입니다.
4. 회사 출장, 대신 결제, 모임 대납, 가족 정산 등이 보이면 entryType을 "reimbursable", 아니면 "actual"로 지정하세요.
5. 반환 형식은 반드시 JSON 배열이며 각 원소는 { "idx": number, "category": string, "subCategory": string, "owner": "eunyoung"|"jinsu"|"shared", "entryType": "actual"|"reimbursable", "reimburseTarget"?: number, "settlementStatus"?: "pending"|"settled", "counterparty"?: string } 형태여야 합니다.

[입력 행 목록]
${JSON.stringify(compactInput)}`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.1,
          },
        }),
      }
    );

    if (!res.ok) return null;
    const json = await res.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return null;

    const parsed = JSON.parse(text) as Array<{
      idx: number;
      category?: string;
      subCategory?: string;
      owner?: Owner;
      entryType?: "actual" | "reimbursable";
      reimburseTarget?: number;
      settlementStatus?: "pending" | "settled";
      counterparty?: string;
    }>;

    if (!Array.isArray(parsed)) return null;

    const byIdx = new Map(parsed.map((item) => [item.idx, item]));

    return rows.map((row, idx) => {
      const ai = byIdx.get(idx);
      const fallback = classifyExpenseSmart(row, categories);

      // Gemini 응답이라도 반드시 기존 설정 카테고리/구분 안으로 강제 보정 (새 카테고리 생성 원천 차단!)
      const clamped = ai
        ? clampToExistingTaxonomy(
            ai.category,
            ai.subCategory,
            `${row.description} ${row.extraHints} ${row.memo}`,
            categories
          )
        : { category: fallback.category, subCategory: fallback.subCategory };

      const isReimb =
        ai?.entryType === "reimbursable" ||
        (!ai && fallback.entryType === "reimbursable");

      return {
        id: `imp-${Date.now()}-${idx}`,
        date: row.date,
        owner:
          ai?.owner === "eunyoung" ||
          ai?.owner === "jinsu" ||
          ai?.owner === "shared"
            ? ai.owner
            : fallback.owner,
        category: clamped.category,
        subCategory: clamped.subCategory,
        description: row.description,
        paidAmount: row.paidAmount,
        entryType: isReimb ? "reimbursable" : "actual",
        ...(isReimb
          ? {
              reimburseTarget:
                typeof ai?.reimburseTarget === "number"
                  ? Math.min(row.paidAmount, Math.max(0, ai.reimburseTarget))
                  : row.paidAmount,
              settlementStatus:
                ai?.settlementStatus === "settled" ? "settled" : "pending",
              counterparty: ai?.counterparty || fallback.counterparty || "정산대상",
            }
          : {}),
        isFixed: clamped.category.includes("고정"),
        memo: row.memo || undefined,
      };
    });
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      sheetUrl?: string;
      rawText?: string;
      singleDescription?: string; // 수기 입력 시 단건 AI 자동 분류용
      singleAmount?: number;
      categories?: LedgerCategoryConfig[];
      geminiApiKey?: string;
      defaultYear?: number;
      defaultMonth?: number;
    };

    const categories =
      body.categories && body.categories.length > 0
        ? body.categories
        : DEFAULT_LEDGER_CATEGORIES;
    const defaultYear = body.defaultYear || 2026;
    const defaultMonth = body.defaultMonth || 12;
    const apiKey = (
      process.env.GEMINI_API_KEY ||
      body.geminiApiKey ||
      ""
    ).trim();

    // 단건 수기 입력 AI 자동 분류 모드
    if (body.singleDescription && body.singleDescription.trim()) {
      const singleRow: ParsedRawRow = {
        date: `${defaultYear}-${String(defaultMonth).padStart(2, "0")}-01`,
        description: body.singleDescription.trim(),
        paidAmount: Math.max(0, Number(body.singleAmount) || 1),
        rawOwner: "",
        extraHints: "",
        memo: "",
      };

      let classifiedBy: "gemini-ai" | "smart-rules" = "smart-rules";
      let entry: LedgerEntry | null = null;

      if (apiKey) {
        const res = await classifyWithGemini([singleRow], categories, apiKey);
        if (res && res[0]) {
          entry = res[0];
          classifiedBy = "gemini-ai";
        }
      }

      if (!entry) {
        const rule = classifyExpenseSmart(singleRow, categories);
        entry = {
          id: `single-${Date.now()}`,
          date: singleRow.date,
          description: singleRow.description,
          paidAmount: singleRow.paidAmount,
          ...rule,
        };
      }

      return NextResponse.json({
        ok: true,
        classifiedBy,
        suggestion: {
          category: entry.category,
          subCategory: entry.subCategory,
          owner: entry.owner,
          entryType: entry.entryType,
          counterparty: entry.counterparty,
        },
      });
    }

    let csvOrTsvText = (body.rawText || "").trim();

    // 1. URL로 구글시트 가져오기
    if (!csvOrTsvText && body.sheetUrl) {
      const parsed = parseSpreadsheetIdAndGid(body.sheetUrl.trim());
      if (!parsed) {
        return NextResponse.json(
          {
            error:
              "올바른 구글시트 주소가 아닙니다. (https://docs.google.com/spreadsheets/d/... 형식)",
          },
          { status: 400 }
        );
      }

      const exportUrl = `https://docs.google.com/spreadsheets/d/${parsed.spreadsheetId}/export?format=csv&gid=${parsed.gid}`;
      const res = await fetch(exportUrl, {
        cache: "no-store",
        redirect: "follow",
      });

      const contentType = res.headers.get("content-type") || "";
      const text = await res.text();

      if (
        !res.ok ||
        contentType.includes("text/html") ||
        text.trim().startsWith("<!DOCTYPE") ||
        text.trim().startsWith("<html")
      ) {
        return NextResponse.json(
          {
            error:
              "구글시트가 비공개 상태여서 직접 읽어올 수 없습니다. ① 구글시트 [공유] → '링크가 있는 모든 사용자: 뷰어'로 설정하거나, ② 아래 [시트 복사·붙여넣기] 탭에 내용을 Ctrl+C / Ctrl+V 해주세요!",
            requiresPublicOrPaste: true,
          },
          { status: 403 }
        );
      }

      csvOrTsvText = text;
    }

    if (!csvOrTsvText) {
      return NextResponse.json(
        { error: "불러올 구글시트 주소 또는 붙여넣은 표 데이터가 없습니다." },
        { status: 400 }
      );
    }

    const grid = parseDelimitedText(csvOrTsvText);
    const rows = extractFlexibleRows(grid, defaultYear, defaultMonth);

    if (rows.length === 0) {
      return NextResponse.json(
        {
          error:
            "금액이 포함된 지출 내역을 찾지 못했습니다. 내용과 금액이 함께 있는지 확인해 주세요.",
        },
        { status: 400 }
      );
    }

    // 2. Gemini AI 또는 동적 규칙 엔진으로 기존 설정 카테고리 안에서만 분류!
    let entries: LedgerEntry[] | null = null;
    let classifiedBy: "gemini-ai" | "smart-rules" = "smart-rules";

    if (apiKey) {
      entries = await classifyWithGemini(rows, categories, apiKey);
      if (entries) {
        classifiedBy = "gemini-ai";
      }
    }

    if (!entries) {
      entries = rows.map((row, idx) => {
        const rule = classifyExpenseSmart(row, categories);
        return {
          id: `imp-${Date.now()}-${idx}`,
          date: row.date,
          description: row.description,
          paidAmount: row.paidAmount,
          memo: row.memo || undefined,
          ...rule,
        };
      });
      classifiedBy = "smart-rules";
    }

    return NextResponse.json({
      ok: true,
      classifiedBy,
      geminiConfiguredOnServer: Boolean(process.env.GEMINI_API_KEY),
      entries,
      totalParsed: entries.length,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: "구글시트 분석 중 오류가 발생했습니다.",
        details: err instanceof Error ? err.message : String(err),
      },
      { status: 500 }
    );
  }
}
