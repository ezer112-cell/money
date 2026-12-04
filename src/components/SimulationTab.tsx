"use client";

import React, { useMemo } from "react";
import { Flag, Sparkles, TrendingUp } from "lucide-react";
import {
  CoupleFinanceData,
  formatKoreanWonShort,
  formatManwon,
  getAssetNetValue,
  getTotalMonthlySavingInvest,
} from "@/types/finance";
import { GrowthAreaChart, GrowthPoint } from "./Charts";

interface SimulationTabProps {
  data: CoupleFinanceData;
  onChange: (updater: (prev: CoupleFinanceData) => CoupleFinanceData) => void;
}

export function SimulationTab({ data, onChange }: SimulationTabProps) {
  const sim = data.simulation;

  // 현재 순자산 (2번 탭의 '순자산 포함' 체크된 항목 연동 · 부동산 전세/대출 부채 차감 반영)
  const currentNetWorth = useMemo(() => {
    return data.assets.reduce((sum, a) => {
      if (a.includeInNetWorth === false) return sum;
      return sum + getAssetNetValue(a);
    }, 0);
  }, [data.assets]);

  // 자산흐름 월 저축투자 합계 (1번 탭 세부항목 기준 연동)
  const flowMonthlySaving = useMemo(
    () => getTotalMonthlySavingInvest(data.flowItems, data.settings),
    [data.flowItems, data.settings]
  );

  const effectiveMonthly =
    sim.monthlyInvestOverride !== null
      ? sim.monthlyInvestOverride
      : flowMonthlySaving;

  // 0~30년 연도별 복리 시뮬레이션
  const points: GrowthPoint[] = useMemo(() => {
    const r = (Number(sim.expectedAnnualReturn) || 0) / 100;
    const monthlyRate = Math.pow(1 + r, 1 / 12) - 1;
    const salaryGrowth = (Number(sim.annualSalaryGrowth) || 0) / 100;

    let balance = Math.max(0, currentNetWorth);
    let principal = Math.max(0, currentNetWorth);
    let currentMonthly = Math.max(0, effectiveMonthly);

    const list: GrowthPoint[] = [
      {
        year: 0,
        total: Math.round(balance),
        principal: Math.round(principal),
        profit: 0,
      },
    ];

    for (let yr = 1; yr <= 30; yr++) {
      for (let m = 0; m < 12; m++) {
        balance = balance * (1 + monthlyRate) + currentMonthly;
        principal += currentMonthly;
      }
      currentMonthly = currentMonthly * (1 + salaryGrowth);
      list.push({
        year: yr,
        total: Math.round(balance),
        principal: Math.round(principal),
        profit: Math.max(0, Math.round(balance - principal)),
      });
    }
    return list;
  }, [
    currentNetWorth,
    effectiveMonthly,
    sim.expectedAnnualReturn,
    sim.annualSalaryGrowth,
  ]);

  const targetPoint =
    points[Math.min(30, Math.max(1, Math.round(sim.targetYears)))] ||
    points[10];
  const hitYear = points.find((p) => p.total >= sim.targetAmount)?.year ?? null;

  const milestones = [5, 10, 20, 30].map((yr) => points[yr]);

  const updateSim = (patch: Partial<CoupleFinanceData["simulation"]>) => {
    onChange((prev) => ({
      ...prev,
      simulation: { ...prev.simulation, ...patch },
    }));
  };

  return (
    <div className="space-y-6">
      {/* Dark Hero Summary (Couplenote Style) */}
      <section className="dark-hero-card rounded-3xl p-5 sm:p-7 text-white">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 text-sky-200 text-xs font-semibold mb-2">
              <TrendingUp className="w-3.5 h-3.5" />
              부부 장기 복리 자산 시뮬레이션
            </span>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
              {sim.goalTitle}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-1.5 tabular-nums">
              목표{" "}
              <strong className="text-white">
                {formatKoreanWonShort(sim.targetAmount)}
              </strong>{" "}
              ({sim.targetYears}년 뒤) ·{" "}
              {hitYear !== null ? (
                <span className="text-emerald-300 font-bold">
                  예상 {hitYear}년 뒤 달성 가능!
                </span>
              ) : (
                <span className="text-amber-300 font-bold">
                  30년 내 달성을 위해 저축액 또는 수익률 조정이 필요해요
                </span>
              )}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-2.5 text-center tabular-nums sm:min-w-[330px]">
            <div className="rounded-2xl bg-white/10 px-2 sm:px-3 py-2.5 border border-white/10 min-w-0">
              <p className="text-[10px] sm:text-[11px] text-slate-300 truncate">
                현재 순자산
              </p>
              <p className="text-xs sm:text-base font-extrabold text-white mt-0.5 break-keep">
                {formatKoreanWonShort(currentNetWorth)}
              </p>
            </div>
            <div className="rounded-2xl bg-white/10 px-2 sm:px-3 py-2.5 border border-white/10 min-w-0">
              <p className="text-[10px] sm:text-[11px] text-sky-200 truncate">
                매달 저축·투자
              </p>
              <p className="text-xs sm:text-base font-extrabold text-sky-300 mt-0.5 break-keep">
                {formatManwon(effectiveMonthly)}
              </p>
            </div>
            <div className="rounded-2xl bg-white/10 px-2 sm:px-3 py-2.5 border border-white/10 min-w-0">
              <p className="text-[10px] sm:text-[11px] text-rose-200 truncate">
                연 수익률
              </p>
              <p className="text-xs sm:text-base font-extrabold text-rose-300 mt-0.5">
                {sim.expectedAnnualReturn.toFixed(1)}%
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Controls Card */}
      <section className="toss-card p-4 sm:p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          <div className="min-w-0">
            <label className="block text-xs font-bold text-slate-600 mb-1.5">
              장기 목표 이름
            </label>
            <input
              type="text"
              lang="ko"
              value={sim.goalTitle}
              onChange={(e) => updateSim({ goalTitle: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-bold"
            />
          </div>

          <div className="min-w-0">
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-slate-600">
                목표 금액 (만원)
              </label>
              <span className="text-xs font-extrabold text-blue-700 tabular-nums">
                {formatKoreanWonShort(sim.targetAmount)}
              </span>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <input
                type="number"
                inputMode="numeric"
                step="1000"
                min="1000"
                value={sim.targetAmount}
                onChange={(e) =>
                  updateSim({
                    targetAmount: Math.max(0, Number(e.target.value)),
                  })
                }
                className="w-full sm:flex-1 min-w-0 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-extrabold tabular-nums"
              />
              <div className="grid grid-cols-3 sm:flex items-center gap-1.5 flex-shrink-0">
                {[30000, 50000, 100000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => updateSim({ targetAmount: preset })}
                    className={`px-2.5 py-2 rounded-xl text-xs font-bold border whitespace-nowrap transition ${
                      sim.targetAmount === preset
                        ? "bg-blue-600 text-white border-blue-600"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {preset / 10000}억
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Sliders */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-2">
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-700">
                월 저축·투자액
              </span>
              <span className="text-sm font-extrabold text-blue-700 tabular-nums">
                {formatManwon(effectiveMonthly)}
              </span>
            </div>
            <input
              type="range"
              min="50"
              max="600"
              step="10"
              value={effectiveMonthly}
              onChange={(e) =>
                updateSim({ monthlyInvestOverride: Number(e.target.value) })
              }
              className="w-full accent-blue-600"
            />
            <div className="flex items-center justify-between mt-1.5 text-[11px] text-slate-500">
              <span>자산흐름 기준: {formatManwon(flowMonthlySaving)}</span>
              {sim.monthlyInvestOverride !== null && (
                <button
                  type="button"
                  onClick={() => updateSim({ monthlyInvestOverride: null })}
                  className="text-blue-600 font-bold hover:underline"
                >
                  자동 연동 복원
                </button>
              )}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-700">
                예상 연 수익률 (복리)
              </span>
              <span className="text-sm font-extrabold text-rose-600 tabular-nums">
                연 {sim.expectedAnnualReturn.toFixed(1)}%
              </span>
            </div>
            <input
              type="range"
              min="2"
              max="18"
              step="0.5"
              value={sim.expectedAnnualReturn}
              onChange={(e) =>
                updateSim({ expectedAnnualReturn: Number(e.target.value) })
              }
              className="w-full accent-rose-600"
            />
            <div className="flex justify-between mt-1.5 text-[11px] text-slate-400">
              <span>예적금 3.5%</span>
              <span>균형 7.5%</span>
              <span>S&amp;P 12%+</span>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-700">
                목표 기간 / 저축 증가율
              </span>
              <span className="text-sm font-extrabold text-slate-900 tabular-nums">
                {sim.targetYears}년 · 연 +{sim.annualSalaryGrowth}%
              </span>
            </div>
            <input
              type="range"
              min="3"
              max="30"
              step="1"
              value={sim.targetYears}
              onChange={(e) =>
                updateSim({ targetYears: Number(e.target.value) })
              }
              className="w-full accent-slate-800"
            />
            <div className="flex items-center justify-between mt-1.5 text-[11px] text-slate-500">
              <span>연 저축 증액:</span>
              <div className="flex gap-1">
                {[0, 3, 5].map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => updateSim({ annualSalaryGrowth: g })}
                    className={`px-2 py-0.5 rounded-md font-bold ${
                      sim.annualSalaryGrowth === g
                        ? "bg-slate-900 text-white"
                        : "bg-white border border-slate-200 text-slate-600"
                    }`}
                  >
                    +{g}%
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Growth Area Chart */}
      <section className="toss-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">
              연도별 부부 자산 성장 그래프 (0~30년)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              파란 영역은 복리 포함 총자산, 회색 점선은 순수 납입 원금입니다.
            </p>
          </div>
          {targetPoint && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-bold tabular-nums">
              <Flag className="w-3.5 h-3.5" />
              {sim.targetYears}년 뒤 예상: {formatKoreanWonShort(targetPoint.total)}
            </span>
          )}
        </div>
        <GrowthAreaChart points={points} targetAmount={sim.targetAmount} />
      </section>

      {/* Milestone Cards (5 / 10 / 20 / 30 years) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {milestones.map((m) => {
          if (!m) return null;
          const multiple = m.principal > 0 ? m.total / m.principal : 1;
          const reached = m.total >= sim.targetAmount;
          return (
            <div
              key={m.year}
              className={`toss-card p-5 relative overflow-hidden ${
                reached ? "ring-2 ring-emerald-400/60" : ""
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-extrabold text-slate-500">
                  {m.year}년 뒤 ({2026 + m.year}년)
                </span>
                <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold tabular-nums">
                  ×{multiple.toFixed(2)}배
                </span>
              </div>
              <p className="text-2xl font-black text-slate-900 tabular-nums">
                {formatKoreanWonShort(m.total)}
              </p>
              <div className="mt-3 pt-3 border-t border-slate-100 space-y-1 text-xs tabular-nums">
                <div className="flex justify-between text-slate-500">
                  <span>납입 원금</span>
                  <span className="font-semibold text-slate-700">
                    {formatKoreanWonShort(m.principal)}
                  </span>
                </div>
                <div className="flex justify-between text-rose-600">
                  <span>복리 투자수익</span>
                  <span className="font-bold">
                    +{formatKoreanWonShort(m.profit)}
                  </span>
                </div>
              </div>
              {reached && (
                <div className="mt-3 inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                  <Sparkles className="w-3 h-3" /> 목표 금액 달성 구간
                </div>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}
