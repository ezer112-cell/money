"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  Building2,
  Check,
  Edit3,
  PiggyBank,
  Plus,
  Sparkles,
  Target,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import {
  AssetNature,
  CoupleFinanceData,
  FlowItem,
  FlowSubItem,
  NATURE_BADGE_COLORS,
  NATURE_LABELS,
  NATURE_ORDER,
  OWNER_LABELS,
  OWNER_SHORT,
  Owner,
  computeFlowItemTotal,
  computeItemNatureBreakdown,
  formatManwon,
  getDominantNature,
  getFlowStyle,
  getTotalMonthlySavingInvest,
} from "@/types/finance";
import { DonutChart, DonutSlice } from "./Charts";
import { FlowRoadmap } from "./FlowRoadmap";

interface FlowTabProps {
  data: CoupleFinanceData;
  onChange: (updater: (prev: CoupleFinanceData) => CoupleFinanceData) => void;
}

interface AccountFormState {
  owner: Owner;
  title: string;
  accountNumber: string;
  reserveNote: string;
  details: string;
  subItems: FlowSubItem[];
}

function createEmptyForm(owner: Owner = "eunyoung"): AccountFormState {
  return {
    owner,
    title: "",
    accountNumber: "",
    reserveNote: "",
    details: "",
    subItems: [
      {
        id: `sub-new-${Date.now()}`,
        name: "",
        amount: 0,
        nature: "saving_invest",
      },
    ],
  };
}

export function FlowTab({ data, onChange }: FlowTabProps) {
  const [ownerFilter, setOwnerFilter] = useState<Owner | "all">("all");
  const [editingHub, setEditingHub] = useState(false);
  const [editingGoal, setEditingGoal] = useState(false);

  // Add / Edit account modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [formState, setFormState] = useState<AccountFormState>(
    createEmptyForm("eunyoung")
  );

  // Add salary state
  const [addingSalary, setAddingSalary] = useState(false);
  const [newSalary, setNewSalary] = useState<{
    owner: "eunyoung" | "jinsu";
    label: string;
    amount: number;
    note: string;
  }>({ owner: "eunyoung", label: "", amount: 0, note: "" });

  const totalIncome = useMemo(
    () => data.salaries.reduce((sum, s) => sum + (Number(s.amount) || 0), 0),
    [data.salaries]
  );

  const totalDistributed = useMemo(() => {
    const sum = data.flowItems.reduce(
      (acc, item) => acc + computeFlowItemTotal(item),
      0
    );
    return Math.round(sum * 10) / 10;
  }, [data.flowItems]);

  const unallocated = Math.round((totalIncome - totalDistributed) * 10) / 10;

  const monthlySavingInvest = useMemo(
    () => getTotalMonthlySavingInvest(data.flowItems),
    [data.flowItems]
  );

  const savingRate =
    totalIncome > 0 ? (monthlySavingInvest / totalIncome) * 100 : 0;

  const filteredRoadmapItems = useMemo(() => {
    if (ownerFilter === "all") return data.flowItems;
    return data.flowItems.filter((item) => item.owner === ownerFilter);
  }, [data.flowItems, ownerFilter]);

  const groupedItems = useMemo(() => {
    const groups: Record<Owner, FlowItem[]> = {
      eunyoung: [],
      jinsu: [],
      shared: [],
    };
    for (const item of data.flowItems) {
      groups[item.owner].push(item);
    }
    return groups;
  }, [data.flowItems]);

  const ownerTotals = useMemo(() => {
    const totals: Record<Owner, number> = { eunyoung: 0, jinsu: 0, shared: 0 };
    for (const item of data.flowItems) {
      totals[item.owner] =
        Math.round((totals[item.owner] + computeFlowItemTotal(item)) * 10) / 10;
    }
    return totals;
  }, [data.flowItems]);

  // Donut 1: 자산성격 4종 합계 (저축투자 / 고정비 / 생활비 / 일반용돈) - 세부항목 기준
  const natureSlices: DonutSlice[] = useMemo(() => {
    const sums: Record<AssetNature, number> = {
      saving_invest: 0,
      fixed: 0,
      living: 0,
      allowance: 0,
    };
    for (const item of data.flowItems) {
      const b = computeItemNatureBreakdown(item);
      for (const n of NATURE_ORDER) {
        sums[n] = Math.round((sums[n] + b[n]) * 10) / 10;
      }
    }
    const subLabels: Record<AssetNature, string> = {
      saving_invest: "적금 · 투자 · 청약 · IRP",
      fixed: "월세 · 차량 · 보험 · 통신 · 헌금",
      living: "생활비 · 주유 · 경조사 · 온누리",
      allowance: "부부 개인 용돈",
    };
    return NATURE_ORDER.map((n) => ({
      id: n,
      label: NATURE_LABELS[n],
      value: sums[n],
      color: NATURE_BADGE_COLORS[n],
      subLabel: subLabels[n],
    })).filter((s) => s.value > 0);
  }, [data.flowItems]);

  // Donut 2: 명의 + 자산성격 상세 비율 (세부항목 기준, 은영 로즈 / 진수 블루 명도 유지)
  const ownerNatureSlices: DonutSlice[] = useMemo(() => {
    const map = new Map<string, DonutSlice>();
    for (const item of data.flowItems) {
      const b = computeItemNatureBreakdown(item);
      for (const n of NATURE_ORDER) {
        if (b[n] <= 0) continue;
        const key = `${item.owner}-${n}`;
        const style = getFlowStyle(item.owner, n);
        const prev = map.get(key);
        if (prev) {
          prev.value = Math.round((prev.value + b[n]) * 10) / 10;
        } else {
          map.set(key, {
            id: key,
            label: `${OWNER_SHORT[item.owner]} · ${NATURE_LABELS[n]}`,
            value: b[n],
            color: style.hex,
            subLabel: OWNER_LABELS[item.owner],
          });
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => b.value - a.value);
  }, [data.flowItems]);

  // Salary handlers
  const updateSalaryAmount = (id: string, amount: number) => {
    onChange((prev) => ({
      ...prev,
      salaries: prev.salaries.map((s) =>
        s.id === id ? { ...s, amount: Math.max(0, amount) } : s
      ),
    }));
  };

  const deleteSalary = (id: string) => {
    if (data.salaries.length <= 1) return;
    onChange((prev) => ({
      ...prev,
      salaries: prev.salaries.filter((s) => s.id !== id),
    }));
  };

  const handleAddSalary = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSalary.label.trim()) return;
    onChange((prev) => ({
      ...prev,
      salaries: [
        ...prev.salaries,
        {
          id: `sal-${Date.now()}`,
          owner: newSalary.owner,
          label: newSalary.label.trim(),
          amount: Math.max(0, Number(newSalary.amount) || 0),
          note: newSalary.note.trim() || undefined,
        },
      ],
    }));
    setNewSalary({ owner: "eunyoung", label: "", amount: 0, note: "" });
    setAddingSalary(false);
  };

  // Inline Sub-item handlers (내용 + 성격 + 금액 -> 통장 월 금액 자동 합계)
  const updateSubItem = (
    itemId: string,
    subId: string,
    patch: Partial<FlowSubItem>
  ) => {
    onChange((prev) => ({
      ...prev,
      flowItems: prev.flowItems.map((item) => {
        if (item.id !== itemId) return item;
        const nextSubs = item.subItems.map((sub) =>
          sub.id === subId
            ? {
                ...sub,
                ...patch,
                amount:
                  patch.amount !== undefined
                    ? Math.max(0, Number(patch.amount) || 0)
                    : sub.amount,
              }
            : sub
        );
        const updated: FlowItem = { ...item, subItems: nextSubs };
        updated.amount = computeFlowItemTotal(updated);
        updated.nature = getDominantNature(updated);
        return updated;
      }),
    }));
  };

  const addSubItemInline = (itemId: string, defaultNature: AssetNature) => {
    onChange((prev) => ({
      ...prev,
      flowItems: prev.flowItems.map((item) => {
        if (item.id !== itemId) return item;
        const nextSubs: FlowSubItem[] = [
          ...item.subItems,
          {
            id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: "새 세부내역",
            amount: 0,
            nature: defaultNature,
          },
        ];
        const updated: FlowItem = { ...item, subItems: nextSubs };
        updated.amount = computeFlowItemTotal(updated);
        updated.nature = getDominantNature(updated);
        return updated;
      }),
    }));
  };

  const deleteSubItemInline = (itemId: string, subId: string) => {
    onChange((prev) => ({
      ...prev,
      flowItems: prev.flowItems.map((item) => {
        if (item.id !== itemId) return item;
        if (item.subItems.length <= 1) return item;
        const nextSubs = item.subItems.filter((s) => s.id !== subId);
        const updated: FlowItem = { ...item, subItems: nextSubs };
        updated.amount = computeFlowItemTotal(updated);
        updated.nature = getDominantNature(updated);
        return updated;
      }),
    }));
  };

  // Modal handlers
  const openAddModal = (defaultOwner: Owner = "eunyoung") => {
    setEditingItemId(null);
    setFormState(createEmptyForm(defaultOwner));
    setModalOpen(true);
  };

  const openEditModal = (item: FlowItem) => {
    setEditingItemId(item.id);
    setFormState({
      owner: item.owner,
      title: item.title,
      accountNumber: item.accountNumber || "",
      reserveNote: item.reserveNote || "",
      details: item.details || "",
      subItems:
        item.subItems.length > 0
          ? item.subItems.map((s) => ({ ...s }))
          : [
              {
                id: `sub-${Date.now()}`,
                name: item.title,
                amount: item.amount,
                nature: item.nature,
              },
            ],
    });
    setModalOpen(true);
  };

  const modalTotalAmount = useMemo(() => {
    const sum = formState.subItems.reduce(
      (acc, s) => acc + (Number(s.amount) || 0),
      0
    );
    return Math.round(sum * 10) / 10;
  }, [formState.subItems]);

  const handleSaveAccountModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.title.trim()) return;

    const cleanedSubs: FlowSubItem[] = formState.subItems
      .map((sub, idx) => ({
        id: sub.id || `sub-${Date.now()}-${idx}`,
        name: sub.name.trim() || `${formState.title.trim()} 내역 ${idx + 1}`,
        amount: Math.max(0, Number(sub.amount) || 0),
        nature: sub.nature,
      }));

    if (cleanedSubs.length === 0) {
      cleanedSubs.push({
        id: `sub-${Date.now()}`,
        name: formState.title.trim(),
        amount: 0,
        nature: "living",
      });
    }

    const draft: FlowItem = {
      id: editingItemId || `flow-${Date.now()}`,
      owner: formState.owner,
      nature: "living",
      title: formState.title.trim(),
      accountNumber: formState.accountNumber.trim() || undefined,
      reserveNote: formState.reserveNote.trim() || undefined,
      details: formState.details.trim(),
      amount: 0,
      subItems: cleanedSubs,
    };
    draft.amount = computeFlowItemTotal(draft);
    draft.nature = getDominantNature(draft);

    if (editingItemId) {
      onChange((prev) => ({
        ...prev,
        flowItems: prev.flowItems.map((item) =>
          item.id === editingItemId ? draft : item
        ),
      }));
    } else {
      onChange((prev) => ({
        ...prev,
        flowItems: [...prev.flowItems, draft],
      }));
    }
    setModalOpen(false);
  };

  const deleteFlowItem = (id: string) => {
    onChange((prev) => ({
      ...prev,
      flowItems: prev.flowItems.filter((item) => item.id !== id),
    }));
  };

  const annualFixedProjection = Math.round(monthlySavingInvest * 12 * 10) / 10;

  // Reusable Account Card renderer for 좌(은영) / 우(진수) / 하단(공동)
  const renderAccountCard = (item: FlowItem) => {
    const total = computeFlowItemTotal(item);
    const dominant = getDominantNature(item);
    const style = getFlowStyle(item.owner, dominant);
    const breakdown = computeItemNatureBreakdown(item);
    const activeNatures = NATURE_ORDER.filter((n) => breakdown[n] > 0);

    return (
      <div
        key={item.id}
        className={`rounded-2xl border-2 p-4 transition-all hover:shadow-md relative overflow-hidden ${style.cardBg} ${style.cardBorder}`}
      >
        <div
          className={`absolute left-0 top-0 bottom-0 w-1.5 ${style.accentBar}`}
        />

        <div className="pl-2 space-y-3">
          {/* Card Header: Account Name + Auto-Summed Monthly Total */}
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 mb-1">
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${style.badgeBg} ${style.badgeText}`}
                >
                  대표: {NATURE_LABELS[dominant]}
                </span>
                {item.accountNumber && (
                  <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                    {item.accountNumber}
                  </span>
                )}
                {item.reserveNote && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/80 text-slate-600">
                    {item.reserveNote}
                  </span>
                )}
              </div>
              <h5 className="text-base font-extrabold text-slate-900 leading-snug">
                {item.title}
              </h5>
            </div>

            <div className="flex flex-col items-end flex-shrink-0">
              <div className="flex items-baseline gap-1">
                <span className="text-[10px] font-bold text-slate-500">
                  월 합계
                </span>
                <span
                  className={`text-lg font-black tabular-nums ${style.amountText}`}
                >
                  {formatManwon(total)}
                </span>
              </div>
              <div className="flex items-center gap-1 mt-1">
                <button
                  type="button"
                  onClick={() => openEditModal(item)}
                  className="px-2 py-1 rounded-lg bg-white/80 hover:bg-white text-[11px] font-bold text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 transition"
                  title="통장 정보 수정"
                >
                  <Edit3 className="w-3 h-3" /> 편집
                </button>
                <button
                  type="button"
                  onClick={() => deleteFlowItem(item.id)}
                  className="p-1 rounded-lg bg-white/80 hover:bg-white text-slate-400 hover:text-rose-600 transition"
                  title="통장 삭제"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Nature breakdown summary pills */}
          {activeNatures.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {activeNatures.map((n) => (
                <span
                  key={n}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/85 border border-slate-200/80 text-[11px] font-bold text-slate-700 tabular-nums"
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: NATURE_BADGE_COLORS[n] }}
                  />
                  {NATURE_LABELS[n]} {formatManwon(breakdown[n])}
                </span>
              ))}
            </div>
          )}

          {/* Inline Sub-items Table: 내용 + 성격 + 금액 (자동 합산!) */}
          <div className="rounded-xl bg-white/85 border border-slate-200/80 p-2.5 space-y-1.5">
            <div className="flex items-center justify-between px-1 pb-1 border-b border-slate-100 text-[10px] font-extrabold text-slate-400">
              <span>세부 구성 내역 (내용 · 성격 · 금액)</span>
              <span>자동 합계 = {formatManwon(total)}</span>
            </div>

            {item.subItems.map((sub) => (
              <div
                key={sub.id}
                className="flex items-center gap-1.5 text-xs"
              >
                <input
                  type="text"
                  value={sub.name}
                  onChange={(e) =>
                    updateSubItem(item.id, sub.id, { name: e.target.value })
                  }
                  placeholder="세부 내용"
                  aria-label="세부 내용"
                  className="flex-1 min-w-0 rounded-lg border border-slate-200/80 bg-white px-2 py-1 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-300"
                />
                <select
                  value={sub.nature}
                  onChange={(e) =>
                    updateSubItem(item.id, sub.id, {
                      nature: e.target.value as AssetNature,
                    })
                  }
                  aria-label="자산성격"
                  className="rounded-lg border border-slate-200/80 bg-slate-50 px-1.5 py-1 text-[11px] font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-300 flex-shrink-0"
                >
                  {NATURE_ORDER.map((n) => (
                    <option key={n} value={n}>
                      {NATURE_LABELS[n]}
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-0.5 flex-shrink-0">
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={sub.amount}
                    onChange={(e) =>
                      updateSubItem(item.id, sub.id, {
                        amount: Number(e.target.value),
                      })
                    }
                    aria-label={`${sub.name} 금액`}
                    className="w-14 sm:w-16 text-right rounded-lg border border-slate-200 bg-white px-1.5 py-1 text-xs font-extrabold text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-300"
                  />
                  <span className="text-[10px] font-bold text-slate-400">
                    만
                  </span>
                </div>
                {item.subItems.length > 1 && (
                  <button
                    type="button"
                    onClick={() => deleteSubItemInline(item.id, sub.id)}
                    className="p-1 text-slate-300 hover:text-rose-600 transition flex-shrink-0"
                    title="세부항목 삭제"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}

            <button
              type="button"
              onClick={() => addSubItemInline(item.id, dominant)}
              className="w-full mt-1 py-1.5 rounded-lg border border-dashed border-slate-300 hover:border-blue-400 hover:bg-blue-50/50 text-[11px] font-bold text-slate-500 hover:text-blue-700 inline-flex items-center justify-center gap-1 transition"
            >
              <Plus className="w-3 h-3" /> 세부 내역 추가 (합계 자동 반영)
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* 1. HERO SUMMARY BANNER */}
      <section className="dark-hero-card rounded-3xl p-5 sm:p-7 text-white">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 text-blue-200 text-xs font-semibold mb-2">
              <Sparkles className="w-3.5 h-3.5" />
              2026년 부부 급여 분배 흐름 한눈에 보기
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums">
              월 수입{" "}
              <span className="text-sky-300">{formatManwon(totalIncome)}</span>
              <span className="text-slate-400 mx-2 font-normal text-xl">→</span>
              분배{" "}
              <span className="text-rose-300">
                {formatManwon(totalDistributed)}
              </span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-1.5">
              각자의 월급을{" "}
              <span className="text-white font-semibold">
                {data.hub.name} ({data.hub.bank})
              </span>
              에 모은 뒤 통장별로 분배하고, 각 통장 안의{" "}
              <strong className="text-white">
                저축투자 · 고정비 · 생활비 · 일반용돈
              </strong>
              을 자동 집계합니다.
            </p>
          </div>

          <button
            type="button"
            onClick={() => openAddModal("eunyoung")}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl bg-blue-500 hover:bg-blue-400 active:scale-[0.98] text-white text-sm font-bold transition shadow-lg shadow-blue-900/30 flex-shrink-0"
          >
            <Plus className="w-4 h-4" />
            새 통장 추가
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5">
          <div className="rounded-2xl bg-white/10 backdrop-blur-sm px-4 py-3 border border-white/10">
            <p className="text-[11px] text-slate-300 font-medium">
              은영 통장 합계
            </p>
            <p className="text-lg sm:text-xl font-extrabold text-rose-300 tabular-nums mt-0.5">
              {formatManwon(ownerTotals.eunyoung)}
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 backdrop-blur-sm px-4 py-3 border border-white/10">
            <p className="text-[11px] text-slate-300 font-medium">
              진수 통장 합계
            </p>
            <p className="text-lg sm:text-xl font-extrabold text-sky-300 tabular-nums mt-0.5">
              {formatManwon(ownerTotals.jinsu)}
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 backdrop-blur-sm px-4 py-3 border border-white/10">
            <p className="text-[11px] text-slate-300 font-medium">
              월 저축투자 (저축률)
            </p>
            <p className="text-lg sm:text-xl font-extrabold text-emerald-300 tabular-nums mt-0.5">
              {formatManwon(monthlySavingInvest)}{" "}
              <span className="text-xs font-bold text-emerald-200">
                ({savingRate.toFixed(1)}%)
              </span>
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 backdrop-blur-sm px-4 py-3 border border-white/10">
            <p className="text-[11px] text-slate-300 font-medium">
              {unallocated >= 0 ? "미분배 잔액" : "초과 분배"}
            </p>
            <p
              className={`text-lg sm:text-xl font-extrabold tabular-nums mt-0.5 ${
                unallocated < 0
                  ? "text-amber-300"
                  : unallocated === 0
                  ? "text-emerald-300"
                  : "text-white"
              }`}
            >
              {unallocated >= 0 ? "+" : ""}
              {formatManwon(unallocated)}
            </p>
          </div>
        </div>
      </section>

      {/* 2. COLOR LEGEND & FILTER BAR (4종 성격: 일반용돈 / 생활비 / 고정비 / 저축투자) */}
      <section className="toss-card p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2.5">
            <span className="text-xs font-bold text-slate-500">
              색상 범례 · 명의별 색상 &amp; 자산성격 4구분 (연함 → 진함)
            </span>
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6 text-xs">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-rose-700 min-w-[68px]">
                  은영 (붉은계열)
                </span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFF9FA] border border-[#FECDD3] text-[#E11D48] font-medium">
                    일반용돈
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFF2F5] border border-[#FDA4AF] text-[#BE123C] font-medium">
                    생활비
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFE9EE] border border-[#FB7185] text-[#BE123C] font-semibold">
                    고정비
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E11D48] text-white font-bold">
                    저축투자
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-blue-700 min-w-[68px]">
                  진수 (파란계열)
                </span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F7FAFF] border border-[#BFDBFE] text-[#2563EB] font-medium">
                    일반용돈
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EFF6FF] border border-[#93C5FD] text-[#1D4ED8] font-medium">
                    생활비
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E4F0FF] border border-[#3B82F6] text-[#1E40AF] font-semibold">
                    고정비
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#1D4ED8] text-white font-bold">
                    저축투자
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: "all", label: "전체 로드맵" },
                { id: "eunyoung", label: "은영만" },
                { id: "jinsu", label: "진수만" },
                { id: "shared", label: "공동만" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setOwnerFilter(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  ownerFilter === tab.id
                    ? "bg-slate-900 text-white shadow-sm"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 3. INTERACTIVE VISUAL ROADMAP (수입 -> 합계 -> 통장별 분배 -> 성격별 포함금액 + 더보기) */}
      <FlowRoadmap data={data} items={filteredRoadmapItems} />

      {/* 4. 급여 집결 & 통장 분배 상세 관리 (상단: 수입/허브/목표, 하단: 은영 좌 / 진수 우 나란히!) */}
      <section className="toss-card p-4 sm:p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-extrabold text-slate-900">
              급여 집결 &amp; 통장별 세부 내역 편집
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              각 통장 안에서 <strong>내용 · 자산성격 · 금액(만원)</strong>을
              입력하면 합계 금액이 월 분배액과 상단 로드맵에 자동 반영됩니다.
            </p>
          </div>
          <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-3 py-1 rounded-full">
            단위: 만원 · 자동 합계
          </span>
        </div>

        {/* 4-A. Compact Top Strip: 월급 수입원 | 집결 허브 통장 | 2026년 목표 */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* 월급 수입원 */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-slate-700">
                ① 월급 수입원 ({formatManwon(totalIncome)})
              </span>
              <button
                type="button"
                onClick={() => setAddingSalary((v) => !v)}
                className="text-xs font-bold text-blue-600 hover:text-blue-700 inline-flex items-center gap-0.5"
              >
                <Plus className="w-3.5 h-3.5" /> 추가
              </button>
            </div>

            <div className="space-y-2">
              {data.salaries.map((sal) => {
                const isEy = sal.owner === "eunyoung";
                return (
                  <div
                    key={sal.id}
                    className={`rounded-xl p-2.5 border flex items-center justify-between gap-2 ${
                      isEy
                        ? "bg-[#FFF1F2] border-[#FDA4AF]"
                        : "bg-[#EFF6FF] border-[#93C5FD]"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-slate-900 truncate">
                        {sal.label}
                      </p>
                      <p className="text-[10px] text-slate-500 truncate">
                        {sal.note || (isEy ? "아내 급여" : "남편 급여")}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <input
                        type="number"
                        step="1"
                        min="0"
                        value={sal.amount}
                        onChange={(e) =>
                          updateSalaryAmount(sal.id, Number(e.target.value))
                        }
                        aria-label={`${sal.label} 금액`}
                        className="w-20 text-right rounded-lg bg-white border border-slate-200 px-2 py-1 text-sm font-black tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-300"
                      />
                      <span className="text-[11px] font-bold text-slate-500">
                        만
                      </span>
                      {data.salaries.length > 1 && (
                        <button
                          type="button"
                          onClick={() => deleteSalary(sal.id)}
                          className="p-1 text-slate-400 hover:text-rose-600"
                          title="수입 삭제"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {addingSalary && (
              <form
                onSubmit={handleAddSalary}
                className="rounded-xl p-2.5 bg-white border border-slate-200 space-y-2"
              >
                <div className="flex gap-1.5">
                  {(["eunyoung", "jinsu"] as const).map((o) => (
                    <button
                      key={o}
                      type="button"
                      onClick={() => setNewSalary((p) => ({ ...p, owner: o }))}
                      className={`flex-1 py-1 rounded-lg text-xs font-bold ${
                        newSalary.owner === o
                          ? o === "eunyoung"
                            ? "bg-rose-600 text-white"
                            : "bg-blue-600 text-white"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {OWNER_SHORT[o]}
                    </button>
                  ))}
                </div>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    placeholder="수입명"
                    value={newSalary.label}
                    onChange={(e) =>
                      setNewSalary((p) => ({ ...p, label: e.target.value }))
                    }
                    className="flex-1 rounded-lg border border-slate-200 px-2 py-1 text-xs"
                    required
                  />
                  <input
                    type="number"
                    placeholder="만원"
                    value={newSalary.amount || ""}
                    onChange={(e) =>
                      setNewSalary((p) => ({
                        ...p,
                        amount: Number(e.target.value),
                      }))
                    }
                    className="w-20 rounded-lg border border-slate-200 px-2 py-1 text-xs tabular-nums"
                    required
                  />
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="submit"
                    className="flex-1 py-1 rounded-lg bg-slate-900 text-white text-xs font-bold"
                  >
                    추가
                  </button>
                  <button
                    type="button"
                    onClick={() => setAddingSalary(false)}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 text-xs text-slate-600"
                  >
                    취소
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* 집결·분배 허브 통장 */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-extrabold text-slate-700 inline-flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-slate-800" />
                  ② 집결·분배 허브 통장
                </span>
                <button
                  type="button"
                  onClick={() => setEditingHub((v) => !v)}
                  className="text-xs font-bold text-slate-500 hover:text-slate-900 inline-flex items-center gap-1"
                >
                  {editingHub ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" /> 완료
                    </>
                  ) : (
                    <>
                      <Edit3 className="w-3 h-3" /> 수정
                    </>
                  )}
                </button>
              </div>

              {editingHub ? (
                <div className="space-y-1.5">
                  <input
                    type="text"
                    value={data.hub.name}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        hub: { ...prev.hub, name: e.target.value },
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold"
                    placeholder="허브 통장명"
                  />
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="text"
                      value={data.hub.bank}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          hub: { ...prev.hub, bank: e.target.value },
                        }))
                      }
                      className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                      placeholder="은행"
                    />
                    <input
                      type="text"
                      value={data.hub.accountNumber}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          hub: { ...prev.hub, accountNumber: e.target.value },
                        }))
                      }
                      className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                      placeholder="계좌번호"
                    />
                  </div>
                </div>
              ) : (
                <div className="rounded-xl bg-white border border-slate-200 p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-extrabold text-slate-900">
                      {data.hub.name}
                    </span>
                    <span className="text-base font-black text-slate-900 tabular-nums">
                      {formatManwon(totalIncome)}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                    {data.hub.bank} {data.hub.accountNumber}
                  </p>
                </div>
              )}
            </div>

            <div className="mt-3 space-y-1.5">
              <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden flex">
                {totalDistributed > 0 && (
                  <>
                    <div
                      style={{
                        width: `${
                          (ownerTotals.eunyoung / totalDistributed) * 100
                        }%`,
                      }}
                      className="bg-[#E11D48]"
                    />
                    <div
                      style={{
                        width: `${
                          (ownerTotals.jinsu / totalDistributed) * 100
                        }%`,
                      }}
                      className="bg-[#1D4ED8]"
                    />
                    <div
                      style={{
                        width: `${
                          (ownerTotals.shared / totalDistributed) * 100
                        }%`,
                      }}
                      className="bg-[#7C3AED]"
                    />
                  </>
                )}
              </div>
              <div className="flex items-center justify-between text-[11px] font-bold tabular-nums">
                <span className="text-rose-600">
                  은영 {ownerTotals.eunyoung}만
                </span>
                <span className="text-blue-600">
                  진수 {ownerTotals.jinsu}만
                </span>
                <span className="text-violet-600">
                  공동 {ownerTotals.shared}만
                </span>
              </div>
            </div>
          </div>

          {/* 2026년 12월 목표 카드 */}
          <div className="rounded-2xl bg-gradient-to-br from-slate-800 to-slate-900 text-white p-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-300">
                  <Target className="w-3.5 h-3.5" />[{data.annualGoal.title}]
                </span>
                <button
                  type="button"
                  onClick={() => setEditingGoal((v) => !v)}
                  className="text-slate-400 hover:text-white p-0.5"
                  title="목표 수정"
                >
                  {editingGoal ? (
                    <Check className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <Edit3 className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              {editingGoal ? (
                <div className="space-y-1.5 text-xs">
                  <input
                    type="number"
                    value={data.annualGoal.targetAmount}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        annualGoal: {
                          ...prev.annualGoal,
                          targetAmount: Number(e.target.value) || 0,
                        },
                      }))
                    }
                    className="w-full rounded-lg bg-slate-700 border border-slate-600 px-2 py-1 text-white font-bold"
                  />
                  <textarea
                    rows={2}
                    value={data.annualGoal.memo}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        annualGoal: { ...prev.annualGoal, memo: e.target.value },
                      }))
                    }
                    className="w-full rounded-lg bg-slate-700 border border-slate-600 px-2 py-1 text-white text-[11px]"
                  />
                </div>
              ) : (
                <>
                  <p className="text-xl font-black tabular-nums">
                    {formatManwon(data.annualGoal.targetAmount)} ▲ 모으기
                  </p>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-300 tabular-nums">
                    <span>
                      고정 {formatManwon(data.annualGoal.fixedSavingTarget)} ·
                      비고정{" "}
                      {formatManwon(data.annualGoal.variableSavingTarget)}
                    </span>
                  </div>
                  <p className="text-[11px] text-emerald-300 font-bold mt-1 tabular-nums">
                    현재 월 저축투자×12 = {formatManwon(annualFixedProjection)}
                  </p>
                </>
              )}
            </div>
            {!editingGoal && data.annualGoal.memo && (
              <p className="mt-2.5 text-[11px] text-slate-300 bg-white/10 rounded-xl px-2.5 py-1.5 leading-snug">
                {data.annualGoal.memo}
              </p>
            )}
          </div>
        </div>

        {/* 4-B. 은영(좌) | 진수(우) 동시 나열 2컬럼! */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          {/* LEFT COLUMN: 은영 (아내 · 파스텔 붉은색 계열) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between px-4 py-3 rounded-2xl bg-[#FFF1F2] border border-rose-200 text-rose-800">
              <div className="flex items-center gap-2">
                <Wallet className="w-4 h-4 text-rose-600" />
                <h4 className="text-sm font-extrabold">
                  은영 (아내) 통장 · {groupedItems.eunyoung.length}개
                </h4>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="text-base font-black tabular-nums">
                  {formatManwon(ownerTotals.eunyoung)}
                </span>
                <button
                  type="button"
                  onClick={() => openAddModal("eunyoung")}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition"
                >
                  <Plus className="w-3.5 h-3.5" /> 통장 추가
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {groupedItems.eunyoung.map(renderAccountCard)}
            </div>
          </div>

          {/* RIGHT COLUMN: 진수 (남편 · 파스텔 파란색 계열) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between px-4 py-3 rounded-2xl bg-[#EFF6FF] border border-blue-200 text-blue-800">
              <div className="flex items-center gap-2">
                <Wallet className="w-4 h-4 text-blue-600" />
                <h4 className="text-sm font-extrabold">
                  진수 (남편) 통장 · {groupedItems.jinsu.length}개
                </h4>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="text-base font-black tabular-nums">
                  {formatManwon(ownerTotals.jinsu)}
                </span>
                <button
                  type="button"
                  onClick={() => openAddModal("jinsu")}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition"
                >
                  <Plus className="w-3.5 h-3.5" /> 통장 추가
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {groupedItems.jinsu.map(renderAccountCard)}
            </div>
          </div>
        </div>

        {/* 4-C. 공동 (헌금 · 변동) 하단 풀폭 2열 */}
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <div className="flex items-center justify-between px-4 py-2.5 rounded-2xl bg-[#F5F3FF] border border-violet-200 text-violet-800">
            <div className="flex items-center gap-2">
              <Wallet className="w-4 h-4 text-violet-600" />
              <h4 className="text-sm font-extrabold">
                공동 (헌금 · 변동) · {groupedItems.shared.length}개
              </h4>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="text-base font-black tabular-nums">
                {formatManwon(ownerTotals.shared)}
              </span>
              <button
                type="button"
                onClick={() => openAddModal("shared")}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold transition"
              >
                <Plus className="w-3.5 h-3.5" /> 항목 추가
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {groupedItems.shared.map(renderAccountCard)}
          </div>
        </div>
      </section>

      {/* 5. DONUT CHARTS */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <DonutChart
          title="자산성격별 분배 비율 (4구분)"
          subtitle="세부 항목 기준: 저축투자 · 고정비 · 생활비 · 일반용돈"
          slices={natureSlices}
          centerLabel="월 분배 합계"
        />
        <DonutChart
          title="명의 · 자산성격별 상세 비율"
          subtitle="은영(붉은 계열)과 진수(파란 계열)의 성격별 비중"
          slices={ownerNatureSlices}
          centerLabel="총 분배액"
        />
      </section>

      {/* Quick Insight Banner */}
      <section className="rounded-2xl bg-blue-50/80 border border-blue-100 p-4 flex items-start gap-3">
        <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center flex-shrink-0">
          <PiggyBank className="w-5 h-5" />
        </div>
        <div className="text-xs sm:text-sm text-slate-700 leading-relaxed">
          <p className="font-bold text-slate-900">
            세부 항목 기준 월 총 저축투자액은{" "}
            <span className="text-blue-700">
              {formatManwon(monthlySavingInvest)}
            </span>{" "}
            (연간{" "}
            <span className="text-blue-700">
              {formatManwon(annualFixedProjection)}
            </span>
            )입니다.
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            2026년 12월 목표({formatManwon(data.annualGoal.targetAmount)})
            달성을 위해 비고정 저축(상여·연말정산 등)으로{" "}
            <strong className="text-rose-600">
              {formatManwon(
                Math.max(0, data.annualGoal.targetAmount - annualFixedProjection)
              )}
            </strong>{" "}
            추가 확보가 필요합니다.
          </p>
        </div>
      </section>

      {/* ADD / EDIT ACCOUNT MODAL (내용 + 성격 + 금액 -> 월 금액 자동 합계) */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-xl rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-extrabold text-slate-900">
                {editingItemId ? "통장 정보 & 세부 내역 편집" : "새 분배 통장 추가"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAccountModal} className="space-y-4">
              {/* Owner */}
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">
                  명의 (색상 계열)
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(["eunyoung", "jinsu", "shared"] as Owner[]).map((o) => {
                    const active = formState.owner === o;
                    const activeClass =
                      o === "eunyoung"
                        ? "bg-rose-600 text-white border-rose-600"
                        : o === "jinsu"
                        ? "bg-blue-600 text-white border-blue-600"
                        : "bg-violet-600 text-white border-violet-600";
                    return (
                      <button
                        key={o}
                        type="button"
                        onClick={() => setFormState((p) => ({ ...p, owner: o }))}
                        className={`py-2.5 rounded-xl text-xs font-bold border transition ${
                          active
                            ? activeClass
                            : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        {OWNER_LABELS[o]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Account Name + Auto-Calculated Total */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    통장 이름 *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="예: 진수 ◆우리통장 / 은영 저축·투자"
                    value={formState.title}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, title: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-blue-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    월 합계 금액 (자동 계산)
                  </label>
                  <div className="w-full rounded-xl bg-slate-900 text-white px-3 py-2.5 text-sm font-black tabular-nums text-right">
                    {formatManwon(modalTotalAmount)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    계좌번호 (선택)
                  </label>
                  <input
                    type="text"
                    placeholder="예: 1002-162-547762"
                    value={formState.accountNumber}
                    onChange={(e) =>
                      setFormState((p) => ({
                        ...p,
                        accountNumber: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    예비/참고 배지 (선택)
                  </label>
                  <input
                    type="text"
                    placeholder="예: 예비 40 / 참고 12"
                    value={formState.reserveNote}
                    onChange={(e) =>
                      setFormState((p) => ({
                        ...p,
                        reserveNote: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-400"
                  />
                </div>
              </div>

              {/* Sub-items builder: 내용 + 자산성격 + 금액 -> 합계 자동 반영 */}
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-slate-700">
                    세부 구성 내역 (내용 + 자산성격 + 금액)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setFormState((p) => ({
                        ...p,
                        subItems: [
                          ...p.subItems,
                          {
                            id: `sub-m-${Date.now()}-${p.subItems.length}`,
                            name: "",
                            amount: 0,
                            nature: "living",
                          },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold"
                  >
                    <Plus className="w-3 h-3" /> 내역 추가
                  </button>
                </div>

                <div className="space-y-2">
                  {formState.subItems.map((sub, idx) => (
                    <div key={sub.id} className="flex items-center gap-1.5">
                      <input
                        type="text"
                        placeholder="내용 (예: 월세, 우리빙고)"
                        value={sub.name}
                        onChange={(e) =>
                          setFormState((p) => ({
                            ...p,
                            subItems: p.subItems.map((s, i) =>
                              i === idx ? { ...s, name: e.target.value } : s
                            ),
                          }))
                        }
                        className="flex-1 min-w-0 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold"
                        required
                      />
                      <select
                        value={sub.nature}
                        onChange={(e) =>
                          setFormState((p) => ({
                            ...p,
                            subItems: p.subItems.map((s, i) =>
                              i === idx
                                ? {
                                    ...s,
                                    nature: e.target.value as AssetNature,
                                  }
                                : s
                            ),
                          }))
                        }
                        className="rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs font-bold text-slate-700"
                      >
                        {NATURE_ORDER.map((n) => (
                          <option key={n} value={n}>
                            {NATURE_LABELS[n]}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        placeholder="만원"
                        value={sub.amount}
                        onChange={(e) =>
                          setFormState((p) => ({
                            ...p,
                            subItems: p.subItems.map((s, i) =>
                              i === idx
                                ? { ...s, amount: Number(e.target.value) }
                                : s
                            ),
                          }))
                        }
                        className="w-20 text-right rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-extrabold tabular-nums"
                        required
                      />
                      {formState.subItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setFormState((p) => ({
                              ...p,
                              subItems: p.subItems.filter((_, i) => i !== idx),
                            }))
                          }
                          className="p-1.5 text-slate-400 hover:text-rose-600"
                          title="행 삭제"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold"
                >
                  취소
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold shadow-sm"
                >
                  <ArrowRight className="w-4 h-4" />
                  {editingItemId ? "수정 반영" : "통장 추가"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
