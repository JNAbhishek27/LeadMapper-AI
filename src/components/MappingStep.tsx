import { useState, useEffect } from "react";
import { Sparkles, ArrowLeft, ArrowRight, Loader2, AlertCircle, HelpCircle, Check, Info } from "lucide-react";
import { TARGET_CRM_FIELDS, FieldMapping } from "../types";

interface MappingStepProps {
  headers: string[];
  sampleRows: Record<string, string>[];
  fileName: string;
  onMappingConfirmed: (mappings: FieldMapping[]) => void;
  onBack: () => void;
}

export default function MappingStep({ headers, sampleRows, fileName, onMappingConfirmed, onBack }: MappingStepProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [mappings, setMappings] = useState<FieldMapping[]>([]);
  const [activeTooltip, setActiveTooltip] = useState<string | null>(null);

  useEffect(() => {
    // Call AI analyzer route
    const fetchAIAnalysis = async () => {
      setLoading(true);
      setError(null);
      try {
        const savedKey = localStorage.getItem("user_gemini_api_key") || "";
        const customHeaders: Record<string, string> = {
          "Content-Type": "application/json"
        };
        if (savedKey) {
          customHeaders["x-gemini-key"] = savedKey;
          customHeaders["Authorization"] = `Bearer ${savedKey}`;
        }

        const response = await fetch("/api/analyze-headers", {
          method: "POST",
          headers: customHeaders,
          body: JSON.stringify({
            headers,
            sampleRows: sampleRows.slice(0, 5), // Send first 5 rows as representation
          }),
        });

        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          throw new Error(errData.error || `Server responded with status ${response.status}`);
        }

        const data = await response.json();
        const aiMappings = data.mappings || [];

        // Combine target fields with AI response
        const initialMappings: FieldMapping[] = TARGET_CRM_FIELDS.map((target) => {
          const foundAi = aiMappings.find((m: any) => m.targetField === target.targetField);
          // Verify that mapped column actually exists in headers
          const csvColumn = foundAi && headers.includes(foundAi.csvColumn) ? foundAi.csvColumn : null;
          
          return {
            targetField: target.targetField,
            displayName: target.displayName,
            csvColumn,
            defaultValue: target.defaultValue,
            isRequired: target.isRequired,
            description: target.description,
            aiConfidence: foundAi ? foundAi.confidence : 0,
            aiReasoning: foundAi ? foundAi.reasoning : "No automatic match found.",
          };
        });

        setMappings(initialMappings);
      } catch (err: any) {
        console.error("AI Mapping failed:", err);
        setError(err.message || "An unexpected error occurred during AI analysis.");
        
        // Populate fallback basic mappings based on string inclusion
        const fallbackMappings: FieldMapping[] = TARGET_CRM_FIELDS.map((target) => {
          let csvColumn: string | null = null;
          const targetLower = target.targetField.toLowerCase();
          
          for (const header of headers) {
            const headerLower = header.toLowerCase().replace(/[\s_-]/g, "");
            if (
              headerLower === targetLower ||
              (targetLower === "name" && (headerLower.includes("name") || headerLower.includes("client") || headerLower.includes("customer") || headerLower.includes("lead"))) ||
              (targetLower === "email" && (headerLower.includes("email") || headerLower.includes("mail"))) ||
              (targetLower === "mobile_without_country_code" && (headerLower.includes("mobile") || headerLower.includes("phone") || headerLower.includes("tel") || headerLower.includes("contact") || headerLower.includes("number"))) ||
              (targetLower === "country_code" && (headerLower.includes("code") || headerLower.includes("dial"))) ||
              (targetLower === "company" && (headerLower.includes("company") || headerLower.includes("firm") || headerLower.includes("org"))) ||
              (targetLower === "country" && (headerLower.includes("country") || headerLower.includes("nation"))) ||
              (targetLower === "city" && headerLower.includes("city")) ||
              (targetLower === "state" && headerLower.includes("state")) ||
              (targetLower === "crm_status" && (headerLower.includes("status") || headerLower.includes("stage"))) ||
              (targetLower === "created_at" && (headerLower.includes("date") || headerLower.includes("time") || headerLower.includes("created")))
            ) {
              csvColumn = header;
              break;
            }
          }

          return {
            targetField: target.targetField,
            displayName: target.displayName,
            csvColumn,
            defaultValue: target.defaultValue,
            isRequired: target.isRequired,
            description: target.description,
            aiConfidence: csvColumn ? 50 : 0,
            aiReasoning: csvColumn ? "Mapped based on string closeness matching (AI Engine fallback)." : "Unmapped.",
          };
        });

        setMappings(fallbackMappings);
      } finally {
        setLoading(false);
      }
    };

    fetchAIAnalysis();
  }, [headers, sampleRows]);

  const handleColumnChange = (targetField: string, value: string) => {
    setMappings((prev) =>
      prev.map((m) => {
        if (m.targetField === targetField) {
          const csvColumn = value === "" ? null : value;
          return {
            ...m,
            csvColumn,
            // If manual override, reset confidence indicator to show manual
            aiConfidence: csvColumn ? undefined : 0,
            aiReasoning: csvColumn ? "Manually mapped by user." : "Skipped.",
          };
        }
        return m;
      })
    );
  };

  const handleDefaultValueChange = (targetField: string, value: string) => {
    setMappings((prev) =>
      prev.map((m) => (m.targetField === targetField ? { ...m, defaultValue: value } : m))
    );
  };

  const handleConfirm = () => {
    // Validate required fields are mapped or have default values
    const missingFields = mappings.filter((m) => m.isRequired && !m.csvColumn && !m.defaultValue);
    if (missingFields.length > 0) {
      setValidationError(
        `Please map or provide a default fallback value for required fields: ${missingFields
          .map((m) => m.displayName)
          .join(", ")}`
      );
      return;
    }

    setValidationError(null);
    onMappingConfirmed(mappings);
  };

  // Helper to color confidence
  const getConfidenceColor = (conf: number | undefined) => {
    if (conf === undefined) return "bg-indigo-50 text-indigo-700 border-indigo-100";
    if (conf >= 80) return "bg-emerald-50 text-emerald-700 border-emerald-100";
    if (conf >= 50) return "bg-amber-50 text-amber-700 border-amber-100";
    return "bg-slate-50 text-slate-500 border-slate-100";
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 max-w-xl mx-auto space-y-6 fade-in">
        <div className="relative flex items-center justify-center h-24 w-24">
          {/* Concentric rotating outer ring */}
          <div className="absolute inset-0 rounded-full border-2 border-indigo-50 border-t-indigo-600 border-r-indigo-600 animate-spin" style={{ animationDuration: "1s" }}></div>
          {/* Inner pulsating glass circle */}
          <div className="h-16 w-16 rounded-full bg-indigo-50/70 backdrop-blur-sm flex items-center justify-center border border-indigo-100/50 shadow-md shadow-indigo-100/30">
            <Sparkles className="h-7 w-7 text-indigo-600 animate-pulse" />
          </div>
        </div>

        <div className="text-center space-y-2">
          <h3 className="text-xl font-display font-bold text-slate-800 tracking-tight">
            Consulting Gemini AI Engine...
          </h3>
          <p className="text-sm text-slate-500">
            Analyzing columns from <span className="font-mono text-indigo-600 text-xs font-semibold bg-indigo-50/50 px-2 py-1 rounded border border-indigo-100/30">{fileName}</span>
          </p>
        </div>

        {/* Indeterminate linear loading bar with smooth hardware-accelerated transform animation */}
        <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden relative">
          <div 
            className="bg-indigo-600 h-full rounded-full absolute top-0 left-0 w-1/3 animate-[loading_1.5s_infinite_ease-in-out]"
            style={{ willChange: "transform" }}
          ></div>
        </div>

        <div className="bg-indigo-50/30 border border-indigo-100/50 rounded-xl p-4 w-full space-y-3">
          <p className="text-xs font-bold text-indigo-700 uppercase tracking-wide">Analysis Pipeline:</p>
          <ul className="text-xs text-slate-600 space-y-2 font-sans">
            <li className="flex items-center gap-2">
              <span className="h-4 w-4 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[10px] font-bold">1</span>
              Analyzing CSV headers schema structure
            </li>
            <li className="flex items-center gap-2">
              <span className="h-4 w-4 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[10px] font-bold">2</span>
              Evaluating sample records (phone, email formats)
            </li>
            <li className="flex items-center gap-2">
              <span className="h-4 w-4 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[10px] font-bold">3</span>
              Mapping to LeadMapper AI CRM specifications
            </li>
          </ul>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 fade-in">
      {/* Step Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <h2 className="text-2xl font-display font-semibold text-slate-900">
            Verify Field Mappings
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Review the AI-generated pairings between your CSV columns and the target CRM format.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="px-4 py-2 border border-slate-200 hover:border-indigo-400 hover:text-indigo-600 text-slate-700 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </button>
          <button
            onClick={handleConfirm}
            id="mapping-confirm-btn"
            className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-sm shadow-indigo-100 flex items-center gap-2 transition-all cursor-pointer"
          >
            Confirm & Preview
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-amber-50 border border-amber-100 rounded-2xl flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
          <div className="text-sm">
            <h4 className="font-semibold text-amber-800">Note: Dynamic AI Analysis Unavailable</h4>
            <p className="text-amber-600 mt-1 text-xs">
              {error} We have loaded matching fallback configurations based on local heuristics.
            </p>
          </div>
        </div>
      )}

      {validationError && (
        <div className="p-4 bg-rose-50 border border-rose-100 rounded-2xl flex items-start gap-3 fade-in">
          <AlertCircle className="h-5 w-5 text-rose-500 shrink-0 mt-0.5" />
          <div className="text-sm">
            <h4 className="font-semibold text-rose-800">Required Mapping Missing</h4>
            <p className="text-rose-600 mt-1 text-xs">{validationError}</p>
          </div>
        </div>
      )}

      {/* Mapping Grid */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-100 text-slate-400 font-display font-medium text-xs uppercase tracking-wider">
                <th className="py-4 px-6 w-1/4">LeadMapper AI CRM Field</th>
                <th className="py-4 px-6 w-1/3">Mapped CSV Column</th>
                <th className="py-4 px-4 w-1/6 text-center">AI Confidence</th>
                <th className="py-4 px-6 w-1/4">Default / Fallback</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {mappings.map((mapping) => (
                <tr key={mapping.targetField} className="hover:bg-slate-50/20 transition-colors text-sm">
                  {/* Field info */}
                  <td className="py-4 px-6">
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-slate-800 font-sans">
                          {mapping.displayName}
                        </span>
                        {mapping.isRequired && (
                          <span className="text-xs px-1.5 py-0.5 rounded bg-rose-50 text-rose-600 font-medium font-sans scale-90">
                            Required
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 max-w-xs">{mapping.description}</p>
                    </div>
                  </td>

                  {/* CSV Select Dropdown */}
                  <td className="py-4 px-6">
                    <div className="space-y-2">
                      <select
                        value={mapping.csvColumn || ""}
                        onChange={(e) => handleColumnChange(mapping.targetField, e.target.value)}
                        className={`w-full max-w-sm px-3.5 py-2.5 rounded-xl border text-slate-700 bg-white font-sans text-xs focus:outline-none focus:ring-2 focus:ring-indigo-100 focus:border-indigo-500 transition-all ${
                          mapping.csvColumn
                            ? "border-slate-300 font-medium"
                            : mapping.isRequired
                            ? "border-rose-200 bg-rose-50/5"
                            : "border-slate-200 text-slate-400 font-normal"
                        }`}
                      >
                        <option value="">(Skip this field)</option>
                        {headers.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>

                      {/* Reasoning or Explanation */}
                      {mapping.csvColumn && mapping.aiReasoning && (
                        <div className="flex items-start gap-1.5 text-[11px] text-indigo-900 bg-indigo-50/40 px-2.5 py-1.5 rounded-lg border border-indigo-100/50 max-w-sm">
                          <Info className="h-3.5 w-3.5 text-indigo-500 shrink-0 mt-0.5" />
                          <p className="leading-normal">{mapping.aiReasoning}</p>
                        </div>
                      )}
                    </div>
                  </td>

                  {/* Confidence Gauge */}
                  <td className="py-4 px-4 text-center">
                    {mapping.csvColumn ? (
                      <div className="inline-flex items-center justify-center">
                        <span
                          className={`px-2.5 py-1 rounded-full border text-[11px] font-mono font-semibold ${getConfidenceColor(
                            mapping.aiConfidence
                          )}`}
                        >
                          {mapping.aiConfidence !== undefined ? `${mapping.aiConfidence}%` : "Manual"}
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-300 font-sans">—</span>
                    )}
                  </td>

                  {/* Default / Fallback input */}
                  <td className="py-4 px-6">
                    <input
                      type="text"
                      value={mapping.defaultValue}
                      onChange={(e) => handleDefaultValueChange(mapping.targetField, e.target.value)}
                      placeholder={mapping.isRequired ? "Required if unmapped" : "Set fallback value..."}
                      className="w-full max-w-xs px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-sans focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
