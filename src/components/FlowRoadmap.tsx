"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  ChevronsDownUp,
  ChevronsUpDown,
  GitBranch,
} from "lucide-react";
import {
  AssetNature,
  CoupleFinanceData,
  FlowItem,
  NATURE_LABELS,
  NATURE_ORDER,
  OWNER_SHORT,
  computeFlowItemTotal,
  computeItemNatureBreakdown,
  formatManwon,
  getDominantNature,
  getFlowStyle,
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

const NATURE_PILL_STYLE: Record<AssetNature, string> = {
  saving_invest: "bg-blue-700 text-white",
  fixed: "bg-slate-700 text-white",
  living: "bg-rose-500 text-white",
  allowance: "bg-sky-500 text-white",
};

const NATURE_DOT_COLOR: Record<AssetNature, string> = {
  saving_invest: "#1D4ED8",
  fixed: "#475569",
  living: "#F43F5E",
  allowance: "#0EA5E9",
};

export function FlowRoadmap({ data, items }: FlowRoadmapProps) {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [showZeroAccounts, setShowZeroAccounts] = useState(true);

  const containerRef = useRef<HTMLDivElement>(null);
  const salaryRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const hubRef = useRef<HTMLDivElement | null>(null);
  const accountRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const [arrows, setArrows] = useState<ArrowLine[]>([]);
  const [svgSize, setSvgSize] = useState({ width: 0, height: 0 });

  const visibleItems = showZeroAccounts
    ? items
    : items.filter((item) => computeFlowItemTotal(item) > 0);

  const totalIncome = data.salaries.reduce(
    (sum, s) => sum + (Number(s.amount) || 0),
    0
  );

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const allExpanded =
    visibleItems.length > 0 && visibleItems.every((i) => expandedIds[i.id]);

  const toggleExpandAll = () => {
    if (allExpanded) {
      setExpandedIds({});
    } else {
      const next: Record<string, boolean> = {};
      for (const item of visibleItems) {
        next[item.id] = true;
      }
      setExpandedIds(next);
    }
  };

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

    // 1. Salary -> Hub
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

    // 2. Hub -> Account Nodes
    for (const item of visibleItems) {
      const el = accountRefs.current[item.id];
      if (!el) continue;
      const r = el.getBoundingClientRect();
      const dominant = getDominantNature(item);
      const style = getFlowStyle(item.owner, dominant);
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
  }, [data.salaries, visibleItems, expandedIds]);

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
  }, [data.salaries, visibleItems, expandedIds]);

  return (
    <section className="toss-card p-4 sm:p-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-xl bg-slate-900 text-white flex items-center justify-center">
              <GitBranch className="w-4 h-4" />
            </span>
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
              자산 흐름 한눈에 보기 로드맵
            </h3>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            <strong>수입 → 합계(집결) → 통장별 분배 → 자산성격별 요약</strong>{" "}
            순서로 한눈에 확인하고, 각 통장의 <strong>더보기</strong>를 눌러
            세부 항목을 펼쳐보세요.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowZeroAccounts((v) => !v)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
              showZeroAccounts
                ? "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                : "bg-slate-900 border-slate-900 text-white"
            }`}
          >
            {showZeroAccounts ? "0원 통장 포함" : "0원 통장 숨김"}
          </button>
          <button
            type="button"
            onClick={toggleExpandAll}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold transition"
          >
            {allExpanded ? (
              <>
                <ChevronsDownUp className="w-3.5 h-3.5" /> 전체 접기
              </>
            ) : (
              <>
                <ChevronsUpDown className="w-3.5 h-3.5" /> 세부 전체 펼치기
              </>
            )}
          </button>
        </div>
      </div>

      {/* Horizontal Scroll Wrapper for Mobile, Full Canvas on Desktop */}
      <div className="overflow-x-auto pb-2 -mx-1 px-1">
        <div
          ref={containerRef}
          className="relative min-w-[780px] rounded-2xl bg-[#FAFBFD] border border-slate-200/80 p-5 sm:p-6"
        >
          {/* Dynamic SVG Arrow Layer */}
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
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill={color} />
                  </marker>
                );
              })}
            </defs>

            {arrows.map((a) => {
              const dx = Math.max(24, (a.x2 - a.x1) * 0.45);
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
                  strokeWidth="2"
                  strokeDasharray={a.dashed ? "4 3" : undefined}
                  markerEnd={markerId}
                  opacity={a.dashed ? 0.55 : 0.85}
                />
              );
            })}
          </svg>

          {/* 3-Zone Visual Roadmap Grid */}
          <div className="relative z-10 grid grid-cols-[155px_150px_1fr] gap-x-10 items-center">
            {/* ZONE 1: 수입 (월급) */}
            <div className="space-y-4">
              <div className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider text-center">
                ① 수입 (월급)
              </div>
              {data.salaries.map((sal) => {
                const isJinsu = sal.owner === "jinsu";
                return (
                  <div
                    key={sal.id}
                    ref={(el) => {
                      salaryRefs.current[sal.id] = el;
                    }}
                    className={`rounded-xl px-4 py-3.5 border-2 shadow-xs ${
                      isJinsu
                        ? "bg-[#D6E8FF] border-[#60A5FA] text-[#1E3A8A]"
                        : "bg-[#FFDDE4] border-[#FB7185] text-[#881337]"
                    }`}
                  >
                    <p className="text-xs font-bold opacity-80">{sal.label}</p>
                    <p className="text-lg font-black tabular-nums mt-0.5">
                      {formatManwon(sal.amount)}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* ZONE 2: 모아서 (합계 허브) */}
            <div className="flex flex-col items-center">
              <div className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider mb-3">
                ② 모아서 (집결)
              </div>
              <div
                ref={hubRef}
                className="w-full rounded-xl bg-slate-700 text-white px-4 py-4 shadow-md border-2 border-slate-800 text-center"
              >
                <p className="text-[11px] font-semibold text-slate-300">
                  합계 · {data.hub.name}
                </p>
                <p className="text-xl font-black tabular-nums mt-0.5">
                  {formatManwon(totalIncome)}
                </p>
                <p className="text-[10px] text-slate-300 mt-1 truncate">
                  {data.hub.bank} {data.hub.accountNumber}
                </p>
              </div>
            </div>

            {/* ZONE 3: 통장별 분배 ── 자산성격별 포함 금액 + 더보기 */}
            <div className="space-y-2.5">
              <div className="grid grid-cols-[195px_1fr] gap-x-6 text-[11px] font-extrabold text-slate-400 uppercase tracking-wider px-1">
                <span>③ 통장별 분배</span>
                <span>④ 자산성격별 포함 금액 &amp; 세부항목</span>
              </div>

              {visibleItems.map((item) => {
                const total = computeFlowItemTotal(item);
                const dominant = getDominantNature(item);
                const style = getFlowStyle(item.owner, dominant);
                const breakdown = computeItemNatureBreakdown(item);
                const nonZeroNatures = NATURE_ORDER.filter(
                  (n) => breakdown[n] > 0
                );
                const isExpanded = Boolean(expandedIds[item.id]);

                return (
                  <div
                    key={item.id}
                    className="grid grid-cols-[195px_1fr] gap-x-6 items-center"
                  >
                    {/* Account Box Node */}
                    <div
                      ref={(el) => {
                        accountRefs.current[item.id] = el;
                      }}
                      className={`rounded-xl px-3.5 py-2.5 border-2 shadow-xs relative overflow-hidden ${style.cardBg} ${style.cardBorder}`}
                    >
                      <div
                        className={`absolute left-0 top-0 bottom-0 w-1.5 ${style.accentBar}`}
                      />
                      <div className="pl-1.5">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[10px] font-bold text-slate-600">
                            {OWNER_SHORT[item.owner]}
                          </span>
                          {item.reserveNote && (
                            <span className="text-[10px] font-semibold bg-white/80 text-slate-600 px-1.5 py-0.5 rounded">
                              {item.reserveNote}
                            </span>
                          )}
                        </div>
                        <p className="text-xs sm:text-[13px] font-extrabold text-slate-900 leading-tight truncate mt-0.5">
                          {item.title}
                        </p>
                        <p
                          className={`text-base font-black tabular-nums leading-tight mt-0.5 ${style.amountText}`}
                        >
                          {formatManwon(total)}
                        </p>
                      </div>
                    </div>

                    {/* Connector Dash + Nature Summary + 더보기 Toggle */}
                    <div className="relative flex items-center">
                      {/* Connector line between account box and summary panel */}
                      <div
                        className="absolute -left-6 top-1/2 -translate-y-1/2 w-6 h-[2px]"
                        style={{ backgroundColor: style.lineHex, opacity: 0.65 }}
                      />

                      <div className="flex-1 rounded-xl bg-white border border-slate-200 px-3.5 py-2.5 shadow-2xs">
                        <div className="flex items-center justify-between gap-2">
                          {/* Nature Breakdown Chips */}
                          <div className="flex flex-wrap items-center gap-1.5">
                            {nonZeroNatures.length > 0 ? (
                              nonZeroNatures.map((n) => (
                                <span
                                  key={n}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200/80 text-xs font-bold text-slate-800 tabular-nums"
                                >
                                  <span
                                    className="w-2 h-2 rounded-full flex-shrink-0"
                                    style={{
                                      backgroundColor: NATURE_DOT_COLOR[n],
                                    }}
                                  />
                                  <span className="text-slate-500 font-semibold">
                                    {NATURE_LABELS[n]}
                                  </span>
                                  <span>{formatManwon(breakdown[n])}</span>
                                </span>
                              ))
                            ) : (
                              <span className="text-xs text-slate-400 font-medium">
                                {NATURE_LABELS[dominant]} · 0만원
                                {item.reserveNote
                                  ? ` (${item.reserveNote})`
                                  : ""}
                              </span>
                            )}
                          </div>

                          {/* 더보기 / 접기 Button */}
                          <button
                            type="button"
                            onClick={() => toggleExpand(item.id)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold flex-shrink-0 transition ${
                              isExpanded
                                ? "bg-slate-900 text-white"
                                : "bg-slate-100 hover:bg-slate-200 text-slate-700"
                            }`}
                          >
                            <span>
                              {isExpanded
                                ? "접기"
                                : `더보기 (${item.subItems.length})`}
                            </span>
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>

                        {/* Expanded Sub-items List */}
                        {isExpanded && (
                          <div className="mt-2.5 pt-2.5 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            {item.subItems.map((sub) => (
                              <div
                                key={sub.id}
                                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50/90 text-xs"
                              >
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold flex-shrink-0 ${
                                      NATURE_PILL_STYLE[sub.nature]
                                    }`}
                                  >
                                    {NATURE_LABELS[sub.nature]}
                                  </span>
                                  <span className="font-semibold text-slate-700 truncate">
                                    {sub.name}
                                  </span>
                                </div>
                                <span className="font-extrabold text-slate-900 tabular-nums flex-shrink-0">
                                  {formatManwon(sub.amount)}
                                </span>
                              </div>
                            ))}
                          </div>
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
      <p className="text-[11px] text-slate-400 mt-2 text-right sm:hidden">
        ← 좌우로 스크롤하여 전체 로드맵을 볼 수 있습니다 →
      </p>
    </section>
  );
}
