import { useState, useEffect } from "react";
import { Database, Sparkles, CheckCircle2, AlertCircle } from "lucide-react";

export default function Header() {
  const [apiStatus, setApiStatus] = useState<{ checked: boolean; active: boolean }>({
    checked: false,
    active: false,
  });

  useEffect(() => {
    fetch("/api/health")
      .then((res) => res.json())
      .then((data) => {
        setApiStatus({ checked: true, active: !!data.aiEnabled });
      })
      .catch(() => {
        setApiStatus({ checked: true, active: false });
      });
  }, []);

  return (
    <header className="border-b border-slate-100 bg-white/80 backdrop-blur-md sticky top-0 z-50 px-6 py-4">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-sm shadow-indigo-600/20">
            <Database id="brand-logo" className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-display font-bold text-slate-800 tracking-tight flex items-center gap-1.5">
              LeadMapper <span className="text-indigo-600">AI</span> <span className="text-slate-300 font-normal text-sm">|</span> <span className="font-sans font-medium text-slate-500 text-sm">CRM Leads Importer</span>
            </h1>
            <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold font-sans">CRM Leads Onboarding Engine</p>
          </div>
        </div>

        {/* AI Engine Status indicator */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-slate-100 bg-slate-50/50 text-xs">
            <span className="flex h-2 w-2 relative">
              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${apiStatus.active ? "bg-emerald-400" : "bg-amber-400"} opacity-75`}></span>
              <span className={`relative inline-flex rounded-full h-2 w-2 ${apiStatus.active ? "bg-emerald-500" : "bg-amber-500"}`}></span>
            </span>
            <span className="font-medium text-slate-600 font-sans">
              {!apiStatus.checked ? "Connecting..." : apiStatus.active ? "Gemini AI Engine Active" : "AI Offline (Key Missing)"}
            </span>
            {apiStatus.checked && (
              apiStatus.active ? (
                <Sparkles className="h-3.5 w-3.5 text-emerald-500 animate-pulse" />
              ) : (
                <AlertCircle className="h-3.5 w-3.5 text-amber-500" />
              )
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
