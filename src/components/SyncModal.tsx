"use client";

import React, { useRef } from "react";
import {
  CheckCircle2,
  Cloud,
  Download,
  HardDrive,
  RotateCcw,
  Upload,
  X,
} from "lucide-react";
import { CoupleFinanceData } from "@/types/finance";

interface SyncModalProps {
  open: boolean;
  onClose: () => void;
  data: CoupleFinanceData;
  syncMeta: {
    source: string;
    githubConfigured: boolean;
    githubRepo: string | null;
    lastSavedAt: string | null;
  };
  onImportData: (nextData: CoupleFinanceData) => void;
  onResetToInitial: () => void;
}

export function SyncModal({
  open,
  onClose,
  data,
  syncMeta,
  onImportData,
  onResetToInitial,
}: SyncModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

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
        if (parsed && Array.isArray(parsed.flowItems) && Array.isArray(parsed.salaries)) {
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
        <div className="rounded-2xl p-4 bg-slate-50 border border-slate-200 space-y-2">
          <div className="flex items-center gap-2">
            {syncMeta.githubConfigured ? (
              <Cloud className="w-5 h-5 text-emerald-600" />
            ) : (
              <HardDrive className="w-5 h-5 text-blue-600" />
            )}
            <span className="text-sm font-extrabold text-slate-900">
              {syncMeta.githubConfigured
                ? `GitHub 실시간 공유 활성화됨 (${syncMeta.githubRepo})`
                : "로컬 서버 파일 영구 저장 모드 (data/finance.json)"}
            </span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            {syncMeta.githubConfigured
              ? "웹페이지에서 [저장 및 공유]를 누르면 GitHub 저장소의 data/finance.json에 즉시 커밋되어 PC와 스마트폰에서 모두가 동일한 최신 화면을 볼 수 있습니다."
              : "현재는 PC의 data/finance.json 파일에 즉시 영구 저장됩니다. 새로고침하거나 서버를 재시작해도 사라지지 않습니다."}
          </p>
          {syncMeta.lastSavedAt && (
            <p className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1 pt-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              최근 저장 시각:{" "}
              {new Date(syncMeta.lastSavedAt).toLocaleString("ko-KR")}
            </p>
          )}
        </div>

        {/* GitHub + Vercel Deployment Guide */}
        <div className="rounded-2xl p-4 bg-blue-50/70 border border-blue-100 space-y-2">
          <h4 className="text-xs font-extrabold text-blue-900">
            GitHub(ezer112-cell/money) · Vercel 실시간 최신화 연결 방법
          </h4>
          <ol className="text-xs text-slate-700 space-y-1.5 list-decimal list-inside leading-relaxed">
            <li>Vercel에 <code className="font-mono text-slate-800">ezer112-cell/money</code> 저장소를 연결해 배포합니다.</li>
            <li>Vercel 프로젝트 Settings → Environment Variables에 아래 토큰을 등록하고 재배포합니다.</li>
          </ol>
          <div className="rounded-xl bg-slate-900 text-slate-100 p-3 text-[11px] font-mono space-y-1 overflow-x-auto">
            <div>FINANCE_GITHUB_TOKEN=ghp_발급받은토큰</div>
            <div className="text-slate-400"># 선택 (기본값 ezer112-cell / money 자동 적용)</div>
            <div className="text-slate-400">FINANCE_GITHUB_OWNER=ezer112-cell</div>
            <div className="text-slate-400">FINANCE_GITHUB_REPO=money</div>
          </div>
          <p className="text-[11px] text-slate-500">
            토큰이 연결되면 PC나 폰에서 [저장]을 누를 때마다 GitHub의{" "}
            <code className="font-mono text-slate-700">data/finance.json</code>
            이 자동 업데이트되어 은영님과 진수님 기기 모두 즉시 최신화됩니다.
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
            초기 시트 데이터로 복원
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
