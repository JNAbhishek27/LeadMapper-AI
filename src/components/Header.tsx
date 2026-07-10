import { useState, useEffect } from "react";
import { Database, Sparkles, CheckCircle2, AlertCircle, Key, Eye, EyeOff, Check, Trash2 } from "lucide-react";

export default function Header() {
  const [apiStatus, setApiStatus] = useState<{ checked: boolean; active: boolean; provider?: string }>({
    checked: false,
    active: false,
    provider: "Gemini",
  });
  const [customKey, setCustomKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [isTesting, setIsTesting] = useState(false);

  // Check health with key
  const checkHealth = (keyToCheck?: string) => {
    const key = keyToCheck !== undefined ? keyToCheck : (localStorage.getItem("user_gemini_api_key") || "");
    
    const headers: Record<string, string> = {
      "Content-Type": "application/json"
    };
    if (key) {
      headers["x-gemini-key"] = key;
      headers["Authorization"] = `Bearer ${key}`;
    }

    fetch("/api/health", {
      headers
    })
      .then((res) => res.json())
      .then((data) => {
        setApiStatus({ checked: true, active: !!data.aiEnabled, provider: data.provider || "Gemini" });
      })
      .catch(() => {
        setApiStatus({ checked: true, active: false, provider: "Gemini" });
      })
      .finally(() => {
        setIsTesting(false);
      });
  };

  useEffect(() => {
    const savedKey = localStorage.getItem("user_gemini_api_key") || "";
    setCustomKey(savedKey);
    if (savedKey) {
      setIsSaved(true);
    }
    checkHealth(savedKey);

    // Listen for custom storage events to stay in sync
    const handleStorageChange = () => {
      const current = localStorage.getItem("user_gemini_api_key") || "";
      setCustomKey(current);
      setIsSaved(!!current);
      checkHealth(current);
    };
    window.addEventListener("storage", handleStorageChange);
    window.addEventListener("api-key-updated", handleStorageChange);
    return () => {
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener("api-key-updated", handleStorageChange);
    };
  }, []);

  const saveApiKey = () => {
    const trimmed = customKey.trim();
    setIsTesting(true);
    localStorage.setItem("user_gemini_api_key", trimmed);
    setIsSaved(!!trimmed);
    checkHealth(trimmed);
    
    // Dispatch custom event to notify other mounted components immediately
    window.dispatchEvent(new Event("api-key-updated"));
  };

  const clearApiKey = () => {
    localStorage.removeItem("user_gemini_api_key");
    setCustomKey("");
    setIsSaved(false);
    checkHealth("");
    window.dispatchEvent(new Event("api-key-updated"));
  };

  return (
    <header className="border-b border-slate-100 bg-white/80 backdrop-blur-md sticky top-0 z-50 px-6 py-4">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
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

        {/* AI Control Center (API Key & Status Badge) */}
        <div className="flex flex-wrap items-center gap-3 md:gap-4">
          
          {/* Custom API Key input block */}
          <div className="flex items-center gap-2 bg-slate-50/80 border border-slate-200/60 rounded-xl p-1 px-2.5 shadow-xs">
            <div className="flex items-center gap-1 text-slate-400">
              <Key className="h-3.5 w-3.5" />
              <span className="text-[11px] font-medium hidden lg:inline">AI Key (Gemini/Groq):</span>
            </div>
            
            <div className="relative flex items-center">
              <input
                type={showKey ? "text" : "password"}
                placeholder="Enter AI key (gsk_ or AIza)..."
                value={customKey}
                onChange={(e) => setCustomKey(e.target.value)}
                className="w-36 md:w-48 px-2 py-1 pr-7 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white shadow-inner font-mono text-[11px]"
              />
              <button
                type="button"
                onClick={() => setShowKey(!showKey)}
                className="absolute right-2 text-slate-400 hover:text-slate-600 transition"
                title={showKey ? "Hide key" : "Show key"}
              >
                {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>

            <button
              onClick={saveApiKey}
              disabled={isTesting}
              className={`px-2.5 py-1 text-xs font-semibold rounded-lg shadow-sm transition-all flex items-center gap-1 ${
                isSaved 
                  ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200" 
                  : "bg-indigo-600 text-white hover:bg-indigo-700 hover:shadow-sm"
              }`}
            >
              {isTesting ? "Saving..." : isSaved ? (
                <>
                  <Check className="h-3 w-3" />
                  Active
                </>
              ) : "Connect"}
            </button>

            {isSaved && (
              <button
                onClick={clearApiKey}
                className="p-1 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-md transition"
                title="Disconnect key"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* AI Engine Status indicator */}
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs shadow-xs">
            <span className="flex h-2 w-2 relative">
              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${apiStatus.active ? "bg-emerald-400" : "bg-amber-400"} opacity-75`}></span>
              <span className={`relative inline-flex rounded-full h-2 w-2 ${apiStatus.active ? "bg-emerald-500" : "bg-amber-500"}`}></span>
            </span>
            <span className="font-semibold text-slate-700 font-sans text-[11px]">
              {!apiStatus.checked ? "Connecting..." : apiStatus.active ? `${apiStatus.provider} AI Active` : "AI Offline"}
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
