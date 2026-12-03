export type Owner = "eunyoung" | "jinsu" | "shared";

// 기본 내장 4종 + 사용자가 설정에서 추가한 커스텀 성격 ID(string) 모두 허용
export type AssetNature = string;

export interface FlowNatureOption {
  id: string;
  label: string;
  isSaving: boolean; // true면 '월 저축투자 합계' 및 시뮬레이션에 포함
  color: string; // 차트·배지용 Hex
  shadeLevel: 1 | 2 | 3 | 4; // 1(연함) ~ 4(진함)
}

export interface LedgerSubCategoryConfig {
  id: string;
  name: string; // D열 구분 (예: 월세, 식비·외식, 경조사)
  monthlyBudget: number; // 월 예산 (만원)
}

export interface LedgerCategoryConfig {
  id: string;
  name: string; // B열 카테고리 (예: 고정비, 생활비, 유동비, 공동여가, 진수용돈)
  color: string;
  subCategories: LedgerSubCategoryConfig[];
}

export interface AppSettings {
  flowNatures: FlowNatureOption[];
  ledgerCategories: LedgerCategoryConfig[];
  googleSheetUrl: string;
}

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
  nature: AssetNature; // FlowNatureOption.id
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
  balance: number; // 만원 (부동산일 경우 현재 시세, 부채도 양수로 입력)
  jeonseDeposit?: number; // 부동산에 낀 전세 보증금 부채 (만원)
  mortgageDebt?: number; // 부동산 주택담보대출 등 추가 부채 (만원)
  monthlyContribution?: number;
  note?: string;
  includeInNetWorth?: boolean; // true(기본값): 순자산 합계 포함, false: 제외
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

export interface LedgerEntry {
  id: string;
  date: string; // YYYY-MM-DD
  owner: Owner; // eunyoung | jinsu | shared
  category: string; // B열 대분류 카테고리 (예: 고정비, 생활비, 유동비, 공동여가, 진수용돈)
  subCategory: string; // D열 세부 구분 (예: 월세, 식비·마트, 차량·주유)
  description: string; // 내용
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
  monthlyInvestOverride: number | null;
  expectedAnnualReturn: number; // %
  annualSalaryGrowth: number; // %
}

export interface CoupleFinanceData {
  version: number;
  updatedAt: string;
  assetsUpdatedAt?: string;
  coupleNames: {
    eunyoung: string;
    jinsu: string;
  };
  settings?: AppSettings;
  salaries: SalarySource[];
  hub: HubAccount;
  flowItems: FlowItem[];
  annualGoal: AnnualGoal;
  assets: AssetAccount[];
  monthlySavings: MonthlySavingRecord[];
  expenses: ExpenseCategoryItem[];
  ledgerEntries?: LedgerEntry[];
  budgetVarianceNotes?: Record<string, string>; // key: "YYYY-MM::category::subCategory"
  simulation: SimulationSettings;
}

export const DEFAULT_FLOW_NATURES: FlowNatureOption[] = [
  {
    id: "saving_invest",
    label: "저축투자",
    isSaving: true,
    color: "#1D4ED8",
    shadeLevel: 4,
  },
  {
    id: "fixed",
    label: "고정비",
    isSaving: false,
    color: "#475569",
    shadeLevel: 3,
  },
  {
    id: "living",
    label: "생활비",
    isSaving: false,
    color: "#F43F5E",
    shadeLevel: 2,
  },
  {
    id: "allowance",
    label: "일반용돈",
    isSaving: false,
    color: "#0EA5E9",
    shadeLevel: 1,
  },
];

export const DEFAULT_GOOGLE_SHEET_URL =
  "https://docs.google.com/spreadsheets/d/1rLT8mB_EO6Sz7wASn0cHTiq8YGko6uZOXc0syoYrflk/edit?gid=76259233#gid=76259233";

/**
 * 부부 가계부 2단 분류 기본값:
 * B열 카테고리 순서: 고정비 / 생활비 / 유동비 / 공동여가 / 진수용돈
 * D열 구분 + 구분별 월 예산 (만원)
 */
export const DEFAULT_LEDGER_CATEGORIES: LedgerCategoryConfig[] = [
  {
    id: "cat-fixed",
    name: "고정비",
    color: "#1D4ED8",
    subCategories: [
      { id: "sub-rent", name: "월세·관리·공과금", monthlyBudget: 61 },
      { id: "sub-offering", name: "헌금", monthlyBudget: 59 },
      { id: "sub-car", name: "차량·주차", monthlyBudget: 48 },
      { id: "sub-ins-tel", name: "보험·통신", monthlyBudget: 35 },
      { id: "sub-ey-allow", name: "은영용돈·교통", monthlyBudget: 25 },
    ],
  },
  {
    id: "cat-living",
    name: "생활비",
    color: "#F43F5E",
    subCategories: [
      { id: "sub-food", name: "식비·장보기", monthlyBudget: 25 },
      { id: "sub-fuel", name: "주유·교통", monthlyBudget: 18 },
      { id: "sub-goods", name: "생필품·마트", monthlyBudget: 12 },
      { id: "sub-baby", name: "아기·육아", monthlyBudget: 15 },
    ],
  },
  {
    id: "cat-flex",
    name: "유동비",
    color: "#F59E0B",
    subCategories: [
      { id: "sub-event", name: "경조사·가족행사", monthlyBudget: 30 },
      { id: "sub-medical", name: "의료·건강", monthlyBudget: 10 },
      { id: "sub-shopping", name: "의류·미용·쇼핑", monthlyBudget: 10 },
      { id: "sub-proxy", name: "회사·모임대납", monthlyBudget: 0 },
      { id: "sub-etc", name: "기타·예비", monthlyBudget: 5 },
    ],
  },
  {
    id: "cat-leisure",
    name: "공동여가",
    color: "#7C3AED",
    subCategories: [
      { id: "sub-eatout", name: "외식·카페", monthlyBudget: 15 },
      { id: "sub-travel", name: "여행·나들이", monthlyBudget: 10 },
      { id: "sub-culture", name: "문화·구독", monthlyBudget: 5 },
    ],
  },
  {
    id: "cat-jinsu",
    name: "진수용돈",
    color: "#0EA5E9",
    subCategories: [
      { id: "sub-js-meal", name: "점심·커피", monthlyBudget: 10 },
      { id: "sub-js-hobby", name: "개인취미·모임", monthlyBudget: 8 },
      { id: "sub-js-trans", name: "개인교통·기타", monthlyBudget: 5 },
    ],
  },
];

export const DEFAULT_APP_SETTINGS: AppSettings = {
  flowNatures: DEFAULT_FLOW_NATURES,
  ledgerCategories: DEFAULT_LEDGER_CATEGORIES,
  googleSheetUrl: DEFAULT_GOOGLE_SHEET_URL,
};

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
  hex: string;
  pastelFill: string;
  lineHex: string;
  depthLabel: string;
}

export function getFlowNatures(settings?: AppSettings): FlowNatureOption[] {
  if (settings?.flowNatures && settings.flowNatures.length > 0) {
    return settings.flowNatures;
  }
  return DEFAULT_FLOW_NATURES;
}

export function getLedgerCategories(
  settings?: AppSettings
): LedgerCategoryConfig[] {
  if (settings?.ledgerCategories && settings.ledgerCategories.length > 0) {
    return settings.ledgerCategories;
  }
  return DEFAULT_LEDGER_CATEGORIES;
}

export function getNatureOption(
  natureId: string,
  settings?: AppSettings
): FlowNatureOption {
  const list = getFlowNatures(settings);
  const normalized = normalizeNature(natureId);
  const found =
    list.find((n) => n.id === natureId) ||
    list.find((n) => n.id === normalized);
  if (found) return found;
  return {
    id: natureId,
    label: natureId,
    isSaving: false,
    color: "#64748B",
    shadeLevel: 2,
  };
}

export function getNatureLabel(
  natureId: string,
  settings?: AppSettings
): string {
  return getNatureOption(natureId, settings).label;
}

/**
 * 구버전 성격 키가 들어와도 안전하게 매핑 (커스텀 ID는 그대로 유지)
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
      return raw || "living";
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
 * 통장의 세부 항목들을 성격별(동적 커스텀 성격 포함)로 집계
 */
export function computeItemNatureBreakdown(
  item: FlowItem
): Record<string, number> {
  const breakdown: Record<string, number> = {};
  if (Array.isArray(item.subItems) && item.subItems.length > 0) {
    for (const sub of item.subItems) {
      const n = normalizeNature(sub.nature);
      breakdown[n] =
        Math.round(((breakdown[n] || 0) + (Number(sub.amount) || 0)) * 10) / 10;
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
export function getDominantNature(
  item: FlowItem,
  settings?: AppSettings
): AssetNature {
  if (!Array.isArray(item.subItems) || item.subItems.length === 0) {
    return normalizeNature(item.nature);
  }
  const breakdown = computeItemNatureBreakdown(item);
  const orderedIds = getFlowNatures(settings).map((n) => n.id);
  const allKeys = Array.from(
    new Set([...orderedIds, ...Object.keys(breakdown)])
  );
  let best: AssetNature = normalizeNature(item.nature);
  let maxVal = -1;
  for (const n of allKeys) {
    const val = breakdown[n] || 0;
    if (val > maxVal && val > 0) {
      maxVal = val;
      best = n;
    }
  }
  return best;
}

/**
 * 전체 flowItems의 월 저축투자 합계 (settings의 isSaving=true 성격 모두 합산)
 */
export function getTotalMonthlySavingInvest(
  flowItems: FlowItem[],
  settings?: AppSettings
): number {
  const natures = getFlowNatures(settings);
  const savingIds = new Set(
    natures.filter((n) => n.isSaving).map((n) => n.id)
  );
  if (savingIds.size === 0) savingIds.add("saving_invest");

  let total = 0;
  for (const item of flowItems) {
    const b = computeItemNatureBreakdown(item);
    for (const [k, v] of Object.entries(b)) {
      if (savingIds.has(k)) {
        total += v;
      }
    }
  }
  return Math.round(total * 10) / 10;
}

/**
 * 부동산 자산에 연결된 전세 보증금 + 담보대출 부채 합계 (만원)
 */
export function getAssetRealEstateDebt(asset: AssetAccount): number {
  if (asset.category !== "real_estate") return 0;
  const jeonse = Math.max(0, Number(asset.jeonseDeposit) || 0);
  const mortgage = Math.max(0, Number(asset.mortgageDebt) || 0);
  return Math.round((jeonse + mortgage) * 10) / 10;
}

/**
 * 개별 자산 1건의 순자산 기여액 (만원)
 * - 일반 자산: +balance
 * - 부동산: 시세(balance) - 전세보증금 - 담보대출
 * - 부채: -balance
 */
export function getAssetNetValue(asset: AssetAccount): number {
  const bal = Math.max(0, Number(asset.balance) || 0);
  if (asset.category === "debt") return -bal;
  if (asset.category === "real_estate") {
    return Math.round((bal - getAssetRealEstateDebt(asset)) * 10) / 10;
  }
  return bal;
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
): {
  count: number;
  effectiveExpense: number;
  paidTotal: number;
  pendingReimburse: number;
} {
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
 * 구버전 1단 카테고리 가계부 항목을 신규 2단(B열 카테고리 + D열 구분)으로 안전 매핑
 */
function migrateLegacyLedgerCategory(
  entry: Partial<LedgerEntry> & { category?: string; owner?: Owner }
): { category: string; subCategory: string } {
  const cat = (entry.category || "").trim();
  const sub = (entry.subCategory || "").trim();

  // 이미 2단 구조로 subCategory가 존재하면 그대로 유지
  if (sub && cat) {
    return { category: cat, subCategory: sub };
  }

  // 기존 1단 카테고리 이름 -> 신규 2단 매핑
  switch (cat) {
    case "주거·공과금":
      return { category: "고정비", subCategory: "월세·관리·공과금" };
    case "헌금·기부":
      return { category: "고정비", subCategory: "헌금" };
    case "보험·통신":
      return { category: "고정비", subCategory: "보험·통신" };
    case "차량·주유·교통":
      return { category: "고정비", subCategory: "차량·주차" };
    case "식비·외식":
      return { category: "생활비", subCategory: "식비·장보기" };
    case "생활·마트":
      return { category: "생활비", subCategory: "생필품·마트" };
    case "아기·육아":
      return { category: "생활비", subCategory: "아기·육아" };
    case "경조사·선물":
      return { category: "유동비", subCategory: "경조사·가족행사" };
    case "의료·건강":
      return { category: "유동비", subCategory: "의료·건강" };
    case "회사·모임대납":
      return { category: "유동비", subCategory: "회사·모임대납" };
    case "용돈·여가":
      if (entry.owner === "jinsu") {
        return { category: "진수용돈", subCategory: "개인취미·모임" };
      }
      if (entry.owner === "eunyoung") {
        return { category: "고정비", subCategory: "은영용돈·교통" };
      }
      return { category: "공동여가", subCategory: "외식·카페" };
    default:
      if (
        ["고정비", "생활비", "유동비", "공동여가", "진수용돈"].includes(cat)
      ) {
        const found = DEFAULT_LEDGER_CATEGORIES.find((c) => c.name === cat);
        return {
          category: cat,
          subCategory: found?.subCategories[0]?.name || "기타",
        };
      }
      return { category: "유동비", subCategory: cat || "기타·예비" };
  }
}

/**
 * 구버전 저장 데이터를 신규 settings + 2단 가계부 + subItems 구조로 안전하게 변환
 */
export function normalizeFinanceData(
  raw: CoupleFinanceData
): CoupleFinanceData {
  const settings: AppSettings = {
    flowNatures:
      raw.settings?.flowNatures && raw.settings.flowNatures.length > 0
        ? raw.settings.flowNatures
        : DEFAULT_FLOW_NATURES,
    ledgerCategories:
      raw.settings?.ledgerCategories && raw.settings.ledgerCategories.length > 0
        ? raw.settings.ledgerCategories
        : DEFAULT_LEDGER_CATEGORIES,
    googleSheetUrl:
      raw.settings?.googleSheetUrl || DEFAULT_GOOGLE_SHEET_URL,
  };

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
    normalizedItem.nature = getDominantNature(normalizedItem, settings);
    return normalizedItem;
  });

  const ledgerEntries: LedgerEntry[] = Array.isArray(raw.ledgerEntries)
    ? raw.ledgerEntries.map((entry) => {
        const mapped = migrateLegacyLedgerCategory(entry);
        return {
          ...entry,
          category: mapped.category,
          subCategory: mapped.subCategory,
        };
      })
    : [];

  return {
    ...raw,
    version: Math.max(4, raw.version || 4),
    settings,
    flowItems,
    assets: (raw.assets || []).map((a) => ({
      ...a,
      includeInNetWorth: a.includeInNetWorth !== false,
    })),
    ledgerEntries,
    budgetVarianceNotes: raw.budgetVarianceNotes || {},
  };
}

/**
 * 은영(아내): 파스텔 붉은색/로즈 계열
 * 진수(남편): 파스텔 파란색/스카이 계열
 * 공동: 파스텔 퍼플/라벤더 계열
 * shadeLevel 1(연함) -> 2 -> 3 -> 4(진함)
 */
export function getFlowStyle(
  owner: Owner,
  rawNature: AssetNature,
  settings?: AppSettings
): FlowColorStyle {
  const opt = getNatureOption(rawNature, settings);
  const level = opt.shadeLevel;

  if (owner === "eunyoung") {
    switch (level) {
      case 4:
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
          depthLabel: `진함 (${opt.label})`,
        };
      case 3:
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
          depthLabel: `중간 진함 (${opt.label})`,
        };
      case 2:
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
          depthLabel: `중간 연함 (${opt.label})`,
        };
      default:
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
          depthLabel: `연함 (${opt.label})`,
        };
    }
  }

  if (owner === "jinsu") {
    switch (level) {
      case 4:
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
          depthLabel: `진함 (${opt.label})`,
        };
      case 3:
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
          depthLabel: `중간 진함 (${opt.label})`,
        };
      case 2:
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
          depthLabel: `중간 연함 (${opt.label})`,
        };
      default:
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
          depthLabel: `연함 (${opt.label})`,
        };
    }
  }

  // shared (공동)
  switch (level) {
    case 4:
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
        depthLabel: `진함 (${opt.label})`,
      };
    case 3:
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
        depthLabel: `중간 진함 (${opt.label})`,
      };
    case 2:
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
        depthLabel: `중간 연함 (${opt.label})`,
      };
    default:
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
        depthLabel: `연함 (${opt.label})`,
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
