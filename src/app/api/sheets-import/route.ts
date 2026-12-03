import { NextResponse } from "next/server";
import {
  DEFAULT_LEDGER_CATEGORIES,
  LedgerCategoryConfig,
  LedgerEntry,
  Owner,
} from "@/types/finance";

export const dynamic = "force-dynamic";

interface ParsedRawRow {
  date: string;
  colB: string;
  colD: string;
  description: string;
  paidAmount: number; // 만원 단위
  rawOwner: string;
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

  // RFC-4180 style CSV parser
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

function parseKoreanAmountToManwon(raw: string): number {
  if (!raw) return 0;
  const s = raw.replace(/[,₩원\s]/g, "");
  const isManExplicit = s.includes("만");
  const numStr = s.replace(/[^0-9.-]/g, "");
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
  // YYYY-MM-DD or YYYY.MM.DD or YYYY/MM/DD
  const full = s.match(/(\d{4})[-./\s년]+(\d{1,2})[-./\s월]+(\d{1,2})/);
  if (full) {
    return `${full[1]}-${full[2].padStart(2, "0")}-${full[3].padStart(2, "0")}`;
  }
  // MM-DD or MM.DD or M/D or M월 D일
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

function extractRowsFromGrid(
  grid: string[][],
  defaultYear: number,
  defaultMonth: number
): {
  rows: ParsedRawRow[];
  discoveredTaxonomy: Record<string, string[]>;
} {
  if (grid.length === 0) return { rows: [], discoveredTaxonomy: {} };

  // 헤더 행 탐지
  let headerIdx = -1;
  let dateCol = 0;
  let catCol = 1; // B열 기본
  let subCol = 3; // D열 기본
  let descCol = 2; // C열 기본
  let amountCol = 4; // E열 기본
  let ownerCol = -1;
  let memoCol = -1;

  for (let i = 0; i < Math.min(8, grid.length); i++) {
    const row = grid[i];
    const joined = row.join(" ");
    if (
      /날짜|일자|일시|date/i.test(joined) ||
      (/카테고리|분류|구분/.test(joined) && /금액|지출|내용|내역/.test(joined))
    ) {
      headerIdx = i;
      row.forEach((cell, idx) => {
        const c = cell.replace(/\s+/g, "");
        if (/날짜|일자|일시|date/i.test(c)) dateCol = idx;
        else if (/카테고리|대분류|항목유형/.test(c)) catCol = idx;
        else if (/구분|소분류|세부/.test(c)) subCol = idx;
        else if (/내용|내역|적요|사용처|가맹점|상호/.test(c)) descCol = idx;
        else if (/금액|지출|결제|출금|합계|amount/i.test(c)) amountCol = idx;
        else if (/결제자|명의|사용자|담당|카드/.test(c)) ownerCol = idx;
        else if (/메모|비고|특이|정산/.test(c)) memoCol = idx;
      });
      break;
    }
  }

  const startIdx = headerIdx >= 0 ? headerIdx + 1 : 0;
  const rows: ParsedRawRow[] = [];
  const taxMap = new Map<string, Set<string>>();

  for (let i = startIdx; i < grid.length; i++) {
    const r = grid[i];
    if (!r || r.every((c) => !c)) continue;

    // 금액 열 탐색 (지정된 amountCol에 숫자가 없으면 행에서 금액 형태 탐색)
    let amt = parseKoreanAmountToManwon(r[amountCol] || "");
    if (amt <= 0) {
      for (let j = r.length - 1; j >= 0; j--) {
        if (j === dateCol) continue;
        const candidate = parseKoreanAmountToManwon(r[j] || "");
        if (candidate > 0) {
          amt = candidate;
          break;
        }
      }
    }

    const colB = (r[catCol] || "").trim();
    const colD = (r[subCol] || "").trim();

    // B열 / D열 조합 발견 시 수집
    if (colB && colB.length <= 20 && !/합계|총계|소계|카테고리/.test(colB)) {
      if (!taxMap.has(colB)) taxMap.set(colB, new Set());
      if (colD && colD.length <= 25 && !/구분|합계/.test(colD)) {
        taxMap.get(colB)!.add(colD);
      }
    }

    if (amt <= 0) continue;

    const desc =
      (r[descCol] || "").trim() ||
      colD ||
      colB ||
      r.find((c, idx) => idx !== dateCol && c && !/^[\d,.-]+$/.test(c)) ||
      "가계부 지출";

    // 합계/소계 행 제외
    if (/^(합계|총합|소계|총계|월합계)$/.test(desc.replace(/\s+/g, ""))) {
      continue;
    }

    rows.push({
      date: normalizeDate(r[dateCol] || "", defaultYear, defaultMonth),
      colB,
      colD,
      description: desc,
      paidAmount: amt,
      rawOwner: ownerCol >= 0 ? (r[ownerCol] || "").trim() : "",
      memo: memoCol >= 0 ? (r[memoCol] || "").trim() : "",
    });
  }

  const discoveredTaxonomy: Record<string, string[]> = {};
  for (const [k, set] of taxMap.entries()) {
    discoveredTaxonomy[k] = Array.from(set);
  }

  return { rows: rows.slice(0, 120), discoveredTaxonomy };
}

function classifyByRules(
  row: ParsedRawRow,
  categories: LedgerCategoryConfig[],
  idx: number
): LedgerEntry {
  const combined = `${row.colB} ${row.colD} ${row.description} ${row.memo}`;

  // 1. 명의 추정
  let owner: Owner = "shared";
  if (/은영|아내|와이프/.test(row.rawOwner + " " + combined)) owner = "eunyoung";
  else if (/진수|남편/.test(row.rawOwner + " " + combined)) owner = "jinsu";

  // 2. 대납/정산 추정
  const isReimbursable = /대납|정산|출장|경비청구|더치|N빵|모임총무|선결제/.test(
    combined
  );

  // 3. 카테고리(B열) & 구분(D열) 매칭
  let matchedCat = categories.find(
    (c) =>
      c.name === row.colB ||
      (row.colB && c.name.includes(row.colB)) ||
      (row.colB && row.colB.includes(c.name))
  );
  let matchedSub = matchedCat?.subCategories.find(
    (s) =>
      s.name === row.colD ||
      (row.colD && s.name.includes(row.colD)) ||
      (row.colD && row.colD.includes(s.name))
  );

  if (!matchedCat) {
    // 키워드 기반 스마트 매칭
    const pick = (catName: string, subKeyword: string) => {
      const c =
        categories.find((x) => x.name.includes(catName)) || categories[0];
      const s =
        c.subCategories.find((x) => x.name.includes(subKeyword)) ||
        c.subCategories[0];
      return { c, s };
    };

    if (/월세|관리비|전기|가스|수도|아파트|공과금/.test(combined)) {
      const p = pick("고정비", "월세");
      matchedCat = p.c;
      matchedSub = p.s;
    } else if (/헌금|십일조|감사/.test(combined)) {
      const p = pick("고정비", "헌금");
      matchedCat = p.c;
      matchedSub = p.s;
    } else if (/보험|통신|SKT|KT|LG|인터넷|휴대폰/.test(combined)) {
      const p = pick("고정비", "보험");
      matchedCat = p.c;
      matchedSub = p.s;
    } else if (/주차|차량|할부|자동차/.test(combined)) {
      const p = pick("고정비", "차량");
      matchedCat = p.c;
      matchedSub = p.s;
    } else if (/진수용돈|진수.*점심|진수.*커피|진수.*모임/.test(combined)) {
      const p = pick("진수용돈", "점심");
      matchedCat = p.c;
      matchedSub = p.s;
      owner = "jinsu";
    } else if (/주유|기름|하이패스|톨게이트|택시|버스|지하철|교통/.test(combined)) {
      const p = pick("생활비", "주유");
      matchedCat = p.c;
      matchedSub = p.s;
    } else if (/아기|육아|기저귀|분유|소아과|어린이집/.test(combined)) {
      const p = pick("생활비", "아기");
      matchedCat = p.c;
      matchedSub = p.s;
    } else if (/마트|코스트코|이마트|홈플러스|쿠팡|장보기|온누리|식재료|반찬/.test(combined)) {
      const p = pick("생활비", "식비");
      matchedCat = p.c;
      matchedSub = p.s;
    } else if (/카페|스타벅스|외식|식당|치킨|피자|영화|여행|나들이|넷플릭스|데이트/.test(combined)) {
      const p = pick("공동여가", "외식");
      matchedCat = p.c;
      matchedSub = p.s;
    } else if (/경조사|축의|부의|선물|부모님|가족행사|명절/.test(combined)) {
      const p = pick("유동비", "경조사");
      matchedCat = p.c;
      matchedSub = p.s;
    } else if (/병원|약국|치과|한의원|의료/.test(combined)) {
      const p = pick("유동비", "의료");
      matchedCat = p.c;
      matchedSub = p.s;
    } else if (isReimbursable) {
      const p = pick("유동비", "대납");
      matchedCat = p.c;
      matchedSub = p.s;
    } else {
      const p = pick("생활비", "식비");
      matchedCat = p.c;
      matchedSub = p.s;
    }
  }

  const finalCategory = matchedCat?.name || row.colB || categories[0]?.name || "생활비";
  const finalSubCategory =
    matchedSub?.name ||
    row.colD ||
    matchedCat?.subCategories[0]?.name ||
    "기타";

  return {
    id: `imp-${Date.now()}-${idx}`,
    date: row.date,
    owner,
    category: finalCategory,
    subCategory: finalSubCategory,
    description: row.description,
    paidAmount: row.paidAmount,
    entryType: isReimbursable ? "reimbursable" : "actual",
    ...(isReimbursable
      ? {
          reimburseTarget: row.paidAmount,
          settlementStatus: /완료/.test(combined) ? "settled" : "pending",
          counterparty: /회사|출장/.test(combined) ? "회사" : "정산대상",
        }
      : {}),
    isFixed: finalCategory === "고정비",
    memo: row.memo || undefined,
  };
}

async function classifyWithGemini(
  rows: ParsedRawRow[],
  categories: LedgerCategoryConfig[],
  apiKey: string
): Promise<LedgerEntry[] | null> {
  const taxonomyDesc = categories
    .map(
      (c) =>
        `- 카테고리 "${c.name}": 구분 [${c.subCategories
          .map((s) => `"${s.name}"`)
          .join(", ")}]`
    )
    .join("\n");

  const compactInput = rows.map((r, i) => ({
    idx: i,
    date: r.date,
    sheetCatB: r.colB,
    sheetSubD: r.colD,
    desc: r.description,
    amountManwon: r.paidAmount,
    ownerHint: r.rawOwner,
    memo: r.memo,
  }));

  const prompt = `당신은 한국 부부(은영=아내, 진수=남편) 가계부 분류 도우미입니다.
아래 가계부 행들을 주어진 카테고리(B열)와 구분(D열) 체계에 정확히 분류해 JSON 배열로만 반환하세요.

[허용된 카테고리 및 구분 목록]
${taxonomyDesc}

[분류 규칙]
1. 각 항목은 반드시 위 목록의 category(문자열)와 해당 category 안의 subCategory(문자열) 중 가장 적합한 것으로 선택하세요.
2. owner는 "eunyoung" | "jinsu" | "shared" 중 하나입니다. (진수용돈이나 진수 개인 지출은 "jinsu", 은영 개인 지출은 "eunyoung", 가정 공동 지출은 "shared")
3. 회사 출장, 대신 결제, 모임 대납, 가족 정산 등이 보이면 entryType을 "reimbursable", 아니면 "actual"로 지정하세요.
4. entryType이 "reimbursable"이면 reimburseTarget(정산받을 만원 금액, 전액이면 amountManwon과 동일)과 settlementStatus("pending" | "settled"), counterparty(정산 대상)를 채우세요.
5. 반환 형식은 반드시 JSON 배열이며 각 원소는 { "idx": number, "category": string, "subCategory": string, "owner": "eunyoung"|"jinsu"|"shared", "entryType": "actual"|"reimbursable", "reimburseTarget"?: number, "settlementStatus"?: "pending"|"settled", "counterparty"?: string, "isFixed": boolean } 형태여야 합니다.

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
      category: string;
      subCategory: string;
      owner?: Owner;
      entryType?: "actual" | "reimbursable";
      reimburseTarget?: number;
      settlementStatus?: "pending" | "settled";
      counterparty?: string;
      isFixed?: boolean;
    }>;

    if (!Array.isArray(parsed)) return null;

    const byIdx = new Map(parsed.map((item) => [item.idx, item]));

    return rows.map((row, idx) => {
      const ai = byIdx.get(idx);
      const fallback = classifyByRules(row, categories, idx);
      if (!ai) return fallback;

      const isReimb = ai.entryType === "reimbursable";
      return {
        id: `imp-${Date.now()}-${idx}`,
        date: row.date,
        owner:
          ai.owner === "eunyoung" ||
          ai.owner === "jinsu" ||
          ai.owner === "shared"
            ? ai.owner
            : fallback.owner,
        category: ai.category || fallback.category,
        subCategory: ai.subCategory || fallback.subCategory,
        description: row.description,
        paidAmount: row.paidAmount,
        entryType: isReimb ? "reimbursable" : "actual",
        ...(isReimb
          ? {
              reimburseTarget:
                typeof ai.reimburseTarget === "number"
                  ? Math.min(row.paidAmount, Math.max(0, ai.reimburseTarget))
                  : row.paidAmount,
              settlementStatus:
                ai.settlementStatus === "settled" ? "settled" : "pending",
              counterparty: ai.counterparty || "정산대상",
            }
          : {}),
        isFixed:
          typeof ai.isFixed === "boolean"
            ? ai.isFixed
            : ai.category === "고정비",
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
    const { rows, discoveredTaxonomy } = extractRowsFromGrid(
      grid,
      defaultYear,
      defaultMonth
    );

    if (rows.length === 0) {
      return NextResponse.json(
        {
          error:
            "금액이 포함된 가계부 행을 찾지 못했습니다. 날짜·내용·금액 열이 포함되어 있는지 확인해 주세요.",
        },
        { status: 400 }
      );
    }

    // 2. Gemini API 분류 시도 (서버 환경변수 또는 사용자 입력 키)
    const apiKey = (
      process.env.GEMINI_API_KEY ||
      body.geminiApiKey ||
      ""
    ).trim();

    let entries: LedgerEntry[] | null = null;
    let classifiedBy: "gemini-ai" | "smart-rules" = "smart-rules";

    if (apiKey) {
      entries = await classifyWithGemini(rows, categories, apiKey);
      if (entries) {
        classifiedBy = "gemini-ai";
      }
    }

    if (!entries) {
      entries = rows.map((row, idx) => classifyByRules(row, categories, idx));
      classifiedBy = "smart-rules";
    }

    return NextResponse.json({
      ok: true,
      classifiedBy,
      geminiConfiguredOnServer: Boolean(process.env.GEMINI_API_KEY),
      entries,
      discoveredTaxonomy,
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
