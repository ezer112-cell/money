"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CalendarCheck2,
  CheckCircle2,
  Cloud,
  GitBranch,
  Heart,
  Landmark,
  Loader2,
  Receipt,
  RefreshCw,
  Save,
  Settings2,
  SlidersHorizontal,
  TrendingUp,
} from "lucide-react";
import { INITIAL_FINANCE_DATA } from "@/data/initialFinance";
import { CoupleFinanceData, normalizeFinanceData } from "@/types/finance";
import { FlowTab } from "@/components/FlowTab";
import { AssetsTab } from "@/components/AssetsTab";
import { SavingsTab } from "@/components/SavingsTab";
import { ExpensesTab } from "@/components/ExpensesTab";
import { SimulationTab } from "@/components/SimulationTab";
import { LOCAL_GH_TOKEN_KEY, SyncModal } from "@/components/SyncModal";
import { SettingsModal } from "@/components/SettingsModal";

type TabId = "flow" | "assets" | "savings" | "expenses" | "simulation";

interface MenuTab {
  id: TabId;
  step: number;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

const MENU_TABS: MenuTab[] = [
  { id: "flow", step: 1, label: "자산흐름", shortLabel: "흐름", icon: GitBranch },
  { id: "assets", step: 2, label: "자산현황", shortLabel: "자산", icon: Landmark },
  {
    id: "savings",
    step: 3,
    label: "월별 추이",
    shortLabel: "추이",
    icon: CalendarCheck2,
  },
  { id: "expenses", step: 4, label: "부부 가계부", shortLabel: "가계부", icon: Receipt },
  {
    id: "simulation",
    step: 5,
    label: "목표·시뮬레이션",
    shortLabel: "미래",
    icon: TrendingUp,
  },
];

const LOCAL_CACHE_KEY = "couple-finance-cache-v1";

function getStoredGitHubToken(): string {
  if (typeof window === "undefined") return "";
  try {
    return (localStorage.getItem(LOCAL_GH_TOKEN_KEY) || "").trim();
  } catch {
    return "";
  }
}

export default function CoupleFinancePage() {
  const [activeTab, setActiveTab] = useState<TabId>("flow");
  const [selectedLedgerMonth, setSelectedLedgerMonth] = useState<number>(12);
  const [data, setData] = useState<CoupleFinanceData>(INITIAL_FINANCE_DATA);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [toast, setToast] = useState<{
    type: "success" | "error" | "info";
    text: string;
  } | null>(null);

  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [settingsSection, setSettingsSection] = useState<
    "flow" | "ledger" | "sheet"
  >("flow");

  const [syncMeta, setSyncMeta] = useState<{
    source: string;
    isVercel: boolean;
    githubConfigured: boolean;
    serverTokenConfigured: boolean;
    githubRepo: string | null;
    lastSavedAt: string | null;
  }>({
    source: "initial-seed",
    isVercel: false,
    githubConfigured: false,
    serverTokenConfigured: false,
    githubRepo: "ezer112-cell/money",
    lastSavedAt: null,
  });

  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback(
    (type: "success" | "error" | "info", text: string) => {
      setToast({ type, text });
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => setToast(null), 4000);
    },
    []
  );

  const openSettings = (section: "flow" | "ledger" | "sheet") => {
    setSettingsSection(section);
    setSettingsModalOpen(true);
  };

  // Load latest data from server (/api/finance -> GitHub live or local data/finance.json)
  const fetchLatest = useCallback(
    async (notify = false) => {
      try {
        setLoading(true);
        const token = getStoredGitHubToken();
        const headers: Record<string, string> = {};
        if (token) headers["x-github-token"] = token;

        const res = await fetch(`/api/finance?t=${Date.now()}`, {
          headers,
          cache: "no-store",
        });
        if (res.ok) {
          const json = await res.json();
          if (json?.data) {
            const normalized = normalizeFinanceData(json.data);
            setData(normalized);
            setSyncMeta({
              source: json.source || "local-file",
              isVercel: Boolean(json.isVercel),
              githubConfigured: Boolean(json.githubConfigured),
              serverTokenConfigured: Boolean(json.serverTokenConfigured),
              githubRepo: json.githubRepo || "ezer112-cell/money",
              lastSavedAt: json.updatedAt || null,
            });
            setDirty(false);
            try {
              localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(normalized));
            } catch {
              // ignore
            }
            if (notify) {
              showToast(
                "info",
                json.source === "github-live"
                  ? "GitHub에서 최신 공유 데이터를 불러왔습니다."
                  : "서버에 저장된 최신 데이터를 불러왔습니다."
              );
            }
            return;
          }
        }
      } catch {
        try {
          const cached = localStorage.getItem(LOCAL_CACHE_KEY);
          if (cached) {
            const parsed = normalizeFinanceData(
              JSON.parse(cached) as CoupleFinanceData
            );
            if (parsed?.flowItems) {
              setData(parsed);
            }
          }
        } catch {
          // ignore
        }
      } finally {
        setLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    fetchLatest(false);
  }, [fetchLatest]);

  // Persist to server (/api/finance -> local file + GitHub live commit)
  const persistToServer = useCallback(
    async (payload: CoupleFinanceData, silent = false) => {
      setSaving(true);
      try {
        const token = getStoredGitHubToken();
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        };
        if (token) headers["x-github-token"] = token;

        const res = await fetch("/api/finance", {
          method: "POST",
          headers,
          body: JSON.stringify({ data: payload, pushToGitHub: !silent }),
        });
        const json = await res.json();

        if (!res.ok || json.ok === false) {
          if (json?.needsGitHubToken && !silent) {
            showToast(
              "error",
              "웹 공유 저장을 위해 GitHub 토큰 연결이 필요합니다."
            );
            setSyncModalOpen(true);
            return;
          }
          throw new Error(json?.error || "저장 실패");
        }

        setSyncMeta((prev) => ({
          ...prev,
          source: json.source || prev.source,
          isVercel:
            json.isVercel !== undefined ? Boolean(json.isVercel) : prev.isVercel,
          githubConfigured: Boolean(json.githubConfigured),
          githubRepo: json.githubRepo || prev.githubRepo,
          lastSavedAt: json.updatedAt || new Date().toISOString(),
        }));
        setDirty(false);

        try {
          localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(payload));
        } catch {
          // ignore
        }

        if (!silent) {
          if (json.syncedToGitHub) {
            showToast(
              "success",
              "GitHub(ezer112-cell/money)에 저장되었습니다! 다른 기기에서도 동일하게 보입니다."
            );
          } else if (json.warning) {
            showToast("info", json.warning);
          } else if (json.error) {
            showToast("error", `로컬 저장됨 · ${json.error}`);
          } else {
            showToast("success", "로컬 서버 파일에 안전하게 저장되었습니다!");
          }
        }
      } catch (err) {
        if (!silent) {
          showToast(
            "error",
            err instanceof Error ? err.message : "저장 중 오류가 발생했습니다."
          );
        }
      } finally {
        setSaving(false);
      }
    },
    [showToast]
  );

  // State updater with localStorage backup & debounced local auto-save
  const handleDataChange = useCallback(
    (updater: (prev: CoupleFinanceData) => CoupleFinanceData) => {
      setData((prev) => {
        const next = updater(prev);
        try {
          localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }

        // 로컬 PC 모드에서는 1.5초 후 자동 영구 저장 (Vercel/GitHub 연동 시에는 [저장] 클릭 시 커밋)
        if (!syncMeta.githubConfigured && !syncMeta.isVercel) {
          if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
          autoSaveTimerRef.current = setTimeout(() => {
            persistToServer(next, true);
          }, 1500);
        }
        return next;
      });
      setDirty(true);
    },
    [persistToServer, syncMeta.githubConfigured, syncMeta.isVercel]
  );

  const handleManualSave = () => {
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    persistToServer(data, false);
  };

  const handleImportData = (imported: CoupleFinanceData) => {
    const normalized = normalizeFinanceData(imported);
    setData(normalized);
    setDirty(true);
    persistToServer(normalized, false);
  };

  const handleResetToInitial = () => {
    setData(INITIAL_FINANCE_DATA);
    persistToServer(INITIAL_FINANCE_DATA, false);
  };

  const handleTokenUpdated = (token: string) => {
    setSyncMeta((prev) => ({
      ...prev,
      githubConfigured: prev.serverTokenConfigured || Boolean(token),
    }));
  };

  const currentIdx = MENU_TABS.findIndex((t) => t.id === activeTab);
  const prevTab = currentIdx > 0 ? MENU_TABS[currentIdx - 1] : null;
  const nextTab =
    currentIdx < MENU_TABS.length - 1 ? MENU_TABS[currentIdx + 1] : null;

  const needsCloudToken = syncMeta.isVercel && !syncMeta.githubConfigured;

  return (
    <div className="min-h-screen flex flex-col pb-24 md:pb-10">
      {/* STICKY TOP HEADER + NUMBERED MENU BAR */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="h-16 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-rose-500 to-blue-600 text-white flex items-center justify-center shadow-sm flex-shrink-0">
                <Heart className="w-4 h-4 fill-white" />
              </div>
              <div className="min-w-0">
                <h1 className="text-sm sm:text-base font-black text-slate-900 truncate leading-tight">
                  은영 ♥ 진수 자산노트
                </h1>
                <p className="text-[11px] text-slate-500 hidden sm:block">
                  둘이 함께 쓰는 실시간 부부 자산관리
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              {/* Sync status badge */}
              <button
                type="button"
                onClick={() => setSyncModalOpen(true)}
                className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                  needsCloudToken
                    ? "bg-amber-50 border-amber-300 text-amber-800"
                    : dirty
                    ? "bg-amber-50 border-amber-200 text-amber-700"
                    : "bg-emerald-50 border-emerald-200 text-emerald-700"
                }`}
              >
                {saving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : needsCloudToken ? (
                  <AlertTriangle className="w-3.5 h-3.5" />
                ) : syncMeta.githubConfigured ? (
                  <Cloud className="w-3.5 h-3.5" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                <span>
                  {saving
                    ? "저장 중..."
                    : needsCloudToken
                    ? "공유 토큰 연결 필요"
                    : dirty
                    ? "저장 필요"
                    : syncMeta.githubConfigured
                    ? "GitHub 동기화됨"
                    : "로컬 저장됨"}
                </span>
              </button>

              {/* Unified Item Settings button */}
              <button
                type="button"
                onClick={() =>
                  openSettings(activeTab === "expenses" ? "ledger" : "flow")
                }
                className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition"
                title="드롭박스 항목 · 카테고리 · 월 예산 통합 설정"
              >
                <SlidersHorizontal className="w-4 h-4" />
                <span className="hidden md:inline">항목 설정</span>
              </button>

              {/* Refresh latest */}
              <button
                type="button"
                onClick={() => fetchLatest(true)}
                disabled={loading}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition"
                title="최신 데이터 새로고침"
              >
                <RefreshCw
                  className={`w-4 h-4 ${loading ? "animate-spin" : ""}`}
                />
              </button>

              {/* Sync/Backup Settings */}
              <button
                type="button"
                onClick={() => setSyncModalOpen(true)}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition"
                title="GitHub 저장 동기화 및 백업 설정"
              >
                <Settings2 className="w-4 h-4" />
              </button>

              {/* Primary Save & Share button */}
              <button
                type="button"
                onClick={handleManualSave}
                disabled={saving}
                className={`inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold text-white whitespace-nowrap flex-shrink-0 transition active:scale-[0.98] shadow-sm ${
                  dirty
                    ? "bg-blue-600 hover:bg-blue-700 ring-2 ring-blue-200"
                    : "bg-slate-900 hover:bg-slate-800"
                }`}
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>저장</span>
              </button>
            </div>
          </div>

          {/* Sequential Top Menu Navigation Bar */}
          <nav
            aria-label="주요 메뉴"
            className="flex items-center gap-1 overflow-x-auto no-scrollbar -mx-1 px-1 pb-2"
          >
            {MENU_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all flex-shrink-0 ${
                    isActive
                      ? "bg-blue-600 text-white shadow-sm"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full text-[11px] font-extrabold flex items-center justify-center ${
                      isActive
                        ? "bg-white/20 text-white"
                        : "bg-slate-200/80 text-slate-600"
                    }`}
                  >
                    {tab.step}
                  </span>
                  <Icon className="w-3.5 h-3.5 hidden sm:inline" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* TOAST NOTIFICATION */}
      {toast && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 w-full max-w-md pointer-events-none">
          <div
            className={`rounded-2xl px-4 py-3 text-xs sm:text-sm font-bold shadow-xl text-center border ${
              toast.type === "success"
                ? "bg-slate-900 text-emerald-300 border-slate-700"
                : toast.type === "error"
                ? "bg-rose-600 text-white border-rose-500"
                : "bg-slate-900 text-sky-200 border-slate-700"
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-7">
        {loading ? (
          <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-400">
            <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            <p className="text-sm font-semibold">
              우리 부부 자산 데이터를 불러오는 중...
            </p>
          </div>
        ) : (
          <>
            {activeTab === "flow" && (
              <FlowTab
                data={data}
                onChange={handleDataChange}
                onOpenSettings={openSettings}
              />
            )}
            {activeTab === "assets" && (
              <AssetsTab data={data} onChange={handleDataChange} />
            )}
            {activeTab === "savings" && (
              <SavingsTab
                data={data}
                onChange={handleDataChange}
                onJumpToLedgerMonth={(month) => {
                  setSelectedLedgerMonth(month);
                  setActiveTab("expenses");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              />
            )}
            {activeTab === "expenses" && (
              <ExpensesTab
                data={data}
                onChange={handleDataChange}
                selectedMonth={selectedLedgerMonth}
                onSelectMonth={setSelectedLedgerMonth}
                onOpenSettings={openSettings}
              />
            )}
            {activeTab === "simulation" && (
              <SimulationTab data={data} onChange={handleDataChange} />
            )}

            {/* Sequential Prev / Next Step Footer */}
            <div className="mt-8 pt-5 border-t border-slate-200 flex items-center justify-between gap-3">
              {prevTab ? (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab(prevTab.id);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white border border-slate-200 hover:bg-slate-50 text-xs sm:text-sm font-bold text-slate-700 transition"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>
                    {prevTab.step}. {prevTab.label}
                  </span>
                </button>
              ) : (
                <div />
              )}

              <span className="text-xs font-bold text-slate-400 tabular-nums">
                {currentIdx + 1} / {MENU_TABS.length} 메뉴
              </span>

              {nextTab ? (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab(nextTab.id);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold transition shadow-sm"
                >
                  <span>
                    {nextTab.step}. {nextTab.label}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("flow");
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold transition"
                >
                  <span>1. 자산흐름으로</span>
                </button>
              )}
            </div>
          </>
        )}
      </main>

      {/* MOBILE APP BOTTOM TAB BAR */}
      <nav
        aria-label="모바일 하단 메뉴"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      >
        <div className="grid grid-cols-5 gap-1">
          {MENU_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className={`flex flex-col items-center justify-center py-1.5 rounded-xl transition ${
                  isActive
                    ? "text-blue-600 bg-blue-50/80 font-extrabold"
                    : "text-slate-500 font-medium"
                }`}
              >
                <Icon className="w-4 h-4 mb-0.5" />
                <span className="text-[10px] leading-tight">
                  {tab.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* SYNC / BACKUP MODAL */}
      <SyncModal
        open={syncModalOpen}
        onClose={() => setSyncModalOpen(false)}
        data={data}
        syncMeta={syncMeta}
        onTokenUpdated={handleTokenUpdated}
        onImportData={handleImportData}
        onResetToInitial={handleResetToInitial}
      />

      {/* UNIFIED SETTINGS MODAL */}
      <SettingsModal
        open={settingsModalOpen}
        onClose={() => setSettingsModalOpen(false)}
        initialSection={settingsSection}
        data={data}
        onChange={handleDataChange}
      />
    </div>
  );
}
