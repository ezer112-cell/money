"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { GitBranch } from "lucide-react";
import {
  CoupleFinanceData,
  FlowItem,
  OWNER_SHORT,
  computeFlowItemTotal,
  computeItemNatureBreakdown,
  formatManwon,
  getDominantNature,
  getFlowNatures,
  getFlowStyle,
  getNatureOption,
} from "@/types/finance";

interface FlowRoadmapProps {
  data: CoupleFinanceData;
  items: FlowItem[];
}

interface ArrowLine {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  dashed?: boolean;
}

export function FlowRoadmap({ data, items }: FlowRoadmapProps) {
  const [showZeroAccounts, setShowZeroAccounts] = useState(true);

  const containerRef = useRef<HTMLDivElement>(null);
  const salaryRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const hubRef = useRef<HTMLDivElement | null>(null);
  const accountRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const [arrows, setArrows] = useState<ArrowLine[]>([]);
  const [svgSize, setSvgSize] = useState({ width: 0, height: 0 });

  const flowNatures = getFlowNatures(data.settings);
  const orderedNatureIds = flowNatures.map((n) => n.id);

  const visibleItems = showZeroAccounts
    ? items
    : items.filter((item) => computeFlowItemTotal(item) > 0);

  const totalIncome = data.salaries.reduce(
    (sum, s) => sum + (Number(s.amount) || 0),
    0
  );

  const computeArrows = () => {
    const container = containerRef.current;
    const hubEl = hubRef.current;
    if (!container || !hubEl) return;

    const cRect = container.getBoundingClientRect();
    const hRect = hubEl.getBoundingClientRect();

    const hubLeftX = hRect.left - cRect.left;
    const hubRightX = hRect.right - cRect.left;
    const hubCenterY = hRect.top - cRect.top + hRect.height / 2;

    const nextArrows: ArrowLine[] = [];

    for (const sal of data.salaries) {
      const el = salaryRefs.current[sal.id];
      if (!el) continue;
      const r = el.getBoundingClientRect();
      nextArrows.push({
        id: `sal-${sal.id}`,
        x1: r.right - cRect.left,
        y1: r.top - cRect.top + r.height / 2,
        x2: hubLeftX - 4,
        y2: hubCenterY,
        color: sal.owner === "jinsu" ? "#3B82F6" : "#F43F5E",
      });
    }

    for (const item of visibleItems) {
      const el = accountRefs.current[item.id];
      if (!el) continue;
      const r = el.getBoundingClientRect();
      const dominant = getDominantNature(item, data.settings);
      const style = getFlowStyle(item.owner, dominant, data.settings);
      nextArrows.push({
        id: `acc-${item.id}`,
        x1: hubRightX,
        y1: hubCenterY,
        x2: r.left - cRect.left - 4,
        y2: r.top - cRect.top + r.height / 2,
        color: style.lineHex,
        dashed: computeFlowItemTotal(item) === 0,
      });
    }

    setSvgSize({ width: container.scrollWidth, height: container.scrollHeight });
    setArrows(nextArrows);
  };

  useLayoutEffect(() => {
    computeArrows();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.salaries, visibleItems, data.settings]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const ro = new ResizeObserver(() => {
      computeArrows();
    });
    ro.observe(container);
    window.addEventListener("resize", computeArrows);
    const timer = setTimeout(computeArrows, 80);

    return () => {
      ro.disconnect();
      window.removeEventListener("resize", computeArrows);
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.salaries, visibleItems, data.settings]);

  return (
    <section className="toss-card p-3.5 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-lg bg-slate-900 text-white flex items-center justify-center flex-shrink-0">
            <GitBranch className="w-3.5 h-3.5" />
          </span>
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900 leading-tight">
              자산 흐름 한눈에 보기 로드맵
            </h3>
            <p className="text-[11px] text-slate-500">
              수입 → 모아서 → 통장별 분배 → 자산성격별 금액
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowZeroAccounts((v) => !v)}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
            showZeroAccounts
              ? "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
              : "bg-slate-900 border-slate-900 text-white"
          }`}
        >
          {showZeroAccounts ? "0원 통장 포함" : "0원 통장 숨김"}
        </button>
      </div>

      <div className="overflow-x-auto pb-1.5 -mx-1 px-1">
        <div
          ref={containerRef}
          className="relative min-w-[610px] rounded-2xl bg-[#FAFBFD] border border-slate-200/80 p-3.5 sm:p-4"
        >
          <svg
            width={svgSize.width}
            height={svgSize.height}
            className="absolute inset-0 pointer-events-none z-0 overflow-visible"
            aria-hidden="true"
          >
            <defs>
              {Array.from(new Set(arrows.map((a) => a.color))).map((color) => {
                const safeId = `arrow-${color.replace("#", "")}`;
                return (
                  <marker
                    key={safeId}
                    id={safeId}
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="5.5"
                    markerHeight="5.5"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill={color} />
                  </marker>
                );
              })}
            </defs>

            {arrows.map((a) => {
              const dx = Math.max(18, (a.x2 - a.x1) * 0.45);
              const d = `M ${a.x1} ${a.y1} C ${a.x1 + dx} ${a.y1}, ${
                a.x2 - dx
              } ${a.y2}, ${a.x2} ${a.y2}`;
              const markerId = `url(#arrow-${a.color.replace("#", "")})`;
              return (
                <path
                  key={a.id}
                  d={d}
                  fill="none"
                  stroke={a.color}
                  strokeWidth="1.75"
                  strokeDasharray={a.dashed ? "4 3" : undefined}
                  markerEnd={markerId}
                  opacity={a.dashed ? 0.5 : 0.85}
                />
              );
            })}
          </svg>

          <div className="relative z-10 grid grid-cols-[118px_122px_1fr] gap-x-6 sm:gap-x-8 items-start">
            {/* ZONE 1: ① 수입 */}
            <div className="space-y-2">
              <div className="text-[10px] font-extrabold text-slate-400 tracking-wider text-center">
                ① 수입
              </div>
              {data.salaries.map((sal) => {
                const isJinsu = sal.owner === "jinsu";
                return (
                  <div
                    key={sal.id}
                    ref={(el) => {
                      salaryRefs.current[sal.id] = el;
                    }}
                    className={`rounded-lg px-2.5 py-2 border shadow-2xs ${
                      isJinsu
                        ? "bg-[#D6E8FF] border-[#60A5FA] text-[#1E3A8A]"
                        : "bg-[#FFDDE4] border-[#FB7185] text-[#881337]"
                    }`}
                  >
                    <p className="text-[11px] font-bold opacity-80 leading-tight truncate">
                      {sal.label}
                    </p>
                    <p className="text-sm font-black tabular-nums leading-tight mt-0.5">
                      {formatManwon(sal.amount)}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* ZONE 2: ② 모아서 */}
            <div className="space-y-2">
              <div className="text-[10px] font-extrabold text-slate-400 tracking-wider text-center">
                ② 모아서
              </div>
              <div
                ref={hubRef}
                className="w-full rounded-lg bg-slate-700 text-white px-2.5 py-2.5 shadow-sm border border-slate-800 text-center"
              >
                <p className="text-[10px] font-semibold text-slate-300 truncate">
                  합계 · {data.hub.name}
                </p>
                <p className="text-base font-black tabular-nums leading-tight mt-0.5">
                  {formatManwon(totalIncome)}
                </p>
                <p className="text-[9px] text-slate-300 mt-0.5 truncate">
                  {data.hub.bank}
                </p>
              </div>
            </div>

            {/* ZONE 3: ③ 통장별 분배 ── ④ 자산성격별 금액 */}
            <div className="space-y-1.5">
              <div className="grid grid-cols-[175px_1fr] sm:grid-cols-[195px_1fr] gap-x-4 text-[10px] font-extrabold text-slate-400 tracking-wider px-0.5">
                <span>③ 통장별 분배</span>
                <span>④ 자산성격별 금액</span>
              </div>

              {visibleItems.map((item) => {
                const total = computeFlowItemTotal(item);
                const dominant = getDominantNature(item, data.settings);
                const dominantOpt = getNatureOption(dominant, data.settings);
                const style = getFlowStyle(item.owner, dominant, data.settings);
                const breakdown = computeItemNatureBreakdown(item);
                const allKeys = Array.from(
                  new Set([...orderedNatureIds, ...Object.keys(breakdown)])
                );
                const nonZeroNatures = allKeys.filter(
                  (n) => (breakdown[n] || 0) > 0
                );

                return (
                  <div
                    key={item.id}
                    className="grid grid-cols-[175px_1fr] sm:grid-cols-[195px_1fr] gap-x-4 items-center"
                  >
                    <div
                      ref={(el) => {
                        accountRefs.current[item.id] = el;
                      }}
                      className={`rounded-lg px-2.5 py-1.5 border shadow-2xs relative overflow-hidden flex items-center justify-between gap-1.5 ${style.cardBg} ${style.cardBorder}`}
                    >
                      <div
                        className={`absolute left-0 top-0 bottom-0 w-1 ${style.accentBar}`}
                      />
                      <div className="pl-1 flex items-center gap-1 min-w-0">
                        <span className="text-[10px] font-bold text-slate-500 flex-shrink-0">
                          {OWNER_SHORT[item.owner]}
                        </span>
                        <span className="text-xs font-extrabold text-slate-900 truncate">
                          {item.title.replace(/^(은영|진수)\s+/, "")}
                        </span>
                      </div>
                      <span
                        className={`text-xs font-black tabular-nums whitespace-nowrap flex-shrink-0 ${style.amountText}`}
                      >
                        {formatManwon(total)}
                      </span>
                    </div>

                    <div className="relative flex items-center min-w-0">
                      <div
                        className="absolute -left-4 top-1/2 -translate-y-1/2 w-4 h-[1.5px]"
                        style={{ backgroundColor: style.lineHex, opacity: 0.65 }}
                      />

                      <div className="flex-1 flex flex-wrap items-center gap-1 rounded-lg bg-white border border-slate-200/80 px-2 py-1">
                        {nonZeroNatures.length > 0 ? (
                          nonZeroNatures.map((n) => {
                            const opt = getNatureOption(n, data.settings);
                            return (
                              <span
                                key={n}
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-slate-50 border border-slate-200/70 text-[11px] font-bold text-slate-800 tabular-nums whitespace-nowrap"
                              >
                                <span
                                  className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                                  style={{ backgroundColor: opt.color }}
                                />
                                <span className="text-slate-500 font-semibold">
                                  {opt.label}
                                </span>
                                <span>{formatManwon(breakdown[n])}</span>
                              </span>
                            );
                          })
                        ) : (
                          <span className="text-[11px] text-slate-400 font-medium px-1">
                            {dominantOpt.label} 0만원
                            {item.reserveNote ? ` (${item.reserveNote})` : ""}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
      <p className="text-[10px] text-slate-400 mt-1.5 text-right sm:hidden">
        ← 좌우로 살짝 넘겨 전체 흐름을 볼 수 있어요 →
      </p>
    </section>
  );
}
