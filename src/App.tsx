/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import Header from "./components/Header";
import UploadStep from "./components/UploadStep";
import RawPreviewStep from "./components/RawPreviewStep";
import MappingStep from "./components/MappingStep";
import PreviewStep from "./components/PreviewStep";
import ImportSummary from "./components/ImportSummary";
import HistoryView from "./components/HistoryView";
import { FieldMapping, ParsedLead } from "./types";
import { Sparkles, FileSpreadsheet, Layers, CheckSquare, BarChart, Table } from "lucide-react";

type Step = "upload" | "raw-preview" | "mapping" | "preview" | "summary";

export default function App() {
  const [currentStep, setCurrentStep] = useState<Step>("upload");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [fileName, setFileName] = useState("");
  const [mappings, setMappings] = useState<FieldMapping[]>([]);
  const [finalLeads, setFinalLeads] = useState<ParsedLead[]>([]);

  const handleCSVLoaded = (parsedHeaders: string[], parsedRows: Record<string, string>[], file: string) => {
    setHeaders(parsedHeaders);
    setRows(parsedRows);
    setFileName(file);
    setCurrentStep("raw-preview");
  };

  const handleMappingConfirmed = (confirmedMappings: FieldMapping[]) => {
    setMappings(confirmedMappings);
    setCurrentStep("preview");
  };

  const handleImportFinalized = (leadsList: ParsedLead[]) => {
    setFinalLeads(leadsList);
    setCurrentStep("summary");
  };

  const handleReset = () => {
    setHeaders([]);
    setRows([]);
    setFileName("");
    setMappings([]);
    setFinalLeads([]);
    setCurrentStep("upload");
  };

  // Steps breadcrumbs configuration
  const stepsList = [
    { id: "upload", name: "Upload CSV", icon: FileSpreadsheet },
    { id: "raw-preview", name: "Raw Preview", icon: Table },
    { id: "mapping", name: "AI Field Map", icon: Layers },
    { id: "preview", name: "Validate & Clean", icon: CheckSquare },
    { id: "summary", name: "Success Stats", icon: BarChart },
  ];

  const getStepIndex = (stepId: Step) => stepsList.findIndex((s) => s.id === stepId);
  const activeIndex = getStepIndex(currentStep);

  return (
    <div className="min-h-screen bg-slate-50/40 text-slate-900 flex flex-col font-sans">
      <Header />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8 space-y-8">
        
        {/* Step Indicator / Wizard Breadcrumbs */}
        <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm flex items-center justify-between overflow-x-auto gap-4">
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400 font-sans tracking-wide uppercase font-medium">Progress</span>
            <span className="h-4 w-[1px] bg-slate-100"></span>
          </div>
          <div className="flex items-center justify-center gap-1.5 md:gap-8 flex-1">
            {stepsList.map((step, idx) => {
              const Icon = step.icon;
              const isCompleted = idx < activeIndex;
              const isActive = idx === activeIndex;
              const isPending = idx > activeIndex;

              return (
                <div key={step.id} className="flex items-center gap-2 md:gap-3">
                  <div
                    className={`h-8 w-8 rounded-lg flex items-center justify-center text-xs transition-all ${
                      isActive
                        ? "bg-indigo-600 text-white font-bold ring-4 ring-indigo-100"
                        : isCompleted
                        ? "bg-indigo-100 text-indigo-700 border border-indigo-200 font-semibold"
                        : "bg-slate-50 text-slate-400 border border-slate-100"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <span
                    className={`text-xs font-sans tracking-tight font-medium hidden sm:inline ${
                      isActive ? "text-indigo-600 font-bold" : "text-slate-400"
                    }`}
                  >
                    {step.name}
                  </span>
                  {idx < stepsList.length - 1 && (
                    <span className="h-[1px] w-4 md:w-8 bg-slate-100 hidden sm:block"></span>
                  )}
                </div>
              );
            })}
          </div>
          {fileName && (
            <div className="text-xs bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-100 max-w-[150px] md:max-w-xs truncate text-slate-500 font-mono flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-slate-400"></span>
              {fileName}
            </div>
          )}
        </div>

        {/* Dynamic Step Component Grid */}
        <div className="bg-transparent">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentStep}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.22, ease: "easeInOut" }}
            >
              {currentStep === "upload" && (
                <UploadStep onCSVLoaded={handleCSVLoaded} />
              )}
              {currentStep === "raw-preview" && (
                <RawPreviewStep
                  headers={headers}
                  rows={rows}
                  fileName={fileName}
                  onProceed={() => setCurrentStep("mapping")}
                  onBack={handleReset}
                />
              )}
              {currentStep === "mapping" && (
                <MappingStep
                  headers={headers}
                  sampleRows={rows}
                  fileName={fileName}
                  onMappingConfirmed={handleMappingConfirmed}
                  onBack={() => setCurrentStep("raw-preview")}
                />
              )}
              {currentStep === "preview" && (
                <PreviewStep
                  headers={headers}
                  rows={rows}
                  mappings={mappings}
                  onImportFinalized={handleImportFinalized}
                  onBack={() => setCurrentStep("mapping")}
                />
              )}
              {currentStep === "summary" && (
                <ImportSummary
                  leads={finalLeads}
                  fileName={fileName}
                  onReset={handleReset}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Collapsible History Logs view (Only show on main screen step) */}
        {currentStep === "upload" && (
          <div className="pt-4">
            <HistoryView />
          </div>
        )}

      </main>

      {/* Footer */}
      <footer className="border-t border-slate-100 bg-white py-6 mt-12 text-center text-xs text-slate-400 font-sans">
        <p>© 2026 LeadMapper AI CRM. Powered by Gemini AI Core and secure server-side ingestion pipelines.</p>
      </footer>
    </div>
  );
}

