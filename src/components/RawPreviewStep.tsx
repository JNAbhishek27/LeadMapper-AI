import React, { useState } from "react";
import { ArrowLeft, ArrowRight, FileSpreadsheet, CheckCircle2, Table, CheckSquare, Square } from "lucide-react";

interface RawPreviewStepProps {
  headers: string[];
  rows: Record<string, string>[];
  fileName: string;
  onProceed: () => void;
  onBack: () => void;
}

export default function RawPreviewStep({ headers, rows, fileName, onProceed, onBack }: RawPreviewStepProps) {
  const [isConfirmed, setIsConfirmed] = useState(false);

  return (
    <div className="space-y-6 fade-in">
      {/* Step Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600">
              <Table className="h-5 w-5" />
            </span>
            <h2 className="text-2xl font-display font-semibold text-slate-900">
              CSV Raw Preview
            </h2>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Displaying raw uploaded rows and columns parsed directly from your file before applying AI mapping.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="px-4 py-2 border border-slate-200 hover:border-indigo-400 hover:text-indigo-600 text-slate-700 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer bg-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Upload
          </button>
          <button
            onClick={onProceed}
            disabled={!isConfirmed}
            id="confirm-import-btn"
            className={`px-5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all shadow-sm ${
              isConfirmed
                ? "bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-100 cursor-pointer"
                : "bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed"
            }`}
          >
            Confirm Import
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* File Metadata Overview */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center border border-indigo-100 shrink-0">
            <FileSpreadsheet className="h-5 w-5" />
          </div>
          <div>
            <h4 className="font-semibold text-slate-800 text-sm truncate max-w-xs md:max-w-md" title={fileName}>
              {fileName}
            </h4>
            <p className="text-xs text-slate-400">Successfully Parsed Spreadsheet Schema</p>
          </div>
        </div>

        <div className="flex gap-4">
          <div className="text-right sm:border-r sm:border-slate-100 sm:pr-4">
            <span className="text-[10px] text-slate-400 uppercase tracking-wider block font-bold font-sans">Total Columns</span>
            <span className="text-sm font-semibold text-slate-800 font-mono">{headers.length} fields</span>
          </div>
          <div className="text-right">
            <span className="text-[10px] text-slate-400 uppercase tracking-wider block font-bold font-sans">Total Rows Detected</span>
            <span className="text-sm font-semibold text-slate-800 font-mono">{rows.length} records</span>
          </div>
        </div>
      </div>

      {/* Confirmation Panel */}
      <div className="bg-indigo-50/40 border border-indigo-100/70 rounded-2xl p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1">
          <h4 className="font-sans font-bold text-slate-800 text-sm">
            Step 3: Confirm Before AI Processing
          </h4>
          <p className="text-xs text-slate-500 leading-relaxed max-w-2xl">
            Please verify the spreadsheet preview layout below. Once you confirm, we will contact the CRM Standardisation API to map these headers automatically.
          </p>
        </div>
        <button
          onClick={() => setIsConfirmed(!isConfirmed)}
          id="confirm-preview-checkbox"
          className={`px-4 py-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
            isConfirmed
              ? "bg-indigo-50 border-indigo-200 text-indigo-700 shadow-sm"
              : "bg-white border-slate-200 text-slate-600 hover:border-indigo-200 hover:text-indigo-600"
          }`}
        >
          {isConfirmed ? (
            <CheckSquare className="h-4 w-4 text-indigo-600" />
          ) : (
            <Square className="h-4 w-4 text-slate-400" />
          )}
          {isConfirmed ? "Preview Confirmed!" : "Confirm Data Preview"}
        </button>
      </div>

      {/* Beautiful Scrollable Responsive Table container */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
        <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider font-sans">
            File Structure Spreadsheet View
          </span>
          <span className="text-xs bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded border border-emerald-100 flex items-center gap-1 font-semibold">
            <CheckCircle2 className="h-3.5 w-3.5" />
            No AI analysis has run yet
          </span>
        </div>

        {/* Scrollable Container with Sticky Headers */}
        <div className="overflow-x-auto overflow-y-auto max-h-[500px]">
          <table className="w-full text-left border-collapse relative">
            <thead>
              <tr className="bg-slate-100 text-slate-600 font-medium text-xs uppercase tracking-wider border-b border-slate-200">
                <th className="py-3 px-4 font-mono font-semibold text-slate-400 sticky top-0 bg-slate-100 z-10 text-center w-12 border-r border-slate-200">
                  #
                </th>
                {headers.map((header) => (
                  <th
                    key={header}
                    className="py-3 px-4 font-sans font-bold text-slate-700 sticky top-0 bg-slate-100 z-10 border-b border-slate-200 border-r border-slate-200 last:border-r-0 min-w-[150px]"
                  >
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="text-slate-600 divide-y divide-slate-100 text-xs">
              {rows.slice(0, 50).map((row, index) => (
                <tr key={index} className="hover:bg-slate-50/50 transition-colors">
                  <td className="py-2.5 px-4 text-center font-mono text-slate-400 bg-slate-50/30 border-r border-slate-200 font-medium">
                    {index + 1}
                  </td>
                  {headers.map((header) => (
                    <td key={header} className="py-2.5 px-4 border-r border-slate-100 last:border-r-0 truncate max-w-[200px]" title={row[header] || ""}>
                      {row[header] !== undefined && row[header] !== null ? String(row[header]) : <span className="text-slate-300 italic">(empty)</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {rows.length > 50 && (
          <div className="p-4 bg-slate-50 border-t border-slate-200 text-center text-xs text-slate-400 font-medium">
            Showing first 50 of {rows.length} rows. Map fields to clean and parse the entire file.
          </div>
        )}
      </div>
    </div>
  );
}
