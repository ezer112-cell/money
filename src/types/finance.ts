export type Owner = "eunyoung" | "jinsu" | "shared";

export type AssetNature =
  | "saving_invest" // 저축투자 (가장 진한 톤)
  | "fixed" // 고정비 (중간 진한 톤)
  | "living" // 생활비 (중간 연한 톤)
  | "allowance"; // 일반용돈 (가장 연한 파스텔 톤)

export interface SalarySource {
  id: string;
  owner: "eunyoung" | "jinsu";
  label: string;
  amount: number; // 만원 단위
  note?: string;
}

export interface HubAccount {
  name: string;
  bank: string;
  accountNumber: string;
  owner: Owner;
  note?: string;
}

export interface FlowSubItem {
  id: string;
  name: string; // 세부 내용 (예: 우리빙고, 월세, 용돈)
  amount: number; // 만원 단위
  nature: AssetNature; // 일반용돈 / 저축투자 / 고정비 / 생활비
}

export interface FlowItem {
  id: string;
  owner: Owner;
  nature: AssetNature; // 통장 대표 성격
  title: string; // 통장 이름
  bankOrGroup?: string;
  accountNumber?: string;
  amount: number; // subItems 합계 금액 (만원 단위)
  reserveNote?: string; // 예: "예비 40", "참고 12"
  details: string; // 요약 메모 (선택)
  subItems: FlowSubItem[]; // 세부 구성 내역 (내용 + 금액 + 성격)
}

export interface AnnualGoal {
  title: string;
  targetYear: number;
  targetMonth: number;
  targetAmount: number; // 만원 (예: 4500)
  fixedSavingTarget: number; // 만원 (예: 3240)
  variableSavingTarget: number; // 만원 (예: 1260)
  memo: string;
}

export type AssetCategory =
  | "cash"
  | "deposit"
  | "stock"
  | "pension"
  | "housing"
  | "real_estate"
  | "debt";

export interface AssetAccount {
  id: string;
  owner: Owner;
  category: AssetCategory;
  name: string;
  bank: string;
  balance: number; // 만원 (부채도 양수로 입력, 계산 시 차감)
  monthlyContribution?: number;
  note?: string;
  includeInNetWorth?: boolean; // true(기본값): 순자산 합계 포함, false: 제외 (총 보유자산에는 포함)
}

export interface MonthlySavingRecord {
  month: number; // 1 ~ 12
  fixedSaving: number; // 만원
  variableSaving: number; // 만원
  manualExpense?: number; // 해당 월에 가계부 건별 내역이 없을 때 참고용 월 실지출 (만원)
  memo?: string;
}

export type LedgerEntryType = "actual" | "reimbursable"; // actual: 실지출, reimbursable: 대납·정산
export type SettlementStatus = "pending" | "settled"; // 정산 대기 / 정산 완료

export const LEDGER_CATEGORIES = [
  "식비·외식",
  "주거·공과금",
  "차량·주유·교통",
  "보험·통신",
  "생활·마트",
  "아기·육아",
  "경조사·선물",
  "용돈·여가",
  "헌금·기부",
  "의료·건강",
  "회사·모임대납",
  "기타",
] as const;

export interface LedgerEntry {
  id: string;
  date: string; // YYYY-MM-DD
  owner: Owner; // eunyoung | jinsu | shared
  category: string;
  description: string;
  paidAmount: number; // 실제 결제한 금액 (만원)
  entryType: LedgerEntryType;
  reimburseTarget?: number; // 정산받을(받은) 금액 (만원) - 실지출에서 차감
  settlementStatus?: SettlementStatus;
  counterparty?: string; // 정산 대상 (예: 회사, 가족, 모임)
  isFixed?: boolean;
  memo?: string;
}

export interface ExpenseCategoryItem {
  id: string;
  owner: Owner;
  category: string;
  budget: number; // 만원
  actual: number; // 만원
  isFixed: boolean;
  memo?: string;
}

export interface SimulationSettings {
  goalTitle: string;
  targetAmount: number; // 만원 (예: 50000 = 5억)
  targetYears: number; // 년 (예: 10)
  monthlyInvestOverride: number | null; // null이면 자산흐름의 저축투자 합계 자동 사용
  expectedAnnualReturn: number; // % (예: 7.5)
  annualSalaryGrowth: number; // % (예: 3.0)
}

export interface CoupleFinanceData {
  version: number;
  updatedAt: string;
  assetsUpdatedAt?: string;
  coupleNames: {
    eunyoung: string;
    jinsu: string;
  };
  salaries: SalarySource[];
  hub: HubAccount;
  flowItems: FlowItem[];
  annualGoal: AnnualGoal;
  assets: AssetAccount[];
  monthlySavings: MonthlySavingRecord[];
  expenses: ExpenseCategoryItem[];
  ledgerEntries?: LedgerEntry[];
  simulation: SimulationSettings;
}

export const OWNER_LABELS: Record<Owner, string> = {
  eunyoung: "은영 (아내)",
  jinsu: "진수 (남편)",
  shared: "공동",
};

export const OWNER_SHORT: Record<Owner, string> = {
  eunyoung: "은영",
  jinsu: "진수",
  shared: "공동",
};

export const NATURE_LABELS: Record<AssetNature, string> = {
  saving_invest: "저축투자",
  fixed: "고정비",
  living: "생활비",
  allowance: "일반용돈",
};

export const NATURE_ORDER: AssetNature[] = [
  "saving_invest",
  "fixed",
  "living",
  "allowance",
];

export const NATURE_BADGE_COLORS: Record<AssetNature, string> = {
  saving_invest: "#1D4ED8",
  fixed: "#475569",
  living: "#F43F5E",
  allowance: "#0EA5E9",
};

export const ASSET_CATEGORY_LABELS: Record<AssetCategory, string> = {
  cash: "현금·입출금",
  deposit: "예·적금",
  stock: "주식·ETF",
  pension: "연금·IRP",
  housing: "청약·보증금",
  real_estate: "부동산",
  debt: "대출·부채",
};

export interface FlowColorStyle {
  cardBg: string;
  cardBorder: string;
  accentBar: string;
  badgeBg: string;
  badgeText: string;
  amountText: string;
  hex: string; // SVG / 차트용
  pastelFill: string; // 로드맵 박스 채우기
  lineHex: string;
  depthLabel: string;
}

/**
 * 구버전 성격 키가 들어와도 안전하게 신규 4종(저축투자/고정비/생활비/일반용돈)으로 정규화
 */
export function normalizeNature(raw: string): AssetNature {
  switch (raw) {
    case "saving_invest":
      return "saving_invest";
    case "fixed":
    case "fixed_insurance":
      return "fixed";
    case "living":
    case "purpose":
      return "living";
    case "allowance":
    case "general_allowance":
      return "allowance";
    default:
      return "living";
  }
}

/**
 * 통장의 세부 항목 합계 계산 (소수점 1자리 반올림)
 */
export function computeFlowItemTotal(item: FlowItem): number {
  if (Array.isArray(item.subItems) && item.subItems.length > 0) {
    const sum = item.subItems.reduce(
      (acc, sub) => acc + (Number(sub.amount) || 0),
      0
    );
    return Math.round(sum * 10) / 10;
  }
  return Math.round((Number(item.amount) || 0) * 10) / 10;
}

/**
 * 통장의 세부 항목들을 성격별(저축투자/고정비/생활비/일반용돈)로 집계
 */
export function computeItemNatureBreakdown(
  item: FlowItem
): Record<AssetNature, number> {
  const breakdown: Record<AssetNature, number> = {
    saving_invest: 0,
    fixed: 0,
    living: 0,
    allowance: 0,
  };
  if (Array.isArray(item.subItems) && item.subItems.length > 0) {
    for (const sub of item.subItems) {
      const n = normalizeNature(sub.nature);
      breakdown[n] =
        Math.round((breakdown[n] + (Number(sub.amount) || 0)) * 10) / 10;
    }
  } else {
    const n = normalizeNature(item.nature);
    breakdown[n] = Math.round((Number(item.amount) || 0) * 10) / 10;
  }
  return breakdown;
}

/**
 * 통장 내 가장 비중이 큰 대표 자산성격 반환 (색상 진하기 결정)
 */
export function getDominantNature(item: FlowItem): AssetNature {
  if (!Array.isArray(item.subItems) || item.subItems.length === 0) {
    return normalizeNature(item.nature);
  }
  const breakdown = computeItemNatureBreakdown(item);
  let best: AssetNature = normalizeNature(item.nature);
  let maxVal = -1;
  for (const n of NATURE_ORDER) {
    if (breakdown[n] > maxVal && breakdown[n] > 0) {
      maxVal = breakdown[n];
      best = n;
    }
  }
  return best;
}

/**
 * 전체 flowItems의 월 저축투자 합계 (세부 항목 기준 정확 집계)
 */
export function getTotalMonthlySavingInvest(flowItems: FlowItem[]): number {
  let total = 0;
  for (const item of flowItems) {
    const b = computeItemNatureBreakdown(item);
    total += b.saving_invest;
  }
  return Math.round(total * 10) / 10;
}

/**
 * 가계부 1건의 '우리 가정 실지출' 계산 (대납·정산 금액 차감)
 */
export function getEffectiveExpense(entry: LedgerEntry): number {
  const paid = Math.max(0, Number(entry.paidAmount) || 0);
  if (entry.entryType !== "reimbursable") {
    return Math.round(paid * 100) / 100;
  }
  const reimburse = Math.min(
    paid,
    Math.max(0, Number(entry.reimburseTarget ?? paid) || 0)
  );
  return Math.round(Math.max(0, paid - reimburse) * 100) / 100;
}

/**
 * 가계부 1건의 '정산 제외 금액' (남 대신 결제해준 몫)
 */
export function getReimbursePortion(entry: LedgerEntry): number {
  if (entry.entryType !== "reimbursable") return 0;
  const paid = Math.max(0, Number(entry.paidAmount) || 0);
  const reimburse = Math.min(
    paid,
    Math.max(0, Number(entry.reimburseTarget ?? paid) || 0)
  );
  return Math.round(reimburse * 100) / 100;
}

/**
 * 가계부 1건의 '아직 못 받은 미정산 대기금'
 */
export function getPendingReimbursement(entry: LedgerEntry): number {
  if (entry.entryType !== "reimbursable") return 0;
  if (entry.settlementStatus === "settled") return 0;
  return getReimbursePortion(entry);
}

/**
 * 특정 월(1~12)의 가계부 건별 실지출 합계 및 건수 반환
 */
export function getLedgerMonthTotals(
  entries: LedgerEntry[] | undefined,
  year: number,
  month: number
): { count: number; effectiveExpense: number; paidTotal: number; pendingReimburse: number } {
  const prefix = `${year}-${String(month).padStart(2, "0")}`;
  const list = (entries || []).filter((e) => e.date?.startsWith(prefix));
  let effectiveExpense = 0;
  let paidTotal = 0;
  let pendingReimburse = 0;
  for (const e of list) {
    effectiveExpense += getEffectiveExpense(e);
    paidTotal += Math.max(0, Number(e.paidAmount) || 0);
    pendingReimburse += getPendingReimbursement(e);
  }
  return {
    count: list.length,
    effectiveExpense: Math.round(effectiveExpense * 10) / 10,
    paidTotal: Math.round(paidTotal * 10) / 10,
    pendingReimburse: Math.round(pendingReimburse * 10) / 10,
  };
}

/**
 * 구버전 저장 데이터를 신규 subItems + 4종 성격 + ledgerEntries 구조로 안전하게 변환
 */
export function normalizeFinanceData(
  raw: CoupleFinanceData
): CoupleFinanceData {
  const flowItems: FlowItem[] = (raw.flowItems || []).map((item) => {
    const normNature = normalizeNature(item.nature);
    const hasSubItems = Array.isArray(item.subItems) && item.subItems.length > 0;
    const subItems: FlowSubItem[] = hasSubItems
      ? item.subItems.map((sub, idx) => ({
          id: sub.id || `${item.id}-sub-${idx}`,
          name: sub.name || item.title,
          amount: Math.max(0, Number(sub.amount) || 0),
          nature: normalizeNature(sub.nature),
        }))
      : [
          {
            id: `${item.id}-sub-0`,
            name: item.details?.trim() || item.title,
            amount: Math.max(0, Number(item.amount) || 0),
            nature: normNature,
          },
        ];

    const normalizedItem: FlowItem = {
      ...item,
      nature: normNature,
      subItems,
      amount: 0,
    };
    normalizedItem.amount = computeFlowItemTotal(normalizedItem);
    normalizedItem.nature = getDominantNature(normalizedItem);
    return normalizedItem;
  });

  return {
    ...raw,
    version: Math.max(3, raw.version || 3),
    flowItems,
    assets: (raw.assets || []).map((a) => ({
      ...a,
      includeInNetWorth: a.includeInNetWorth !== false,
    })),
    ledgerEntries: Array.isArray(raw.ledgerEntries) ? raw.ledgerEntries : [],
  };
}

/**
 * 은영(아내): 파스텔 붉은색/로즈 계열
 * 진수(남편): 파스텔 파란색/스카이 계열
 * 공동: 파스텔 퍼플/라벤더 계열
 * 자산 성격에 따라 일반용돈(연함) -> 생활비 -> 고정비 -> 저축투자(가장 진함)로 명도 차등 표현
 */
export function getFlowStyle(
  owner: Owner,
  rawNature: AssetNature
): FlowColorStyle {
  const nature = normalizeNature(rawNature);

  if (owner === "eunyoung") {
    switch (nature) {
      case "saving_invest":
        return {
          cardBg: "bg-[#FFDDE4]",
          cardBorder: "border-[#F43F5E]",
          accentBar: "bg-[#E11D48]",
          badgeBg: "bg-[#E11D48]",
          badgeText: "text-white",
          amountText: "text-[#9F1239]",
          hex: "#E11D48",
          pastelFill: "#FECDD3",
          lineHex: "#E11D48",
          depthLabel: "진함 (저축투자)",
        };
      case "fixed":
        return {
          cardBg: "bg-[#FFE9EE]",
          cardBorder: "border-[#FB7185]",
          accentBar: "bg-[#F43F5E]",
          badgeBg: "bg-[#F43F5E]",
          badgeText: "text-white",
          amountText: "text-[#BE123C]",
          hex: "#F43F5E",
          pastelFill: "#FFE4E6",
          lineHex: "#FB7185",
          depthLabel: "중간 진함 (고정비)",
        };
      case "living":
        return {
          cardBg: "bg-[#FFF2F5]",
          cardBorder: "border-[#FDA4AF]",
          accentBar: "bg-[#FB7185]",
          badgeBg: "bg-[#FDA4AF]",
          badgeText: "text-[#881337]",
          amountText: "text-[#BE123C]",
          hex: "#FB7185",
          pastelFill: "#FFF1F2",
          lineHex: "#FDA4AF",
          depthLabel: "중간 연함 (생활비)",
        };
      case "allowance":
        return {
          cardBg: "bg-[#FFF9FA]",
          cardBorder: "border-[#FECDD3]",
          accentBar: "bg-[#FDA4AF]",
          badgeBg: "bg-[#FFE4E6]",
          badgeText: "text-[#9F1239]",
          amountText: "text-[#E11D48]",
          hex: "#FDA4AF",
          pastelFill: "#FFF5F7",
          lineHex: "#FECDD3",
          depthLabel: "연함 (일반용돈)",
        };
    }
  }

  if (owner === "jinsu") {
    switch (nature) {
      case "saving_invest":
        return {
          cardBg: "bg-[#D6E8FF]",
          cardBorder: "border-[#2563EB]",
          accentBar: "bg-[#1D4ED8]",
          badgeBg: "bg-[#1D4ED8]",
          badgeText: "text-white",
          amountText: "text-[#1E3A8A]",
          hex: "#1D4ED8",
          pastelFill: "#BFDBFE",
          lineHex: "#1D4ED8",
          depthLabel: "진함 (저축투자)",
        };
      case "fixed":
        return {
          cardBg: "bg-[#E4F0FF]",
          cardBorder: "border-[#3B82F6]",
          accentBar: "bg-[#2563EB]",
          badgeBg: "bg-[#2563EB]",
          badgeText: "text-white",
          amountText: "text-[#1E40AF]",
          hex: "#2563EB",
          pastelFill: "#DBEAFE",
          lineHex: "#3B82F6",
          depthLabel: "중간 진함 (고정비)",
        };
      case "living":
        return {
          cardBg: "bg-[#EFF6FF]",
          cardBorder: "border-[#93C5FD]",
          accentBar: "bg-[#60A5FA]",
          badgeBg: "bg-[#93C5FD]",
          badgeText: "text-[#1E3A8A]",
          amountText: "text-[#1D4ED8]",
          hex: "#60A5FA",
          pastelFill: "#EFF6FF",
          lineHex: "#93C5FD",
          depthLabel: "중간 연함 (생활비)",
        };
      case "allowance":
        return {
          cardBg: "bg-[#F7FAFF]",
          cardBorder: "border-[#BFDBFE]",
          accentBar: "bg-[#93C5FD]",
          badgeBg: "bg-[#DBEAFE]",
          badgeText: "text-[#1E40AF]",
          amountText: "text-[#2563EB]",
          hex: "#93C5FD",
          pastelFill: "#F5F9FF",
          lineHex: "#BFDBFE",
          depthLabel: "연함 (일반용돈)",
        };
    }
  }

  // shared (공동)
  switch (nature) {
    case "saving_invest":
      return {
        cardBg: "bg-[#EAE3FF]",
        cardBorder: "border-[#7C3AED]",
        accentBar: "bg-[#6D28D9]",
        badgeBg: "bg-[#6D28D9]",
        badgeText: "text-white",
        amountText: "text-[#4C1D95]",
        hex: "#6D28D9",
        pastelFill: "#DDD6FE",
        lineHex: "#7C3AED",
        depthLabel: "진함 (저축투자)",
      };
    case "fixed":
      return {
        cardBg: "bg-[#F1ECFF]",
        cardBorder: "border-[#8B5CF6]",
        accentBar: "bg-[#7C3AED]",
        badgeBg: "bg-[#7C3AED]",
        badgeText: "text-white",
        amountText: "text-[#5B21B6]",
        hex: "#7C3AED",
        pastelFill: "#EDE9FE",
        lineHex: "#8B5CF6",
        depthLabel: "중간 진함 (고정비)",
      };
    case "living":
      return {
        cardBg: "bg-[#F5F3FF]",
        cardBorder: "border-[#C4B5FD]",
        accentBar: "bg-[#8B5CF6]",
        badgeBg: "bg-[#DDD6FE]",
        badgeText: "text-[#4C1D95]",
        amountText: "text-[#6D28D9]",
        hex: "#8B5CF6",
        pastelFill: "#F5F3FF",
        lineHex: "#A78BFA",
        depthLabel: "중간 연함 (생활비)",
      };
    case "allowance":
      return {
        cardBg: "bg-[#FAF8FF]",
        cardBorder: "border-[#DDD6FE]",
        accentBar: "bg-[#A78BFA]",
        badgeBg: "bg-[#EDE9FE]",
        badgeText: "text-[#5B21B6]",
        amountText: "text-[#7C3AED]",
        hex: "#A78BFA",
        pastelFill: "#FAF8FF",
        lineHex: "#C4B5FD",
        depthLabel: "연함 (일반용돈)",
      };
  }
}

export function formatManwon(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return `${rounded.toLocaleString("ko-KR")}만원`;
}

export function formatKoreanWonShort(manwon: number): string {
  const abs = Math.abs(manwon);
  const sign = manwon < 0 ? "-" : "";
  if (abs >= 10000) {
    const eok = Math.floor(abs / 10000);
    const rest = Math.round(abs % 10000);
    if (rest === 0) return `${sign}${eok.toLocaleString("ko-KR")}억원`;
    return `${sign}${eok}억 ${rest.toLocaleString("ko-KR")}만원`;
  }
  return `${sign}${Math.round(abs).toLocaleString("ko-KR")}만원`;
}
