"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  Download,
  HardDrive,
  KeyRound,
  Loader2,
  RotateCcw,
  Upload,
  X,
} from "lucide-react";
import { CoupleFinanceData } from "@/types/finance";

export const LOCAL_GH_TOKEN_KEY = "couple-finance-gh-token-v1";

interface SyncModalProps {
  open: boolean;
  onClose: () => void;
  data: CoupleFinanceData;
  syncMeta: {
    source: string;
    isVercel?: boolean;
    githubConfigured: boolean;
    serverTokenConfigured?: boolean;
    githubRepo: string | null;
    lastSavedAt: string | null;
  };
  onTokenUpdated: (token: string) => void;
  onImportData: (nextData: CoupleFinanceData) => void;
  onResetToInitial: () => void;
}

export function SyncModal({
  open,
  onClose,
  data,
  syncMeta,
  onTokenUpdated,
  onImportData,
  onResetToInitial,
}: SyncModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [tokenInput, setTokenInput] = useState("");
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    try {
      const saved = localStorage.getItem(LOCAL_GH_TOKEN_KEY) || "";
      setTokenInput(saved);
    } catch {
      // ignore
    }
    setTestResult(null);
  }, [open]);

  if (!open) return null;

  const handleSaveAndTestToken = async () => {
    const trimmed = tokenInput.trim();
    try {
      if (trimmed) {
        localStorage.setItem(LOCAL_GH_TOKEN_KEY, trimmed);
      } else {
        localStorage.removeItem(LOCAL_GH_TOKEN_KEY);
      }
    } catch {
      // ignore
    }
    onTokenUpdated(trimmed);

    if (!trimmed) {
      setTestResult({
        ok: true,
        message: "브라우저에 저장된 토큰을 제거했습니다.",
      });
      return;
    }

    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/finance", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-github-token": trimmed,
        },
        body: JSON.stringify({ testOnly: true }),
      });
      const json = await res.json();
      setTestResult({
        ok: Boolean(res.ok && json.ok && json.canPush),
        message: json.message || json.error || "확인 완료",
      });
    } catch {
      setTestResult({
        ok: false,
        message: "네트워크 오류로 GitHub 연결 테스트에 실패했습니다.",
      });
    } finally {
      setTesting(false);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `couple-finance-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as CoupleFinanceData;
        if (
          parsed &&
          Array.isArray(parsed.flowItems) &&
          Array.isArray(parsed.salaries)
        ) {
          onImportData(parsed);
          onClose();
        } else {
          alert("올바른 부부 자산노트 백업 JSON 파일이 아닙니다.");
        }
      } catch {
        alert("JSON 파일을 읽는 중 오류가 발생했습니다.");
      }
    };
    reader.readAsText(file);
  };

  const needsCloudToken = Boolean(
    syncMeta.isVercel && !syncMeta.githubConfigured
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto space-y-5">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-extrabold text-slate-900">
            저장 · GitHub 실시간 공유 설정
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Current Sync Status */}
        <div
          className={`rounded-2xl p-4 border space-y-2 ${
            needsCloudToken
              ? "bg-amber-50 border-amber-200"
              : "bg-slate-50 border-slate-200"
          }`}
        >
          <div className="flex items-center gap-2">
            {needsCloudToken ? (
              <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0" />
            ) : syncMeta.githubConfigured ? (
              <Cloud className="w-5 h-5 text-emerald-600 flex-shrink-0" />
            ) : (
              <HardDrive className="w-5 h-5 text-blue-600 flex-shrink-0" />
            )}
            <span className="text-sm font-extrabold text-slate-900">
              {needsCloudToken
                ? "웹(Vercel) 클라우드 저장 연결 필요"
                : syncMeta.githubConfigured
                ? `GitHub 실시간 공유 활성화됨 (${
                    syncMeta.githubRepo || "ezer112-cell/money"
                  })`
                : "로컬 PC 영구 저장 모드 (data/finance.json)"}
            </span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            {needsCloudToken
              ? "Vercel 서버는 자체 파일 저장이 불가능하므로, 아래에 GitHub 토큰을 연결하거나 Vercel 환경변수(FINANCE_GITHUB_TOKEN)를 등록해야 [저장] 시 GitHub에 반영되어 은영님과 진수님 모두 같은 화면을 볼 수 있습니다."
              : syncMeta.githubConfigured
              ? "웹페이지에서 [저장]을 누르면 GitHub 저장소의 data/finance.json에 즉시 커밋되어 PC·핸드폰·배우자 기기 모두 동일한 최신 데이터를 볼 수 있습니다."
              : "현재는 PC의 data/finance.json에 자동 저장됩니다. 아래에 GitHub 토큰을 연결하면 로컬에서도 GitHub에 즉시 동시 반영할 수 있습니다."}
          </p>
          {syncMeta.lastSavedAt && (
            <p className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1 pt-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              최근 저장 시각:{" "}
              {new Date(syncMeta.lastSavedAt).toLocaleString("ko-KR")}
            </p>
          )}
        </div>

        {/* Immediate Browser Token Connection */}
        {!syncMeta.serverTokenConfigured && (
          <div className="rounded-2xl p-4 bg-white border border-slate-200 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
                <KeyRound className="w-4 h-4 text-blue-600" />
                GitHub 직접 저장 연결 (Vercel 설정 없이 바로 사용)
              </div>
              <a
                href="https://github.com/settings/tokens/new?scopes=repo&description=couple-asset-note"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] font-extrabold text-blue-600 hover:underline"
              >
                GitHub 토큰 10초 발급 ↗
              </a>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              데이터는 Vercel이 아니라 <strong>GitHub (ezer112-cell/money의 data/finance.json)</strong>에
              저장됩니다. 위 링크에서 <code className="font-mono text-slate-700">repo</code> 체크 후 발급받은 토큰을
              한 번만 입력해 두면, 이 브라우저에서 <strong>[저장]</strong>을 누를 때마다 GitHub에 바로 커밋됩니다.
            </p>
            <div className="flex gap-2">
              <input
                type="password"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="ghp_... 또는 github_pat_..."
                className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
              <button
                type="button"
                onClick={handleSaveAndTestToken}
                disabled={testing}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex-shrink-0"
              >
                {testing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                연결 테스트
              </button>
            </div>
            {testResult && (
              <p
                className={`text-xs font-bold px-3 py-2 rounded-xl ${
                  testResult.ok
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-rose-50 text-rose-700"
                }`}
              >
                {testResult.message}
              </p>
            )}
          </div>
        )}

        {/* Recommended Permanent Vercel Setup for BOTH Spouses */}
        <div className="rounded-2xl p-4 bg-blue-50/70 border border-blue-100 space-y-2">
          <h4 className="text-xs font-extrabold text-blue-900">
            추천: 모든 기기(은영·진수)에서 토큰 입력 없이 바로 저장하기
          </h4>
          <ol className="text-xs text-slate-700 space-y-1.5 list-decimal list-inside leading-relaxed">
            <li>
              GitHub → Settings → Developer settings → Personal access tokens에서{" "}
              <strong>ezer112-cell/money</strong> 쓰기 권한 토큰 생성
            </li>
            <li>
              Vercel 프로젝트 → <strong>Settings → Environment Variables</strong>
              에 아래 1개만 추가 후 <strong>Redeploy</strong>
            </li>
          </ol>
          <div className="rounded-xl bg-slate-900 text-slate-100 p-3 text-[11px] font-mono space-y-1 overflow-x-auto">
            <div>FINANCE_GITHUB_TOKEN=발급받은_깃허브_토큰</div>
          </div>
          <p className="text-[11px] text-slate-500">
            한 번만 등록해 두면 은영님·진수님 핸드폰과 PC 어디서든 별도 설정
            없이 <strong>[저장]</strong> 버튼만으로 즉시 공유·최신화됩니다.
          </p>
        </div>

        {/* Backup / Restore Actions */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleExportJson}
            className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition"
          >
            <Download className="w-4 h-4" />
            JSON 백업 저장
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition"
          >
            <Upload className="w-4 h-4" />
            JSON 불러오기
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>

        <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              if (
                confirm(
                  "2026년 급여 분배 흐름 초기 데이터로 되돌리시겠습니까?"
                )
              ) {
                onResetToInitial();
                onClose();
              }
            }}
            className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 hover:text-rose-700"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            초기 데이터로 복원
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  );
}
