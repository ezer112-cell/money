"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeftRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
  Receipt,
  Trash2,
} from "lucide-react";
import {
  CoupleFinanceData,
  LEDGER_CATEGORIES,
  LedgerEntry,
  LedgerEntryType,
  OWNER_LABELS,
  OWNER_SHORT,
  Owner,
  SettlementStatus,
  formatManwon,
  getEffectiveExpense,
  getPendingReimbursement,
  getReimbursePortion,
} from "@/types/finance";
import { DonutChart, DonutSlice } from "./Charts";

interface ExpensesTabProps {
  data: CoupleFinanceData;
  onChange: (updater: (prev: CoupleFinanceData) => CoupleFinanceData) => void;
  selectedMonth: number;
  onSelectMonth: (month: number) => void;
}

const CATEGORY_PALETTE = [
  "#1D4ED8",
  "#E11D48",
  "#7C3AED",
  "#0EA5E9",
  "#F43F5E",
  "#10B981",
  "#F59E0B",
  "#6366F1",
  "#14B8A6",
  "#EC4899",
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
}: ExpensesTabProps) {
  const year = data.annualGoal.targetYear || 2026;
  const allEntries = data.ledgerEntries || [];

  const [ownerFilter, setOwnerFilter] = useState<Owner | "all">("all");
  const [typeFilter, setTypeFilter] = useState<
    "all" | "actual" | "reimbursable" | "pending"
  >("all");

  // Quick Entry Form State
  const [entryType, setEntryType] = useState<LedgerEntryType>("actual");
  const [date, setDate] = useState<string>(() =>
    getDefaultDateForMonth(year, selectedMonth)
  );
  const [owner, setOwner] = useState<Owner>("eunyoung");
  const [category, setCategory] = useState<string>(LEDGER_CATEGORIES[0]);
  const [description, setDescription] = useState("");
  const [paidAmount, setPaidAmount] = useState<string>("");
  const [reimburseTarget, setReimburseTarget] = useState<string>("");
  const [counterparty, setCounterparty] = useState("");
  const [settlementStatus, setSettlementStatus] =
    useState<SettlementStatus>("pending");
  const [isFixed, setIsFixed] = useState(false);

  // Sync default form date when user switches month
  const handleChangeMonth = (nextMonth: number) => {
    const clamped = Math.max(1, Math.min(12, nextMonth));
    onSelectMonth(clamped);
    setDate(getDefaultDateForMonth(year, clamped));
  };

  const monthPrefix = `${year}-${String(selectedMonth).padStart(2, "0")}`;

  // All pending reimbursements across the entire year (so nothing gets forgotten!)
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

  // Which months have entries (for green dot in month selector)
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

  // Current month entries sorted newest first
  const monthEntries = useMemo(() => {
    return allEntries
      .filter((e) => e.date?.startsWith(monthPrefix))
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  }, [allEntries, monthPrefix]);

  // Summary metrics for selected month (100% undistorted 실지출 vs 총 결제액 vs 미정산)
  const monthStats = useMemo(() => {
    let effectiveTotal = 0;
    let paidTotal = 0;
    let reimbursedTotal = 0;
    let pendingMonth = 0;
    const byOwnerEffective: Record<Owner, number> = {
      eunyoung: 0,
      jinsu: 0,
      shared: 0,
    };

    for (const e of monthEntries) {
      const eff = getEffectiveExpense(e);
      const paid = Math.max(0, Number(e.paidAmount) || 0);
      const reimb = getReimbursePortion(e);
      const pend = getPendingReimbursement(e);

      effectiveTotal += eff;
      paidTotal += paid;
      reimbursedTotal += reimb;
      pendingMonth += pend;
      byOwnerEffective[e.owner] += eff;
    }

    return {
      effectiveTotal: Math.round(effectiveTotal * 10) / 10,
      paidTotal: Math.round(paidTotal * 10) / 10,
      reimbursedTotal: Math.round(reimbursedTotal * 10) / 10,
      pendingMonth: Math.round(pendingMonth * 10) / 10,
      byOwnerEffective: {
        eunyoung: Math.round(byOwnerEffective.eunyoung * 10) / 10,
        jinsu: Math.round(byOwnerEffective.jinsu * 10) / 10,
        shared: Math.round(byOwnerEffective.shared * 10) / 10,
      },
    };
  }, [monthEntries]);

  // Filtered entries for the list
  const visibleEntries = useMemo(() => {
    return monthEntries.filter((e) => {
      if (ownerFilter !== "all" && e.owner !== ownerFilter) return false;
      if (typeFilter === "actual" && e.entryType !== "actual") return false;
      if (typeFilter === "reimbursable" && e.entryType !== "reimbursable")
        return false;
      if (typeFilter === "pending" && getPendingReimbursement(e) <= 0)
        return false;
      return true;
    });
  }, [monthEntries, ownerFilter, typeFilter]);

  // Donut 1: 카테고리별 실지출 (대납 정산분 자동 제외!)
  const categorySlices: DonutSlice[] = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of monthEntries) {
      if (ownerFilter !== "all" && e.owner !== ownerFilter) continue;
      const eff = getEffectiveExpense(e);
      if (eff <= 0) continue;
      map.set(e.category, Math.round(((map.get(e.category) || 0) + eff) * 10) / 10);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([cat, value], idx) => ({
        id: cat,
        label: cat,
        value,
        color: CATEGORY_PALETTE[idx % CATEGORY_PALETTE.length],
      }));
  }, [monthEntries, ownerFilter]);

  // Donut 2: 명의별 실지출 (은영 로즈 / 진수 블루 / 공동 퍼플)
  const ownerSlices: DonutSlice[] = useMemo(
    () =>
      [
        {
          id: "eunyoung",
          label: "은영 실지출",
          value: monthStats.byOwnerEffective.eunyoung,
          color: "#E11D48",
          subLabel: "아내 결제 실부담",
        },
        {
          id: "jinsu",
          label: "진수 실지출",
          value: monthStats.byOwnerEffective.jinsu,
          color: "#1D4ED8",
          subLabel: "남편 결제 실부담",
        },
        {
          id: "shared",
          label: "공동 실지출",
          value: monthStats.byOwnerEffective.shared,
          color: "#7C3AED",
          subLabel: "공동 항목",
        },
      ].filter((s) => s.value > 0),
    [monthStats.byOwnerEffective]
  );

  // Live preview of form effective expense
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
      description: description.trim(),
      paidAmount: Math.round(formPaidNum * 100) / 100,
      entryType,
      isFixed,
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

    // Jump to the entered month if user typed a different month's date
    const entryMonth = Number(entryDate.slice(5, 7));
    if (entryMonth >= 1 && entryMonth <= 12 && entryMonth !== selectedMonth) {
      onSelectMonth(entryMonth);
    }

    setDescription("");
    setPaidAmount("");
    setReimburseTarget("");
    setCounterparty("");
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
      {/* 1. Month Navigation Strip */}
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

        {/* 1~12월 Quick Pill Strip */}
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

      {/* 2. Dark Hero Banner: 실지출 vs 총결제액 vs 미정산 대기금 */}
      <section className="dark-hero-card rounded-3xl p-5 sm:p-7 text-white">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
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

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 tabular-nums">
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
        </div>
      </section>

      {/* 3. 빠른 건별 입력 폼 (실지출 vs 대신결제/대납정산) */}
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

          {/* 실지출 vs 대납정산 토글 */}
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                날짜
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs sm:text-sm font-semibold"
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
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold"
              >
                {LEDGER_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label className="block text-xs font-bold text-slate-600 mb-1">
                내용 *
              </label>
              <input
                type="text"
                required
                placeholder={
                  entryType === "reimbursable"
                    ? "예: 가족 저녁 대납 / 회사 출장 KTX"
                    : "예: 마트 장보기 / 점심 식사"
                }
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                결제 금액 (만원) *
              </label>
              <input
                type="number"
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

          {/* Reimbursable Extra Panel */}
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

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isFixed}
                onChange={(e) => setIsFixed(e.target.checked)}
                className="w-4 h-4 rounded accent-blue-600"
              />
              매달 반복되는 고정지출로 표시
            </label>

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

      {/* 4. 미정산 대기금 알림 박스 (전월 포함 미수금 추적!) */}
      {allPendingEntries.length > 0 && (
        <section className="rounded-2xl bg-amber-50 border border-amber-200 p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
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

      {/* 5. Donut Charts (100% 실지출 기준) */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <DonutChart
          title={`${selectedMonth}월 카테고리별 실지출 비중`}
          subtitle={
            ownerFilter === "all"
              ? "대납·정산 제외 후 우리 가정 진짜 소비 구성"
              : `${OWNER_LABELS[ownerFilter]} 기준 실지출 구성`
          }
          slices={categorySlices}
          centerLabel="월 실지출"
        />
        <DonutChart
          title={`${selectedMonth}월 명의별 실지출 비중`}
          subtitle="은영(붉은 계열) · 진수(파란 계열) · 공동 실제 소비 비교"
          slices={ownerSlices}
          centerLabel="부부 실지출"
        />
      </section>

      {/* 6. 월별 건별 가계부 내역 리스트 */}
      <section className="toss-card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">
              {selectedMonth}월 상세 내역 ({visibleEntries.length}건)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              대납·정산 건은 총 결제액과 우리 실제 부담액을 함께 표시합니다.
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
          </div>
        </div>

        {visibleEntries.length === 0 ? (
          <div className="py-12 px-4 text-center text-sm text-slate-400">
            {selectedMonth}월에 해당하는 가계부 내역이 없습니다. 위 입력 폼에서
            첫 내역을 추가해 보세요!
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {visibleEntries.map((entry) => {
              const eff = getEffectiveExpense(entry);
              const reimb = getReimbursePortion(entry);
              const isReimb = entry.entryType === "reimbursable";
              const isSettled = entry.settlementStatus === "settled";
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
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-700">
                        {entry.category}
                      </span>
                      {entry.isFixed && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700">
                          고정
                        </span>
                      )}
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

                  {/* Right side amounts & actions */}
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
    </div>
  );
}
