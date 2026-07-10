import express from "express";
import path from "path";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";

// Load environment variables
dotenv.config();

// Ensure GEMINI_API_KEY is available dynamically to support runtime updates in serverless environments
let aiClient: GoogleGenAI | null = null;
let lastUsedKey: string | undefined = undefined;

function getGemini(customKey?: string): GoogleGenAI | null {
  const key = customKey || process.env.GEMINI_API_KEY;
  if (!key || key.trim().startsWith("gsk_")) {
    return null;
  }
  if (!aiClient || lastUsedKey !== key) {
    lastUsedKey = key;
    aiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

async function callGroq(apiKey: string, prompt: string, schemaInstruction: string): Promise<any> {
  const model = "llama-3.3-70b-versatile";
  const url = "https://api.groq.com/openai/v1/chat/completions";

  const fullPrompt = `${prompt}\n\nIMPORTANT: Your response must be a valid JSON object matching this schema structure:\n${schemaInstruction}\n\nReturn ONLY the JSON. Do not include markdown formatting or backticks around it.`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: "system",
          content: "You are an expert CRM assistant that always outputs strict, valid JSON matching the requested schema."
        },
        {
          role: "user",
          content: fullPrompt
        }
      ],
      response_format: {
        type: "json_object"
      },
      temperature: 0.1
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Groq API returned error: ${response.status} - ${errText}`);
  }

  const data = await response.json();
  const text = data.choices?.[0]?.message?.content || "{}";
  return JSON.parse(text);
}

const app = express();
const PORT = 3000;

// Vercel Serverless Routing Fix
app.use((req, res, next) => {
  const forwardedPath = req.headers["x-vercel-forwarded-path"] as string | undefined;
  const forwardedUrl = req.headers["x-forwarded-url"] as string | undefined;

  if (forwardedPath) {
    req.url = forwardedPath;
  } else if (forwardedUrl) {
    let cleanUrl = forwardedUrl;
    if (cleanUrl.startsWith("http://") || cleanUrl.startsWith("https://")) {
      try {
        const parsed = new URL(cleanUrl);
        cleanUrl = parsed.pathname + parsed.search;
      } catch (e) {
        // Fallback
      }
    }
    req.url = cleanUrl;
  }

  // Fallback: If req.url is still Vercel's target serverless function route (/api/index.ts),
  // extract from other headers or allow it to be routed properly.
  if (req.url.startsWith("/api/index.ts") || req.url.startsWith("/api/index.js") || req.url === "/api/index" || req.url === "/api") {
    const suffix = req.url.substring(13);
    if (suffix.startsWith("/")) {
      req.url = suffix;
    }
  }

  next();
});

// Middleware
app.use(express.json({ limit: "20mb" }));
app.use(express.urlencoded({ extended: true, limit: "20mb" }));

// Offline Robust Fallbacks
function localAnalyzeHeaders(headers: string[], sampleRows: any[]): any {
  const targetFields = [
    { name: "created_at", regex: /created_at|created_time|timestamp|date|time/i, reasoning: "Matched date/time related header keywords." },
    { name: "name", regex: /name|client_name|full_name|lead_name|customer/i, reasoning: "Matched common full name/client name header patterns." },
    { name: "email", regex: /email|e-mail|mail|user_email/i, reasoning: "Matched standard email header formatting." },
    { name: "country_code", regex: /country_code|dial_code|dialing|prefix|intl/i, reasoning: "Matched dial prefix or country code column." },
    { name: "mobile_without_country_code", regex: /mobile|phone|contact|number|cell|tel/i, reasoning: "Matched active telephone/mobile column." },
    { name: "company", regex: /company|org|business|employer/i, reasoning: "Matched corporate/company name patterns." },
    { name: "city", regex: /city|town/i, reasoning: "Matched regional city identifier." },
    { name: "state", regex: /state|region|province/i, reasoning: "Matched geographical state patterns." },
    { name: "country", regex: /^country$/i, reasoning: "Matched exact country name column." },
    { name: "lead_owner", regex: /owner|assignee|agent|salesperson|lead_owner/i, reasoning: "Matched ownership assignees." },
    { name: "crm_status", regex: /status|crm_status|stage|lead_status/i, reasoning: "Matched standard CRM status/stage tags." },
    { name: "crm_note", regex: /note|remark|comment|crm_note/i, reasoning: "Matched general feedback or sales notes." },
    { name: "data_source", regex: /source|data_source|campaign|medium/i, reasoning: "Matched advertising/campaign or source attribute." },
    { name: "possession_time", regex: /possession|timeframe|duration|possession_time/i, reasoning: "Matched real-estate possession time patterns." },
    { name: "description", regex: /description|details|msg|message|about|interest/i, reasoning: "Matched additional comments or lead details." }
  ];

  const mappings: any[] = [];
  const mappedCsvColumns = new Set<string>();

  for (const field of targetFields) {
    let matchedCol = "";
    
    // 1. Try keyword regex matching
    for (const h of headers) {
      if (field.regex.test(h) && !mappedCsvColumns.has(h)) {
        matchedCol = h;
        break;
      }
    }

    // 2. Try sample row value checking if no column matched yet
    if (!matchedCol && sampleRows && sampleRows.length > 0) {
      for (const h of headers) {
        if (mappedCsvColumns.has(h)) continue;
        const vals = sampleRows.map(r => String(r[h] || ""));
        
        if (field.name === "email" && vals.some(v => v.includes("@") && v.includes("."))) {
          matchedCol = h;
          break;
        }
        if (field.name === "mobile_without_country_code" && vals.some(v => /^\+?[0-9\s\-()]{7,15}$/.test(v.replace(/\s/g, "")))) {
          matchedCol = h;
          break;
        }
      }
    }

    if (matchedCol) {
      mappedCsvColumns.add(matchedCol);
      mappings.push({
        targetField: field.name,
        csvColumn: matchedCol,
        confidence: 90,
        reasoning: `${field.reasoning} (Validated via instant heuristic analyzer)`
      });
    } else {
      mappings.push({
        targetField: field.name,
        csvColumn: "",
        confidence: 0,
        reasoning: "No matching column found in file headers. Default fallback will apply."
      });
    }
  }

  return { mappings };
}

function localCleanAndEnrich(leads: any[]): any {
  const allowedSources = ["leads_on_demand", "meridian_tower", "eden_park", "varah_swamy", "sarjapur_plots"];
  
  const formatDate = (dateInput: any): string => {
    let d = new Date(dateInput);
    if (isNaN(d.getTime())) {
      d = new Date(); // default to current time
    }
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss}`;
  };

  const capitalizeName = (rawName: string): string => {
    if (!rawName) return "";
    return rawName
      .trim()
      .split(/\s+/)
      .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(" ");
  };

  const cleanedLeads = leads.map((lead: any) => {
    const id = lead.id;
    const rowIndex = lead.rowIndex;
    const originalRow = lead.originalRow;
    const mappedData = { ...lead.mappedData };
    const validationErrors = [...(lead.validationErrors || [])];

    // 1. Name Standardizing
    let name = mappedData.name ? String(mappedData.name).trim() : "";
    if (name) {
      name = capitalizeName(name);
    }
    mappedData.name = name;

    // 2. Email standardizing and Multi-value check
    let rawEmail = mappedData.email ? String(mappedData.email).trim() : "";
    let email = "";
    let extraEmails: string[] = [];
    if (rawEmail) {
      // Find all email matches in the raw field
      const emailMatches = rawEmail.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g);
      if (emailMatches && emailMatches.length > 0) {
        email = emailMatches[0];
        extraEmails = emailMatches.slice(1);
      } else {
        email = rawEmail; // fallback
      }
    }
    mappedData.email = email;

    // 3. Mobile standardizing and Multi-value check
    let rawMobile = mappedData.mobile_without_country_code ? String(mappedData.mobile_without_country_code).trim() : "";
    let mobile = "";
    let extraMobiles: string[] = [];
    if (rawMobile) {
      // Find all phone sequences
      const phoneMatches = rawMobile.match(/(?:\+?\d{1,4}[\s\-]?)?\(?\d{3,4}\)?[\s\-]?\d{3,4}[\s\-]?\d{3,9}/g);
      if (phoneMatches && phoneMatches.length > 0) {
        mobile = phoneMatches[0].replace(/[\s\(\)\-]/g, "");
        extraMobiles = phoneMatches.slice(1).map(p => p.replace(/[\s\(\)\-]/g, ""));
      } else {
        mobile = rawMobile.replace(/[\s\(\)\-]/g, "");
      }
    }
    mappedData.mobile_without_country_code = mobile;

    // 4. Update CRM Notes with secondary contacts
    let note = mappedData.crm_note ? String(mappedData.crm_note).trim() : "";
    // Avoid double newlines, use standard escaping for multi-line preservation
    const appendItems: string[] = [];
    if (extraEmails.length > 0) {
      appendItems.push(`[Secondary Emails: ${extraEmails.join(", ")}]`);
    }
    if (extraMobiles.length > 0) {
      appendItems.push(`[Secondary Phones: ${extraMobiles.join(", ")}]`);
    }
    if (appendItems.length > 0) {
      note = note ? `${note} \\n${appendItems.join(" \\n")}` : appendItems.join(" \\n");
    }
    
    // Ensure nested carriage returns/newlines are escaped to keep rows unified
    if (note) {
      note = note.replace(/\r?\n/g, "\\n");
    }
    mappedData.crm_note = note;

    // Also escape description newlines
    if (mappedData.description) {
      mappedData.description = String(mappedData.description).replace(/\r?\n/g, "\\n");
    }

    // 5. CRM Status matching
    let crmStatus = mappedData.crm_status ? String(mappedData.crm_status).trim().toUpperCase().replace(/\s+/g, "_") : "";
    if (!crmStatus) {
      crmStatus = "GOOD_LEAD_FOLLOW_UP";
    } else {
      // Find closest status
      if (crmStatus.includes("FOLLOW") || crmStatus.includes("GOOD") || crmStatus === "CONTACTED") {
        crmStatus = "GOOD_LEAD_FOLLOW_UP";
      } else if (crmStatus.includes("NOT") || crmStatus.includes("BUSY") || crmStatus.includes("DIAL")) {
        crmStatus = "DID_NOT_CONNECT";
      } else if (crmStatus.includes("BAD") || crmStatus.includes("JUNK") || crmStatus.includes("SPAM") || crmStatus.includes("WRONG")) {
        crmStatus = "BAD_LEAD";
      } else if (crmStatus.includes("DONE") || crmStatus.includes("WON") || crmStatus.includes("SALE") || crmStatus.includes("CLOSED")) {
        crmStatus = "SALE_DONE";
      } else {
        crmStatus = "GOOD_LEAD_FOLLOW_UP";
      }
    }
    mappedData.crm_status = crmStatus;

    // 6. Data Source matching
    let dataSource = mappedData.data_source ? String(mappedData.data_source).trim().toLowerCase().replace(/[\s\-]/g, "_") : "";
    let matchedSource = "";
    for (const src of allowedSources) {
      if (dataSource.includes(src) || src.includes(dataSource)) {
        matchedSource = src;
        break;
      }
    }
    mappedData.data_source = matchedSource; // If none match confidently, leave blank per instructions

    // 7. Standardize Date
    mappedData.created_at = formatDate(mappedData.created_at);

    // 8. Defaults
    if (!mappedData.country) {
      mappedData.country = "India";
    }
    if (!mappedData.lead_owner) {
      mappedData.lead_owner = "test@gmail.com";
    }

    // 9. Validation rules and checks
    const activeErrors: any[] = [];
    let isSkipped = false;

    if (!mappedData.name) {
      activeErrors.push({
        field: "name",
        message: "Lead name is missing. Please provide a fallback name.",
        severity: "error"
      });
    }

    if (!mappedData.email && !mappedData.mobile_without_country_code) {
      activeErrors.push({
        field: "email",
        message: "Lead has neither an email nor a mobile contact number. Record will be skipped.",
        severity: "error"
      });
      isSkipped = true;
    }

    // Check email syntax warning
    if (mappedData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mappedData.email)) {
      activeErrors.push({
        field: "email",
        message: "Email format is invalid.",
        severity: "warning"
      });
    }

    // Check phone length warning
    if (mappedData.mobile_without_country_code && mappedData.mobile_without_country_code.length < 8) {
      activeErrors.push({
        field: "mobile_without_country_code",
        message: "Mobile contact number is unusually short.",
        severity: "warning"
      });
    }

    // Filter out existing validation errors of same fields, merge
    const finalErrors = validationErrors.filter(e => e.field !== "name" && e.field !== "email" && e.field !== "mobile_without_country_code");
    finalErrors.push(...activeErrors);

    const isValid = !finalErrors.some((e: any) => e.severity === "error");

    return {
      id,
      rowIndex,
      originalRow,
      mappedData,
      validationErrors: finalErrors,
      isValid,
      isSkipped
    };
  });

  return { leads: cleanedLeads };
}

function getClientKey(req: express.Request): string | undefined {
  // 1. Check custom header
  let key = req.headers["x-gemini-key"] as string | undefined;
  if (key && key.trim()) return key.trim();

  // 2. Check standard Authorization Bearer header
  const auth = req.headers["authorization"] as string | undefined;
  if (auth && auth.toLowerCase().startsWith("bearer ")) {
    key = auth.substring(7);
    if (key && key.trim()) return key.trim();
  }

  // 3. Check custom api key header
  const apiKeyHeader = req.headers["x-api-key"] as string | undefined;
  if (apiKeyHeader && apiKeyHeader.trim()) return apiKeyHeader.trim();

  return undefined;
}

// API: Health check
app.get(["/api/health", "/health"], (req, res) => {
  const clientKey = getClientKey(req);
  const hasKey = !!process.env.GEMINI_API_KEY || (!!clientKey && clientKey.trim().length > 10);
  const provider = (!!clientKey && clientKey.trim().startsWith("gsk_")) ? "Groq" : "Gemini";
  res.json({ status: "ok", aiEnabled: hasKey, provider });
});

// API: Map CSV headers to LeadMapper AI CRM fields
app.post(["/api/analyze-headers", "/analyze-headers"], async (req, res) => {
  const { headers, sampleRows } = req.body;

  if (!headers || !Array.isArray(headers)) {
    return res.status(400).json({ error: "Missing or invalid headers list" });
  }

  const clientKey = getClientKey(req);

  // Groq integration
  if (clientKey && clientKey.trim().startsWith("gsk_")) {
    try {
      const sampleString = JSON.stringify(sampleRows || [], null, 2);
      const prompt = `
You are an expert CRM Integration assistant for LeadMapper AI CRM.
We have received a CSV file upload with the following headers:
${JSON.stringify(headers)}

Here is a sample of the actual data rows from this CSV:
${sampleString}

Your task is to analyze these headers and the sample data values to intelligently map them to the following LeadMapper AI CRM target fields:

- created_at: Lead creation date (e.g. 2026-05-13 14:20:48)
- name: Full name of the lead (e.g. John Doe)
- email: Primary email of the lead
- country_code: International dial country code (e.g. +91, +1)
- mobile_without_country_code: Mobile number without country code
- company: Company name / organization
- city: City (e.g. Mumbai, Bangalore)
- state: State (e.g. Maharashtra, Karnataka)
- country: Country (e.g. India)
- lead_owner: Email/username of the CRM lead owner
- crm_status: Current CRM status of the lead (e.g. GOOD_LEAD_FOLLOW_UP, DID_NOT_CONNECT, BAD_LEAD, SALE_DONE)
- crm_note: Conversation notes, notes/remarks, or status notes
- data_source: Source of the lead
- possession_time: Property possession time
- description: Additional descriptions, message or background details

For each target field, determine if any of the uploaded CSV columns is a match.
If a CSV column matches a target field, return that CSV column name in 'csvColumn' along with a 'confidence' score (0 to 100) and a brief 'reasoning' why it fits.
If no CSV column is a suitable match for a target field, set 'csvColumn' to empty string ("").

IMPORTANT CLUES:
1. Look at the sample values! If a column is named "Col A" or "Header1" but the values are "alex@company.com", it's clearly the 'email' field!
2. Be highly permissive. For example, "Ph. Number", "Mobile", "Cellular", "Tel", "Contact" often mean 'mobile_without_country_code'. "Remarks", "Comments", "Notes" often mean 'crm_note'.
`;

      const schemaInstruction = `{
  "mappings": [
    {
      "targetField": "The name of the LeadMapper AI target CRM field.",
      "csvColumn": "The CSV column header that matches. Return empty string if no match found.",
      "confidence": 85, // integer 0-100
      "reasoning": "Short explanation of why this mapping was selected."
    }
  ]
}`;

      const mappingResult = await callGroq(clientKey.trim(), prompt, schemaInstruction);
      return res.json(mappingResult);
    } catch (error: any) {
      console.error("Error analyzing headers with Groq. Running fallback:", error);
      const mappingResult = localAnalyzeHeaders(headers, sampleRows || []);
      return res.json({ ...mappingResult, fallbackUsed: true, errorNotice: error.message || "Groq service high demand" });
    }
  }

  const ai = getGemini(clientKey);
  // Fallback if apiKey is not provided
  if (!ai) {
    console.log("No GEMINI_API_KEY provided. Running offline header analysis fallback.");
    const mappingResult = localAnalyzeHeaders(headers, sampleRows || []);
    return res.json({ ...mappingResult, fallbackUsed: true });
  }

  try {
    const sampleString = JSON.stringify(sampleRows || [], null, 2);

    const prompt = `
You are an expert CRM Integration assistant for LeadMapper AI CRM.
We have received a CSV file upload with the following headers:
${JSON.stringify(headers)}

Here is a sample of the actual data rows from this CSV:
${sampleString}

Your task is to analyze these headers and the sample data values to intelligently map them to the following LeadMapper AI CRM target fields:

- created_at: Lead creation date (e.g. 2026-05-13 14:20:48)
- name: Full name of the lead (e.g. John Doe)
- email: Primary email of the lead
- country_code: International dial country code (e.g. +91, +1)
- mobile_without_country_code: Mobile number without country code
- company: Company name / organization
- city: City (e.g. Mumbai, Bangalore)
- state: State (e.g. Maharashtra, Karnataka)
- country: Country (e.g. India)
- lead_owner: Email/username of the CRM lead owner
- crm_status: Current CRM status of the lead (e.g. GOOD_LEAD_FOLLOW_UP, DID_NOT_CONNECT, BAD_LEAD, SALE_DONE)
- crm_note: Conversation notes, notes/remarks, or status notes
- data_source: Source of the lead
- possession_time: Property possession time
- description: Additional descriptions, message or background details

For each target field, determine if any of the uploaded CSV columns is a match.
If a CSV column matches a target field, return that CSV column name in 'csvColumn' along with a 'confidence' score (0 to 100) and a brief 'reasoning' why it fits.
If no CSV column is a suitable match for a target field, set 'csvColumn' to empty string ("").

IMPORTANT CLUES:
1. Look at the sample values! If a column is named "Col A" or "Header1" but the values are "alex@company.com", it's clearly the 'email' field!
2. Be highly permissive. For example, "Ph. Number", "Mobile", "Cellular", "Tel", "Contact" often mean 'mobile_without_country_code'. "Remarks", "Comments", "Notes" often mean 'crm_note'.
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            mappings: {
              type: Type.ARRAY,
              description: "Mapping configurations for each mapped field",
              items: {
                type: Type.OBJECT,
                properties: {
                  targetField: {
                    type: Type.STRING,
                    description: "The name of the LeadMapper AI target CRM field.",
                  },
                  csvColumn: {
                    type: Type.STRING,
                    description: "The CSV column header that matches. Return empty string if no match found.",
                  },
                  confidence: {
                    type: Type.INTEGER,
                    description: "Confidence score of this mapping from 0 to 100.",
                  },
                  reasoning: {
                    type: Type.STRING,
                    description: "Short explanation of why this mapping was selected based on name or sample values.",
                  },
                },
                required: ["targetField", "csvColumn", "confidence", "reasoning"],
              },
            },
          },
          required: ["mappings"],
        },
      },
    });

    const resultText = response.text || "{}";
    const mappingResult = JSON.parse(resultText);
    res.json(mappingResult);
  } catch (error: any) {
    console.error("Error analyzing headers with Gemini. Running fallback:", error);
    const mappingResult = localAnalyzeHeaders(headers, sampleRows || []);
    res.json({ ...mappingResult, fallbackUsed: true, errorNotice: error.message || "Model high demand" });
  }
});

// API: Clean, standardize, and enrich parsed leads
app.post(["/api/clean-and-enrich", "/clean-and-enrich"], async (req, res) => {
  const { leads } = req.body;

  if (!leads || !Array.isArray(leads)) {
    return res.status(400).json({ error: "Missing or invalid leads array" });
  }

  const clientKey = getClientKey(req);

  // Groq integration
  if (clientKey && clientKey.trim().startsWith("gsk_")) {
    try {
      const leadsToProcess = leads.slice(0, 100);
      const prompt = `
You are an expert CRM Data Cleansing Agent.
You are given a list of parsed leads mapped from an uploaded CSV.
Each lead has a 'mappedData' object which contains fields: created_at, name, email, country_code, mobile_without_country_code, company, city, state, country, lead_owner, crm_status, crm_note, data_source, possession_time, description.

Your objective is to clean, standardize, and enrich these leads following these strict instructions:

1. **Allowed CRM Status Values**:
   - Only use one of: "GOOD_LEAD_FOLLOW_UP", "DID_NOT_CONNECT", "BAD_LEAD", "SALE_DONE".
   - If 'crm_status' is anything else, map it to the closest fit or default to "GOOD_LEAD_FOLLOW_UP".

2. **Allowed Data Source Values**:
   - Only use one of: "leads_on_demand", "meridian_tower", "eden_park", "varah_swamy", "sarjapur_plots".
   - If none match confidently, leave 'data_source' blank (""). Do NOT use "CSV Import" as default.

3. **Date Format**:
   - Ensure 'created_at' is convertible using JavaScript: new Date(created_at) must return a valid date.
   - Format 'created_at' as: "YYYY-MM-DD HH:MM:SS" (e.g. "2026-05-13 14:20:48").
   - If 'created_at' is missing, set to current timestamp format "YYYY-MM-DD HH:MM:SS" (e.g., "2026-05-13 14:20:48").

4. **CRM Notes Usage**:
   - Use 'crm_note' for remarks, follow-up notes, additional comments, extra phone numbers, extra email addresses, and any useful information that doesn't fit another field.

5. **Multiple Emails or Mobile Numbers**:
   - If multiple email addresses exist, use the first email for 'email', and append remaining emails into 'crm_note'.
   - If multiple mobile numbers exist, use the first mobile number for 'mobile_without_country_code', and append remaining numbers into 'crm_note'.

6. **CSV Compatibility**:
   - Each record must remain a single CSV row. Avoid introducing unintended raw line breaks inside fields (like 'crm_note' or 'description'). If line breaks are necessary, represent/escape them as "\\n" (backslash and 'n' literal characters) so the output string does not span multiple physical lines.

7. **Skip Invalid Records**:
   - If a record contains NEITHER email nor mobile number, set its 'isSkipped' property to true, and add a validation error with severity 'error' to 'validationErrors'.

8. **Name Standardizing & Defaulting**:
   - Standardize Capitalization for 'name' (e.g., "jOhn dOe" -> "John Doe", "SARAH JOHNSON" -> "Sarah Johnson").
   - If 'country' is empty, default to "India".
   - If 'lead_owner' is empty, default to "test@gmail.com".
   - If 'name' is empty, add a validation error with severity 'error' to 'validationErrors'.

Input Leads:
${JSON.stringify(leadsToProcess, null, 2)}
`;

      const schemaInstruction = `{
  "leads": [
    {
      "id": "string (matches input lead id)",
      "rowIndex": 0, // integer
      "originalRow": {}, // matches input originalRow object
      "mappedData": {
        "created_at": "YYYY-MM-DD HH:MM:SS",
        "name": "string",
        "email": "string",
        "country_code": "string",
        "mobile_without_country_code": "string",
        "company": "string",
        "city": "string",
        "state": "string",
        "country": "string",
        "lead_owner": "string",
        "crm_status": "string",
        "crm_note": "string",
        "data_source": "string",
        "possession_time": "string",
        "description": "string"
      },
      "validationErrors": [
        {
          "field": "string (field name)",
          "message": "string (validation description)",
          "severity": "error" // "error" or "warning"
        }
      ],
      "isValid": true, // boolean (false if any "error" severity validation error exists)
      "isSkipped": false // boolean (true if missing both email and mobile)
    }
  ]
}`;

      // Race the response with a 15-second timeout promise
      const responsePromise = callGroq(clientKey.trim(), prompt, schemaInstruction);
      const timeoutPromise = new Promise<any>((_, reject) =>
        setTimeout(() => reject(new Error("Groq API request timed out after 15 seconds")), 15000)
      );

      const cleanedResult = await Promise.race([responsePromise, timeoutPromise]);
      return res.json(cleanedResult);
    } catch (error: any) {
      console.error("Error analyzing leads with Groq. Running fallback:", error);
      const cleanedResult = localCleanAndEnrich(leads);
      return res.json({ ...cleanedResult, fallbackUsed: true, errorNotice: error.message || "Groq service high demand" });
    }
  }

  const ai = getGemini(clientKey);
  // Fallback if apiKey is not provided
  if (!ai) {
    console.log("No GEMINI_API_KEY provided. Running offline data cleansing fallback.");
    const cleanedResult = localCleanAndEnrich(leads);
    return res.json({ ...cleanedResult, fallbackUsed: true });
  }

  try {
    // Limit batch size to protect token usage and processing time
    const leadsToProcess = leads.slice(0, 100);

    const prompt = `
You are an expert CRM Data Cleansing Agent.
You are given a list of parsed leads mapped from an uploaded CSV.
Each lead has a 'mappedData' object which contains fields: created_at, name, email, country_code, mobile_without_country_code, company, city, state, country, lead_owner, crm_status, crm_note, data_source, possession_time, description.

Your objective is to clean, standardize, and enrich these leads following these strict instructions:

1. **Allowed CRM Status Values**:
   - Only use one of: "GOOD_LEAD_FOLLOW_UP", "DID_NOT_CONNECT", "BAD_LEAD", "SALE_DONE".
   - If 'crm_status' is anything else, map it to the closest fit or default to "GOOD_LEAD_FOLLOW_UP".

2. **Allowed Data Source Values**:
   - Only use one of: "leads_on_demand", "meridian_tower", "eden_park", "varah_swamy", "sarjapur_plots".
   - If none match confidently, leave 'data_source' blank (""). Do NOT use "CSV Import" as default.

3. **Date Format**:
   - Ensure 'created_at' is convertible using JavaScript: new Date(created_at) must return a valid date.
   - Format 'created_at' as: "YYYY-MM-DD HH:MM:SS" (e.g. "2026-05-13 14:20:48").
   - If 'created_at' is missing, set to current timestamp format "YYYY-MM-DD HH:MM:SS" (e.g., "2026-05-13 14:20:48").

4. **CRM Notes Usage**:
   - Use 'crm_note' for remarks, follow-up notes, additional comments, extra phone numbers, extra email addresses, and any useful information that doesn't fit another field.

5. **Multiple Emails or Mobile Numbers**:
   - If multiple email addresses exist, use the first email for 'email', and append remaining emails into 'crm_note'.
   - If multiple mobile numbers exist, use the first mobile number for 'mobile_without_country_code', and append remaining numbers into 'crm_note'.

6. **CSV Compatibility**:
   - Each record must remain a single CSV row. Avoid introducing unintended raw line breaks inside fields (like 'crm_note' or 'description'). If line breaks are necessary, represent/escape them as "\\n" (backslash and 'n' literal characters) so the output string does not span multiple physical lines.

7. **Skip Invalid Records**:
   - If a record contains NEITHER email nor mobile number, set its 'isSkipped' property to true, and add a validation error with severity 'error' to 'validationErrors'.

8. **Name Standardizing & Defaulting**:
   - Standardize Capitalization for 'name' (e.g., "jOhn dOe" -> "John Doe", "SARAH JOHNSON" -> "Sarah Johnson").
   - If 'country' is empty, default to "India".
   - If 'lead_owner' is empty, default to "test@gmail.com".
   - If 'name' is empty, add a validation error with severity 'error' to 'validationErrors'.

Input Leads:
${JSON.stringify(leadsToProcess, null, 2)}

Return a JSON object containing the modified leads in a 'leads' array. Ensure you preserve each lead's 'id' and 'originalRow'.
`;

    const responsePromise = ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            leads: {
              type: Type.ARRAY,
              description: "Array of cleaned, standardized, and validated leads.",
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  rowIndex: { type: Type.INTEGER },
                  originalRow: { type: Type.OBJECT },
                  mappedData: {
                    type: Type.OBJECT,
                    properties: {
                      created_at: { type: Type.STRING },
                      name: { type: Type.STRING },
                      email: { type: Type.STRING },
                      country_code: { type: Type.STRING },
                      mobile_without_country_code: { type: Type.STRING },
                      company: { type: Type.STRING },
                      city: { type: Type.STRING },
                      state: { type: Type.STRING },
                      country: { type: Type.STRING },
                      lead_owner: { type: Type.STRING },
                      crm_status: { type: Type.STRING },
                      crm_note: { type: Type.STRING },
                      data_source: { type: Type.STRING },
                      possession_time: { type: Type.STRING },
                      description: { type: Type.STRING },
                    },
                    required: [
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
                    ],
                  },
                  validationErrors: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        field: { type: Type.STRING, description: "Field name e.g., 'email', 'name', etc." },
                        message: { type: Type.STRING, description: "Detailed message." },
                        severity: { type: Type.STRING, description: "Either 'error' or 'warning'" },
                      },
                      required: ["field", "message", "severity"],
                    },
                  },
                  isValid: {
                    type: Type.BOOLEAN,
                    description: "Set to false if there are any 'error' severity validationErrors. Otherwise true.",
                  },
                  isSkipped: {
                    type: Type.BOOLEAN,
                    description: "Set to true if record should be skipped, e.g., missing both email and mobile.",
                  },
                },
                required: ["id", "rowIndex", "originalRow", "mappedData", "validationErrors", "isValid", "isSkipped"],
              },
            },
          },
          required: ["leads"],
        },
      },
    });

    // Race the response with a 10-second timeout promise
    const timeoutPromise = new Promise<any>((_, reject) =>
      setTimeout(() => reject(new Error("Gemini API request timed out after 10 seconds")), 10000)
    );

    const response = await Promise.race([responsePromise, timeoutPromise]);

    const resultText = response.text || "{}";
    const cleanedResult = JSON.parse(resultText);

    // If we sliced the leads, append the rest un-cleaned to prevent data loss (though 100 limit is generous)
    if (leads.length > 100) {
      const remainingLeads = leads.slice(100);
      cleanedResult.leads = [...cleanedResult.leads, ...remainingLeads];
    }

    res.json(cleanedResult);
  } catch (error: any) {
    console.error("Gemini API cleanser failed or rate limited. Gracefully falling back to local cleanser:", error);
    const fallbackResult = localCleanAndEnrich(leads);
    res.json({
      ...fallbackResult,
      fallbackUsed: true,
      errorNotice: error.message || "Model service high demand"
    });
  }
});

// Setup Vite Dev Server / Static Hosting
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    console.log("Starting server in DEVELOPMENT mode...");
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    console.log("Starting server in PRODUCTION mode...");
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  if (process.env.VERCEL) {
    console.log("Running in Vercel Serverless environment. Listen skipped.");
    return;
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  if (!process.env.VERCEL) {
    process.exit(1);
  }
});

export default app;
