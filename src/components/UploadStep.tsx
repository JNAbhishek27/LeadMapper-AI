import React, { useState, useRef } from "react";
import Papa from "papaparse";
import { Upload, FileText, ClipboardList, CheckCircle2, AlertCircle, ArrowRight } from "lucide-react";
import { SAMPLE_CSVS, SampleCSV } from "../data/sampleCSVs";

interface UploadStepProps {
  onCSVLoaded: (headers: string[], rows: Record<string, string>[], fileName: string) => void;
}

export default function UploadStep({ onCSVLoaded }: UploadStepProps) {
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rawText, setRawText] = useState("");
  const [pastedFileName, setPastedFileName] = useState("pasted-data.csv");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processCSVContent = (content: string, name: string) => {
    setError(null);
    Papa.parse(content, {
      header: true,
      skipEmptyLines: "greedy",
      complete: (results) => {
        if (results.errors.length > 0 && results.data.length === 0) {
          setError(`Parsing error: ${results.errors[0].message}`);
          return;
        }

        const headers = results.meta.fields || [];
        if (headers.length === 0) {
          setError("No headers found in the CSV. Please ensure the first row contains headers.");
          return;
        }

        const rows = results.data as Record<string, string>[];
        if (rows.length === 0) {
          setError("No data rows found in this CSV.");
          return;
        }

        // Successfully parsed!
        onCSVLoaded(headers, rows, name);
      },
      error: (err) => {
        setError(`Failed to parse CSV: ${err.message}`);
      }
    });
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    setError(null);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      handleFile(file);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      handleFile(file);
    }
  };

  const handleFile = (file: File) => {
    if (!file.name.endsWith(".csv") && file.type !== "text/csv") {
      setError("Unsupported file format. Please upload a valid .csv file.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      processCSVContent(text, file.name);
    };
    reader.onerror = () => {
      setError("Error reading file.");
    };
    reader.readAsText(file);
  };

  const handlePasteSubmit = () => {
    if (!rawText.trim()) {
      setError("Please paste some valid CSV content first.");
      return;
    }
    processCSVContent(rawText, pastedFileName);
  };

  const handleSelectSample = (sample: SampleCSV) => {
    processCSVContent(sample.rawText, `${sample.name}.csv`);
  };

  return (
    <div className="space-y-8 max-w-5xl mx-auto py-4">
      {/* Introduction text */}
      <div className="text-center space-y-2">
        <h2 className="text-3xl font-display font-semibold text-slate-900 tracking-tight">
          Intelligent Lead Ingestion
        </h2>
        <p className="text-slate-500 max-w-xl mx-auto font-sans text-sm md:text-base">
          Upload any CRM export, Facebook lead, real estate sheet, or custom excel list.
          Our AI will understand your columns and map them to standard fields automatically.
        </p>
      </div>

      {/* Grid: Ingestion Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Main Drag Drop Zone (Takes 2/3 of space on desktop) */}
        <div className="lg:col-span-2 space-y-6">
          <div
            id="drag-drop-zone"
            onDragEnter={handleDrag}
            onDragOver={handleDrag}
            onDragLeave={handleDrag}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-3xl p-10 text-center cursor-pointer transition-all duration-300 flex flex-col items-center justify-center min-h-[300px] ${
              dragActive
                ? "border-indigo-600 bg-indigo-50/20"
                : "border-slate-200 bg-white hover:border-indigo-400 hover:bg-indigo-50/10"
            }`}
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept=".csv"
              className="hidden"
            />
            
            <div className="h-16 w-16 bg-indigo-50 rounded-2xl flex items-center justify-center border border-indigo-100 shadow-sm shadow-indigo-100/30 mb-4">
              <Upload className="h-7 w-7 text-indigo-600" />
            </div>

            <h3 className="text-lg font-sans font-semibold text-slate-800">
              Drag & drop your CSV file here
            </h3>
            <p className="text-sm text-slate-400 mt-1 max-w-sm">
              or <span className="text-indigo-600 underline font-semibold">browse your files</span> to select a spreadsheet.
            </p>
            <div className="flex gap-4 mt-6 text-xs text-slate-400 font-mono">
              <span>Supports: .csv</span>
              <span>•</span>
              <span>Max size: 10 MB</span>
            </div>
          </div>
        </div>

        {/* Right Column: Paste Area */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4 h-full flex flex-col justify-between">
            <div className="space-y-4">
              <h3 className="font-display font-medium text-slate-800 text-sm flex items-center gap-2">
                <FileText className="h-4 w-4 text-slate-500" />
                Quick Copy-Paste Raw Data
              </h3>
              <div className="space-y-3">
                <input
                  type="text"
                  value={pastedFileName}
                  onChange={(e) => setPastedFileName(e.target.value)}
                  placeholder="Filename (e.g. leads.csv)"
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-slate-50 text-slate-600 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                />
                <textarea
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder="First Name,Last Name,Email,Phone&#10;John,Doe,john@example.com,+1555123456"
                  className="w-full h-36 p-3 text-xs font-mono rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 bg-slate-50/20 resize-none font-sans"
                />
              </div>
            </div>
            <div className="flex justify-end pt-3">
              <button
                onClick={handlePasteSubmit}
                id="paste-import-btn"
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-sm shadow-indigo-100 flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                Analyze Pasted Data
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

      </div>

      {/* Error notice */}
      {error && (
        <div className="p-4 bg-rose-50 border border-rose-100 rounded-2xl flex items-start gap-3 fade-in">
          <AlertCircle className="h-5 w-5 text-rose-500 shrink-0 mt-0.5" />
          <div className="text-sm">
            <h4 className="font-semibold text-rose-800">Validation / Parsing Issue</h4>
            <p className="text-rose-600 mt-1 text-xs">{error}</p>
          </div>
        </div>
      )}

      {/* Bottom Full-width Presets Row */}
      <div className="bg-slate-50/50 rounded-2xl p-6 border border-slate-100 space-y-4">
        <div className="flex items-center gap-2">
          <ClipboardList className="h-5 w-5 text-indigo-500" />
          <h3 className="font-display font-semibold text-slate-800 text-sm tracking-wide uppercase">
            Try Pre-loaded Templates
          </h3>
        </div>
        <p className="text-xs text-slate-400">
          Quickly test the importer with different complex marketing and sales structures:
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {SAMPLE_CSVS.map((sample) => (
            <button
              key={sample.id}
              onClick={() => handleSelectSample(sample)}
              id={`sample-btn-${sample.id}`}
              className="w-full text-left p-4 rounded-xl border border-slate-200 bg-white hover:border-indigo-400 hover:bg-indigo-50/20 transition-all shadow-sm flex flex-col justify-between min-h-[150px] h-auto group cursor-pointer"
            >
              <div className="space-y-1.5 pb-3">
                <h4 className="font-sans font-semibold text-sm text-slate-800 flex items-center justify-between group-hover:text-indigo-600 transition-colors">
                  {sample.name}
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-indigo-500 group-hover:translate-x-0.5 transition-all" />
                </h4>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {sample.description}
                </p>
              </div>
              <div className="flex gap-1.5 flex-wrap pt-2 border-t border-slate-100/60 mt-auto w-full">
                {sample.headers.slice(0, 4).map((h, i) => (
                  <span key={i} className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600 truncate max-w-[120px]" title={h}>
                    {h}
                  </span>
                ))}
                {sample.headers.length > 4 && (
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-200 text-slate-700">
                    +{sample.headers.length - 4}
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
