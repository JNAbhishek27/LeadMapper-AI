import { useState, useEffect } from "react";
import { CheckCircle2, Download, RefreshCw, BarChart3, TrendingUp, DollarSign, PieChart as PieIcon, Play, CloudLightning, XCircle } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, PieChart, Pie } from "recharts";
import { ParsedLead, ImportHistory } from "../types";

interface ImportSummaryProps {
  leads: ParsedLead[];
  fileName: string;
  onReset: () => void;
}

export default function ImportSummary({ leads, fileName, onReset }: ImportSummaryProps) {
  const [importing, setImporting] = useState(true);
  const [progress, setProgress] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [syncComplete, setSyncComplete] = useState(false);

  // Filter out skipped leads
  const validLeads = leads.filter((l) => !l.isSkipped);
  const skippedLeads = leads.filter((l) => l.isSkipped);

  // Calculate statistics
  const totalLeads = validLeads.length;
  const totalSkipped = skippedLeads.length;
  const validRate = leads.length > 0 ? Math.round((totalLeads / leads.length) * 100) : 100;
  const uniqueCountries = new Set(validLeads.map((l) => (l.mappedData.country || "India").trim())).size;

  // Process data for charts
  // 1. Data Sources
  const sourceMap: Record<string, number> = {};
  validLeads.forEach((l) => {
    const src = l.mappedData.data_source || "Blank / Unspecified";
    sourceMap[src] = (sourceMap[src] || 0) + 1;
  });
  const sourceChartData = Object.keys(sourceMap).map((key) => ({
    name: key,
    count: sourceMap[key],
  }));

  // 2. CRM Status Distribution
  const statusMap: Record<string, number> = {};
  validLeads.forEach((l) => {
    const status = l.mappedData.crm_status || "GOOD_LEAD_FOLLOW_UP";
    statusMap[status] = (statusMap[status] || 0) + 1;
  });
  const statusChartData = Object.keys(statusMap).map((key) => ({
    name: key,
    value: statusMap[key],
  }));

  // Simulate importing progress on load
  useEffect(() => {
    let currentProgress = 0;
    const interval = setInterval(() => {
      currentProgress += Math.ceil(Math.random() * 15) + 5;
      if (currentProgress >= 100) {
        currentProgress = 100;
        clearInterval(interval);
        setImporting(false);
        saveToHistory();
      }
      setProgress(currentProgress);
    }, 200);

    return () => clearInterval(interval);
  }, [leads]);

  // Save successful run to LocalStorage history
  const saveToHistory = () => {
    // Calculate total pipeline value (in Indian Rupees)
    const totalPipelineVal = validLeads.reduce((acc, l) => {
      let parsedVal = 0;
      const originalRow = l.originalRow || {};
      
      // Search for any column keys containing keywords related to value/budget/price
      const valueKeys = Object.keys(originalRow).filter((k) => 
        /budget|amount|value|price|investment|cost|revenue/i.test(k)
      );
      
      for (const key of valueKeys) {
        const rawVal = originalRow[key];
        if (rawVal) {
          // Extract numeric digits, ignoring common symbols
          const numStr = String(rawVal).replace(/[₹$,\sA-Za-z\-]/g, "");
          const num = parseFloat(numStr);
          if (!isNaN(num) && num > 0) {
            parsedVal = num;
            break;
          }
        }
      }
      
      if (parsedVal > 0) {
        return acc + parsedVal;
      }
      
      // Fallback estimate based on CRM status (realistic Real Estate ticket values in India)
      const status = l.mappedData.crm_status || "GOOD_LEAD_FOLLOW_UP";
      switch (status) {
        case "SALE_DONE":
          return acc + 500000; // ₹5 Lakhs
        case "GOOD_LEAD_FOLLOW_UP":
          return acc + 150000; // ₹1.5 Lakhs
        case "DID_NOT_CONNECT":
          return acc + 25000; // ₹25k
        case "BAD_LEAD":
          return acc + 0;
        default:
          return acc + 100000; // ₹1 Lakh default
      }
    }, 0);

    const historyItem: ImportHistory = {
      id: `import_${Date.now()}`,
      fileName,
      timestamp: new Date().toLocaleString(),
      totalLeads: leads.length,
      importedLeads: totalLeads,
      totalValue: totalPipelineVal,
      leadSourceSummary: sourceMap,
    };

    const existingHistory = JSON.parse(localStorage.getItem("leadmapper_import_history") || localStorage.getItem("groweasy_import_history") || "[]");
    localStorage.setItem("leadmapper_import_history", JSON.stringify([historyItem, ...existingHistory]));
  };

  // Download CRM-Ready CSV
  const downloadCRMReadyCSV = () => {
    const csvHeaders = [
      "created_at",
      "name",
      "email",
      "country_code",
      "mobile_without_country_code",
      "company",
      "city",
      "state",
      "country",
      "lead_owner",
      "crm_status",
      "crm_note",
      "data_source",
      "possession_time",
      "description"
    ];

    const csvRows = validLeads.map((l) => [
      l.mappedData.created_at,
      l.mappedData.name,
      l.mappedData.email,
      l.mappedData.country_code,
      l.mappedData.mobile_without_country_code,
      l.mappedData.company,
      l.mappedData.city,
      l.mappedData.state,
      l.mappedData.country,
      l.mappedData.lead_owner,
      l.mappedData.crm_status,
      l.mappedData.crm_note,
      l.mappedData.data_source,
      l.mappedData.possession_time,
      l.mappedData.description,
    ]);

    const csvContent = [
      csvHeaders.join(","),
      ...csvRows.map((r) =>
        r
          .map((cell) => {
            let cleanCell = String(cell || "");
            // Replace physical carriage returns/newlines with escaped literal \n
            cleanCell = cleanCell.replace(/\r?\n|\r/g, "\\n");
            // Escape double quotes
            cleanCell = cleanCell.replace(/"/g, '""');
            return `"${cleanCell}"`;
          })
          .join(",")
      ),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `leadmapper-cleaned-${fileName.replace(".csv", "")}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Download raw JSON
  const downloadJSON = () => {
    const cleanedLeadsArray = validLeads.map((l) => ({
      created_at: l.mappedData.created_at,
      name: l.mappedData.name,
      email: l.mappedData.email,
      country_code: l.mappedData.country_code,
      mobile_without_country_code: l.mappedData.mobile_without_country_code,
      company: l.mappedData.company,
      city: l.mappedData.city,
      state: l.mappedData.state,
      country: l.mappedData.country,
      lead_owner: l.mappedData.lead_owner,
      crm_status: l.mappedData.crm_status,
      crm_note: l.mappedData.crm_note,
      data_source: l.mappedData.data_source,
      possession_time: l.mappedData.possession_time,
      description: l.mappedData.description,
    }));

    const jsonString = JSON.stringify(cleanedLeadsArray, null, 2);
    const blob = new Blob([jsonString], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `leadmapper-cleaned-${fileName.replace(".csv", "")}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Simulate Push to Cloud CRM
  const handlePushToCRM = () => {
    setSyncing(true);
    setTimeout(() => {
      setSyncing(false);
      setSyncComplete(true);
    }, 2000);
  };

  // Chart Colors
  const COLORS = ["#4f46e5", "#6366f1", "#818cf8", "#a5b4fc", "#c7d2fe", "#e0e7ff"];

  if (importing) {
    return (
      <div className="flex flex-col items-center justify-center py-24 max-w-xl mx-auto space-y-6">
        <div className="relative">
          <div className="h-16 w-16 rounded-2xl bg-indigo-600 text-white flex items-center justify-center animate-spin">
            <RefreshCw className="h-7 w-7" />
          </div>
        </div>

        <div className="text-center space-y-2">
          <h3 className="text-xl font-display font-bold text-slate-800">
            Ingesting records into CRM Database...
          </h3>
          <p className="text-sm text-slate-500">
            Mapping indices & finalizing schema compliance.
          </p>
        </div>

        <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden shadow-inner">
          <div
            className="bg-indigo-600 h-2 rounded-full transition-all duration-200"
            style={{ width: `${progress}%` }}
          ></div>
        </div>
        <span className="text-sm font-mono font-bold text-slate-700">{progress}%</span>
      </div>
    );
  }

  return (
    <div className="space-y-8 fade-in">
      {/* Import Success Banner Card */}
      <div className="bg-indigo-950 text-indigo-100 rounded-3xl p-8 shadow-xl border border-indigo-900 relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-4 max-w-lg z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 rounded-full text-xs font-semibold">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Import Run Completed Successfully
          </div>
          <h2 className="text-3xl font-display font-bold tracking-tight text-white">
            Leads Standardised & Cleaned
          </h2>
          <p className="text-indigo-200/70 text-sm leading-relaxed">
            The CSV file was parsed and processed. All records are converted to LeadMapper AI template compliance.
          </p>
        </div>

        <div className="flex flex-wrap gap-3 z-10">
          <button
            onClick={downloadCRMReadyCSV}
            id="download-csv-btn"
            className="px-4.5 py-2.5 bg-white hover:bg-indigo-50 text-indigo-950 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer shadow-sm"
          >
            <Download className="h-4 w-4" />
            Download CRM CSV
          </button>
          <button
            onClick={downloadJSON}
            id="download-json-btn"
            className="px-4.5 py-2.5 bg-indigo-900 hover:bg-indigo-850 text-indigo-100 border border-indigo-850 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer"
          >
            <Download className="h-4 w-4" />
            Download JSON
          </button>
        </div>
      </div>

      {/* Analytics KPI Widgets */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white rounded-2xl border border-slate-100 p-5 flex items-center gap-4 shadow-sm">
          <div className="h-12 w-12 rounded-xl bg-emerald-50 flex items-center justify-center border border-emerald-100/50 shrink-0">
            <CheckCircle2 className="h-6 w-6 text-emerald-600" />
          </div>
          <div>
            <p className="text-xs text-slate-400 font-medium uppercase font-sans">Total Imported</p>
            <p className="text-2xl font-display font-bold text-slate-900 mt-0.5">{totalLeads}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 p-5 flex items-center gap-4 shadow-sm">
          <div className="h-12 w-12 rounded-xl bg-slate-50 flex items-center justify-center border border-slate-100 shrink-0">
            <XCircle className="h-6 w-6 text-slate-400" />
          </div>
          <div>
            <p className="text-xs text-slate-400 font-medium uppercase font-sans">Total Skipped</p>
            <p className="text-2xl font-display font-bold text-slate-900 mt-0.5">{totalSkipped}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 p-5 flex items-center gap-4 shadow-sm">
          <div className="h-12 w-12 rounded-xl bg-indigo-50 flex items-center justify-center border border-indigo-100/50 shrink-0">
            <TrendingUp className="h-6 w-6 text-indigo-600" />
          </div>
          <div>
            <p className="text-xs text-slate-400 font-medium uppercase font-sans">Lead Valid Rate</p>
            <p className="text-2xl font-display font-bold text-slate-950 mt-0.5">
              {validRate}%
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 p-5 flex items-center gap-4 shadow-sm">
          <div className="h-12 w-12 rounded-xl bg-indigo-50 flex items-center justify-center border border-indigo-100/50 shrink-0">
            <BarChart3 className="h-6 w-6 text-indigo-600" />
          </div>
          <div>
            <p className="text-xs text-slate-400 font-medium uppercase font-sans">Unique Countries</p>
            <p className="text-2xl font-display font-bold text-slate-900 mt-0.5">
              {uniqueCountries}
            </p>
          </div>
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Chart 1: Lead Sources */}
        <div className="bg-white rounded-2xl border border-slate-100 p-6 space-y-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-semibold text-slate-800 text-sm flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-slate-500" />
              Leads by Data Source
            </h3>
          </div>
          <div className="h-64">
            {sourceChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sourceChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" fontSize={11} stroke="#94a3b8" tickLine={false} />
                  <YAxis fontSize={11} stroke="#94a3b8" tickLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{ background: "#0f172a", borderRadius: "12px", border: "none", color: "#fff", fontSize: "12px" }}
                    itemStyle={{ color: "#fff" }}
                  />
                  <Bar dataKey="count" fill="#4f46e5" radius={[6, 6, 0, 0]} maxBarSize={45}>
                    {sourceChartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400 italic">No marketing source metadata available.</div>
            )}
          </div>
        </div>

        {/* Chart 2: CRM Status */}
        <div className="bg-white rounded-2xl border border-slate-100 p-6 space-y-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-semibold text-slate-800 text-sm flex items-center gap-2">
              <PieIcon className="h-4 w-4 text-slate-500" />
              Leads Status Distribution
            </h3>
          </div>
          <div className="h-64">
            {statusChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusChartData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                    label={({ name, percent }) => `${name.substring(0, 15)} (${(percent * 100).toFixed(0)}%)`}
                  >
                    {statusChartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ background: "#0f172a", borderRadius: "12px", border: "none", color: "#fff", fontSize: "12px" }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400 italic">No status distribution available.</div>
            )}
          </div>
        </div>
      </div>

      {/* Cloud Integration Block */}
      <div className="bg-indigo-50/20 border border-indigo-100/40 rounded-3xl p-6 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-1">
          <h4 className="font-sans font-bold text-slate-800 text-sm flex items-center gap-1.5">
            <CloudLightning className="h-4.5 w-4.5 text-indigo-600" />
            LeadMapper AI CRM Native Sync
          </h4>
          <p className="text-xs text-slate-500 leading-relaxed max-w-lg">
            Directly post these {totalLeads} processed contacts directly into your core team's database. No manual copy-pasting is necessary.
          </p>
        </div>

        <button
          onClick={handlePushToCRM}
          id="crm-sync-btn"
          className={`px-5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer shadow-sm ${
            syncComplete
              ? "bg-emerald-50 text-emerald-700 border border-emerald-100"
              : syncing
              ? "bg-indigo-50 text-indigo-400"
              : "bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-sm shadow-indigo-100"
          }`}
          disabled={syncing || syncComplete}
        >
          {syncComplete ? (
            <>
              Synced successfully to LeadMapper Cloud!
            </>
          ) : syncing ? (
            <>
              Syncing Contact Cards...
            </>
          ) : (
            <>
              Push Leads to LeadMapper AI CRM
            </>
          )}
        </button>
      </div>

      {/* Restart controls */}
      <div className="flex justify-center pt-2">
        <button
          onClick={onReset}
          id="reset-import-btn"
          className="px-6 py-2.5 border border-slate-200 hover:border-indigo-400 hover:text-indigo-600 text-slate-700 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
        >
          Import Another CSV File
        </button>
      </div>
    </div>
  );
}
