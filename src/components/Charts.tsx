"use client";

import React, { useState } from "react";
import { formatKoreanWonShort, formatManwon } from "@/types/finance";

export interface DonutSlice {
  id: string;
  label: string;
  value: number;
  color: string;
  subLabel?: string;
}

interface DonutChartProps {
  title: string;
  subtitle?: string;
  slices: DonutSlice[];
  centerLabel?: string;
  unitFormatter?: (val: number) => string;
  size?: number;
  selectedId?: string | null;
  onSelectSlice?: (id: string) => void;
  headerRight?: React.ReactNode;
}

export function DonutChart({
  title,
  subtitle,
  slices,
  centerLabel = "합계",
  unitFormatter = formatManwon,
  size = 196,
  selectedId = null,
  onSelectSlice,
  headerRight,
}: DonutChartProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const validSlices = slices.filter((s) => s.value > 0);
  const total = validSlices.reduce((acc, s) => acc + s.value, 0);

  const radius = 72;
  const strokeWidth = 26;
  const circumference = 2 * Math.PI * radius;

  const focusedId = hoveredId ?? selectedId;
  const activeSlice = validSlices.find((s) => s.id === focusedId) || null;

  let cumulativePercent = 0;

  return (
    <div className="toss-card p-5 flex flex-col">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-slate-900">{title}</h3>
          {subtitle && (
            <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
          )}
        </div>
        {headerRight}
      </div>

      {total <= 0 ? (
        <div className="flex-1 flex items-center justify-center py-10 text-sm text-slate-400">
          표시할 금액 데이터가 없습니다.
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row items-center gap-6">
          {/* SVG Donut */}
          <div
            className="relative flex-shrink-0 flex items-center justify-center"
            style={{ width: size, height: size }}
          >
            <svg
              viewBox="0 0 200 200"
              className="w-full h-full -rotate-90 overflow-visible"
              role="img"
              aria-label={title}
            >
              <circle
                cx="100"
                cy="100"
                r={radius}
                fill="none"
                stroke="#F1F5F9"
                strokeWidth={strokeWidth}
              />
              {validSlices.map((slice) => {
                const percent = slice.value / total;
                const dashLength = Math.max(0, percent * circumference - 1.5);
                const dashOffset = -cumulativePercent * circumference;
                cumulativePercent += percent;
                const isFocused = focusedId === slice.id;
                const isDimmed = hoveredId !== null && hoveredId !== slice.id;

                return (
                  <circle
                    key={slice.id}
                    cx="100"
                    cy="100"
                    r={radius}
                    fill="none"
                    stroke={slice.color}
                    strokeWidth={isFocused ? strokeWidth + 6 : strokeWidth}
                    strokeDasharray={`${dashLength} ${circumference}`}
                    strokeDashoffset={dashOffset}
                    strokeLinecap="butt"
                    className="transition-all duration-200 cursor-pointer"
                    style={{ opacity: isDimmed ? 0.35 : 1 }}
                    onMouseEnter={() => setHoveredId(slice.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onClick={() => {
                      if (onSelectSlice) {
                        onSelectSlice(slice.id);
                      } else {
                        setHoveredId((prev) =>
                          prev === slice.id ? null : slice.id
                        );
                      }
                    }}
                  />
                );
              })}
            </svg>

            {/* Center readout */}
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
              <span className="text-[11px] font-medium text-slate-500 truncate max-w-[110px]">
                {activeSlice ? activeSlice.label : centerLabel}
              </span>
              <span className="text-base sm:text-lg font-extrabold text-slate-900 tabular-nums leading-tight mt-0.5">
                {unitFormatter(activeSlice ? activeSlice.value : total)}
              </span>
              {activeSlice && (
                <span
                  className="text-xs font-bold tabular-nums mt-0.5"
                  style={{ color: activeSlice.color }}
                >
                  {((activeSlice.value / total) * 100).toFixed(1)}%
                </span>
              )}
            </div>
          </div>

          {/* Interactive Legend */}
          <div className="flex-1 w-full space-y-2">
            {validSlices.map((slice) => {
              const pct = ((slice.value / total) * 100).toFixed(1);
              const isSelected = selectedId === slice.id;
              const isHovered = hoveredId === slice.id;
              return (
                <button
                  key={slice.id}
                  type="button"
                  onMouseEnter={() => setHoveredId(slice.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={() => {
                    if (onSelectSlice) {
                      onSelectSlice(slice.id);
                    } else {
                      setHoveredId((prev) =>
                        prev === slice.id ? null : slice.id
                      );
                    }
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-left transition-all ${
                    isSelected
                      ? "bg-blue-50 ring-2 ring-blue-400/70"
                      : isHovered
                      ? "bg-slate-100"
                      : "hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-3 h-3 rounded-full flex-shrink-0"
                      style={{ backgroundColor: slice.color }}
                    />
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-semibold text-slate-800 truncate flex items-center gap-1.5">
                        <span>{slice.label}</span>
                        {isSelected && onSelectSlice && (
                          <span className="text-[10px] font-extrabold text-blue-600 bg-white px-1.5 py-0.5 rounded-md">
                            선택됨
                          </span>
                        )}
                      </p>
                      {slice.subLabel && (
                        <p className="text-[11px] text-slate-400 truncate">
                          {slice.subLabel}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-xs sm:text-sm font-bold text-slate-900 tabular-nums">
                      {unitFormatter(slice.value)}
                    </p>
                    <p className="text-[11px] font-medium text-slate-500 tabular-nums">
                      {pct}%
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

interface ProgressRingProps {
  percent: number;
  label: string;
  subLabel: string;
  color?: string;
  size?: number;
}

export function ProgressRing({
  percent,
  label,
  subLabel,
  color = "#2563EB",
  size = 156,
}: ProgressRingProps) {
  const clamped = Math.max(0, Math.min(100, percent));
  const r = 60;
  const stroke = 14;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;

  return (
    <div
      className="relative flex items-center justify-center flex-shrink-0"
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 150 150" className="w-full h-full -rotate-90">
        <circle
          cx="75"
          cy="75"
          r={r}
          fill="none"
          stroke="#E2E8F0"
          strokeWidth={stroke}
        />
        <circle
          cx="75"
          cy="75"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeDasharray={c}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
        <span className="text-2xl font-extrabold text-slate-900 tabular-nums">
          {percent.toFixed(1)}%
        </span>
        <span className="text-xs font-semibold text-slate-600 mt-0.5">
          {label}
        </span>
        <span className="text-[10px] text-slate-400">{subLabel}</span>
      </div>
    </div>
  );
}

interface MonthlyBarPoint {
  month: number;
  fixed: number;
  variable: number;
  cumulative: number;
}

interface MonthlySavingsBarChartProps {
  points: MonthlyBarPoint[];
  targetAmount: number;
}

export function MonthlySavingsBarChart({
  points,
  targetAmount,
}: MonthlySavingsBarChartProps) {
  const [activeMonth, setActiveMonth] = useState<number | null>(null);

  const maxCum = Math.max(
    targetAmount * 1.08,
    ...points.map((p) => p.cumulative),
    100
  );
  const maxMonthly = Math.max(...points.map((p) => p.fixed + p.variable), 100);

  const W = 680;
  const H = 250;
  const padL = 48;
  const padR = 20;
  const padT = 24;
  const padB = 34;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;

  const targetY = padT + chartH * (1 - targetAmount / maxCum);

  const cumLinePoints = points
    .map((p, idx) => {
      const x = padL + ((idx + 0.5) / points.length) * chartW;
      const y = padT + chartH * (1 - p.cumulative / maxCum);
      return `${x},${y}`;
    })
    .join(" ");

  const activePoint =
    points.find((p) => p.month === activeMonth) || points[points.length - 1];

  return (
    <div className="w-full">
      {/* Live Info Bar */}
      {activePoint && (
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs">
          <span className="font-bold text-slate-800">
            {activePoint.month}월 기준 현황
          </span>
          <div className="flex flex-wrap items-center gap-3 tabular-nums">
            <span className="text-blue-700 font-semibold">
              고정 {formatManwon(activePoint.fixed)}
            </span>
            <span className="text-rose-600 font-semibold">
              비고정 {formatManwon(activePoint.variable)}
            </span>
            <span className="text-slate-900 font-extrabold">
              누적 {formatManwon(activePoint.cumulative)}
            </span>
          </div>
        </div>
      )}

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full min-w-[520px] h-auto select-none"
        >
          {/* Y-axis gridlines */}
          {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
            const val = Math.round(maxCum * ratio);
            const y = padT + chartH * (1 - ratio);
            return (
              <g key={ratio}>
                <line
                  x1={padL}
                  y1={y}
                  x2={W - padR}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeDasharray="3 3"
                />
                <text
                  x={padL - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 text-[10px] tabular-nums"
                >
                  {val.toLocaleString()}
                </text>
              </g>
            );
          })}

          {/* Target horizontal line */}
          <line
            x1={padL}
            y1={targetY}
            x2={W - padR}
            y2={targetY}
            stroke="#E11D48"
            strokeWidth="1.75"
            strokeDasharray="5 4"
          />
          <rect
            x={W - padR - 118}
            y={Math.max(4, targetY - 22)}
            width="116"
            height="18"
            rx="9"
            fill="#FFE4E6"
          />
          <text
            x={W - padR - 60}
            y={Math.max(16, targetY - 10)}
            textAnchor="middle"
            className="fill-rose-700 text-[10px] font-bold"
          >
            목표 {targetAmount.toLocaleString()}만원
          </text>

          {/* Monthly stacked bars (scaled to bottom 45% height for clarity) */}
          {points.map((p, idx) => {
            const slotW = chartW / points.length;
            const barW = Math.min(24, slotW * 0.55);
            const x = padL + idx * slotW + (slotW - barW) / 2;
            const totalBarMaxH = chartH * 0.42;
            const fixedH = (p.fixed / maxMonthly) * totalBarMaxH;
            const varH = (p.variable / maxMonthly) * totalBarMaxH;
            const baseY = padT + chartH;
            const isHovered = activeMonth === p.month;

            return (
              <g
                key={p.month}
                className="cursor-pointer"
                onMouseEnter={() => setActiveMonth(p.month)}
                onClick={() => setActiveMonth(p.month)}
              >
                <rect
                  x={padL + idx * slotW}
                  y={padT}
                  width={slotW}
                  height={chartH}
                  fill={isHovered ? "rgba(59,130,246,0.06)" : "transparent"}
                  rx="6"
                />
                {/* Fixed bar */}
                <rect
                  x={x}
                  y={baseY - fixedH}
                  width={barW}
                  height={Math.max(0, fixedH)}
                  rx="3"
                  fill="#60A5FA"
                  opacity={isHovered ? 1 : 0.85}
                />
                {/* Variable bar stacked on top */}
                <rect
                  x={x}
                  y={baseY - fixedH - varH}
                  width={barW}
                  height={Math.max(0, varH)}
                  rx="3"
                  fill="#FB7185"
                  opacity={isHovered ? 1 : 0.85}
                />
                {/* Month label */}
                <text
                  x={padL + (idx + 0.5) * slotW}
                  y={H - 12}
                  textAnchor="middle"
                  className={`text-[11px] font-semibold ${
                    isHovered ? "fill-blue-700" : "fill-slate-500"
                  }`}
                >
                  {p.month}월
                </text>
              </g>
            );
          })}

          {/* Cumulative line */}
          <polyline
            fill="none"
            stroke="#1E293B"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={cumLinePoints}
          />
          {points.map((p, idx) => {
            const x = padL + ((idx + 0.5) / points.length) * chartW;
            const y = padT + chartH * (1 - p.cumulative / maxCum);
            const isHovered = activeMonth === p.month;
            return (
              <circle
                key={`dot-${p.month}`}
                cx={x}
                cy={y}
                r={isHovered ? 5.5 : 3.5}
                fill={p.cumulative >= targetAmount ? "#10B981" : "#1E293B"}
                stroke="#FFFFFF"
                strokeWidth="2"
                className="cursor-pointer transition-all"
                onMouseEnter={() => setActiveMonth(p.month)}
                onClick={() => setActiveMonth(p.month)}
              />
            );
          })}
        </svg>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-center gap-4 mt-2 text-xs text-slate-600">
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-[#60A5FA]" />월 고정 저축
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-[#FB7185]" />월 비고정 저축
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-slate-800 inline-block" />
          연간 누적 저축선
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-rose-600 inline-block border-t border-dashed border-rose-600" />
          목표선 ({formatManwon(targetAmount)})
        </span>
      </div>
    </div>
  );
}

export interface MonthlyTrendPoint {
  month: number;
  saving: number; // 고정+비고정 저축 (만원)
  expense: number; // 실지출 (만원)
  fromLedger: boolean; // true면 4번 부부 가계부 자동 집계
}

interface MonthlyTrendChartProps {
  points: MonthlyTrendPoint[];
  onSelectMonth?: (month: number) => void;
}

export function MonthlyTrendChart({
  points,
  onSelectMonth,
}: MonthlyTrendChartProps) {
  const [activeMonth, setActiveMonth] = useState<number | null>(null);

  const maxVal = Math.max(
    ...points.map((p) => Math.max(p.saving, p.expense)),
    100
  );
  const roundedMax = Math.ceil(maxVal / 50) * 50;

  const W = 700;
  const H = 250;
  const padL = 46;
  const padR = 16;
  const padT = 22;
  const padB = 34;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;

  const activePoint =
    points.find((p) => p.month === activeMonth) || points[points.length - 1];

  const activeTotalOut = activePoint
    ? activePoint.saving + activePoint.expense
    : 0;
  const activeSaveRate =
    activeTotalOut > 0 && activePoint
      ? (activePoint.saving / activeTotalOut) * 100
      : 0;

  return (
    <div className="w-full">
      {activePoint && (
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-extrabold text-slate-900">
              {activePoint.month}월 저축 · 지출 비교
            </span>
            {activePoint.fromLedger && (
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                가계부 자동연동
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3 tabular-nums">
            <span className="text-blue-700 font-bold">
              저축 {formatManwon(activePoint.saving)}
            </span>
            <span className="text-rose-600 font-bold">
              실지출 {formatManwon(activePoint.expense)}
            </span>
            <span className="text-slate-700 font-extrabold">
              저축비중 {activeSaveRate.toFixed(1)}%
            </span>
            {onSelectMonth && (
              <button
                type="button"
                onClick={() => onSelectMonth(activePoint.month)}
                className="text-blue-600 hover:underline font-bold"
              >
                {activePoint.month}월 가계부 →
              </button>
            )}
          </div>
        </div>
      )}

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full min-w-[540px] h-auto select-none"
        >
          {/* Horizontal gridlines */}
          {[0, 0.25, 0.5, 0.75, 1].map((r) => {
            const val = Math.round(roundedMax * r);
            const y = padT + chartH * (1 - r);
            return (
              <g key={r}>
                <line
                  x1={padL}
                  y1={y}
                  x2={W - padR}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeDasharray="3 3"
                />
                <text
                  x={padL - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 text-[10px] tabular-nums"
                >
                  {val.toLocaleString()}
                </text>
              </g>
            );
          })}

          {points.map((p, idx) => {
            const slotW = chartW / points.length;
            const barW = Math.min(16, slotW * 0.34);
            const gap = 3;
            const centerX = padL + (idx + 0.5) * slotW;
            const savingH = (p.saving / roundedMax) * chartH;
            const expenseH = (p.expense / roundedMax) * chartH;
            const baseY = padT + chartH;
            const isHovered = activeMonth === p.month;

            return (
              <g
                key={p.month}
                className="cursor-pointer"
                onMouseEnter={() => setActiveMonth(p.month)}
                onClick={() => setActiveMonth(p.month)}
              >
                <rect
                  x={padL + idx * slotW}
                  y={padT}
                  width={slotW}
                  height={chartH}
                  rx="6"
                  fill={isHovered ? "rgba(59,130,246,0.06)" : "transparent"}
                />
                {/* Saving bar (Left, Blue) */}
                <rect
                  x={centerX - barW - gap / 2}
                  y={baseY - savingH}
                  width={barW}
                  height={Math.max(0, savingH)}
                  rx="3"
                  fill="#2563EB"
                  opacity={isHovered ? 1 : 0.88}
                />
                {/* Expense bar (Right, Rose) */}
                <rect
                  x={centerX + gap / 2}
                  y={baseY - expenseH}
                  width={barW}
                  height={Math.max(0, expenseH)}
                  rx="3"
                  fill="#F43F5E"
                  opacity={isHovered ? 1 : 0.85}
                />
                {/* Month label */}
                <text
                  x={centerX}
                  y={H - 12}
                  textAnchor="middle"
                  className={`text-[11px] font-semibold ${
                    isHovered ? "fill-blue-700" : "fill-slate-500"
                  }`}
                >
                  {p.month}월
                </text>
                {p.fromLedger && (
                  <circle
                    cx={centerX}
                    cy={H - 3}
                    r="2.2"
                    fill="#10B981"
                  />
                )}
              </g>
            );
          })}
        </svg>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-4 mt-2 text-xs text-slate-600">
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-[#2563EB]" />월 저축 (고정+비고정)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-[#F43F5E]" />월 실지출 (대납정산 제외)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
          4번 가계부 건별 자동연동 월
        </span>
      </div>
    </div>
  );
}

export interface GrowthPoint {
  year: number;
  total: number;
  principal: number;
  profit: number;
}

interface GrowthAreaChartProps {
  points: GrowthPoint[];
  targetAmount: number;
}

export function GrowthAreaChart({
  points,
  targetAmount,
}: GrowthAreaChartProps) {
  const [hoveredYear, setHoveredYear] = useState<number | null>(null);

  if (points.length === 0) return null;

  const maxVal = Math.max(
    targetAmount * 1.1,
    ...points.map((p) => p.total),
    1000
  );

  const W = 700;
  const H = 260;
  const padL = 62;
  const padR = 20;
  const padT = 22;
  const padB = 34;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;

  const getX = (idx: number) =>
    padL + (idx / Math.max(1, points.length - 1)) * chartW;
  const getY = (val: number) => padT + chartH * (1 - val / maxVal);

  const totalPath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${getX(i)} ${getY(p.total)}`)
    .join(" ");
  const totalArea = `${totalPath} L ${getX(points.length - 1)} ${
    padT + chartH
  } L ${getX(0)} ${padT + chartH} Z`;

  const principalPath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${getX(i)} ${getY(p.principal)}`)
    .join(" ");
  const principalArea = `${principalPath} L ${getX(points.length - 1)} ${
    padT + chartH
  } L ${getX(0)} ${padT + chartH} Z`;

  const targetY = getY(targetAmount);

  const activePoint =
    points.find((p) => p.year === hoveredYear) || points[points.length - 1];

  return (
    <div className="w-full">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs">
        <span className="font-bold text-slate-800">
          {activePoint.year === 0 ? "현재 시점" : `${activePoint.year}년 뒤 예상`}
        </span>
        <div className="flex flex-wrap items-center gap-3 tabular-nums">
          <span className="text-slate-600 font-semibold">
            납입 원금 {formatKoreanWonShort(activePoint.principal)}
          </span>
          <span className="text-rose-600 font-semibold">
            복리 수익 +{formatKoreanWonShort(activePoint.profit)}
          </span>
          <span className="text-blue-700 font-extrabold">
            총자산 {formatKoreanWonShort(activePoint.total)}
          </span>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full min-w-[520px] h-auto select-none"
        >
          <defs>
            <linearGradient id="totalGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2563EB" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#2563EB" stopOpacity="0.02" />
            </linearGradient>
            <linearGradient id="principalGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#94A3B8" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#94A3B8" stopOpacity="0.05" />
            </linearGradient>
          </defs>

          {[0, 0.25, 0.5, 0.75, 1].map((r) => {
            const val = maxVal * r;
            const y = getY(val);
            return (
              <g key={r}>
                <line
                  x1={padL}
                  y1={y}
                  x2={W - padR}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeDasharray="3 3"
                />
                <text
                  x={padL - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 text-[10px] tabular-nums"
                >
                  {val >= 10000
                    ? `${(val / 10000).toFixed(1)}억`
                    : `${Math.round(val).toLocaleString()}만`}
                </text>
              </g>
            );
          })}

          <path d={totalArea} fill="url(#totalGrad)" />
          <path d={principalArea} fill="url(#principalGrad)" />
          <path
            d={principalPath}
            fill="none"
            stroke="#64748B"
            strokeWidth="2"
            strokeDasharray="4 3"
          />
          <path
            d={totalPath}
            fill="none"
            stroke="#2563EB"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Target line */}
          {targetAmount > 0 && targetAmount <= maxVal && (
            <g>
              <line
                x1={padL}
                y1={targetY}
                x2={W - padR}
                y2={targetY}
                stroke="#E11D48"
                strokeWidth="1.5"
                strokeDasharray="5 4"
              />
              <rect
                x={padL + 8}
                y={Math.max(4, targetY - 20)}
                width="126"
                height="18"
                rx="9"
                fill="#FFE4E6"
              />
              <text
                x={padL + 71}
                y={Math.max(16, targetY - 8)}
                textAnchor="middle"
                className="fill-rose-700 text-[10px] font-bold"
              >
                목표 {formatKoreanWonShort(targetAmount)}
              </text>
            </g>
          )}

          {/* Interactive hit points every year */}
          {points.map((p, idx) => {
            const x = getX(idx);
            const y = getY(p.total);
            const isHovered = hoveredYear === p.year;
            const showLabel = p.year % 5 === 0 || p.year === points.length - 1;
            return (
              <g key={p.year}>
                {showLabel && (
                  <text
                    x={x}
                    y={H - 12}
                    textAnchor="middle"
                    className="fill-slate-500 text-[11px] font-semibold"
                  >
                    {p.year === 0 ? "현재" : `${p.year}년`}
                  </text>
                )}
                {isHovered && (
                  <line
                    x1={x}
                    y1={padT}
                    x2={x}
                    y2={padT + chartH}
                    stroke="#93C5FD"
                    strokeWidth="1.5"
                  />
                )}
                <circle
                  cx={x}
                  cy={y}
                  r={isHovered ? 5.5 : showLabel ? 3.5 : 0}
                  fill="#2563EB"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
                <rect
                  x={x - chartW / points.length / 2}
                  y={padT}
                  width={Math.max(12, chartW / points.length)}
                  height={chartH}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredYear(p.year)}
                  onClick={() => setHoveredYear(p.year)}
                />
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
