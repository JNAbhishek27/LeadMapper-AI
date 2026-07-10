export interface FieldMapping {
  targetField: string;
  displayName: string;
  csvColumn: string | null; // Selected CSV column header, null if unmapped
  defaultValue: string;
  isRequired: boolean;
  description: string;
  aiConfidence?: number;    // confidence score from 0 to 100
  aiReasoning?: string;     // brief explanation from AI on why it matched
}

export interface LeadData {
  created_at: string;
  name: string;
  email: string;
  country_code: string;
  mobile_without_country_code: string;
  company: string;
  city: string;
  state: string;
  country: string;
  lead_owner: string;
  crm_status: string;
  crm_note: string;
  data_source: string;
  possession_time: string;
  description: string;
  [key: string]: string; // Support dynamic indexing if needed
}

export interface ValidationError {
  field: string;
  message: string;
  severity: 'error' | 'warning';
}

export interface ParsedLead {
  id: string;
  rowIndex: number;
  originalRow: Record<string, string>;
  mappedData: LeadData;
  validationErrors: ValidationError[];
  isValid: boolean;
  isSkipped?: boolean;
}

export interface ImportHistory {
  id: string;
  fileName: string;
  timestamp: string;
  totalLeads: number;
  importedLeads: number;
  totalValue: number;
  leadSourceSummary: Record<string, number>;
}

export const TARGET_CRM_FIELDS: {
  targetField: string;
  displayName: string;
  isRequired: boolean;
  description: string;
  defaultValue: string;
}[] = [
  {
    targetField: 'created_at',
    displayName: 'Created At',
    isRequired: false,
    description: 'Lead creation date (e.g. 2026-05-13 14:20:48)',
    defaultValue: '2026-05-13 14:20:48',
  },
  {
    targetField: 'name',
    displayName: 'Lead Name',
    isRequired: true,
    description: 'Full name of the lead (e.g. John Doe)',
    defaultValue: '',
  },
  {
    targetField: 'email',
    displayName: 'Primary Email',
    isRequired: true,
    description: 'Email address of the lead. Critical for CRM communication.',
    defaultValue: '',
  },
  {
    targetField: 'country_code',
    displayName: 'Country Code',
    isRequired: false,
    description: 'International phone country code (e.g., +91, +1)',
    defaultValue: '+91',
  },
  {
    targetField: 'mobile_without_country_code',
    displayName: 'Mobile Number',
    isRequired: true,
    description: 'Contact mobile number without country code (e.g., 9876543210)',
    defaultValue: '',
  },
  {
    targetField: 'company',
    displayName: 'Company Name',
    isRequired: false,
    description: 'Name of the company or organization',
    defaultValue: '',
  },
  {
    targetField: 'city',
    displayName: 'City',
    isRequired: false,
    description: 'City (e.g. Mumbai, Pune)',
    defaultValue: '',
  },
  {
    targetField: 'state',
    displayName: 'State',
    isRequired: false,
    description: 'State (e.g. Maharashtra)',
    defaultValue: '',
  },
  {
    targetField: 'country',
    displayName: 'Country',
    isRequired: false,
    description: 'Country (e.g. India)',
    defaultValue: 'India',
  },
  {
    targetField: 'lead_owner',
    displayName: 'Lead Owner',
    isRequired: false,
    description: 'CRM user assigned as lead owner (e.g., test@gmail.com)',
    defaultValue: 'test@gmail.com',
  },
  {
    targetField: 'crm_status',
    displayName: 'Lead Status',
    isRequired: false,
    description: 'Status in CRM (Allowed: GOOD_LEAD_FOLLOW_UP, DID_NOT_CONNECT, BAD_LEAD, SALE_DONE)',
    defaultValue: 'GOOD_LEAD_FOLLOW_UP',
  },
  {
    targetField: 'crm_note',
    displayName: 'CRM Notes',
    isRequired: false,
    description: 'Logs, conversation notes, or follow up remarks',
    defaultValue: '',
  },
  {
    targetField: 'data_source',
    displayName: 'Data Source',
    isRequired: false,
    description: 'Allowed: leads_on_demand, meridian_tower, eden_park, varah_swamy, sarjapur_plots',
    defaultValue: '',
  },
  {
    targetField: 'possession_time',
    displayName: 'Possession Time',
    isRequired: false,
    description: 'Property possession time',
    defaultValue: '',
  },
  {
    targetField: 'description',
    displayName: 'Description',
    isRequired: false,
    description: 'Additional description or background notes',
    defaultValue: '',
  },
];
