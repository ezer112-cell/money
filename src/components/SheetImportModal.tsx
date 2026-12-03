"use client";

import React, { useState } from "react";
import {
  Check,
  ClipboardPaste,
  FileSpreadsheet,
  Link2,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";
import {
  CoupleFinanceData,
  LedgerEntry,
  OWNER_SHORT,
  Owner,
  formatManwon,
  getLedgerCategories,
} from "@/types/finance";

interface SheetImportModalProps {
  open: boolean;
  onClose: () => void;
  data: CoupleFinanceData;
  selectedMonth: number;
  onImportEntries: (
    entries: LedgerEntry[],
    discoveredTaxonomy?: Record<string, string[]>,
    syncTaxonomy?: boolean,
    sheetUrlToSave?: string
  ) => void;
}

const LOCAL_GEMINI_KEY = "couple-finance-gemini-key-v1";

export function SheetImportModal({
  open,
  onClose,
  data,
  selectedMonth,
  onImportEntries,
}: SheetImportModalProps) {
  const categories = getLedgerCategories(data.settings);

  const [mode, setMode] = useState<"url" | "paste">("url");
  const [sheetUrl, setSheetUrl] = useState(
    data.settings?.googleSheetUrl || ""
  );
  const [rawText, setRawText] = useState("");
  const [geminiKey, setGeminiKey] = useState(() => {
    if (typeof window === "undefined") return "";
    try {
      return localStorage.getItem(LOCAL_GEMINI_KEY) || "";
    } catch {
      return "";
    }
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewEntries, setPreviewEntries] = useState<LedgerEntry[]>([]);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [classifiedBy, setClassifiedBy] = useState<string | null>(null);
  const [discoveredTax, setDiscoveredTax] = useState<Record<string, string[]>>(
    {}
  );
  const [syncTaxonomy, setSyncTaxonomy] = useState(true);

  if (!open) return null;

  const handleAnalyze = async () => {
    setLoading(true);
    setError(null);
    setPreviewEntries([]);

    try {
      if (geminiKey.trim()) {
        try {
          localStorage.setItem(LOCAL_GEMINI_KEY, geminiKey.trim());
        } catch {
          // ignore
        }
      }

      const res = await fetch("/api/sheets-import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sheetUrl: mode === "url" ? sheetUrl.trim() : undefined,
          rawText: mode === "paste" ? rawText : undefined,
          categories,
          geminiApiKey: geminiKey.trim() || undefined,
          defaultYear: data.annualGoal.targetYear || 2026,
          defaultMonth: selectedMonth,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "불러오기에 실패했습니다.");
        if (json.requiresPublicOrPaste) {
          setMode("paste");
        }
        return;
      }

      const list: LedgerEntry[] = json.entries || [];
      setPreviewEntries(list);
      setClassifiedBy(json.classifiedBy || "smart-rules");
      setDiscoveredTax(json.discoveredTaxonomy || {});

      const sel: Record<string, boolean> = {};
      for (const e of list) sel[e.id] = true;
      setSelectedIds(sel);
    } catch {
      setError("네트워크 오류로 구글시트 분석에 실패했습니다.");
    } finally {
      setLoading(false);
    }
  };

  const updatePreviewEntry = (id: string, patch: Partial<LedgerEntry>) => {
    setPreviewEntries((prev) =>
      prev.map((e) => (e.id === id ? { ...e, ...patch } : e))
    );
  };

  const selectedCount = previewEntries.filter((e) => selectedIds[e.id]).length;

  const handleConfirmImport = () => {
    const chosen = previewEntries.filter((e) => selectedIds[e.id]);
    if (chosen.length === 0) return;
    onImportEntries(
      chosen,
      discoveredTax,
      syncTaxonomy,
      mode === "url" ? sheetUrl.trim() : undefined
    );
    setPreviewEntries([]);
    setRawText("");
    onClose();
  };

  const discoveredCount = Object.keys(discoveredTax).length;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-3xl rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 shadow-2xl max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
              <FileSpreadsheet className="w-4 h-4" />
            </span>
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                구글시트 연결 &amp; Gemini AI 자동분류 불러오기
              </h3>
              <p className="text-[11px] text-slate-500">
                구글시트 주소로 바로 읽거나 내용을 복사·붙여넣기하면
                카테고리(B열)·구분(D열)에 맞춰 자동 분류합니다.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto py-4 space-y-4 pr-1">
          {/* Input Mode Switch */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setMode("url")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                  mode === "url"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-500"
                }`}
              >
                <Link2 className="w-3.5 h-3.5" />
                구글시트 URL 연결
              </button>
              <button
                type="button"
                onClick={() => setMode("paste")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                  mode === "paste"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-500"
                }`}
              >
                <ClipboardPaste className="w-3.5 h-3.5" />
                시트 복사·붙여넣기 (비공개 시트용)
              </button>
            </div>
          </div>

          {mode === "url" ? (
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700">
                구글시트 링크 (공유 설정: &lsquo;링크가 있는 모든 사용자:
                뷰어&rsquo; 필요)
              </label>
              <input
                type="url"
                value={sheetUrl}
                onChange={(e) => setSheetUrl(e.target.value)}
                placeholder="https://docs.google.com/spreadsheets/d/.../edit#gid=..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-mono"
              />
            </div>
          ) : (
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700">
                구글시트나 엑셀에서 가계부 영역을 드래그해 복사(Ctrl+C) 후
                여기에 붙여넣기(Ctrl+V) 하세요
              </label>
              <textarea
                rows={5}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder={
                  "날짜\t카테고리(B열)\t내용\t구분(D열)\t금액\n2026-12-03\t생활비\t이마트 장보기\t식비·장보기\t85,000\n2026-12-03\t공동여가\t스타벅스\t외식·카페\t12,500"
                }
                className="w-full rounded-xl border border-slate-200 p-3 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
            </div>
          )}

          {/* Optional Gemini API Key */}
          <div className="rounded-2xl bg-indigo-50/70 border border-indigo-100 p-3.5 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-indigo-900">
                <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                Gemini AI 자동분류 키 (선택 — Vercel에 GEMINI_API_KEY 등록 시
                자동 적용)
              </span>
            </div>
            <input
              type="password"
              value={geminiKey}
              onChange={(e) => setGeminiKey(e.target.value)}
              placeholder="AIza... (비워두어도 기본 한국어 스마트 분류 엔진으로 즉시 분류됩니다)"
              className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs font-mono"
            />
          </div>

          <button
            type="button"
            onClick={handleAnalyze}
            disabled={loading}
            className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 transition"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> 시트 읽고 AI 분류
                중...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-sky-300" />
                시트 읽어오기 &amp; 자동 분류 미리보기
              </>
            )}
          </button>

          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs font-bold text-rose-700 leading-relaxed">
              {error}
            </div>
          )}

          {/* Preview Results Table */}
          {previewEntries.length > 0 && (
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-extrabold text-slate-900">
                    분류 완료: {previewEntries.length}건
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                      classifiedBy === "gemini-ai"
                        ? "bg-indigo-100 text-indigo-700"
                        : "bg-blue-100 text-blue-700"
                    }`}
                  >
                    {classifiedBy === "gemini-ai"
                      ? "✨ Gemini AI 분류"
                      : "스마트 규칙 자동분류"}
                  </span>
                </div>

                {discoveredCount > 0 && (
                  <label className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={syncTaxonomy}
                      onChange={(e) => setSyncTaxonomy(e.target.checked)}
                      className="w-4 h-4 rounded accent-emerald-600"
                    />
                    시트 B·D열 항목({discoveredCount}개 카테고리)을 내 설정에도
                    반영
                  </label>
                )}
              </div>

              <div className="max-h-[280px] overflow-y-auto rounded-2xl border border-slate-200 divide-y divide-slate-100">
                {previewEntries.map((entry) => {
                  const catObj =
                    categories.find((c) => c.name === entry.category) ||
                    categories[0];
                  return (
                    <div
                      key={entry.id}
                      className="p-2.5 flex flex-wrap items-center gap-2 text-xs hover:bg-slate-50"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(selectedIds[entry.id])}
                        onChange={(e) =>
                          setSelectedIds((prev) => ({
                            ...prev,
                            [entry.id]: e.target.checked,
                          }))
                        }
                        className="w-4 h-4 rounded accent-blue-600"
                      />
                      <span className="text-[11px] font-bold text-slate-400 tabular-nums w-20">
                        {entry.date}
                      </span>

                      <select
                        value={entry.category}
                        onChange={(e) => {
                          const nextCat = categories.find(
                            (c) => c.name === e.target.value
                          );
                          updatePreviewEntry(entry.id, {
                            category: e.target.value,
                            subCategory:
                              nextCat?.subCategories[0]?.name || "기타",
                          });
                        }}
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold"
                      >
                        {categories.map((c) => (
                          <option key={c.id} value={c.name}>
                            {c.name}
                          </option>
                        ))}
                        {!categories.some((c) => c.name === entry.category) && (
                          <option value={entry.category}>
                            {entry.category}
                          </option>
                        )}
                      </select>

                      <select
                        value={entry.subCategory}
                        onChange={(e) =>
                          updatePreviewEntry(entry.id, {
                            subCategory: e.target.value,
                          })
                        }
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-bold"
                      >
                        {(catObj?.subCategories || []).map((s) => (
                          <option key={s.id} value={s.name}>
                            {s.name}
                          </option>
                        ))}
                        {!(catObj?.subCategories || []).some(
                          (s) => s.name === entry.subCategory
                        ) && (
                          <option value={entry.subCategory}>
                            {entry.subCategory}
                          </option>
                        )}
                      </select>

                      <select
                        value={entry.owner}
                        onChange={(e) =>
                          updatePreviewEntry(entry.id, {
                            owner: e.target.value as Owner,
                          })
                        }
                        className="rounded-lg border border-slate-200 bg-white px-1.5 py-1 text-[11px] font-bold"
                      >
                        {(["eunyoung", "jinsu", "shared"] as Owner[]).map(
                          (o) => (
                            <option key={o} value={o}>
                              {OWNER_SHORT[o]}
                            </option>
                          )
                        )}
                      </select>

                      <span className="flex-1 min-w-[120px] font-bold text-slate-800 truncate">
                        {entry.description}
                      </span>

                      <span className="font-black text-slate-900 tabular-nums">
                        {formatManwon(entry.paidAmount)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
          >
            닫기
          </button>
          <button
            type="button"
            disabled={selectedCount === 0}
            onClick={handleConfirmImport}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs sm:text-sm font-extrabold transition"
          >
            <Check className="w-4 h-4" />
            선택한 {selectedCount}건 가계부에 반영
          </button>
        </div>
      </div>
    </div>
  );
}
