"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileSpreadsheet,
  Loader2,
  Plus,
  Receipt,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  CoupleFinanceData,
  LedgerEntry,
  LedgerEntryType,
  OWNER_LABELS,
  OWNER_SHORT,
  Owner,
  SettlementStatus,
  formatManwon,
  getEffectiveExpense,
  getFlowNatures,
  getLedgerCategories,
  getPendingReimbursement,
  getReimbursePortion,
} from "@/types/finance";
import { DonutChart, DonutSlice } from "./Charts";
import { LOCAL_GEMINI_KEY, SheetImportModal } from "./SheetImportModal";
import { classifyExpenseSmart } from "@/utils/ledgerClassifier";

interface ExpensesTabProps {
  data: CoupleFinanceData;
  onChange: (updater: (prev: CoupleFinanceData) => CoupleFinanceData) => void;
  selectedMonth: number;
  onSelectMonth: (month: number) => void;
  onOpenSettings?: (section: "flow" | "ledger" | "sheet") => void;
}

const SUB_PALETTE = [
  "#2563EB",
  "#E11D48",
  "#7C3AED",
  "#0EA5E9",
  "#F59E0B",
  "#10B981",
  "#EC4899",
  "#6366F1",
  "#14B8A6",
  "#64748B",
];

function getDefaultDateForMonth(year: number, month: number): string {
  const now = new Date();
  const day =
    now.getFullYear() === year && now.getMonth() + 1 === month
      ? now.getDate()
      : 1;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(
    2,
    "0"
  )}`;
}

export function ExpensesTab({
  data,
  onChange,
  selectedMonth,
  onSelectMonth,
  onOpenSettings,
}: ExpensesTabProps) {
  const year = data.annualGoal.targetYear || 2026;
  const allEntries = data.ledgerEntries || [];
  const categories = getLedgerCategories(data.settings);

  const [ownerFilter, setOwnerFilter] = useState<Owner | "all">("all");
  const [typeFilter, setTypeFilter] = useState<
    "all" | "actual" | "reimbursable" | "pending"
  >("all");
  const [budgetFilter, setBudgetFilter] = useState<
    "all" | "over" | "selected_cat"
  >("all");

  // Drill-down category selected on left Donut Chart (defaults to first category e.g. '고정비')
  const [selectedChartCategory, setSelectedChartCategory] = useState<string>(
    () => categories[0]?.name || "고정비"
  );

  // Google Sheet AI Import modal
  const [sheetModalOpen, setSheetModalOpen] = useState(false);
  const [aiClassifyingSingle, setAiClassifyingSingle] = useState(false);

  // Quick Entry Form State (2-tier: B열 category -> D열 subCategory)
  const [entryType, setEntryType] = useState<LedgerEntryType>("actual");
  const [date, setDate] = useState<string>(() =>
    getDefaultDateForMonth(year, selectedMonth)
  );
  const [owner, setOwner] = useState<Owner>("eunyoung");
  const [category, setCategory] = useState<string>(
    () => categories[0]?.name || "고정비"
  );
  const [subCategory, setSubCategory] = useState<string>(
    () => categories[0]?.subCategories[0]?.name || "월세·관리·공과금"
  );
  const [description, setDescription] = useState("");
  const [paidAmount, setPaidAmount] = useState<string>("");
  const [reimburseTarget, setReimburseTarget] = useState<string>("");
  const [counterparty, setCounterparty] = useState("");
  const [settlementStatus, setSettlementStatus] =
    useState<SettlementStatus>("pending");

  const activeFormCatObj =
    categories.find((c) => c.name === category) || categories[0];

  const handleChangeMonth = (nextMonth: number) => {
    const clamped = Math.max(1, Math.min(12, nextMonth));
    onSelectMonth(clamped);
    setDate(getDefaultDateForMonth(year, clamped));
  };

  const monthPrefix = `${year}-${String(selectedMonth).padStart(2, "0")}`;

  // All pending reimbursements across the year
  const allPendingEntries = useMemo(
    () => allEntries.filter((e) => getPendingReimbursement(e) > 0),
    [allEntries]
  );

  const totalPendingAllYear = useMemo(() => {
    const sum = allPendingEntries.reduce(
      (acc, e) => acc + getPendingReimbursement(e),
      0
    );
    return Math.round(sum * 10) / 10;
  }, [allPendingEntries]);

  const monthsWithData = useMemo(() => {
    const set = new Set<number>();
    for (const e of allEntries) {
      if (e.date?.startsWith(`${year}-`)) {
        const m = Number(e.date.slice(5, 7));
        if (m >= 1 && m <= 12) set.add(m);
      }
    }
    return set;
  }, [allEntries, year]);

  const monthEntries = useMemo(() => {
    return allEntries
      .filter((e) => e.date?.startsWith(monthPrefix))
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  }, [allEntries, monthPrefix]);

  const ownerScopedEntries = useMemo(() => {
    if (ownerFilter === "all") return monthEntries;
    return monthEntries.filter((e) => e.owner === ownerFilter);
  }, [monthEntries, ownerFilter]);

  const monthStats = useMemo(() => {
    let effectiveTotal = 0;
    let paidTotal = 0;
    let reimbursedTotal = 0;
    const byOwnerEffective: Record<Owner, number> = {
      eunyoung: 0,
      jinsu: 0,
      shared: 0,
    };

    for (const e of monthEntries) {
      const eff = getEffectiveExpense(e);
      const paid = Math.max(0, Number(e.paidAmount) || 0);
      const reimb = getReimbursePortion(e);
      effectiveTotal += eff;
      paidTotal += paid;
      reimbursedTotal += reimb;
      byOwnerEffective[e.owner] += eff;
    }

    return {
      effectiveTotal: Math.round(effectiveTotal * 10) / 10,
      paidTotal: Math.round(paidTotal * 10) / 10,
      reimbursedTotal: Math.round(reimbursedTotal * 10) / 10,
      byOwnerEffective: {
        eunyoung: Math.round(byOwnerEffective.eunyoung * 10) / 10,
        jinsu: Math.round(byOwnerEffective.jinsu * 10) / 10,
        shared: Math.round(byOwnerEffective.shared * 10) / 10,
      },
    };
  }, [monthEntries]);

  // LEFT DONUT: 카테고리별 지출 비중 — 설정된 순서 (고정비 / 생활비 / 유동비 / 공동여가 / 진수용돈) 그대로 유지!
  const categorySlices: DonutSlice[] = useMemo(() => {
    const totalsByCat = new Map<string, number>();
    for (const e of ownerScopedEntries) {
      const eff = getEffectiveExpense(e);
      if (eff <= 0) continue;
      totalsByCat.set(
        e.category,
        Math.round(((totalsByCat.get(e.category) || 0) + eff) * 10) / 10
      );
    }

    const orderedSlices: DonutSlice[] = [];
    const seen = new Set<string>();

    // 1. 설정에 정의된 순서대로 (고정비 -> 생활비 -> 유동비 -> 공동여가 -> 진수용돈)
    for (const cat of categories) {
      seen.add(cat.name);
      const val = totalsByCat.get(cat.name) || 0;
      if (val > 0) {
        orderedSlices.push({
          id: cat.name,
          label: cat.name,
          value: val,
          color: cat.color,
          subLabel: `${cat.subCategories.length}개 세부 구분`,
        });
      }
    }

    // 2. 혹시 설정 외 카테고리명이 존재할 경우 뒤에 추가
    for (const [catName, val] of totalsByCat.entries()) {
      if (!seen.has(catName) && val > 0) {
        orderedSlices.push({
          id: catName,
          label: catName,
          value: val,
          color: "#64748B",
        });
      }
    }

    return orderedSlices;
  }, [ownerScopedEntries, categories]);

  const effectiveSelectedCategory = useMemo(() => {
    if (categorySlices.some((s) => s.id === selectedChartCategory)) {
      return selectedChartCategory;
    }
    return categorySlices[0]?.id || categories[0]?.name || "고정비";
  }, [categorySlices, selectedChartCategory, categories]);

  // RIGHT DONUT: 왼쪽에서 선택한 카테고리 내부의 '구분(D열)'별 상세 지출 비중!
  const subCategorySlices: DonutSlice[] = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of ownerScopedEntries) {
      if (e.category !== effectiveSelectedCategory) continue;
      const eff = getEffectiveExpense(e);
      if (eff <= 0) continue;
      const subName = e.subCategory || "기타";
      map.set(subName, Math.round(((map.get(subName) || 0) + eff) * 10) / 10);
    }

    const catObj = categories.find((c) => c.name === effectiveSelectedCategory);
    const budgetBySub = new Map(
      (catObj?.subCategories || []).map((s) => [s.name, s.monthlyBudget])
    );

    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([subName, value], idx) => {
        const bud = budgetBySub.get(subName);
        return {
          id: subName,
          label: subName,
          value,
          color: SUB_PALETTE[idx % SUB_PALETTE.length],
          subLabel:
            bud !== undefined && bud > 0
              ? `예산 ${formatManwon(bud)}${
                  value > bud
                    ? ` (+${formatManwon(value - bud)} 초과)`
                    : ""
                }`
              : undefined,
        };
      });
  }, [ownerScopedEntries, effectiveSelectedCategory, categories]);

  // BUDGET VARIANCE DATA (구분별 월 예산 vs 실지출 & 초과 특이사항 분석!)
  interface BudgetRow {
    key: string;
    categoryName: string;
    categoryColor: string;
    catId?: string;
    subId?: string;
    subCategoryName: string;
    budget: number;
    actual: number;
    overAmount: number;
    isOver: boolean;
    ratioPct: number;
    topEntries: LedgerEntry[];
    noteKey: string;
    varianceNote: string;
  }

  const budgetRows: BudgetRow[] = useMemo(() => {
    const entriesByPair = new Map<string, LedgerEntry[]>();
    const actualByPair = new Map<string, number>();

    for (const e of monthEntries) {
      const eff = getEffectiveExpense(e);
      if (eff <= 0) continue;
      const key = `${e.category}::${e.subCategory || "기타"}`;
      actualByPair.set(
        key,
        Math.round(((actualByPair.get(key) || 0) + eff) * 10) / 10
      );
      const arr = entriesByPair.get(key) || [];
      arr.push(e);
      entriesByPair.set(key, arr);
    }

    const rows: BudgetRow[] = [];
    const seenKeys = new Set<string>();
    const notesMap = data.budgetVarianceNotes || {};

    for (const cat of categories) {
      for (const sub of cat.subCategories) {
        const key = `${cat.name}::${sub.name}`;
        seenKeys.add(key);
        const actual = actualByPair.get(key) || 0;
        const budget = Math.max(0, Number(sub.monthlyBudget) || 0);
        if (budget === 0 && actual === 0) continue;

        const overAmount =
          budget > 0 && actual > budget
            ? Math.round((actual - budget) * 10) / 10
            : 0;
        const isOver = overAmount > 0;
        const ratioPct =
          budget > 0 ? (actual / budget) * 100 : actual > 0 ? 100 : 0;
        const noteKey = `${monthPrefix}::${key}`;
        const matchedEntries = (entriesByPair.get(key) || []).sort(
          (a, b) => getEffectiveExpense(b) - getEffectiveExpense(a)
        );

        rows.push({
          key,
          categoryName: cat.name,
          categoryColor: cat.color,
          catId: cat.id,
          subId: sub.id,
          subCategoryName: sub.name,
          budget,
          actual,
          overAmount,
          isOver,
          ratioPct,
          topEntries: matchedEntries.slice(0, 3),
          noteKey,
          varianceNote: notesMap[noteKey] || "",
        });
      }
    }

    // 설정 외 구분에 지출이 있는 경우도 포함
    for (const [key, actual] of actualByPair.entries()) {
      if (seenKeys.has(key)) continue;
      const [categoryName, subCategoryName] = key.split("::");
      const noteKey = `${monthPrefix}::${key}`;
      const matchedEntries = (entriesByPair.get(key) || []).sort(
        (a, b) => getEffectiveExpense(b) - getEffectiveExpense(a)
      );
      rows.push({
        key,
        categoryName,
        categoryColor: "#64748B",
        subCategoryName,
        budget: 0,
        actual,
        overAmount: 0,
        isOver: false,
        ratioPct: 100,
        topEntries: matchedEntries.slice(0, 3),
        noteKey,
        varianceNote: (data.budgetVarianceNotes || {})[noteKey] || "",
      });
    }

    // 초과 항목을 최상단으로 강조 정렬, 그다음 초과금액 큰 순 -> 사용률 높은 순
    return rows.sort((a, b) => {
      if (a.isOver !== b.isOver) return a.isOver ? -1 : 1;
      if (a.overAmount !== b.overAmount) return b.overAmount - a.overAmount;
      return b.ratioPct - a.ratioPct;
    });
  }, [monthEntries, categories, data.budgetVarianceNotes, monthPrefix]);

  const budgetSummary = useMemo(() => {
    const totalBudget = budgetRows.reduce((s, r) => s + r.budget, 0);
    const overRows = budgetRows.filter((r) => r.isOver);
    const totalOver = overRows.reduce((s, r) => s + r.overAmount, 0);
    return {
      totalBudget: Math.round(totalBudget * 10) / 10,
      overCount: overRows.length,
      totalOver: Math.round(totalOver * 10) / 10,
    };
  }, [budgetRows]);

  const visibleBudgetRows = useMemo(() => {
    if (budgetFilter === "over") return budgetRows.filter((r) => r.isOver);
    if (budgetFilter === "selected_cat") {
      return budgetRows.filter(
        (r) => r.categoryName === effectiveSelectedCategory
      );
    }
    return budgetRows;
  }, [budgetRows, budgetFilter, effectiveSelectedCategory]);

  // Filtered itemized list
  const visibleEntries = useMemo(() => {
    return ownerScopedEntries.filter((e) => {
      if (typeFilter === "actual" && e.entryType !== "actual") return false;
      if (typeFilter === "reimbursable" && e.entryType !== "reimbursable")
        return false;
      if (typeFilter === "pending" && getPendingReimbursement(e) <= 0)
        return false;
      return true;
    });
  }, [ownerScopedEntries, typeFilter]);

  // Form preview math
  const formPaidNum = Math.max(0, Number(paidAmount) || 0);
  const formReimbNum =
    entryType === "reimbursable"
      ? Math.min(
          formPaidNum,
          Math.max(
            0,
            reimburseTarget === "" ? formPaidNum : Number(reimburseTarget) || 0
          )
        )
      : 0;
  const formEffectivePreview =
    Math.round(Math.max(0, formPaidNum - formReimbNum) * 100) / 100;

  const handleAddEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim() || formPaidNum <= 0) return;

    const entryDate = date || getDefaultDateForMonth(year, selectedMonth);
    const newEntry: LedgerEntry = {
      id: `led-${Date.now()}`,
      date: entryDate,
      owner,
      category,
      subCategory: subCategory || activeFormCatObj?.subCategories[0]?.name || "기타",
      description: description.trim(),
      paidAmount: Math.round(formPaidNum * 100) / 100,
      entryType,
      isFixed: category === "고정비",
      ...(entryType === "reimbursable"
        ? {
            reimburseTarget: Math.round(formReimbNum * 100) / 100,
            settlementStatus,
            counterparty: counterparty.trim() || "정산 대상",
          }
        : {}),
    };

    onChange((prev) => ({
      ...prev,
      ledgerEntries: [newEntry, ...(prev.ledgerEntries || [])],
    }));

    const entryMonth = Number(entryDate.slice(5, 7));
    if (entryMonth >= 1 && entryMonth <= 12 && entryMonth !== selectedMonth) {
      onSelectMonth(entryMonth);
    }

    setDescription("");
    setPaidAmount("");
    setReimburseTarget("");
    setCounterparty("");
  };

  const handleImportFromSheet = (
    imported: LedgerEntry[],
    sheetUrlToSave?: string
  ) => {
    // 기존 설정된 카테고리/구분은 절대 변경·추가하지 않고 분류된 내역만 반영
    onChange((prev) => ({
      ...prev,
      ...(sheetUrlToSave
        ? {
            settings: {
              flowNatures: getFlowNatures(prev.settings),
              ledgerCategories: getLedgerCategories(prev.settings),
              googleSheetUrl: sheetUrlToSave,
            },
          }
        : {}),
      ledgerEntries: [...imported, ...(prev.ledgerEntries || [])],
    }));
  };

  // 수기 입력 시 '✨ AI 자동분류' 버튼: 기존 카테고리·구분 안에서 자동 선택
  const handleAutoClassifySingle = async () => {
    const desc = description.trim();
    if (!desc) return;
    setAiClassifyingSingle(true);
    try {
      let geminiApiKey = "";
      try {
        geminiApiKey = localStorage.getItem(LOCAL_GEMINI_KEY) || "";
      } catch {
        // ignore
      }

      const res = await fetch("/api/sheets-import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          singleDescription: desc,
          singleAmount: Number(paidAmount) || 1,
          categories,
          geminiApiKey: geminiApiKey || undefined,
          defaultYear: year,
          defaultMonth: selectedMonth,
        }),
      });

      if (res.ok) {
        const json = await res.json();
        const sug = json?.suggestion;
        if (sug?.category && sug?.subCategory) {
          setCategory(sug.category);
          setSubCategory(sug.subCategory);
          if (sug.owner) setOwner(sug.owner);
          if (sug.entryType === "reimbursable") {
            setEntryType("reimbursable");
            if (sug.counterparty) setCounterparty(sug.counterparty);
          }
          return;
        }
      }

      // 네트워크 실패 시 즉시 로컬 규칙 엔진으로 폴백
      const localRule = classifyExpenseSmart(
        { description: desc, paidAmount: Number(paidAmount) || 1 },
        categories
      );
      setCategory(localRule.category);
      setSubCategory(localRule.subCategory);
      setOwner(localRule.owner);
    } catch {
      const localRule = classifyExpenseSmart(
        { description: desc, paidAmount: Number(paidAmount) || 1 },
        categories
      );
      setCategory(localRule.category);
      setSubCategory(localRule.subCategory);
      setOwner(localRule.owner);
    } finally {
      setAiClassifyingSingle(false);
    }
  };

  // 해당 월 상세 내역 전체 삭제
  const handleDeleteAllMonthEntries = () => {
    if (monthEntries.length === 0) return;
    if (
      !confirm(
        `${year}년 ${selectedMonth}월 상세 내역 ${monthEntries.length}건을 모두 삭제하시겠습니까?\n(삭제 후 상단 [저장]을 눌러야 영구 반영됩니다.)`
      )
    ) {
      return;
    }
    onChange((prev) => ({
      ...prev,
      ledgerEntries: (prev.ledgerEntries || []).filter(
        (e) => !e.date?.startsWith(monthPrefix)
      ),
    }));
  };

  const updateVarianceNote = (noteKey: string, text: string) => {
    onChange((prev) => ({
      ...prev,
      budgetVarianceNotes: {
        ...(prev.budgetVarianceNotes || {}),
        [noteKey]: text,
      },
    }));
  };

  const updateSubBudgetInline = (
    catId: string,
    subId: string,
    nextBudget: number
  ) => {
    onChange((prev) => {
      const nextCats = getLedgerCategories(prev.settings).map((c) =>
        c.id === catId
          ? {
              ...c,
              subCategories: c.subCategories.map((s) =>
                s.id === subId
                  ? { ...s, monthlyBudget: Math.max(0, nextBudget) }
                  : s
              ),
            }
          : c
      );
      return {
        ...prev,
        settings: {
          flowNatures: getFlowNatures(prev.settings),
          ledgerCategories: nextCats,
          googleSheetUrl: prev.settings?.googleSheetUrl || "",
        },
      };
    });
  };

  const toggleSettlement = (id: string) => {
    onChange((prev) => ({
      ...prev,
      ledgerEntries: (prev.ledgerEntries || []).map((e) =>
        e.id === id
          ? {
              ...e,
              settlementStatus:
                e.settlementStatus === "settled" ? "pending" : "settled",
            }
          : e
      ),
    }));
  };

  const deleteEntry = (id: string) => {
    onChange((prev) => ({
      ...prev,
      ledgerEntries: (prev.ledgerEntries || []).filter((e) => e.id !== id),
    }));
  };

  return (
    <div className="space-y-6">
      {/* 1. Month Navigation & Owner Filter */}
      <section className="toss-card p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleChangeMonth(selectedMonth - 1)}
              disabled={selectedMonth <= 1}
              className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700"
              aria-label="이전 달"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h2 className="text-base sm:text-lg font-black text-slate-900 tabular-nums min-w-[110px] text-center">
              {year}년 {selectedMonth}월
            </h2>
            <button
              type="button"
              onClick={() => handleChangeMonth(selectedMonth + 1)}
              disabled={selectedMonth >= 12}
              className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700"
              aria-label="다음 달"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: "all", label: "부부 전체" },
                { id: "eunyoung", label: "은영" },
                { id: "jinsu", label: "진수" },
                { id: "shared", label: "공동" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setOwnerFilter(f.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  ownerFilter === f.id
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => {
            const active = m === selectedMonth;
            const hasEntries = monthsWithData.has(m);
            return (
              <button
                key={m}
                type="button"
                onClick={() => handleChangeMonth(m)}
                className={`relative px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition flex-shrink-0 ${
                  active
                    ? "bg-blue-600 text-white shadow-xs"
                    : "bg-slate-50 text-slate-600 hover:bg-slate-100"
                }`}
              >
                {m}월
                {hasEntries && (
                  <span
                    className={`ml-1 inline-block w-1.5 h-1.5 rounded-full align-middle ${
                      active ? "bg-emerald-300" : "bg-emerald-500"
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Dark Hero Banner + 구글시트 AI 불러오기 & 카테고리·예산 설정 버튼 */}
      <section className="dark-hero-card rounded-3xl p-5 sm:p-7 text-white">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 text-rose-200 text-xs font-semibold mb-2">
              <Receipt className="w-3.5 h-3.5" />
              {year}년 {selectedMonth}월 부부 통합 가계부 (대납·정산 자동 분리)
            </span>
            <p className="text-xs font-semibold text-slate-300">
              우리 가정 실지출 (대납 정산분 제외)
            </p>
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight tabular-nums mt-0.5">
              {formatManwon(monthStats.effectiveTotal)}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-1.5 tabular-nums">
              카드·현금 총 결제액{" "}
              <strong className="text-white">
                {formatManwon(monthStats.paidTotal)}
              </strong>
              {monthStats.reimbursedTotal > 0 && (
                <span className="text-amber-300 font-bold ml-2">
                  (대납·정산 제외 -{formatManwon(monthStats.reimbursedTotal)})
                </span>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSheetModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white text-xs sm:text-sm font-extrabold shadow-md transition"
            >
              <FileSpreadsheet className="w-4 h-4" />
              구글시트 AI 불러오기
            </button>
            {onOpenSettings && (
              <button
                type="button"
                onClick={() => onOpenSettings("ledger")}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-bold transition"
              >
                <SlidersHorizontal className="w-4 h-4" />
                카테고리·예산 설정
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-5 tabular-nums">
          <div className="rounded-2xl bg-white/10 px-3.5 py-2.5 border border-white/10">
            <p className="text-[11px] text-rose-200 font-semibold">
              은영 실지출
            </p>
            <p className="text-base font-extrabold text-white mt-0.5">
              {formatManwon(monthStats.byOwnerEffective.eunyoung)}
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 px-3.5 py-2.5 border border-white/10">
            <p className="text-[11px] text-sky-200 font-semibold">
              진수 실지출
            </p>
            <p className="text-base font-extrabold text-white mt-0.5">
              {formatManwon(monthStats.byOwnerEffective.jinsu)}
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 px-3.5 py-2.5 border border-white/10">
            <p className="text-[11px] text-violet-200 font-semibold">
              공동 실지출
            </p>
            <p className="text-base font-extrabold text-white mt-0.5">
              {formatManwon(monthStats.byOwnerEffective.shared)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setTypeFilter("pending")}
            className="text-left rounded-2xl bg-amber-400/15 hover:bg-amber-400/25 px-3.5 py-2.5 border border-amber-300/30 transition"
          >
            <p className="text-[11px] text-amber-200 font-semibold flex items-center gap-1">
              <Clock className="w-3 h-3" /> 미정산 대기
            </p>
            <p className="text-base font-extrabold text-amber-300 mt-0.5">
              {formatManwon(totalPendingAllYear)}
            </p>
          </button>
        </div>
      </section>

      {/* 3. DRILL-DOWN DONUT CHARTS: 좌(고정비/생활비/유동비/공동여가/진수용돈) -> 클릭 -> 우(해당 카테고리 내 구분별 지출) */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <DonutChart
          title={`${selectedMonth}월 카테고리별 지출 비중`}
          subtitle={
            ownerFilter === "all"
              ? "고정비 · 생활비 · 유동비 · 공동여가 · 진수용돈 순 (클릭 시 우측 상세)"
              : `${OWNER_LABELS[ownerFilter]} 기준 — 항목을 클릭해 우측 구분별 상세 보기`
          }
          slices={categorySlices}
          centerLabel="월 실지출"
          selectedId={effectiveSelectedCategory}
          onSelectSlice={(catName) => setSelectedChartCategory(catName)}
        />

        <DonutChart
          title={`[${effectiveSelectedCategory}] 구분별 상세 지출`}
          subtitle="좌측에서 클릭한 카테고리의 세부 구분별 지출 비율입니다"
          slices={subCategorySlices}
          centerLabel={effectiveSelectedCategory}
          headerRight={
            <div className="flex flex-wrap items-center gap-1">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedChartCategory(cat.name)}
                  className={`px-2 py-1 rounded-lg text-[10px] font-extrabold transition ${
                    effectiveSelectedCategory === cat.name
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          }
        />
      </section>

      {/* 4. 구분별 월 예산 대비 실지출 & 초과 특이사항 분석 그래프 */}
      <section className="toss-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                {selectedMonth}월 구분별 예산 대비 실지출 &amp; 초과 분석
              </h3>
              {budgetSummary.overCount > 0 ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 text-xs font-extrabold">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {budgetSummary.overCount}개 구분 예산 초과 (+
                  {formatManwon(budgetSummary.totalOver)})
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 text-xs font-extrabold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  모든 구분 예산 내 관리 중!
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-1 tabular-nums">
              월 설정 예산 합계{" "}
              <strong className="text-slate-700">
                {formatManwon(budgetSummary.totalBudget)}
              </strong>{" "}
              vs 실지출{" "}
              <strong className="text-slate-900">
                {formatManwon(monthStats.effectiveTotal)}
              </strong>{" "}
              · 초과 항목은 빨간 카드로 상단에 강조되며 주요 지출 내역과
              특이사항 메모를 기록할 수 있습니다.
            </p>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: "all", label: "전체 구분" },
                { id: "over", label: `초과만 (${budgetSummary.overCount})` },
                {
                  id: "selected_cat",
                  label: `${effectiveSelectedCategory}만`,
                },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setBudgetFilter(f.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  budgetFilter === f.id
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {visibleBudgetRows.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            표시할 예산·지출 구분이 없습니다.
          </div>
        ) : (
          <div className="space-y-3">
            {visibleBudgetRows.map((row) => {
              // Progress bar scale: 0% ~ 140% range so the 100% budget marker sits at ~71.4% width
              const maxScalePct = Math.max(140, row.ratioPct + 10);
              const budgetLineLeft = (100 / maxScalePct) * 100;
              const actualWidth = Math.min(
                100,
                (row.ratioPct / maxScalePct) * 100
              );

              return (
                <div
                  key={row.key}
                  className={`rounded-2xl border p-4 space-y-2.5 transition ${
                    row.isOver
                      ? "bg-rose-50/85 border-rose-300 ring-1 ring-rose-200"
                      : "bg-slate-50/70 border-slate-200/70"
                  }`}
                >
                  {/* Top Row: Category + SubCategory + Over Badge + Inline Budget */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span
                        className="px-2 py-0.5 rounded-md text-[10px] font-extrabold text-white"
                        style={{ backgroundColor: row.categoryColor }}
                      >
                        {row.categoryName}
                      </span>
                      <span className="text-sm font-extrabold text-slate-900">
                        {row.subCategoryName}
                      </span>
                      {row.isOver ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-600 text-white text-[11px] font-extrabold tabular-nums">
                          <AlertTriangle className="w-3 h-3" />+
                          {formatManwon(row.overAmount)} 초과 (
                          {row.ratioPct.toFixed(0)}%)
                        </span>
                      ) : row.budget > 0 ? (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[11px] font-bold tabular-nums">
                          잔여 {formatManwon(row.budget - row.actual)} (
                          {row.ratioPct.toFixed(0)}%)
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-600 text-[11px] font-bold">
                          예산 미설정
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 text-xs tabular-nums">
                      <span className="font-black text-slate-900 text-sm">
                        실지출 {formatManwon(row.actual)}
                      </span>
                      <span className="text-slate-300">/</span>
                      <label className="inline-flex items-center gap-1 text-slate-500 font-semibold">
                        예산
                        {row.catId && row.subId ? (
                          <input
                            type="number"
                            min="0"
                            step="1"
                            value={row.budget}
                            onChange={(e) =>
                              updateSubBudgetInline(
                                row.catId!,
                                row.subId!,
                                Number(e.target.value)
                              )
                            }
                            aria-label={`${row.subCategoryName} 월 예산`}
                            className="w-14 text-right rounded-lg border border-slate-200 bg-white px-1.5 py-0.5 text-xs font-extrabold text-slate-800"
                          />
                        ) : (
                          <span>{row.budget}</span>
                        )}
                        만
                      </label>
                    </div>
                  </div>

                  {/* Visual Bar with 100% Budget Reference Line */}
                  {row.budget > 0 && (
                    <div className="relative h-3.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          row.isOver ? "bg-rose-500" : "bg-blue-600"
                        }`}
                        style={{ width: `${actualWidth}%` }}
                      />
                      {/* 100% Budget vertical marker */}
                      <div
                        className="absolute top-0 bottom-0 w-0.5 bg-slate-900/70"
                        style={{ left: `${budgetLineLeft}%` }}
                        title={`월 예산 100% (${formatManwon(row.budget)})`}
                      />
                    </div>
                  )}

                  {/* Over-budget Automatic Drivers + Special Reason Note */}
                  {(row.isOver || row.varianceNote) && (
                    <div className="rounded-xl bg-white/90 border border-rose-200/80 p-3 space-y-2 text-xs">
                      {row.topEntries.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 text-slate-700">
                          <span className="inline-flex items-center gap-1 font-extrabold text-rose-700">
                            <Sparkles className="w-3.5 h-3.5" />
                            주요 지출 내역:
                          </span>
                          {row.topEntries.map((te) => (
                            <span
                              key={te.id}
                              className="px-2 py-0.5 rounded-lg bg-rose-50 border border-rose-100 text-[11px] font-bold text-slate-800 tabular-nums"
                            >
                              {te.description} (
                              {formatManwon(getEffectiveExpense(te))})
                              {te.memo ? ` · ${te.memo}` : ""}
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-extrabold text-slate-500 whitespace-nowrap">
                          초과 특이사항:
                        </span>
                        <input
                          type="text"
                          value={row.varianceNote}
                          onChange={(e) =>
                            updateVarianceNote(row.noteKey, e.target.value)
                          }
                          placeholder="예: 연말 손님맞이 장보기 / 가족 기념일 외식 등으로 예산 초과"
                          className="flex-1 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-300"
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 5. 빠른 건별 입력 폼 (2단: 카테고리 B열 -> 구분 D열) */}
      <section className="toss-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">
              간편 건별 지출 · 대납정산 입력
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              금액은 <strong>만원 단위</strong>로 입력하세요. (예: 45,000원 →{" "}
              <code className="font-mono text-slate-700">4.5</code>)
            </p>
          </div>

          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setEntryType("actual")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition ${
                entryType === "actual"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              일반 실지출
            </button>
            <button
              type="button"
              onClick={() => {
                setEntryType("reimbursable");
                if (paidAmount && !reimburseTarget) {
                  setReimburseTarget(paidAmount);
                }
              }}
              className={`inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition ${
                entryType === "reimbursable"
                  ? "bg-amber-500 text-white shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              대신 결제 (대납·정산)
            </button>
          </div>
        </div>

        <form onSubmit={handleAddEntry} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3 items-end">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                날짜
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs sm:text-sm font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                결제자
              </label>
              <div className="grid grid-cols-3 gap-1">
                {(["eunyoung", "jinsu", "shared"] as Owner[]).map((o) => {
                  const active = owner === o;
                  const activeCls =
                    o === "eunyoung"
                      ? "bg-rose-600 text-white"
                      : o === "jinsu"
                      ? "bg-blue-600 text-white"
                      : "bg-violet-600 text-white";
                  return (
                    <button
                      key={o}
                      type="button"
                      onClick={() => setOwner(o)}
                      className={`py-2 rounded-xl text-xs font-bold transition ${
                        active
                          ? activeCls
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {OWNER_SHORT[o]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                카테고리
              </label>
              <select
                value={category}
                onChange={(e) => {
                  const nextCatName = e.target.value;
                  setCategory(nextCatName);
                  const found = categories.find((c) => c.name === nextCatName);
                  setSubCategory(found?.subCategories[0]?.name || "기타");
                }}
                className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-sm font-bold"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                구분
              </label>
              <select
                value={subCategory}
                onChange={(e) => setSubCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm font-bold"
              >
                {(activeFormCatObj?.subCategories || []).map((s) => (
                  <option key={s.id} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-slate-600">
                  내용 *
                </label>
                <button
                  type="button"
                  onClick={handleAutoClassifySingle}
                  disabled={!description.trim() || aiClassifyingSingle}
                  className="inline-flex items-center gap-1 text-[11px] font-extrabold text-indigo-600 hover:text-indigo-700 disabled:opacity-40"
                  title="입력한 내용을 보고 기존 카테고리·구분 중 가장 알맞은 항목을 자동 선택합니다"
                >
                  {aiClassifyingSingle ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Sparkles className="w-3 h-3" />
                  )}
                  AI 자동분류
                </button>
              </div>
              <input
                type="text"
                lang="ko"
                inputMode="text"
                required
                placeholder={
                  entryType === "reimbursable"
                    ? "예: 가족 저녁 대납 / 회사 출장 KTX"
                    : "예: GS칼텍스 주유 / 이마트 장보기"
                }
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                금액 (만원) *
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                required
                placeholder="예: 4.5"
                value={paidAmount}
                onChange={(e) => {
                  setPaidAmount(e.target.value);
                  if (entryType === "reimbursable" && reimburseTarget === "") {
                    setReimburseTarget(e.target.value);
                  }
                }}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-extrabold tabular-nums"
              />
            </div>
          </div>

          {entryType === "reimbursable" && (
            <div className="rounded-2xl bg-amber-50/90 border border-amber-200 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-amber-900 inline-flex items-center gap-1.5">
                  <ArrowLeftRight className="w-4 h-4 text-amber-600" />
                  대신 결제 · 정산 금액 설정 (통계에서 정산액 자동 차감)
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setReimburseTarget(paidAmount)}
                    className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 text-[11px] font-bold text-amber-800 hover:bg-amber-100"
                  >
                    전액 정산 (우리 0원)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setReimburseTarget(
                        formPaidNum > 0
                          ? String(Math.round((formPaidNum / 2) * 100) / 100)
                          : ""
                      )
                    }
                    className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 text-[11px] font-bold text-amber-800 hover:bg-amber-100"
                  >
                    반반 정산 (50%)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-amber-900 mb-1">
                    정산받을(받은) 금액 (만원)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="비워두면 전액 정산"
                    value={reimburseTarget}
                    onChange={(e) => setReimburseTarget(e.target.value)}
                    className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-sm font-extrabold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-amber-900 mb-1">
                    정산 대상 (누구에게)
                  </label>
                  <input
                    type="text"
                    placeholder="예: 회사, 형제, 모임총무"
                    value={counterparty}
                    onChange={(e) => setCounterparty(e.target.value)}
                    className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-amber-900 mb-1">
                    정산 상태
                  </label>
                  <select
                    value={settlementStatus}
                    onChange={(e) =>
                      setSettlementStatus(e.target.value as SettlementStatus)
                    }
                    className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-sm font-bold text-amber-900"
                  >
                    <option value="pending">정산 대기 (아직 못 받음)</option>
                    <option value="settled">정산 완료 (입금 받음)</option>
                  </select>
                </div>
              </div>

              {formPaidNum > 0 && (
                <div className="text-xs font-bold text-amber-900 bg-white/80 rounded-xl px-3 py-2 flex flex-wrap items-center gap-2 tabular-nums">
                  <span>결제 {formatManwon(formPaidNum)}</span>
                  <span>−</span>
                  <span className="text-amber-700">
                    정산 제외 {formatManwon(formReimbNum)}
                  </span>
                  <span>=</span>
                  <span className="text-blue-700 font-black">
                    우리 실지출 반영: {formatManwon(formEffectivePreview)}
                  </span>
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              className={`inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-white text-sm font-extrabold shadow-sm transition ${
                entryType === "reimbursable"
                  ? "bg-amber-600 hover:bg-amber-700"
                  : "bg-blue-600 hover:bg-blue-700"
              }`}
            >
              <Plus className="w-4 h-4" />
              {entryType === "reimbursable"
                ? "대납·정산 내역 등록"
                : "지출 내역 추가"}
            </button>
          </div>
        </form>
      </section>

      {/* 6. 미정산 대기금 알림 박스 */}
      {allPendingEntries.length > 0 && (
        <section className="rounded-2xl bg-amber-50 border border-amber-200 p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0" />
            <div>
              <h3 className="text-sm font-extrabold text-amber-950">
                아직 못 받은 미정산 대기금 ({allPendingEntries.length}건 · 총{" "}
                {formatManwon(totalPendingAllYear)})
              </h3>
              <p className="text-xs text-amber-800">
                입금받으면 우측의 <strong>정산 완료</strong> 버튼을 눌러
                처리하세요. (실지출 통계에서는 이미 제외되어 있습니다.)
              </p>
            </div>
          </div>

          <div className="space-y-2">
            {allPendingEntries.map((entry) => {
              const pendingAmt = getPendingReimbursement(entry);
              const effAmt = getEffectiveExpense(entry);
              return (
                <div
                  key={entry.id}
                  className="rounded-xl bg-white border border-amber-200/80 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-slate-400 tabular-nums">
                        {entry.date}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded font-bold text-[10px] ${
                          entry.owner === "eunyoung"
                            ? "bg-rose-100 text-rose-700"
                            : entry.owner === "jinsu"
                            ? "bg-blue-100 text-blue-700"
                            : "bg-violet-100 text-violet-700"
                        }`}
                      >
                        {OWNER_SHORT[entry.owner]}
                      </span>
                      {entry.counterparty && (
                        <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[10px]">
                          대상: {entry.counterparty}
                        </span>
                      )}
                      <span className="font-extrabold text-slate-900">
                        {entry.description}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                      결제 {formatManwon(entry.paidAmount)} · 받을 돈{" "}
                      <strong className="text-amber-700">
                        {formatManwon(pendingAmt)}
                      </strong>{" "}
                      · 우리 부담 {formatManwon(effAmt)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleSettlement(entry.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition flex-shrink-0"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> 정산 완료 처리
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 7. 월별 건별 가계부 내역 리스트 (카테고리 B열 + 구분 D열 배지 표시) */}
      <section className="toss-card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">
              {selectedMonth}월 상세 내역 ({visibleEntries.length}건)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              설정된 카테고리 &gt; 구분 기준으로 자동 집계됩니다.
            </p>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: "all", label: "전체" },
                { id: "actual", label: "실지출만" },
                { id: "reimbursable", label: "대납·정산만" },
                { id: "pending", label: "미정산만" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTypeFilter(t.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  typeFilter === t.id
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {t.label}
              </button>
            ))}

            {monthEntries.length > 0 && (
              <button
                type="button"
                onClick={handleDeleteAllMonthEntries}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-extrabold transition ml-1"
                title={`${selectedMonth}월 상세 내역 전체 삭제`}
              >
                <Trash2 className="w-3.5 h-3.5" />
                {selectedMonth}월 전체 삭제
              </button>
            )}
          </div>
        </div>

        {visibleEntries.length === 0 ? (
          <div className="py-12 px-4 text-center text-sm text-slate-400">
            {selectedMonth}월에 해당하는 가계부 내역이 없습니다. 위 입력
            폼이나 [구글시트 AI 불러오기]로 내역을 추가해 보세요!
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {visibleEntries.map((entry) => {
              const eff = getEffectiveExpense(entry);
              const reimb = getReimbursePortion(entry);
              const isReimb = entry.entryType === "reimbursable";
              const isSettled = entry.settlementStatus === "settled";
              const catObj = categories.find((c) => c.name === entry.category);
              const ownerBadge =
                entry.owner === "eunyoung"
                  ? "bg-rose-100 text-rose-700"
                  : entry.owner === "jinsu"
                  ? "bg-blue-100 text-blue-700"
                  : "bg-violet-100 text-violet-700";

              return (
                <div
                  key={entry.id}
                  className={`px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition ${
                    isReimb ? "bg-amber-50/35" : "hover:bg-slate-50/70"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                      <span className="text-xs font-bold text-slate-400 tabular-nums">
                        {entry.date}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${ownerBadge}`}
                      >
                        {OWNER_SHORT[entry.owner]}
                      </span>
                      <span
                        className="px-2 py-0.5 rounded-md text-[11px] font-bold text-white"
                        style={{
                          backgroundColor: catObj?.color || "#64748B",
                        }}
                      >
                        {entry.category}
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-slate-100 text-slate-700">
                        {entry.subCategory || "기타"}
                      </span>
                      {isReimb && (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                            isSettled
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-200 text-amber-900"
                          }`}
                        >
                          <ArrowLeftRight className="w-2.5 h-2.5" />
                          {isSettled
                            ? `정산완료 (${formatManwon(reimb)})`
                            : `정산대기 (${formatManwon(reimb)})`}
                        </span>
                      )}
                    </div>

                    <p className="text-sm font-extrabold text-slate-900">
                      {entry.description}
                    </p>
                    {(entry.counterparty || entry.memo) && (
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {entry.counterparty ? `대상: ${entry.counterparty}` : ""}
                        {entry.counterparty && entry.memo ? " · " : ""}
                        {entry.memo || ""}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 flex-shrink-0 tabular-nums">
                    <div className="text-left sm:text-right">
                      <p className="text-sm sm:text-base font-black text-slate-900">
                        실지출 {formatManwon(eff)}
                      </p>
                      {isReimb && (
                        <p className="text-[11px] text-slate-500">
                          결제 {formatManwon(entry.paidAmount)} / 정산{" "}
                          {formatManwon(reimb)}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      {isReimb && (
                        <button
                          type="button"
                          onClick={() => toggleSettlement(entry.id)}
                          className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition ${
                            isSettled
                              ? "bg-slate-100 hover:bg-slate-200 text-slate-600"
                              : "bg-emerald-600 hover:bg-emerald-700 text-white"
                          }`}
                        >
                          {isSettled ? "대기로" : "정산완료"}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => deleteEntry(entry.id)}
                        className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                        title="내역 삭제"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Google Sheets AI Import Modal */}
      <SheetImportModal
        open={sheetModalOpen}
        onClose={() => setSheetModalOpen(false)}
        data={data}
        selectedMonth={selectedMonth}
        onImportEntries={handleImportFromSheet}
      />
    </div>
  );
}
