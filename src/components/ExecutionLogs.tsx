import React from "react";
import { ExecutionLog } from "../types";
import { Activity, ShieldAlert, ShieldCheck, Trash2, Calendar } from "lucide-react";

interface ExecutionLogsProps {
  logs: ExecutionLog[];
  onClearLogs: () => void;
}

export default function ExecutionLogs({ logs, onClearLogs }: ExecutionLogsProps) {
  const formatTime = (timeStr: string) => {
    return new Date(timeStr).toLocaleTimeString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      day: "2-digit",
      month: "2-digit",
      hour12: false
    });
  };

  return (
    <div className="bg-slate-900 text-slate-100 rounded-2xl p-6 space-y-4 shadow-xl border border-slate-950 font-mono" id="execution-logs-card">
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 bg-emerald-500/10 text-emerald-400 rounded-lg">
            <Activity className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <h2 className="font-semibold text-sm tracking-wide text-slate-200 uppercase">Nhật ký tiến trình hệ thống</h2>
            <p className="text-[10px] text-slate-400 font-sans mt-0.5">Giám sát các thao tác đăng bài tự động theo thời gian thực</p>
          </div>
        </div>
        
        {logs.length > 0 && (
          <button
            onClick={onClearLogs}
            className="text-[10px] bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold px-2.5 py-1.5 rounded-lg flex items-center gap-1 transition"
          >
            <Trash2 className="w-3 h-3" /> Dọn nhật ký
          </button>
        )}
      </div>

      <div className="max-h-[300px] overflow-y-auto space-y-2.5 pr-2 custom-scrollbar text-xs">
        {logs.length === 0 ? (
          <div className="text-center py-10 text-slate-500">
            <p className="text-[11px] font-medium tracking-wider">HỆ THỐNG ĐANG HOẠT ĐỘNG... CHƯA CÓ NHẬT KÝ</p>
            <p className="text-[10px] text-slate-600 mt-1 font-sans">Các bài đăng thành công hoặc thất bại sẽ được ghi nhận tại đây.</p>
          </div>
        ) : (
          logs.map((log) => (
            <div
              key={log.id}
              className={`p-3.5 rounded-xl border flex gap-3 ${
                log.status === "success"
                  ? "bg-emerald-950/25 border-emerald-900/30 text-emerald-300"
                  : "bg-rose-950/25 border-rose-900/30 text-rose-300"
              }`}
            >
              {log.status === "success" ? (
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              )}
              
              <div className="space-y-1.5 flex-1 min-w-0">
                <div className="flex items-center justify-between gap-4">
                  <span className="font-bold tracking-wider text-[11px] uppercase">
                    [{log.action}]
                  </span>
                  <span className="text-[10px] text-slate-400 font-medium">
                    {formatTime(log.executedAt)}
                  </span>
                </div>
                
                <p className="text-slate-300 text-[11px] font-sans leading-relaxed">
                  {log.details}
                </p>

                <div className="flex items-center gap-3 text-[10px] text-slate-500 font-sans border-t border-slate-800/60 pt-1.5">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-slate-600" /> Page: {log.pageName}
                  </span>
                  <span>•</span>
                  <span>Mục tiêu: {formatTime(log.scheduledTime)}</span>
                </div>

                {log.error && (
                  <div className="bg-rose-950/50 border border-rose-900/50 p-2 rounded-lg text-[10px] text-rose-400 leading-normal mt-2">
                    <strong>CHI TIẾT LỖI:</strong> {log.error}
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
