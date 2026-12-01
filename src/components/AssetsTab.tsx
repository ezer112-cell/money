"use client";

import React, { useMemo, useState } from "react";
import {
  Building,
  Check,
  Clock,
  Edit3,
  Landmark,
  Plus,
  ShieldAlert,
  Trash2,
  TrendingUp,
} from "lucide-react";
import {
  ASSET_CATEGORY_LABELS,
  AssetAccount,
  AssetCategory,
  CoupleFinanceData,
  OWNER_LABELS,
  OWNER_SHORT,
  Owner,
  formatKoreanWonShort,
  formatManwon,
} from "@/types/finance";
import { DonutChart, DonutSlice } from "./Charts";

interface AssetsTabProps {
  data: CoupleFinanceData;
  onChange: (updater: (prev: CoupleFinanceData) => CoupleFinanceData) => void;
}

const CATEGORY_COLORS: Record<AssetCategory, string> = {
  cash: "#38BDF8",
  deposit: "#2563EB",
  stock: "#E11D48",
  pension: "#7C3AED",
  housing: "#10B981",
  real_estate: "#F59E0B",
  debt: "#94A3B8",
};

function formatLastUpdated(iso?: string): string {
  if (!iso) return "수정 이력 없음";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "수정 이력 없음";
  return d.toLocaleString("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function AssetsTab({ data, onChange }: AssetsTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newAsset, setNewAsset] = useState<{
    owner: Owner;
    category: AssetCategory;
    name: string;
    bank: string;
    balance: number;
    note: string;
    includeInNetWorth: boolean;
  }>({
    owner: "eunyoung",
    category: "deposit",
    name: "",
    bank: "",
    balance: 0,
    note: "",
    includeInNetWorth: true,
  });

  const stats = useMemo(() => {
    let totalGrossPositive = 0; // 체크 여부 무관: 총 보유자산 (부채 제외)
    let includedPositive = 0; // 체크된 보유자산
    let includedDebt = 0; // 체크된 부채
    let excludedCount = 0;
    const byOwnerNet: Record<Owner, number> = {
      eunyoung: 0,
      jinsu: 0,
      shared: 0,
    };

    for (const a of data.assets) {
      const bal = Number(a.balance) || 0;
      const included = a.includeInNetWorth !== false;

      if (a.category !== "debt") {
        totalGrossPositive += bal;
      }

      if (!included) {
        excludedCount += 1;
        continue;
      }

      if (a.category === "debt") {
        includedDebt += bal;
        byOwnerNet[a.owner] -= bal;
      } else {
        includedPositive += bal;
        byOwnerNet[a.owner] += bal;
      }
    }

    return {
      totalGrossPositive,
      includedPositive,
      includedDebt,
      netWorth: includedPositive - includedDebt,
      excludedCount,
      byOwnerNet,
    };
  }, [data.assets]);

  // 자산 유형별 포트폴리오 도넛 (순자산 포함 체크된 보유자산 기준, 부동산 포함!)
  const categorySlices: DonutSlice[] = useMemo(() => {
    const categories: AssetCategory[] = [
      "real_estate",
      "deposit",
      "stock",
      "housing",
      "pension",
      "cash",
    ];
    return categories
      .map((cat) => {
        const value = data.assets
          .filter((a) => a.category === cat && a.includeInNetWorth !== false)
          .reduce((sum, a) => sum + (Number(a.balance) || 0), 0);
        return {
          id: cat,
          label: ASSET_CATEGORY_LABELS[cat],
          value,
          color: CATEGORY_COLORS[cat],
        };
      })
      .filter((s) => s.value > 0);
  }, [data.assets]);

  // 명의별 자산 비중 도넛 (순자산 포함 체크된 보유자산 기준)
  const ownerSlices: DonutSlice[] = useMemo(() => {
    const posByOwner: Record<Owner, number> = {
      eunyoung: 0,
      jinsu: 0,
      shared: 0,
    };
    for (const a of data.assets) {
      if (a.category !== "debt" && a.includeInNetWorth !== false) {
        posByOwner[a.owner] += Number(a.balance) || 0;
      }
    }
    return [
      {
        id: "eunyoung",
        label: "은영 보유자산",
        value: posByOwner.eunyoung,
        color: "#E11D48",
        subLabel: "아내 명의 (체크 항목)",
      },
      {
        id: "jinsu",
        label: "진수 보유자산",
        value: posByOwner.jinsu,
        color: "#1D4ED8",
        subLabel: "남편 명의 (체크 항목)",
      },
      {
        id: "shared",
        label: "공동 자산",
        value: posByOwner.shared,
        color: "#7C3AED",
        subLabel: "부동산·보증금·공동계좌",
      },
    ].filter((s) => s.value > 0);
  }, [data.assets]);

  // 자산 수정 시 항상 assetsUpdatedAt 갱신
  const mutateAssets = (updater: (assets: AssetAccount[]) => AssetAccount[]) => {
    const nowIso = new Date().toISOString();
    onChange((prev) => ({
      ...prev,
      assetsUpdatedAt: nowIso,
      assets: updater(prev.assets),
    }));
  };

  const updateAssetField = (id: string, patch: Partial<AssetAccount>) => {
    mutateAssets((assets) =>
      assets.map((a) =>
        a.id === id
          ? {
              ...a,
              ...patch,
              balance:
                patch.balance !== undefined
                  ? Math.max(0, Number(patch.balance) || 0)
                  : a.balance,
            }
          : a
      )
    );
  };

  const toggleInclude = (id: string) => {
    mutateAssets((assets) =>
      assets.map((a) =>
        a.id === id
          ? { ...a, includeInNetWorth: a.includeInNetWorth === false }
          : a
      )
    );
  };

  const toggleAllInclude = (include: boolean) => {
    mutateAssets((assets) =>
      assets.map((a) => ({ ...a, includeInNetWorth: include }))
    );
  };

  const deleteAsset = (id: string) => {
    mutateAssets((assets) => assets.filter((a) => a.id !== id));
    if (editingId === id) setEditingId(null);
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAsset.name.trim()) return;
    const item: AssetAccount = {
      id: `asset-${Date.now()}`,
      owner: newAsset.owner,
      category: newAsset.category,
      name: newAsset.name.trim(),
      bank:
        newAsset.bank.trim() ||
        (newAsset.category === "real_estate" ? "부동산" : "직접 입력"),
      balance: Math.max(0, Number(newAsset.balance) || 0),
      note: newAsset.note.trim() || undefined,
      includeInNetWorth: newAsset.includeInNetWorth,
    };
    mutateAssets((assets) => [...assets, item]);
    setNewAsset({
      owner: newAsset.owner,
      category: newAsset.category,
      name: "",
      bank: "",
      balance: 0,
      note: "",
      includeInNetWorth: true,
    });
  };

  const lastUpdatedLabel = formatLastUpdated(
    data.assetsUpdatedAt || data.updatedAt
  );

  return (
    <div className="space-y-6">
      {/* 1. Net Worth Dark Banner + Last Updated Date + 총 보유자산 */}
      <section className="dark-hero-card rounded-3xl p-5 sm:p-7 text-white">
        {/* Top Row: Title Pill + Last Updated Date Badge */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 text-emerald-200 text-xs font-semibold">
            <Landmark className="w-3.5 h-3.5" />
            부부 합산 순자산 현황
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-slate-200 text-xs font-semibold">
            <Clock className="w-3.5 h-3.5 text-sky-300" />
            마지막 수정: {lastUpdatedLabel}
          </span>
        </div>

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-slate-300">
              부부 합산 순자산
              {stats.excludedCount > 0 && (
                <span className="ml-1.5 text-amber-300">
                  ({stats.excludedCount}개 항목 제외됨)
                </span>
              )}
            </p>
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight tabular-nums mt-0.5">
              {formatKoreanWonShort(stats.netWorth)}
            </h2>
            {/* 순자산 바로 밑: 총 보유자산 표시 */}
            <p className="text-sm sm:text-base text-slate-300 mt-1.5 font-semibold tabular-nums">
              총 보유자산{" "}
              <span className="text-white font-extrabold">
                {formatKoreanWonShort(stats.totalGrossPositive)}
              </span>
              {stats.includedDebt > 0 && (
                <span className="text-xs text-rose-300 ml-2">
                  (포함 부채 -{formatKoreanWonShort(stats.includedDebt)})
                </span>
              )}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-center sm:min-w-[330px]">
            <div className="rounded-2xl bg-white/10 px-3 py-2.5 border border-white/10">
              <p className="text-[11px] text-rose-200 font-semibold">
                은영 순자산
              </p>
              <p className="text-sm sm:text-base font-extrabold text-white tabular-nums mt-0.5">
                {formatManwon(stats.byOwnerNet.eunyoung)}
              </p>
            </div>
            <div className="rounded-2xl bg-white/10 px-3 py-2.5 border border-white/10">
              <p className="text-[11px] text-sky-200 font-semibold">
                진수 순자산
              </p>
              <p className="text-sm sm:text-base font-extrabold text-white tabular-nums mt-0.5">
                {formatManwon(stats.byOwnerNet.jinsu)}
              </p>
            </div>
            <div className="rounded-2xl bg-white/10 px-3 py-2.5 border border-white/10">
              <p className="text-[11px] text-violet-200 font-semibold">
                공동 순자산
              </p>
              <p className="text-sm sm:text-base font-extrabold text-white tabular-nums mt-0.5">
                {formatManwon(stats.byOwnerNet.shared)}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Donut Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <DonutChart
          title="자산 유형별 포트폴리오"
          subtitle="순자산에 체크된 부동산 · 예적금 · 주식 · 청약 · 연금 · 현금 비중"
          slices={categorySlices}
          centerLabel="포함 보유자산"
          unitFormatter={formatKoreanWonShort}
        />
        <DonutChart
          title="명의별 자산 비중"
          subtitle="순자산에 체크된 은영 · 진수 · 공동 자산 비율"
          slices={ownerSlices}
          centerLabel="포함 보유자산"
          unitFormatter={formatKoreanWonShort}
        />
      </section>

      {/* 3. Checkbox Quick Control Bar */}
      <section className="toss-card px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs sm:text-sm text-slate-600 font-medium">
          각 자산 카드의{" "}
          <strong className="text-slate-900">순자산 포함 체크박스</strong>를
          켜고 꺼서 순자산 합계에 자유롭게 넣거나 뺄 수 있습니다.
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => toggleAllInclude(true)}
            className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 transition"
          >
            전체 포함
          </button>
          <button
            type="button"
            onClick={() => toggleAllInclude(false)}
            className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-600 transition"
          >
            전체 제외
          </button>
        </div>
      </section>

      {/* 4. Owner Asset Cards */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {(["eunyoung", "jinsu", "shared"] as Owner[]).map((owner) => {
          const items = data.assets.filter((a) => a.owner === owner);
          const includedCount = items.filter(
            (a) => a.includeInNetWorth !== false
          ).length;

          const accent =
            owner === "eunyoung"
              ? {
                  header: "bg-[#FFF1F2] border-rose-200 text-rose-800",
                  dot: "bg-[#E11D48]",
                  card: "hover:border-rose-300",
                  checkbox: "accent-rose-600",
                }
              : owner === "jinsu"
              ? {
                  header: "bg-[#EFF6FF] border-blue-200 text-blue-800",
                  dot: "bg-[#1D4ED8]",
                  card: "hover:border-blue-300",
                  checkbox: "accent-blue-600",
                }
              : {
                  header: "bg-[#F5F3FF] border-violet-200 text-violet-800",
                  dot: "bg-[#7C3AED]",
                  card: "hover:border-violet-300",
                  checkbox: "accent-violet-600",
                };

          return (
            <div key={owner} className="toss-card overflow-hidden flex flex-col">
              <div
                className={`px-5 py-3.5 border-b flex items-center justify-between ${accent.header}`}
              >
                <div className="flex items-center gap-2">
                  <span className={`w-2.5 h-2.5 rounded-full ${accent.dot}`} />
                  <h3 className="text-sm font-extrabold">
                    {OWNER_LABELS[owner]}
                  </h3>
                  <span className="text-[11px] font-semibold opacity-75">
                    ({includedCount}/{items.length})
                  </span>
                </div>
                <span className="text-sm font-black tabular-nums">
                  {formatManwon(stats.byOwnerNet[owner])}
                </span>
              </div>

              <div className="p-4 space-y-2.5 flex-1">
                {items.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6">
                    등록된 자산 계좌가 없습니다.
                  </p>
                ) : (
                  items.map((item) => {
                    const included = item.includeInNetWorth !== false;
                    const isEditing = editingId === item.id;

                    return (
                      <div
                        key={item.id}
                        className={`p-3 rounded-2xl border transition ${
                          included
                            ? `border-slate-200/80 bg-slate-50/70 ${accent.card}`
                            : "border-dashed border-slate-200 bg-slate-100/60 opacity-65"
                        }`}
                      >
                        {/* Top Control Row: Checkbox + Category + Edit/Delete */}
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={included}
                              onChange={() => toggleInclude(item.id)}
                              className={`w-4 h-4 rounded cursor-pointer ${accent.checkbox}`}
                              aria-label={`${item.name} 순자산 포함 여부`}
                            />
                            <span
                              className={`text-[11px] font-bold ${
                                included ? "text-slate-700" : "text-slate-400"
                              }`}
                            >
                              {included ? "순자산 포함" : "순자산 제외"}
                            </span>
                          </label>

                          <div className="flex items-center gap-1">
                            <span
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold text-white"
                              style={{
                                backgroundColor: CATEGORY_COLORS[item.category],
                              }}
                            >
                              {item.category === "real_estate" && (
                                <Building className="w-2.5 h-2.5" />
                              )}
                              {ASSET_CATEGORY_LABELS[item.category]}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setEditingId(isEditing ? null : item.id)
                              }
                              className="p-1 text-slate-400 hover:text-slate-800"
                              title="자산 정보 수정"
                            >
                              {isEditing ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Edit3 className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteAsset(item.id)}
                              className="p-1 text-slate-400 hover:text-rose-600"
                              title="계좌 삭제"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Inline Edit Mode vs View Mode */}
                        {isEditing ? (
                          <div className="space-y-1.5 mb-2">
                            <input
                              type="text"
                              value={item.name}
                              onChange={(e) =>
                                updateAssetField(item.id, {
                                  name: e.target.value,
                                })
                              }
                              placeholder="자산/계좌명"
                              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold"
                            />
                            <div className="grid grid-cols-2 gap-1.5">
                              <select
                                value={item.category}
                                onChange={(e) =>
                                  updateAssetField(item.id, {
                                    category: e.target.value as AssetCategory,
                                  })
                                }
                                className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold"
                              >
                                {(
                                  Object.keys(
                                    ASSET_CATEGORY_LABELS
                                  ) as AssetCategory[]
                                ).map((c) => (
                                  <option key={c} value={c}>
                                    {ASSET_CATEGORY_LABELS[c]}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="text"
                                value={item.bank}
                                onChange={(e) =>
                                  updateAssetField(item.id, {
                                    bank: e.target.value,
                                  })
                                }
                                placeholder="금융사 / 위치"
                                className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                              />
                            </div>
                            <input
                              type="text"
                              value={item.note || ""}
                              onChange={(e) =>
                                updateAssetField(item.id, {
                                  note: e.target.value,
                                })
                              }
                              placeholder="메모 (선택)"
                              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                            />
                          </div>
                        ) : (
                          <div className="min-w-0">
                            <p className="text-sm font-extrabold text-slate-900 truncate">
                              {item.name}
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                              {item.bank}
                              {item.note ? ` · ${item.note}` : ""}
                            </p>
                          </div>
                        )}

                        <div className="mt-2.5 flex items-center justify-end gap-1.5">
                          {item.category === "debt" && (
                            <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-rose-600 mr-auto">
                              <ShieldAlert className="w-3.5 h-3.5" /> 부채 차감
                            </span>
                          )}
                          <input
                            type="number"
                            min="0"
                            step="10"
                            value={item.balance}
                            onChange={(e) =>
                              updateAssetField(item.id, {
                                balance: Number(e.target.value),
                              })
                            }
                            aria-label={`${item.name} 잔액`}
                            className="w-28 text-right rounded-xl bg-white border border-slate-200 px-2.5 py-1.5 text-sm font-extrabold text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-300"
                          />
                          <span className="text-xs font-bold text-slate-500">
                            만원
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </section>

      {/* 5. Quick Add Asset Form (부동산 바로 선택 버튼 포함!) */}
      <section className="toss-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-blue-600" />
            <h3 className="text-base font-extrabold text-slate-900">
              새 보유 자산 · 부동산 · 부채 추가
            </h3>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() =>
                setNewAsset((p) => ({
                  ...p,
                  owner: "shared",
                  category: "real_estate",
                  bank: "부동산",
                }))
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-xs font-bold transition"
            >
              <Building className="w-3.5 h-3.5" />+ 부동산 빠른 선택
            </button>
            <button
              type="button"
              onClick={() =>
                setNewAsset((p) => ({
                  ...p,
                  owner: "shared",
                  category: "debt",
                  bank: "주택담보대출",
                }))
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition"
            >
              + 대출·부채 빠른 선택
            </button>
          </div>
        </div>

        <form
          onSubmit={handleAdd}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
        >
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              명의
            </label>
            <select
              value={newAsset.owner}
              onChange={(e) =>
                setNewAsset((p) => ({ ...p, owner: e.target.value as Owner }))
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold"
            >
              {(["eunyoung", "jinsu", "shared"] as Owner[]).map((o) => (
                <option key={o} value={o}>
                  {OWNER_SHORT[o]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              자산 유형
            </label>
            <select
              value={newAsset.category}
              onChange={(e) =>
                setNewAsset((p) => ({
                  ...p,
                  category: e.target.value as AssetCategory,
                }))
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold"
            >
              {(Object.keys(ASSET_CATEGORY_LABELS) as AssetCategory[]).map(
                (c) => (
                  <option key={c} value={c}>
                    {ASSET_CATEGORY_LABELS[c]}
                  </option>
                )
              )}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              자산 / 계좌명 *
            </label>
            <input
              type="text"
              required
              placeholder={
                newAsset.category === "real_estate"
                  ? "예: OO아파트 / 분양권"
                  : "예: 미국 S&P500 ETF"
              }
              value={newAsset.name}
              onChange={(e) =>
                setNewAsset((p) => ({ ...p, name: e.target.value }))
              }
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              금융사 / 위치
            </label>
            <input
              type="text"
              placeholder={
                newAsset.category === "real_estate"
                  ? "예: 서울 / 경기"
                  : "예: 신한투자증권"
              }
              value={newAsset.bank}
              onChange={(e) =>
                setNewAsset((p) => ({ ...p, bank: e.target.value }))
              }
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              현재 시세·잔액 (만원) *
            </label>
            <input
              type="number"
              min="0"
              required
              value={newAsset.balance || ""}
              onChange={(e) =>
                setNewAsset((p) => ({ ...p, balance: Number(e.target.value) }))
              }
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-bold tabular-nums"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white py-2.5 px-4 text-sm font-bold transition"
          >
            <Plus className="w-4 h-4" /> 추가하기
          </button>
        </form>

        <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={newAsset.includeInNetWorth}
            onChange={(e) =>
              setNewAsset((p) => ({
                ...p,
                includeInNetWorth: e.target.checked,
              }))
            }
            className="w-4 h-4 rounded accent-blue-600"
          />
          추가 시 부부 합산 순자산에 바로 포함하기
        </label>
      </section>
    </div>
  );
}
