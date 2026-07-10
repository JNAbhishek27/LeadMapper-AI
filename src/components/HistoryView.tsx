import { useState, useEffect } from "react";
import { History, Calendar, FileSpreadsheet, IndianRupee, Trash2, Users, FolderOpen } from "lucide-react";
import { ImportHistory } from "../types";

export default function HistoryView() {
  const [history, setHistory] = useState<ImportHistory[]>([]);

  useEffect(() => {
    loadHistory();
  }, []);

  const loadHistory = () => {
    const data = JSON.parse(localStorage.getItem("leadmapper_import_history") || localStorage.getItem("groweasy_import_history") || "[]");
    setHistory(data);
  };

  const clearHistory = () => {
    if (confirm("Are you sure you want to clear your entire import history? This cannot be undone.")) {
      localStorage.removeItem("leadmapper_import_history");
      localStorage.removeItem("groweasy_import_history");
      setHistory([]);
    }
  };

  if (history.length === 0) {
    return null;
  }

  return (
    <div className="bg-white rounded-3xl border border-slate-100 p-6 space-y-4 shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2">
          <History className="h-5 w-5 text-slate-700" />
          <h3 className="font-display font-bold text-slate-800 text-sm">
            Import History Log
          </h3>
          <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-medium font-mono">
            {history.length} runs
          </span>
        </div>

        <button
          onClick={clearHistory}
          id="clear-history-btn"
          className="text-xs text-rose-500 hover:text-rose-600 font-semibold flex items-center gap-1.5 px-2.5 py-1.5 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Clear History
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-h-[300px] overflow-y-auto pr-1">
        {history.map((run) => (
          <div
            key={run.id}
            className="p-4 rounded-2xl border border-slate-100 bg-slate-50/50 hover:bg-slate-50 transition-colors flex flex-col justify-between space-y-3"
          >
            <div className="space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5 text-slate-700 font-sans font-bold text-xs truncate max-w-[170px]">
                  <FileSpreadsheet className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                  <span className="truncate" title={run.fileName}>{run.fileName}</span>
                </div>
                <span className="text-[10px] text-slate-400 font-sans flex items-center gap-1 shrink-0">
                  <Calendar className="h-3 w-3" />
                  {run.timestamp.split(",")[0]}
                </span>
              </div>
              <p className="text-[10px] text-slate-400 font-mono">ID: {run.id.substring(7, 15)}</p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2.5 border-t border-slate-100">
              <div className="space-y-0.5">
                <span className="text-[9px] text-slate-400 font-sans uppercase tracking-wider block">Leads Processed</span>
                <span className="text-xs font-semibold text-slate-800 flex items-center gap-1">
                  <Users className="h-3 w-3 text-slate-400" />
                  {run.importedLeads} / {run.totalLeads}
                </span>
              </div>

              <div className="space-y-0.5">
                <span className="text-[9px] text-slate-400 font-sans uppercase tracking-wider block">Pipeline Value</span>
                <span className="text-xs font-semibold text-slate-800 flex items-center gap-1">
                  <IndianRupee className="h-3 w-3 text-slate-400" />
                  {run.totalValue.toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
