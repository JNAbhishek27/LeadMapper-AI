export interface SampleCSV {
  id: string;
  name: string;
  description: string;
  headers: string[];
  rows: Record<string, string>[];
  rawText: string;
}

export const SAMPLE_CSVS: SampleCSV[] = [
  {
    id: "facebook-ads",
    name: "Facebook Lead Ads Export",
    description: "Features lowercase headers with underscores, merged full names, and campaign details.",
    headers: ["fb_lead_id", "created_time", "full_name", "user_email", "phone_num", "campaign_name", "user_notes"],
    rows: [
      {
        fb_lead_id: "lead_982341",
        created_time: "2026-07-01 10:24:11",
        full_name: "ALEXANDER MERCER",
        user_email: "alex.mercer@gmail.com",
        phone_num: "+15550192834",
        campaign_name: "Summer Promo 2026",
        user_notes: "Interested in the enterprise package. Call in the afternoon."
      },
      {
        fb_lead_id: "lead_982342",
        created_time: "2026-07-01 11:05:43",
        full_name: "sarah jenkins",
        user_email: "sarah.j@techcorp.io",
        phone_num: "555-014-9988",
        campaign_name: "Enterprise Solutions B2B",
        user_notes: "Send brochures first please."
      },
      {
        fb_lead_id: "lead_982343",
        created_time: "2026-07-02 09:12:00",
        full_name: "DR. MICHAEL SCOTT",
        user_email: "mscott@dundermifflin.com",
        phone_num: "+1 (555) 018-7733",
        campaign_name: "Paper Supplies Campaign",
        user_notes: "Needs a quote for 500 boxes of paper."
      },
      {
        fb_lead_id: "lead_982344",
        created_time: "2026-07-02 14:55:22",
        full_name: "Pam Beesly",
        user_email: "pam.b@dundermifflin.com",
        phone_num: "", // Missing phone warning case
        campaign_name: "Summer Promo 2026",
        user_notes: "Email correspondence preferred."
      },
      {
        fb_lead_id: "lead_982345",
        created_time: "2026-07-03 16:30:15",
        full_name: "Dwight Schrute",
        user_email: "dschrute_beetfarm_invalid", // Invalid email error case
        phone_num: "5550123456",
        campaign_name: "Beet Tech Alpha",
        user_notes: "Emergency beet processing machinery query."
      }
    ],
    get rawText() {
      const headerRow = this.headers.join(",");
      const dataRows = this.rows.map(row => 
        this.headers.map(h => {
          const val = row[h] || "";
          return val.includes(",") || val.includes(" ") ? `"${val}"` : val;
        }).join(",")
      );
      return [headerRow, ...dataRows].join("\n");
    }
  },
  {
    id: "real-estate",
    name: "Real Estate Brokerage Sheet",
    description: "Informal, messy capitalization, client budgets with dollar signs, and property types.",
    headers: ["Client Name", "Contact E-mail", "Mobile", "Property Interest", "Budget Range", "Comments"],
    rows: [
      {
        "Client Name": "Elena Rostova",
        "Contact E-mail": "elena.rostova@net-mail.ru",
        "Mobile": "333 444 5555",
        "Property Interest": "3-Bedroom Condo Downtown",
        "Budget Range": "$850k - $1.2M",
        "Comments": "Relocating from Seattle. Looking for pre-construction properties."
      },
      {
        "Client Name": "Marcus Vance",
        "Contact E-mail": "mvance99@yahoo.com",
        "Mobile": "+1-800-555-4321",
        "Property Interest": "Suburban Single Family Home",
        "Budget Range": "$650,000",
        "Comments": "Requires big backyard. 2 dogs."
      },
      {
        "Client Name": "LIAM NEESON",
        "Contact E-mail": "taken@actionfilms.com",
        "Mobile": "1-555-123-4567",
        "Property Interest": "Secured Penthouse Suite",
        "Budget Range": "$2.5 Million USD",
        "Comments": "High security is an absolute must."
      },
      {
        "Client Name": "Anonymous Buyer",
        "Contact E-mail": "", // Missing email warning case
        "Mobile": "555-900-2000",
        "Property Interest": "Commercial plot",
        "Budget Range": "$400k",
        "Comments": "Prefers privacy. Call directly."
      }
    ],
    get rawText() {
      const headerRow = this.headers.join(",");
      const dataRows = this.rows.map(row => 
        this.headers.map(h => {
          const val = row[h] || "";
          return val.includes(",") || val.includes(" ") ? `"${val}"` : val;
        }).join(",")
      );
      return [headerRow, ...dataRows].join("\n");
    }
  },
  {
    id: "agency-leads",
    name: "Marketing Agency Lead List",
    description: "Features company info, job titles, and lead source trackers as separate items.",
    headers: ["First_Name", "Last_Name", "Email", "Phone_No", "Firm_Name", "Title", "Estimated_Contract_Value", "Source", "Notes"],
    rows: [
      {
        First_Name: "Jonathan",
        Last_Name: "Ives",
        Email: "jives@apple-design.com",
        Phone_No: "415-555-0199",
        Firm_Name: "Apple Inc.",
        Title: "SVP Industrial Design",
        Estimated_Contract_Value: "150,000",
        Source: "Inbound SEO",
        Notes: "Wants to redesign company presentation materials."
      },
      {
        First_Name: "clara",
        Last_Name: "oswald",
        Email: "clara.oswald@tardis.org",
        Phone_No: "+44 7700 900077",
        Firm_Name: "London Secondary School",
        Title: "English Teacher",
        Estimated_Contract_Value: "12,000",
        Source: "Google Ads",
        Notes: "Curriculum expansion inquiry."
      },
      {
        First_Name: "Satya",
        Last_Name: "Nadella",
        Email: "satya.n@microsoft.com",
        Phone_No: "+1 (425) 555-0100",
        Firm_Name: "Microsoft",
        Title: "CEO",
        Estimated_Contract_Value: "$1,200,000",
        Source: "Referral Partner",
        Notes: "Strategic cloud consultation opportunity."
      },
      {
        First_Name: "Messy Row",
        Last_Name: "",
        Email: "", // Invalid because BOTH email and phone are empty
        Phone_No: "",
        Firm_Name: "No Contact Corp",
        Title: "Ghost",
        Estimated_Contract_Value: "0",
        Source: "Cold Call",
        Notes: "No contact info here."
      }
    ],
    get rawText() {
      const headerRow = this.headers.join(",");
      const dataRows = this.rows.map(row => 
        this.headers.map(h => {
          const val = row[h] || "";
          return val.includes(",") || val.includes(" ") ? `"${val}"` : val;
        }).join(",")
      );
      return [headerRow, ...dataRows].join("\n");
    }
  }
];
