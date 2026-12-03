"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  BarChart3,
  CalendarCheck2,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import {
  CoupleFinanceData,
  formatManwon,
  getLedgerMonthTotals,
  getPendingReimbursement,
  getTotalMonthlySavingInvest,
} from "@/types/finance";
import {
  MonthlySavingsBarChart,
  MonthlyTrendChart,
  MonthlyTrendPoint,
  ProgressRing,
} from "./Charts";

interface SavingsTabProps {
  data: CoupleFinanceData;
  onChange: (updater: (prev: CoupleFinanceData) => CoupleFinanceData) => void;
  onJumpToLedgerMonth?: (month: number) => void;
}

export function SavingsTab({
  data,
  onChange,
  onJumpToLedgerMonth,
}: SavingsTabProps) {
  const [chartMode, setChartMode] = useState<"compare" | "cumulative">(
    "compare"
  );

  const year = data.annualGoal.targetYear || 2026;
  const entries = data.ledgerEntries || [];

  const totalPendingReimburse = useMemo(() => {
    const sum = entries.reduce((acc, e) => acc + getPendingReimbursement(e), 0);
    return Math.round(sum * 10) / 10;
  }, [entries]);

  const {
    savingPoints,
    trendPoints,
    totalFixed,
    totalVariable,
    grandTotalSaving,
    grandTotalExpense,
    monthLedgerMeta,
  } = useMemo(() => {
    let cumulative = 0;
    let fixedSum = 0;
    let varSum = 0;
    let expSum = 0;

    const sorted = [...data.monthlySavings].sort((a, b) => a.month - b.month);
    const metaMap: Record<
      number,
      { count: number; effectiveExpense: number; fromLedger: boolean }
    > = {};

    const sPts = sorted.map((rec) => {
      const f = Number(rec.fixedSaving) || 0;
      const v = Number(rec.variableSaving) || 0;
      fixedSum += f;
      varSum += v;
      cumulative += f + v;

      const led = getLedgerMonthTotals(entries, year, rec.month);
      const fromLedger = led.count > 0;
      const monthExp = fromLedger
        ? led.effectiveExpense
        : Math.max(0, Number(rec.manualExpense) || 0);
      expSum += monthExp;

      metaMap[rec.month] = {
        count: led.count,
        effectiveExpense: monthExp,
        fromLedger,
      };

      return {
        month: rec.month,
        fixed: f,
        variable: v,
        cumulative: Math.round(cumulative * 10) / 10,
      };
    });

    const tPts: MonthlyTrendPoint[] = sPts.map((sp) => ({
      month: sp.month,
      saving: Math.round((sp.fixed + sp.variable) * 10) / 10,
      expense: metaMap[sp.month]?.effectiveExpense || 0,
      fromLedger: Boolean(metaMap[sp.month]?.fromLedger),
    }));

    return {
      savingPoints: sPts,
      trendPoints: tPts,
      totalFixed: Math.round(fixedSum * 10) / 10,
      totalVariable: Math.round(varSum * 10) / 10,
      grandTotalSaving: Math.round(cumulative * 10) / 10,
      grandTotalExpense: Math.round(expSum * 10) / 10,
      monthLedgerMeta: metaMap,
    };
  }, [data.monthlySavings, entries, year]);

  const target = Math.max(1, data.annualGoal.targetAmount);
  const progressPct = (grandTotalSaving / target) * 100;
  const remaining = Math.max(
    0,
    Math.round((data.annualGoal.targetAmount - grandTotalSaving) * 10) / 10
  );
  const totalOutflow = grandTotalSaving + grandTotalExpense;
  const avgSaveRatio =
    totalOutflow > 0 ? (grandTotalSaving / totalOutflow) * 100 : 0;

  const updateMonth = (
    month: number,
    field: "fixedSaving" | "variableSaving" | "manualExpense" | "memo",
    value: number | string
  ) => {
    onChange((prev) => ({
      ...prev,
      monthlySavings: prev.monthlySavings.map((m) =>
        m.month === month
          ? {
              ...m,
              [field]:
                field === "memo"
                  ? String(value)
                  : Math.max(0, Number(value) || 0),
            }
          : m
      ),
    }));
  };

  const applyFlowFixedToAll = () => {
    const flowMonthlySaving = getTotalMonthlySavingInvest(
      data.flowItems,
      data.settings
    );
    onChange((prev) => ({
      ...prev,
      monthlySavings: prev.monthlySavings.map((m) => ({
        ...m,
        fixedSaving: flowMonthlySaving,
      })),
    }));
  };

  return (
    <div className="space-y-6">
      {/* 1. Dark Hero Banner: 저축 + 지출 연간 통합 요약 */}
      <section className="dark-hero-card rounded-3xl p-5 sm:p-7 text-white">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 text-sky-200 text-xs font-semibold mb-2">
              <TrendingUp className="w-3.5 h-3.5" />
              {year}년 부부 월별 저축 · 지출 통합 추이
            </span>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight tabular-nums">
              연간 저축{" "}
              <span className="text-sky-300">
                {formatManwon(grandTotalSaving)}
              </span>
              <span className="text-slate-400 mx-2 font-normal text-xl">·</span>
              실지출{" "}
              <span className="text-rose-300">
                {formatManwon(grandTotalExpense)}
              </span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-1.5">
              4번 <strong>부부 가계부</strong>에 건별로 입력한 월 실지출(대납
              정산 제외)이 자동으로 연동되어 월별 추이를 한눈에 보여줍니다.
            </p>
          </div>

          {totalPendingReimburse > 0 && onJumpToLedgerMonth && (
            <button
              type="button"
              onClick={() => onJumpToLedgerMonth(12)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-amber-200 text-xs font-bold transition flex-shrink-0"
            >
              <AlertCircle className="w-4 h-4" />
              미정산 대기금 {formatManwon(totalPendingReimburse)} 확인 →
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5 tabular-nums">
          <div className="rounded-2xl bg-white/10 px-4 py-3 border border-white/10">
            <p className="text-[11px] text-sky-200 font-medium">월 평균 저축</p>
            <p className="text-lg sm:text-xl font-extrabold text-white mt-0.5">
              {formatManwon(grandTotalSaving / 12)}
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 px-4 py-3 border border-white/10">
            <p className="text-[11px] text-rose-200 font-medium">
              월 평균 실지출
            </p>
            <p className="text-lg sm:text-xl font-extrabold text-white mt-0.5">
              {formatManwon(grandTotalExpense / 12)}
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 px-4 py-3 border border-white/10">
            <p className="text-[11px] text-emerald-200 font-medium">
              연간 저축 비중
            </p>
            <p className="text-lg sm:text-xl font-extrabold text-emerald-300 mt-0.5">
              {avgSaveRatio.toFixed(1)}%
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 px-4 py-3 border border-white/10">
            <p className="text-[11px] text-slate-300 font-medium">
              4,500만 목표 달성률
            </p>
            <p className="text-lg sm:text-xl font-extrabold text-white mt-0.5">
              {progressPct.toFixed(1)}%
            </p>
          </div>
        </div>
      </section>

      {/* 2. Integrated Monthly Chart (Switch between 저축 vs 실지출 / 누적 저축 목표선) */}
      <section className="toss-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-blue-600" />
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                {chartMode === "compare"
                  ? "월별 저축 vs 실지출 비교 추이 (1~12월)"
                  : "월별 고정·비고정 저축 & 누적 목표선"}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {chartMode === "compare"
                  ? "각 월을 클릭하거나 마우스를 올리면 상세 저축·실지출과 저축 비중을 확인할 수 있습니다."
                  : "매월 쌓이는 고정+비고정 저축액이 연간 목표선에 도달하는 흐름입니다."}
              </p>
            </div>
          </div>

          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setChartMode("compare")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                chartMode === "compare"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              저축 vs 실지출
            </button>
            <button
              type="button"
              onClick={() => setChartMode("cumulative")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                chartMode === "cumulative"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              누적 저축·목표선
            </button>
          </div>
        </div>

        {chartMode === "compare" ? (
          <MonthlyTrendChart
            points={trendPoints}
            onSelectMonth={onJumpToLedgerMonth}
          />
        ) : (
          <MonthlySavingsBarChart
            points={savingPoints}
            targetAmount={data.annualGoal.targetAmount}
          />
        )}
      </section>

      {/* 3. Annual Savings Goal Tracker Ring */}
      <section className="toss-card p-5 sm:p-6">
        <div className="flex flex-col md:flex-row items-center gap-6">
          <ProgressRing
            percent={progressPct}
            label={progressPct >= 100 ? "목표 달성!" : "연간 달성률"}
            subLabel={`${formatManwon(grandTotalSaving)} / ${formatManwon(
              data.annualGoal.targetAmount
            )}`}
            color={progressPct >= 100 ? "#10B981" : "#2563EB"}
            size={156}
          />

          <div className="flex-1 w-full space-y-3.5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-600 bg-rose-50 px-2.5 py-1 rounded-full">
                  <Target className="w-3.5 h-3.5" />
                  {data.annualGoal.title}
                </span>
                <h3 className="text-xl sm:text-2xl font-black text-slate-900 mt-1 tabular-nums">
                  {formatManwon(data.annualGoal.targetAmount)} 모으기 트래커
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {data.annualGoal.memo}
                </p>
              </div>
              <button
                type="button"
                onClick={applyFlowFixedToAll}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold transition"
              >
                <Sparkles className="w-3.5 h-3.5" />
                자산흐름 월 저축투자 일괄 반영
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums">
              <div className="rounded-2xl bg-blue-50/80 border border-blue-100 p-3">
                <p className="text-xs font-semibold text-blue-700">
                  고정 저축 누계
                </p>
                <p className="text-lg font-extrabold text-blue-900 mt-0.5">
                  {formatManwon(totalFixed)}
                </p>
                <p className="text-[11px] text-blue-600/80">
                  목표 {formatManwon(data.annualGoal.fixedSavingTarget)}
                </p>
              </div>
              <div className="rounded-2xl bg-rose-50/80 border border-rose-100 p-3">
                <p className="text-xs font-semibold text-rose-700">
                  비고정 저축 누계
                </p>
                <p className="text-lg font-extrabold text-rose-900 mt-0.5">
                  {formatManwon(totalVariable)}
                </p>
                <p className="text-[11px] text-rose-600/80">
                  목표 {formatManwon(data.annualGoal.variableSavingTarget)}
                </p>
              </div>
              <div className="rounded-2xl bg-slate-100 border border-slate-200 p-3">
                <p className="text-xs font-semibold text-slate-600">
                  {remaining === 0 ? "목표 초과 달성" : "목표까지 남은 금액"}
                </p>
                <p
                  className={`text-lg font-extrabold mt-0.5 ${
                    remaining === 0 ? "text-emerald-600" : "text-slate-900"
                  }`}
                >
                  {remaining === 0
                    ? `+${formatManwon(
                        grandTotalSaving - data.annualGoal.targetAmount
                      )}`
                    : formatManwon(remaining)}
                </p>
                <p className="text-[11px] text-slate-500">
                  월 평균 {formatManwon(grandTotalSaving / 12)} 저축
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. 1~12월 통합 요약 & 입력표 */}
      <section className="toss-card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarCheck2 className="w-4 h-4 text-blue-600" />
            <h3 className="text-base font-extrabold text-slate-900">
              {year}년 월별 저축 · 실지출 통합표 (단위: 만원)
            </h3>
          </div>
          <span className="text-xs text-slate-500">
            가계부 건별 내역이 있는 월은 <strong>자동 집계</strong>됩니다.
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 font-bold border-b border-slate-100">
              <tr>
                <th className="py-3 px-4 text-left w-14">월</th>
                <th className="py-3 px-2.5 text-right">고정 저축</th>
                <th className="py-3 px-2.5 text-right">비고정 저축</th>
                <th className="py-3 px-2.5 text-right">월 저축</th>
                <th className="py-3 px-2.5 text-right">월 실지출</th>
                <th className="py-3 px-2.5 text-right">저축비중</th>
                <th className="py-3 px-2.5 text-right">누적 저축</th>
                <th className="py-3 px-4 text-left min-w-[140px]">메모</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {savingPoints.map((pt) => {
                const record = data.monthlySavings.find(
                  (m) => m.month === pt.month
                );
                const meta = monthLedgerMeta[pt.month];
                const monthSaving = pt.fixed + pt.variable;
                const monthExp = meta?.effectiveExpense || 0;
                const ratio =
                  monthSaving + monthExp > 0
                    ? (monthSaving / (monthSaving + monthExp)) * 100
                    : 0;

                return (
                  <tr
                    key={pt.month}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-2.5 px-4 font-extrabold text-slate-800 whitespace-nowrap">
                      {pt.month}월
                    </td>
                    <td className="py-2 px-2.5 text-right">
                      <input
                        type="number"
                        min="0"
                        value={pt.fixed}
                        onChange={(e) =>
                          updateMonth(
                            pt.month,
                            "fixedSaving",
                            Number(e.target.value)
                          )
                        }
                        aria-label={`${pt.month}월 고정 저축`}
                        className="w-16 sm:w-20 text-right rounded-lg border border-blue-200 bg-blue-50/40 px-2 py-1 text-xs sm:text-sm font-bold text-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-300"
                      />
                    </td>
                    <td className="py-2 px-2.5 text-right">
                      <input
                        type="number"
                        min="0"
                        value={pt.variable}
                        onChange={(e) =>
                          updateMonth(
                            pt.month,
                            "variableSaving",
                            Number(e.target.value)
                          )
                        }
                        aria-label={`${pt.month}월 비고정 저축`}
                        className="w-16 sm:w-20 text-right rounded-lg border border-rose-200 bg-rose-50/40 px-2 py-1 text-xs sm:text-sm font-bold text-rose-900 focus:outline-none focus:ring-2 focus:ring-rose-300"
                      />
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-extrabold text-blue-700 whitespace-nowrap">
                      {formatManwon(monthSaving)}
                    </td>
                    <td className="py-2 px-2.5 text-right whitespace-nowrap">
                      {meta?.fromLedger ? (
                        <button
                          type="button"
                          onClick={() => onJumpToLedgerMonth?.(pt.month)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-extrabold transition"
                          title="4번 부부 가계부에서 상세 보기"
                        >
                          <span>{formatManwon(monthExp)}</span>
                          <span className="text-[10px] font-semibold opacity-75">
                            ({meta.count}건)
                          </span>
                          <ArrowUpRight className="w-3 h-3" />
                        </button>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <input
                            type="number"
                            min="0"
                            step="1"
                            value={record?.manualExpense ?? 0}
                            onChange={(e) =>
                              updateMonth(
                                pt.month,
                                "manualExpense",
                                Number(e.target.value)
                              )
                            }
                            aria-label={`${pt.month}월 참고 실지출`}
                            className="w-16 sm:w-20 text-right rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs sm:text-sm font-bold text-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-200"
                          />
                          {onJumpToLedgerMonth && (
                            <button
                              type="button"
                              onClick={() => onJumpToLedgerMonth(pt.month)}
                              className="p-1 text-slate-400 hover:text-blue-600"
                              title={`${pt.month}월 가계부 입력하러 가기`}
                            >
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-bold text-slate-600 text-xs">
                      {ratio.toFixed(0)}%
                    </td>
                    <td
                      className={`py-2.5 px-2.5 text-right font-bold whitespace-nowrap ${
                        pt.cumulative >= data.annualGoal.targetAmount
                          ? "text-emerald-600"
                          : "text-slate-600"
                      }`}
                    >
                      {formatManwon(pt.cumulative)}
                    </td>
                    <td className="py-2 px-4">
                      <input
                        type="text"
                        placeholder="메모..."
                        value={record?.memo || ""}
                        onChange={(e) =>
                          updateMonth(pt.month, "memo", e.target.value)
                        }
                        className="w-full rounded-lg border border-transparent hover:border-slate-200 focus:border-blue-300 bg-transparent focus:bg-white px-2 py-1 text-xs text-slate-700 focus:outline-none"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
