"use client";

import React, { useEffect, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  GitBranch,
  Plus,
  Receipt,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import {
  AppSettings,
  CoupleFinanceData,
  FlowNatureOption,
  LedgerCategoryConfig,
  getFlowNatures,
  getLedgerCategories,
} from "@/types/finance";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  initialSection?: "flow" | "ledger" | "sheet";
  data: CoupleFinanceData;
  onChange: (updater: (prev: CoupleFinanceData) => CoupleFinanceData) => void;
}

const PRESET_COLORS = [
  "#1D4ED8",
  "#F43F5E",
  "#F59E0B",
  "#7C3AED",
  "#0EA5E9",
  "#10B981",
  "#475569",
  "#EC4899",
];

export function SettingsModal({
  open,
  onClose,
  initialSection = "flow",
  data,
  onChange,
}: SettingsModalProps) {
  const [section, setSection] = useState<"flow" | "ledger" | "sheet">(
    initialSection
  );

  useEffect(() => {
    if (open) {
      setSection(initialSection);
    }
  }, [open, initialSection]);
  const [selectedCatId, setSelectedCatId] = useState<string>("");
  const [newNatureLabel, setNewNatureLabel] = useState("");
  const [newCatName, setNewCatName] = useState("");
  const [newSubName, setNewSubName] = useState("");
  const [newSubBudget, setNewSubBudget] = useState<string>("10");

  if (!open) return null;

  const flowNatures = getFlowNatures(data.settings);
  const ledgerCategories = getLedgerCategories(data.settings);
  const activeCat =
    ledgerCategories.find((c) => c.id === selectedCatId) ||
    ledgerCategories[0];

  const updateSettings = (updater: (prev: AppSettings) => AppSettings) => {
    onChange((prev) => {
      const current: AppSettings = {
        flowNatures: getFlowNatures(prev.settings),
        ledgerCategories: getLedgerCategories(prev.settings),
        googleSheetUrl: prev.settings?.googleSheetUrl || "",
      };
      return {
        ...prev,
        settings: updater(current),
      };
    });
  };

  // --- Flow Nature handlers ---
  const updateNature = (id: string, patch: Partial<FlowNatureOption>) => {
    updateSettings((s) => ({
      ...s,
      flowNatures: s.flowNatures.map((n) =>
        n.id === id ? { ...n, ...patch } : n
      ),
    }));
  };

  const moveNature = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= flowNatures.length) return;
    updateSettings((s) => {
      const next = [...s.flowNatures];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return { ...s, flowNatures: next };
    });
  };

  const addNature = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNatureLabel.trim()) return;
    const id = `nature_${Date.now()}`;
    updateSettings((s) => ({
      ...s,
      flowNatures: [
        ...s.flowNatures,
        {
          id,
          label: newNatureLabel.trim(),
          isSaving: false,
          color: PRESET_COLORS[s.flowNatures.length % PRESET_COLORS.length],
          shadeLevel: 2,
        },
      ],
    }));
    setNewNatureLabel("");
  };

  const deleteNature = (id: string) => {
    if (flowNatures.length <= 1) return;
    updateSettings((s) => ({
      ...s,
      flowNatures: s.flowNatures.filter((n) => n.id !== id),
    }));
  };

  // --- Ledger Category (B열) handlers ---
  const addCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    const newId = `cat-${Date.now()}`;
    const trimmed = newCatName.trim();
    updateSettings((s) => ({
      ...s,
      ledgerCategories: [
        ...s.ledgerCategories,
        {
          id: newId,
          name: trimmed,
          color:
            PRESET_COLORS[s.ledgerCategories.length % PRESET_COLORS.length],
          subCategories: [
            { id: `sub-${Date.now()}`, name: "기타", monthlyBudget: 10 },
          ],
        },
      ],
    }));
    setSelectedCatId(newId);
    setNewCatName("");
  };

  const renameCategory = (catId: string, newName: string) => {
    const oldCat = ledgerCategories.find((c) => c.id === catId);
    const oldName = oldCat?.name;
    onChange((prev) => {
      const cats = getLedgerCategories(prev.settings).map((c) =>
        c.id === catId ? { ...c, name: newName } : c
      );
      // 기존 가계부 내역의 카테고리명도 같이 동기화
      const nextEntries =
        oldName && newName.trim()
          ? (prev.ledgerEntries || []).map((entry) =>
              entry.category === oldName
                ? { ...entry, category: newName }
                : entry
            )
          : prev.ledgerEntries;
      return {
        ...prev,
        settings: {
          flowNatures: getFlowNatures(prev.settings),
          ledgerCategories: cats,
          googleSheetUrl: prev.settings?.googleSheetUrl || "",
        },
        ledgerEntries: nextEntries,
      };
    });
  };

  const moveCategory = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= ledgerCategories.length) return;
    updateSettings((s) => {
      const next = [...s.ledgerCategories];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return { ...s, ledgerCategories: next };
    });
  };

  const deleteCategory = (catId: string) => {
    if (ledgerCategories.length <= 1) return;
    updateSettings((s) => ({
      ...s,
      ledgerCategories: s.ledgerCategories.filter((c) => c.id !== catId),
    }));
  };

  // --- Ledger SubCategory (D열) & Budget handlers ---
  const addSubCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCat || !newSubName.trim()) return;
    updateSettings((s) => ({
      ...s,
      ledgerCategories: s.ledgerCategories.map((c) =>
        c.id === activeCat.id
          ? {
              ...c,
              subCategories: [
                ...c.subCategories,
                {
                  id: `sub-${Date.now()}`,
                  name: newSubName.trim(),
                  monthlyBudget: Math.max(0, Number(newSubBudget) || 0),
                },
              ],
            }
          : c
      ),
    }));
    setNewSubName("");
    setNewSubBudget("10");
  };

  const updateSubCategory = (
    catId: string,
    subId: string,
    patch: { name?: string; monthlyBudget?: number }
  ) => {
    const cat = ledgerCategories.find((c) => c.id === catId);
    const oldSub = cat?.subCategories.find((s) => s.id === subId);

    onChange((prev) => {
      const cats = getLedgerCategories(prev.settings).map((c) =>
        c.id === catId
          ? {
              ...c,
              subCategories: c.subCategories.map((sub) =>
                sub.id === subId
                  ? {
                      ...sub,
                      ...patch,
                      monthlyBudget:
                        patch.monthlyBudget !== undefined
                          ? Math.max(0, Number(patch.monthlyBudget) || 0)
                          : sub.monthlyBudget,
                    }
                  : sub
              ),
            }
          : c
      );

      const nextEntries =
        patch.name && oldSub && cat
          ? (prev.ledgerEntries || []).map((entry) =>
              entry.category === cat.name && entry.subCategory === oldSub.name
                ? { ...entry, subCategory: patch.name! }
                : entry
            )
          : prev.ledgerEntries;

      return {
        ...prev,
        settings: {
          flowNatures: getFlowNatures(prev.settings),
          ledgerCategories: cats,
          googleSheetUrl: prev.settings?.googleSheetUrl || "",
        },
        ledgerEntries: nextEntries,
      };
    });
  };

  const deleteSubCategory = (catId: string, subId: string) => {
    updateSettings((s) => ({
      ...s,
      ledgerCategories: s.ledgerCategories.map((c) =>
        c.id === catId && c.subCategories.length > 1
          ? {
              ...c,
              subCategories: c.subCategories.filter((sub) => sub.id !== subId),
            }
          : c
      ),
    }));
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-3xl rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 shadow-2xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-slate-900 text-white flex items-center justify-center">
              <SlidersHorizontal className="w-4 h-4" />
            </span>
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                항목 · 드롭박스 · 월 예산 통합 설정
              </h3>
              <p className="text-[11px] text-slate-500">
                자산흐름 성격 드롭박스, 가계부 카테고리(B열)·구분(D열)·예산을
                한번에 관리합니다.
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

        {/* Section Tabs */}
        <div className="flex items-center gap-1.5 py-3 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setSection("flow")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition ${
              section === "flow"
                ? "bg-blue-600 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            <GitBranch className="w-3.5 h-3.5" />
            1. 자산흐름 성격 드롭박스
          </button>
          <button
            type="button"
            onClick={() => setSection("ledger")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition ${
              section === "ledger"
                ? "bg-blue-600 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            <Receipt className="w-3.5 h-3.5" />
            2. 가계부 카테고리(B열)·구분(D열)·예산
          </button>
          <button
            type="button"
            onClick={() => setSection("sheet")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition ${
              section === "sheet"
                ? "bg-blue-600 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            3. 구글시트 기본 주소
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto pr-1 space-y-4 py-1">
          {/* SECTION 1: 자산흐름 성격 드롭박스 */}
          {section === "flow" && (
            <div className="space-y-3">
              <p className="text-xs text-slate-500">
                1번 <strong>자산흐름</strong>의 세부 구성 내역 드롭박스 항목을
                수정·추가·삭제하거나 순서를 바꿀 수 있습니다.{" "}
                <strong>진하기(1~4)</strong>에 따라 은영(붉은계열)/진수(파란계열)
                카드 명도가 자동 조절됩니다.
              </p>

              <div className="space-y-2">
                {flowNatures.map((opt, idx) => (
                  <div
                    key={opt.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 flex flex-wrap items-center gap-2"
                  >
                    <div className="flex flex-col gap-0.5">
                      <button
                        type="button"
                        onClick={() => moveNature(idx, -1)}
                        disabled={idx === 0}
                        className="p-0.5 text-slate-400 hover:text-slate-800 disabled:opacity-30"
                        title="위로 이동"
                      >
                        <ChevronUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveNature(idx, 1)}
                        disabled={idx === flowNatures.length - 1}
                        className="p-0.5 text-slate-400 hover:text-slate-800 disabled:opacity-30"
                        title="아래로 이동"
                      >
                        <ChevronDown className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <input
                      type="color"
                      value={opt.color}
                      onChange={(e) =>
                        updateNature(opt.id, { color: e.target.value })
                      }
                      className="w-7 h-7 rounded-lg cursor-pointer border border-slate-200 bg-white p-0.5"
                      title="차트 색상"
                    />

                    <input
                      type="text"
                      value={opt.label}
                      onChange={(e) =>
                        updateNature(opt.id, { label: e.target.value })
                      }
                      className="flex-1 min-w-[110px] rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-900"
                    />

                    <select
                      value={opt.shadeLevel}
                      onChange={(e) =>
                        updateNature(opt.id, {
                          shadeLevel: Number(e.target.value) as 1 | 2 | 3 | 4,
                        })
                      }
                      className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700"
                    >
                      <option value={4}>진하기 4 (가장 진함)</option>
                      <option value={3}>진하기 3 (중간 진함)</option>
                      <option value={2}>진하기 2 (중간 연함)</option>
                      <option value={1}>진하기 1 (가장 연함)</option>
                    </select>

                    <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 cursor-pointer px-2">
                      <input
                        type="checkbox"
                        checked={opt.isSaving}
                        onChange={(e) =>
                          updateNature(opt.id, { isSaving: e.target.checked })
                        }
                        className="w-4 h-4 rounded accent-blue-600"
                      />
                      저축합계 포함
                    </label>

                    {flowNatures.length > 1 && (
                      <button
                        type="button"
                        onClick={() => deleteNature(opt.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        title="삭제"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <form onSubmit={addNature} className="flex gap-2 pt-1">
                <input
                  type="text"
                  placeholder="새 성격 항목 이름 (예: 비상금, 육아저축, 투자)"
                  value={newNatureLabel}
                  onChange={(e) => setNewNatureLabel(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
                >
                  <Plus className="w-3.5 h-3.5" /> 항목 추가
                </button>
              </form>
            </div>
          )}

          {/* SECTION 2: 가계부 카테고리(B열) · 구분(D열) · 월 예산 */}
          {section === "ledger" && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              {/* Left: B열 카테고리 목록 */}
              <div className="md:col-span-5 space-y-2.5">
                <p className="text-xs font-extrabold text-slate-700">
                  카테고리 (시트 B열 · 원형그래프 표시 순서)
                </p>
                <div className="space-y-1.5">
                  {ledgerCategories.map((cat: LedgerCategoryConfig, idx) => {
                    const isSelected = activeCat?.id === cat.id;
                    return (
                      <div
                        key={cat.id}
                        onClick={() => setSelectedCatId(cat.id)}
                        className={`rounded-xl border p-2.5 flex items-center gap-1.5 cursor-pointer transition ${
                          isSelected
                            ? "bg-blue-50 border-blue-400"
                            : "bg-slate-50/80 border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        <div className="flex flex-col">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              moveCategory(idx, -1);
                            }}
                            disabled={idx === 0}
                            className="text-slate-400 hover:text-slate-800 disabled:opacity-25"
                          >
                            <ChevronUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              moveCategory(idx, 1);
                            }}
                            disabled={idx === ledgerCategories.length - 1}
                            className="text-slate-400 hover:text-slate-800 disabled:opacity-25"
                          >
                            <ChevronDown className="w-3 h-3" />
                          </button>
                        </div>

                        <span
                          className="w-3 h-3 rounded-full flex-shrink-0"
                          style={{ backgroundColor: cat.color }}
                        />

                        <input
                          type="text"
                          value={cat.name}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) =>
                            renameCategory(cat.id, e.target.value)
                          }
                          className="flex-1 min-w-0 bg-white rounded-lg border border-slate-200 px-2 py-1 text-xs font-extrabold text-slate-900"
                        />

                        <span className="text-[10px] font-bold text-slate-400 whitespace-nowrap">
                          {cat.subCategories.length}구분
                        </span>

                        {ledgerCategories.length > 1 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteCategory(cat.id);
                            }}
                            className="p-1 text-slate-400 hover:text-rose-600"
                            title="카테고리 삭제"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                <form onSubmit={addCategory} className="flex gap-1.5 pt-1">
                  <input
                    type="text"
                    placeholder="새 카테고리 (B열)"
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    className="flex-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold"
                  >
                    + 추가
                  </button>
                </form>
              </div>

              {/* Right: 선택된 카테고리의 D열 구분 + 월 예산 */}
              <div className="md:col-span-7 space-y-2.5">
                {activeCat && (
                  <>
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-extrabold text-slate-700">
                        <span
                          className="inline-block w-2.5 h-2.5 rounded-full mr-1.5"
                          style={{ backgroundColor: activeCat.color }}
                        />
                        [{activeCat.name}] 세부 구분 (D열) &amp; 월 예산
                      </p>
                      <span className="text-[11px] font-bold text-blue-700 tabular-nums">
                        예산 합계{" "}
                        {activeCat.subCategories
                          .reduce((s, x) => s + (Number(x.monthlyBudget) || 0), 0)
                          .toLocaleString()}
                        만원
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      {activeCat.subCategories.map((sub) => (
                        <div
                          key={sub.id}
                          className="rounded-xl border border-slate-200 bg-white p-2 flex items-center gap-2"
                        >
                          <input
                            type="text"
                            value={sub.name}
                            onChange={(e) =>
                              updateSubCategory(activeCat.id, sub.id, {
                                name: e.target.value,
                              })
                            }
                            className="flex-1 min-w-0 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-bold text-slate-800"
                          />
                          <div className="flex items-center gap-1 flex-shrink-0">
                            <span className="text-[11px] text-slate-400">
                              월 예산
                            </span>
                            <input
                              type="number"
                              min="0"
                              step="1"
                              value={sub.monthlyBudget}
                              onChange={(e) =>
                                updateSubCategory(activeCat.id, sub.id, {
                                  monthlyBudget: Number(e.target.value),
                                })
                              }
                              className="w-16 text-right rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-extrabold text-slate-900 tabular-nums"
                            />
                            <span className="text-[11px] text-slate-500 font-bold">
                              만
                            </span>
                          </div>
                          {activeCat.subCategories.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                deleteSubCategory(activeCat.id, sub.id)
                              }
                              className="p-1 text-slate-400 hover:text-rose-600"
                              title="구분 삭제"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>

                    <form onSubmit={addSubCategory} className="flex gap-1.5 pt-1">
                      <input
                        type="text"
                        placeholder="새 구분 이름 (D열)"
                        value={newSubName}
                        onChange={(e) => setNewSubName(e.target.value)}
                        className="flex-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs"
                      />
                      <input
                        type="number"
                        min="0"
                        placeholder="예산"
                        value={newSubBudget}
                        onChange={(e) => setNewSubBudget(e.target.value)}
                        className="w-16 text-right rounded-xl border border-slate-200 px-2 py-1.5 text-xs font-bold tabular-nums"
                      />
                      <button
                        type="submit"
                        className="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-bold whitespace-nowrap"
                      >
                        + 구분 추가
                      </button>
                    </form>
                  </>
                )}
              </div>
            </div>
          )}

          {/* SECTION 3: 구글시트 기본 URL */}
          {section === "sheet" && (
            <div className="space-y-3">
              <p className="text-xs text-slate-600 leading-relaxed">
                4번 <strong>부부 가계부</strong>에서 [구글시트 AI 불러오기]를
                열 때 기본으로 연결될 구글시트 주소를 설정합니다. 시트를{" "}
                <strong>&ldquo;링크가 있는 모든 사용자: 뷰어&rdquo;</strong>로
                열어두면 URL만으로 바로 읽어오며, 비공개 상태여도 시트 내용을
                복사·붙여넣기하면 동일하게 AI 자동 분류가 작동합니다.
              </p>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  연결할 구글시트 URL
                </label>
                <input
                  type="url"
                  value={data.settings?.googleSheetUrl || ""}
                  onChange={(e) =>
                    updateSettings((s) => ({
                      ...s,
                      googleSheetUrl: e.target.value,
                    }))
                  }
                  placeholder="https://docs.google.com/spreadsheets/d/..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-mono"
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
          <span className="text-[11px] text-slate-400">
            변경사항은 즉시 적용되며 상단 [저장] 버튼으로 영구 저장됩니다.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
          >
            설정 완료
          </button>
        </div>
      </div>
    </div>
  );
}
