import { useState, useEffect } from "react";
import { Sparkles, ArrowLeft, ArrowRight, CheckCircle2, AlertCircle, XCircle, Wand2, Edit3, Trash2, Check, AlertTriangle, Info } from "lucide-react";
import { FieldMapping, ParsedLead, LeadData, ValidationError } from "../types";

const COLUMNS: { field: keyof LeadData; label: string; widthClass: string }[] = [
  { field: "name", label: "Lead Name", widthClass: "w-48" },
  { field: "email", label: "Email Address", widthClass: "w-52" },
  { field: "country_code", label: "Dial Code", widthClass: "w-24" },
  { field: "mobile_without_country_code", label: "Mobile", widthClass: "w-36" },
  { field: "company", label: "Company", widthClass: "w-40" },
  { field: "city", label: "City", widthClass: "w-32" },
  { field: "state", label: "State", widthClass: "w-32" },
  { field: "country", label: "Country", widthClass: "w-32" },
  { field: "lead_owner", label: "Lead Owner", widthClass: "w-48" },
  { field: "crm_status", label: "CRM Status", widthClass: "w-48" },
  { field: "crm_note", label: "CRM Notes", widthClass: "w-64" },
  { field: "data_source", label: "Source", widthClass: "w-36" },
  { field: "possession_time", label: "Possession Time", widthClass: "w-36" },
  { field: "description", label: "Description", widthClass: "w-64" },
  { field: "created_at", label: "Created At", widthClass: "w-44" },
];

interface PreviewStepProps {
  headers: string[];
  rows: Record<string, string>[];
  mappings: FieldMapping[];
  onImportFinalized: (leads: ParsedLead[]) => void;
  onBack: () => void;
}

export default function PreviewStep({ headers, rows, mappings, onImportFinalized, onBack }: PreviewStepProps) {
  const [leads, setLeads] = useState<ParsedLead[]>([]);
  const [editingCell, setEditingCell] = useState<{ leadId: string; field: keyof LeadData } | null>(null);
  const [editValue, setEditValue] = useState("");
  const [cleansing, setCleansing] = useState(false);
  const [cleansingNotice, setCleansingNotice] = useState<string | null>(null);
  const [currentTab, setCurrentTab] = useState<"all" | "imported" | "skipped">("all");
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState<string | null>(null);
  const [showExplanationCard, setShowExplanationCard] = useState(false);

  // Initial compilation of leads from CSV rows based on mappings
  useEffect(() => {
    const compiledLeads: ParsedLead[] = rows.map((row, index) => {
      const id = `lead_${index}_${Date.now()}`;
      
      // Compile mapped data
      const mappedData: LeadData = {
        created_at: "",
        name: "",
        email: "",
        country_code: "+91",
        mobile_without_country_code: "",
        company: "",
        city: "",
        state: "",
        country: "India",
        lead_owner: "test@gmail.com",
        crm_status: "GOOD_LEAD_FOLLOW_UP",
        crm_note: "",
        data_source: "", // Left blank by default if none match confidently
        possession_time: "",
        description: "",
      };

      mappings.forEach((m) => {
        let value = "";
        if (m.csvColumn) {
          value = row[m.csvColumn] || "";
        }
        
        // If empty, fallback to defaultValue
        if (!value.trim() && m.defaultValue) {
          value = m.defaultValue;
        }

        mappedData[m.targetField] = value;
      });

      // Split multiple emails if exist (Rule 5)
      let emailVal = (mappedData.email || "").trim();
      let mobileVal = (mappedData.mobile_without_country_code || "").trim();
      let notesVal = (mappedData.crm_note || "").trim();

      if (emailVal) {
        const emails = emailVal.split(/[,;|\s/]+/).map(e => e.trim()).filter(Boolean);
        if (emails.length > 1) {
          emailVal = emails[0];
          const extraEmails = emails.slice(1).join(", ");
          notesVal = notesVal 
            ? `${notesVal}\nExtra Emails: ${extraEmails}` 
            : `Extra Emails: ${extraEmails}`;
        } else if (emails.length === 1) {
          emailVal = emails[0];
        }
      }

      // Split multiple mobile numbers if exist (Rule 5)
      if (mobileVal) {
        const mobiles = mobileVal.split(/[,;|\s/]+/).map(m => m.trim()).filter(Boolean);
        if (mobiles.length > 1) {
          mobileVal = mobiles[0];
          const extraMobiles = mobiles.slice(1).join(", ");
          notesVal = notesVal 
            ? `${notesVal}\nExtra Phone Numbers: ${extraMobiles}` 
            : `Extra Phone Numbers: ${extraMobiles}`;
        } else if (mobiles.length === 1) {
          mobileVal = mobiles[0];
        }
      }

      mappedData.email = emailVal;
      mappedData.mobile_without_country_code = mobileVal;
      mappedData.crm_note = notesVal;

      // Handle and standardize Date Format (Rule 3)
      let createdAtVal = (mappedData.created_at || "").trim();
      if (!createdAtVal) {
        const now = new Date();
        const yyyy = now.getFullYear();
        const mm = String(now.getMonth() + 1).padStart(2, '0');
        const dd = String(now.getDate()).padStart(2, '0');
        const hh = String(now.getHours()).padStart(2, '0');
        const min = String(now.getMinutes()).padStart(2, '0');
        const sec = String(now.getSeconds()).padStart(2, '0');
        createdAtVal = `${yyyy}-${mm}-${dd} ${hh}:${min}:${sec}`;
      } else {
        const d = new Date(createdAtVal);
        if (!isNaN(d.getTime())) {
          const yyyy = d.getFullYear();
          const mm = String(d.getMonth() + 1).padStart(2, '0');
          const dd = String(d.getDate()).padStart(2, '0');
          const hh = String(d.getHours()).padStart(2, '0');
          const min = String(d.getMinutes()).padStart(2, '0');
          const sec = String(d.getSeconds()).padStart(2, '0');
          createdAtVal = `${yyyy}-${mm}-${dd} ${hh}:${min}:${sec}`;
        }
      }
      mappedData.created_at = createdAtVal;

      // Map crm_status standard list (Rule 1)
      const validStatuses = ["GOOD_LEAD_FOLLOW_UP", "DID_NOT_CONNECT", "BAD_LEAD", "SALE_DONE"];
      let statusVal = (mappedData.crm_status || "").trim().toUpperCase().replace(/\s+/g, "_");
      if (!validStatuses.includes(statusVal)) {
        if (statusVal.includes("FOLLOW") || statusVal.includes("GOOD")) {
          statusVal = "GOOD_LEAD_FOLLOW_UP";
        } else if (statusVal.includes("CONNECT") || statusVal.includes("NOT") || statusVal.includes("NO_ANS")) {
          statusVal = "DID_NOT_CONNECT";
        } else if (statusVal.includes("BAD") || statusVal.includes("SPAM") || statusVal.includes("JUNK")) {
          statusVal = "BAD_LEAD";
        } else if (statusVal.includes("SALE") || statusVal.includes("DONE") || statusVal.includes("CLOSED") || statusVal.includes("WON")) {
          statusVal = "SALE_DONE";
        } else {
          statusVal = "GOOD_LEAD_FOLLOW_UP";
        }
      }
      mappedData.crm_status = statusVal;

      // Map data_source standard list (Rule 2)
      const validSources = ["leads_on_demand", "meridian_tower", "eden_park", "varah_swamy", "sarjapur_plots"];
      let sourceVal = (mappedData.data_source || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
      if (!validSources.includes(sourceVal)) {
        const matched = validSources.find(s => sourceVal.includes(s) || s.includes(sourceVal));
        sourceVal = matched || ""; // leave blank if no confident match
      }
      mappedData.data_source = sourceVal;

      const validationErrors = runLocalValidation(mappedData);
      const isValid = !validationErrors.some((e) => e.severity === "error");
      
      // Rule 7: Skip Invalid Records containing neither email nor mobile
      const containsNeither = !emailVal && !mobileVal;
      const isSkipped = !isValid || containsNeither;

      return {
        id,
        rowIndex: index + 1,
        originalRow: row,
        mappedData,
        validationErrors,
        isValid,
        isSkipped,
      };
    });

    setLeads(compiledLeads);
  }, [rows, mappings]);

  // Validation function
  const runLocalValidation = (data: LeadData): ValidationError[] => {
    const errors: ValidationError[] = [];

    // Name check
    const name = (data.name || "").trim();
    if (!name) {
      errors.push({
        field: "name",
        message: "Lead name is required.",
        severity: "error",
      });
    }

    const email = (data.email || "").trim();
    const mobile = (data.mobile_without_country_code || "").trim();

    // 7. Skip Invalid Records: If a record contains neither email nor mobile number, then skip that record.
    if (!email && !mobile) {
      errors.push({
        field: "email",
        message: "Record skipped: contains neither email nor mobile number.",
        severity: "error",
      });
      return errors;
    }

    // Email checks
    if (email) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        errors.push({
          field: "email",
          message: "Email format is invalid (missing @ or domain).",
          severity: "error",
        });
      }
    } else {
      errors.push({
        field: "email",
        message: "Missing email (record valid because mobile number is present).",
        severity: "warning",
      });
    }

    // Mobile Number checks
    if (mobile) {
      const digitsOnly = mobile.replace(/\D/g, "");
      if (digitsOnly.length < 7 || digitsOnly.length > 15) {
        errors.push({
          field: "mobile_without_country_code",
          message: "Mobile number should be between 7 and 15 digits.",
          severity: "warning",
        });
      }
    } else {
      errors.push({
        field: "mobile_without_country_code",
        message: "Missing mobile number (record valid because email is present).",
        severity: "warning",
      });
    }

    // 1. Allowed CRM Status Values
    const validStatuses = ["GOOD_LEAD_FOLLOW_UP", "DID_NOT_CONNECT", "BAD_LEAD", "SALE_DONE"];
    const status = (data.crm_status || "").trim();
    if (!validStatuses.includes(status)) {
      errors.push({
        field: "crm_status",
        message: `Status must be one of: ${validStatuses.join(", ")}`,
        severity: "error",
      });
    }

    // 2. Allowed Data Source Values
    const validSources = ["leads_on_demand", "meridian_tower", "eden_park", "varah_swamy", "sarjapur_plots", ""];
    const source = (data.data_source || "").trim();
    if (!validSources.includes(source)) {
      errors.push({
        field: "data_source",
        message: `Must be empty or one of: leads_on_demand, meridian_tower, eden_park, varah_swamy, sarjapur_plots`,
        severity: "error",
      });
    }

    // 3. Date Format Checks
    const createdAt = (data.created_at || "").trim();
    if (createdAt) {
      const d = new Date(createdAt);
      if (isNaN(d.getTime())) {
        errors.push({
          field: "created_at",
          message: "Created At date must be convertible using JavaScript new Date().",
          severity: "error",
        });
      }
    }

    return errors;
  };

  // Handle cell edit save
  const startEditCell = (leadId: string, field: keyof LeadData, currentVal: string) => {
    setEditingCell({ leadId, field });
    setEditValue(currentVal);
  };

  const saveEditCell = () => {
    if (!editingCell) return;
    const { leadId, field } = editingCell;

    setLeads((prev) =>
      prev.map((lead) => {
        if (lead.id === leadId) {
          const updatedMappedData = {
            ...lead.mappedData,
            [field]: editValue,
          };
          const validationErrors = runLocalValidation(updatedMappedData);
          const isValid = !validationErrors.some((e) => e.severity === "error");

          return {
            ...lead,
            mappedData: updatedMappedData,
            validationErrors,
            isValid,
            isSkipped: !isValid ? true : false,
          };
        }
        return lead;
      })
    );

    setEditingCell(null);
  };

  const deleteLeadRow = (leadId: string) => {
    setLeads((prev) => prev.filter((l) => l.id !== leadId));
  };

  const toggleSkipLead = (leadId: string) => {
    setLeads((prev) =>
      prev.map((l) => (l.id === leadId ? { ...l, isSkipped: !l.isSkipped } : l))
    );
  };

  // AI Magic Wand Cleansing trigger
  const handleAICleansing = async () => {
    setCleansing(true);
    setCleansingNotice("Consulting Gemini AI to standardise and enrich your leads list...");
    try {
      const savedKey = localStorage.getItem("user_gemini_api_key") || "";
      const customHeaders: Record<string, string> = {
        "Content-Type": "application/json"
      };
      if (savedKey) {
        customHeaders["x-gemini-key"] = savedKey;
        customHeaders["Authorization"] = `Bearer ${savedKey}`;
      }

      const response = await fetch("/api/clean-and-enrich", {
        method: "POST",
        headers: customHeaders,
        body: JSON.stringify({ leads }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `AI cleaning failed with status ${response.status}`);
      }

      const data = await response.json();
      if (data.leads && Array.isArray(data.leads)) {
        // Map returned leads with fresh IDs to preserve edits smoothly
        const enriched = data.leads.map((l: any) => {
          const isValid = !l.validationErrors.some((e: any) => e.severity === "error");
          return {
            ...l,
            isValid,
            isSkipped: l.isSkipped || !isValid,
          };
        });
        setLeads(enriched);
        setCleansingNotice("Successfully enriched and cleaned 100% of lead structures using Gemini AI!");
        setTimeout(() => setCleansingNotice(null), 4000);
      }
    } catch (err: any) {
      console.error(err);
      setShowErrorModal(err.message || "Cleansing request failed. Please review your mapped columns and try again.");
    } finally {
      setCleansing(false);
    }
  };

  const handleFinalize = () => {
    // Check if there are any critical errors before proceeding
    const invalidCount = leads.filter((l) => !l.isValid).length;
    if (invalidCount > 0) {
      setShowConfirmModal(true);
    } else {
      onImportFinalized(leads);
    }
  };

  const errorCount = leads.filter((l) => !l.isValid).length;
  const warningCount = leads.filter((l) => l.isValid && l.validationErrors.length > 0).length;
  const validCount = leads.length - errorCount - warningCount;

  const totalImported = leads.filter((l) => !l.isSkipped).length;
  const totalSkipped = leads.filter((l) => l.isSkipped).length;

  const filteredLeads = leads.filter((lead) => {
    if (currentTab === "imported") return !lead.isSkipped;
    if (currentTab === "skipped") return lead.isSkipped;
    return true; // "all"
  });

  return (
    <div className="space-y-6 fade-in">
      {/* Step Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <h2 className="text-2xl font-display font-semibold text-slate-900">
            Preview, Cleanse & Validate
          </h2>
          <p className="text-sm text-slate-500 mt-1 flex flex-wrap items-center gap-1.5">
            <span>Validate fields, resolve warnings, or apply AI-powered corrections before syncing.</span>
            <button 
              onClick={() => setShowExplanationCard(!showExplanationCard)}
              className="text-indigo-600 hover:text-indigo-800 font-semibold underline inline-flex items-center gap-1 cursor-pointer transition-colors"
              title="Learn how the AI Cleanser fixes and enriches your spreadsheet records automatically"
            >
              <Info className="h-3.5 w-3.5" />
              {showExplanationCard ? "Hide AI Guide" : "What is the AI Cleanser?"}
            </button>
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="px-4 py-2 border border-slate-200 hover:border-indigo-400 hover:text-indigo-600 text-slate-700 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer"
            disabled={cleansing}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </button>

          {/* AI Magic Wand Cleanser */}
          <button
            onClick={handleAICleansing}
            id="ai-wand-btn"
            className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all shadow-sm cursor-pointer ${
              cleansing
                ? "bg-slate-100 text-slate-400"
                : "bg-indigo-50 text-indigo-700 hover:bg-indigo-600 hover:text-white border border-indigo-100"
            }`}
            disabled={cleansing}
          >
            <Wand2 className={`h-4 w-4 ${cleansing ? "animate-spin" : "text-indigo-500 animate-pulse"}`} />
            {cleansing ? "Cleansing..." : "Apply AI Cleanser"}
          </button>

          <button
            onClick={handleFinalize}
            id="finalize-import-btn"
            className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-sm shadow-indigo-100 flex items-center gap-2 transition-all cursor-pointer"
            disabled={cleansing}
          >
            Finalize Import
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Collapsible Educational AI Guide Card */}
      {showExplanationCard && (
        <div className="bg-gradient-to-r from-indigo-50/40 via-indigo-50/20 to-white border border-indigo-100 rounded-2xl p-5 shadow-sm space-y-4 fade-in">
          <div className="flex items-center gap-2.5 text-indigo-800">
            <Sparkles className="h-5 w-5 text-indigo-500 animate-pulse" />
            <h4 className="font-display font-bold text-sm">LeadMapper AI Cleanser Capability Suite</h4>
          </div>
          <p className="text-xs text-slate-500 leading-relaxed max-w-3xl">
            The <strong>Apply AI Cleanser</strong> leverages Gemini AI to run intelligent formatting heuristic pipelines. 
            It analyzes all mapped records to safely automate data pre-processing tasks that would otherwise require hours of manual Excel cleaning:
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white/80 border border-slate-100 p-3.5 rounded-xl space-y-1.5 shadow-sm">
              <span className="text-[10px] text-indigo-600 font-bold uppercase tracking-wider block">1. Cleanse & Standardize</span>
              <p className="text-xs text-slate-600 leading-relaxed">
                Corrects mixed casing in full names (e.g., <code className="bg-slate-50 px-1 py-0.5 rounded font-mono text-[10px] text-slate-500">ALEXANDER MERCER</code> → <code className="bg-slate-50 px-1 py-0.5 rounded font-mono text-[10px] text-indigo-600 font-medium">Alexander Mercer</code>) and cleans up unneeded trailing blanks.
              </p>
            </div>
            <div className="bg-white/80 border border-slate-100 p-3.5 rounded-xl space-y-1.5 shadow-sm">
              <span className="text-[10px] text-indigo-600 font-bold uppercase tracking-wider block">2. Standardize Dates & Statuses</span>
              <p className="text-xs text-slate-600 leading-relaxed">
                Converts inconsistent, raw date strings to uniform ISO formatting (<code className="bg-slate-50 px-1 py-0.5 rounded font-mono text-[10px] text-slate-500">YYYY-MM-DD HH:MM:SS</code>) and maps status strings onto proper CRM enums.
              </p>
            </div>
            <div className="bg-white/80 border border-slate-100 p-3.5 rounded-xl space-y-1.5 shadow-sm">
              <span className="text-[10px] text-indigo-600 font-bold uppercase tracking-wider block">3. Multi-Value Parsing & Defaults</span>
              <p className="text-xs text-slate-600 leading-relaxed">
                Extracts extra emails or mobile numbers packed into single fields and appends them cleanly into <strong>CRM Notes</strong>, whilst auto-filling standard country rules or owner details where empty.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Dynamic Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex flex-col justify-between">
          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block font-sans">Total Records Uploaded</span>
          <span className="text-2xl font-bold text-slate-900 mt-1 font-mono">{leads.length}</span>
          <span className="text-xs text-slate-400 mt-1">Uploaded raw rows</span>
        </div>
        <div className="bg-emerald-50/25 border border-emerald-100 rounded-2xl p-4 shadow-sm flex flex-col justify-between">
          <span className="text-[10px] text-emerald-600 font-bold uppercase tracking-wider block font-sans">Successfully Parsed</span>
          <span className="text-2xl font-bold text-emerald-700 mt-1 font-mono">{totalImported}</span>
          <span className="text-xs text-emerald-600/70 mt-1">Ready for CRM import</span>
        </div>
        <div className="bg-amber-50/25 border border-amber-100 rounded-2xl p-4 shadow-sm flex flex-col justify-between">
          <span className="text-[10px] text-amber-600 font-bold uppercase tracking-wider block font-sans">Skipped Records</span>
          <span className="text-2xl font-bold text-amber-700 mt-1 font-mono">{totalSkipped}</span>
          <span className="text-xs text-amber-600/70 mt-1">Excluded from import</span>
        </div>
        <div className="bg-indigo-50/25 border border-indigo-100 rounded-2xl p-4 shadow-sm flex flex-col justify-between">
          <span className="text-[10px] text-indigo-600 font-bold uppercase tracking-wider block font-sans">Validation Issues</span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-bold text-slate-900 font-mono">{errorCount}</span>
            <span className="text-xs text-rose-500 font-semibold">critical</span>
          </div>
          <span className="text-xs text-slate-400 mt-1">{warningCount} warnings to fix</span>
        </div>
      </div>

      {/* Tabs Selector for Table Filtering */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-100/60 border border-slate-200/40 p-2.5 rounded-2xl">
        <div className="flex gap-2">
          <button
            onClick={() => setCurrentTab("all")}
            className={`px-4 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              currentTab === "all"
                ? "bg-white text-slate-850 shadow-sm border border-slate-200"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            All Uploads ({leads.length})
          </button>
          <button
            onClick={() => setCurrentTab("imported")}
            className={`px-4 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              currentTab === "imported"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-slate-500 hover:text-indigo-600"
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            To Import ({totalImported})
          </button>
          <button
            onClick={() => setCurrentTab("skipped")}
            className={`px-4 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              currentTab === "skipped"
                ? "bg-amber-600 text-white shadow-sm"
                : "text-slate-500 hover:text-amber-600"
            }`}
          >
            <AlertCircle className="h-3.5 w-3.5" />
            Skipped ({totalSkipped})
          </button>
        </div>
        <p className="text-xs text-slate-500 italic mr-2">
          💡 Double-click any cell to correct data inline. Toggle status using the include checkbox.
        </p>
      </div>

      {/* Cleansing loading status / notice bar */}
      {cleansingNotice && (
        <div className="p-4 bg-indigo-950 text-indigo-200 rounded-2xl flex items-center gap-3 shadow-md border border-indigo-900 animate-pulse">
          <Sparkles className="h-5 w-5 text-indigo-400 animate-pulse shrink-0" />
          <p className="text-xs font-sans tracking-wide">{cleansingNotice}</p>
        </div>
      )}

      {/* Leads Table Preview */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
        <div className="overflow-x-auto overflow-y-auto max-h-[500px]">
          <table className="w-full text-left border-collapse relative min-w-[1800px]">
            <thead>
              <tr className="bg-slate-50 text-slate-400 font-display font-semibold text-xs uppercase tracking-wider">
                <th className="py-4 px-4 text-center w-32 sticky top-0 bg-slate-50 z-10 border-b border-slate-200">Include / Status</th>
                <th className="py-4 px-4 w-12 text-center sticky top-0 bg-slate-50 z-10 border-b border-slate-200">#</th>
                {COLUMNS.map((col) => (
                  <th key={col.field} className={`py-4 px-6 ${col.widthClass} sticky top-0 bg-slate-50 z-10 border-b border-slate-200`}>
                    {col.label}
                  </th>
                ))}
                <th className="py-4 px-4 text-center w-16 sticky top-0 bg-slate-50 z-10 border-b border-slate-200">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 bg-white">
              {filteredLeads.map((lead) => {
                const isLeadValid = lead.isValid;
                const hasWarnings = lead.validationErrors.some((e) => e.severity === "warning");
                
                return (
                  <tr
                    key={lead.id}
                    className={`hover:bg-slate-50/30 transition-all text-xs border-b border-slate-50 ${
                      lead.isSkipped
                        ? "bg-slate-50/45 text-slate-400 opacity-60 line-through-decor"
                        : !isLeadValid
                        ? "bg-rose-50/10"
                        : hasWarnings
                        ? "bg-amber-50/10"
                        : "bg-white"
                    }`}
                  >
                    {/* Include / Status Badge */}
                    <td className="py-4 px-4 text-center">
                      <div className="flex items-center justify-center gap-3">
                        <input
                          type="checkbox"
                          checked={!lead.isSkipped}
                          onChange={() => toggleSkipLead(lead.id)}
                          className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                          title={lead.isSkipped ? "Click to include in import" : "Click to skip during import"}
                        />
                        {lead.isSkipped ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-500 uppercase tracking-wide">
                            Skipped
                          </span>
                        ) : !isLeadValid ? (
                          <div className="inline-block" title={lead.validationErrors.filter(e => e.severity === "error").map(e => e.message).join("\n")}>
                            <XCircle className="h-4 w-4 text-rose-500 mx-auto" />
                          </div>
                        ) : hasWarnings ? (
                          <div className="inline-block" title={lead.validationErrors.filter(e => e.severity === "warning").map(e => e.message).join("\n")}>
                            <AlertTriangle className="h-4 w-4 text-amber-500 mx-auto" />
                          </div>
                        ) : (
                          <CheckCircle2 className="h-4 w-4 text-emerald-500 mx-auto" />
                        )}
                      </div>
                    </td>

                    {/* index */}
                    <td className="py-4 px-4 text-slate-400 font-mono text-center">
                      {lead.rowIndex}
                    </td>

                    {/* Dynamic Columns rendering */}
                    {COLUMNS.map((col) => {
                      const isEditing = editingCell?.leadId === lead.id && editingCell?.field === col.field;
                      const rawValue = lead.mappedData[col.field] || "";
                      
                      let textClass = "text-slate-600";
                      if (col.field === "name") {
                        textClass = "font-semibold text-slate-800";
                      } else if (col.field === "email" || col.field === "mobile_without_country_code" || col.field === "country_code" || col.field === "created_at") {
                        textClass = "font-mono text-slate-600";
                      }

                      return (
                        <td key={col.field} className="py-4 px-6">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              onBlur={saveEditCell}
                              onKeyDown={(e) => e.key === "Enter" && saveEditCell()}
                              className="px-2 py-1 border border-slate-400 rounded bg-white text-xs w-full focus:outline-none animate-fade-in"
                              autoFocus
                            />
                          ) : (
                            <div
                              onDoubleClick={() => startEditCell(lead.id, col.field, rawValue)}
                              className={`${textClass} cursor-pointer group flex items-center justify-between gap-2`}
                            >
                              {col.field === "crm_status" ? (
                                <span className={`px-2.5 py-1 rounded-xl text-[10px] font-bold uppercase tracking-wider ${
                                  rawValue === "GOOD_LEAD_FOLLOW_UP"
                                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200/50"
                                    : rawValue === "DID_NOT_CONNECT"
                                    ? "bg-amber-50 text-amber-700 border border-amber-200/50"
                                    : rawValue === "BAD_LEAD"
                                    ? "bg-rose-50 text-rose-700 border border-rose-200/50"
                                    : rawValue === "SALE_DONE"
                                    ? "bg-indigo-50 text-indigo-700 border border-indigo-200/50"
                                    : "bg-slate-50 text-slate-700 border border-slate-200/50"
                                }`}>
                                  {rawValue || "GOOD_LEAD_FOLLOW_UP"}
                                </span>
                              ) : (
                                <span className="truncate max-w-[200px]" title={rawValue}>
                                  {rawValue || <span className="text-slate-300 italic">(None)</span>}
                                </span>
                              )}
                              <Edit3 className="h-3.5 w-3.5 text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                            </div>
                          )}
                        </td>
                      );
                    })}

                    {/* Delete Action */}
                    <td className="py-4 px-4 text-center">
                      <button
                        onClick={() => deleteLeadRow(lead.id)}
                        id={`delete-btn-${lead.id}`}
                        className="p-1.5 hover:bg-rose-50 text-slate-400 hover:text-rose-500 rounded-lg transition-all"
                        title="Remove row"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Custom Confirmation Modal */}
      {showConfirmModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-3xl border border-slate-100 shadow-2xl max-w-md w-full p-6 space-y-5 animate-[scaleIn_0.2s_ease-out]">
            <div className="flex items-center gap-3.5 border-b border-slate-100 pb-4">
              <div className="h-10 w-10 rounded-full bg-amber-50 flex items-center justify-center border border-amber-100 shrink-0">
                <AlertTriangle className="h-5 w-5 text-amber-500" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900 font-sans">Finalize Import?</h3>
                <p className="text-xs text-slate-500">Validation Check Required</p>
              </div>
            </div>
            
            <div className="text-sm text-slate-600 space-y-3 leading-relaxed">
              <p>
                You have <span className="font-semibold font-mono text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded">{leads.filter((l) => !l.isValid).length}</span> records with critical validation issues (such as missing email and phone numbers).
              </p>
              <p className="bg-slate-50 p-3.5 rounded-xl border border-slate-100 text-xs text-slate-500 leading-normal">
                These records will be skipped or flagged during the final CRM synchronization. Are you sure you want to proceed with importing?
              </p>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                onClick={() => setShowConfirmModal(false)}
                className="flex-1 px-4 py-2.5 border border-slate-200 hover:bg-slate-50 rounded-xl text-xs font-semibold text-slate-700 transition-all cursor-pointer"
              >
                No, Go Back
              </button>
              <button
                onClick={() => {
                  setShowConfirmModal(false);
                  onImportFinalized(leads);
                }}
                className="flex-1 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-all cursor-pointer"
              >
                Yes, Import Anyway
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Error Reporting Modal */}
      {showErrorModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-3xl border border-slate-100 shadow-2xl max-w-md w-full p-6 space-y-5">
            <div className="flex items-center gap-3.5 border-b border-slate-100 pb-4">
              <div className="h-10 w-10 rounded-full bg-rose-50 flex items-center justify-center border border-rose-100 shrink-0">
                <XCircle className="h-5 w-5 text-rose-500" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900 font-sans">Operation Failed</h3>
                <p className="text-xs text-slate-500 font-sans">AI Cleanser Error</p>
              </div>
            </div>
            
            <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 p-3.5 rounded-xl border border-slate-100 font-mono">
              {showErrorModal}
            </p>

            <div className="flex justify-end">
              <button
                onClick={() => showErrorModal && setShowErrorModal(null)}
                className="px-5 py-2.5 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-semibold transition-all cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
