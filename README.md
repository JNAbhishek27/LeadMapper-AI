# LeadMapper AI CRM Lead Importer

Welcome to the **LeadMapper AI CRM Lead Importer**, an enterprise-grade full-stack leads ingestion engine built with **React**, **Express**, and **Gemini AI**.

Designed for seamless, robust, and zero-loss sales operations, this tool handles messy sales spreadsheet uploads, maps columns intelligently using generative AI, standardizes formatting, and isolates or validates rows before finalized sync.

## 🚀 Key Features

*   **Intelligent CSV Parsing & Preview**: High-speed Papaparse engine displaying both raw uploads and cleansed previews.
*   **Gemini AI-Powered Column Mapping**: Smart column-matching mapping that handles ambiguous headers (e.g. `Client Phone` -> `mobile_without_country_code`, `dialing_prefix` -> `country_code`).
*   **CRM Status & Data Source Guardrails**: Restricts and maps entries to standard system values confidently, defaulting safely or leaving blank per instruction.
*   **Dual Ingestion Modes**: Drag & Drop standard `.csv` files or copy-paste raw delimited text directly for immediate evaluation.
*   **Real-time Dynamic Validation**: Highlights critical errors and warns users about missing or malformed inputs with interactive, double-click inline cell corrections.
*   **Advanced Data Cleaning Rules**:
    1.  **Strict CRM Status mapping**: Only outputs `"GOOD_LEAD_FOLLOW_UP"`, `"DID_NOT_CONNECT"`, `"BAD_LEAD"`, or `"SALE_DONE"`.
    2.  **Allowed Data Source validation**: Restricts to `"leads_on_demand"`, `"meridian_tower"`, `"eden_park"`, `"varah_swamy"`, or `"sarjapur_plots"`, defaulting confidently or leaving blank.
    3.  **Unified Date Format**: Enforces absolute standardization: `"YYYY-MM-DD HH:MM:SS"`.
    4.  **No-Loss Secondary Lead Appending**: Detects multiple emails or phone numbers in a single record, placing primary values in respective fields and appending secondary contact credentials directly to `crm_note`.
    5.  **Multi-line Compatibility**: Escapes nested field carriage returns/newlines as `\\n` to preserve CSV single-row consistency.
    6.  **Skip Invalid Records**: Intelligently ignores records without an email or mobile contact, preventing junk database rows.

---

## 🛠️ Tech Stack & Architecture

*   **Frontend**: React (with TypeScript), Vite, Tailwind CSS, Lucide icons, Motion (AnimatePresence) transitions, and Recharts.
*   **Backend**: Node.js, Express, tsx (dev-loader), and esbuild.
*   **AI Orchestration**: Official `@google/genai` TypeScript SDK referencing the fast `gemini-2.5-flash` model.
*   **Production Bundling**: Optimized build system compiling backend TypeScript into a fast, standalone, unified CJS bundle at `dist/server.cjs` for lightning container cold-starts.

---

## ⚙️ Environment Variables

Copy the example configuration to your environment and insert your credentials:

```bash
# .env
GEMINI_API_KEY="your-google-gemini-key"
APP_URL="https://your-domain.com"
```

*Note: In Google AI Studio Build, `GEMINI_API_KEY` is securely injected and managed via the **Secrets panel** under your user profile settings.*

---

## 🏃 Local Development

1.  **Install dependencies**:
    ```bash
    npm install
    ```
2.  **Run development server**:
    ```bash
    npm run dev
    ```
3.  **Build production artifacts**:
    ```bash
    npm run build
    ```
4.  **Start production application**:
    ```bash
    npm run start
    ```

---

## 🧑‍💻 Production Readiness & Edge Cases

*   **Zero-Loss Inline Modification**: Fully interactive lead grid allows clicking to toggle row inclusion, double-clicking any cell to fix invalid entries, and instantaneous validation re-execution.
*   **Fallback Matching**: Resilient offline fallback rules map columns instantly if API keys are absent or rate limits are reached.
*   **Single-Row CSV Cleanliness**: Escapes double quotes and replaces raw carriage returns to prevent line breaking and corrupt exports.
