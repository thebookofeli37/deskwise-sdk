/** Wire types for the Deskwise public API (https://deskwise.co/docs/api). Fields are snake_case, as sent by the server. */

export interface Contact {
  id: string;
  org_id: string;
  type: string;
  first_name: string | null;
  last_name: string | null;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  tags: string[] | null;
  custom_fields: Record<string, unknown> | null;
  created_at: string;
}

export interface CreateContactInput {
  first_name?: string;
  last_name?: string;
  email?: string;
  phone?: string;
  address?: string;
  /** Defaults to "customer" on the server. */
  type?: string;
  tags?: string[];
  custom_fields?: Record<string, unknown>;
}

export interface ImportContactsInput {
  /** CSV text with a header row. */
  csv: string;
  /** Preview the mapping without writing anything. */
  dryRun?: boolean;
}

export type ImportContactsResult =
  | { imported: number; updated: number; skipped: number; total: number; truncated: boolean }
  | { preview: unknown[]; total: number; mapped: number; skipped: number; mappedColumns: unknown; truncated: boolean };

export type AppointmentStatus =
  | "scheduled"
  | "confirmed"
  | "in_progress"
  | "completed"
  | "no_show"
  | "rescheduled"
  | "canceled";

export interface Appointment {
  id: string;
  customer_id: string;
  customer: Record<string, unknown> | null;
  service_id: string;
  service: Record<string, unknown> | null;
  status: AppointmentStatus;
  start_at: string | null;
  end_at: string | null;
  price_cents: number;
  deposit_paid_cents: number;
  notes_customer: string | null;
  source: string | null;
  [key: string]: unknown;
}

/** One of: nothing (today), a single `date`, or an explicit `start`/`end` window. */
export interface ListAppointmentsInput {
  /** YYYY-MM-DD */
  date?: string;
  /** ISO-8601; requires `end`. */
  start?: string;
  /** ISO-8601; requires `start`. */
  end?: string;
}

export interface Dataset {
  id: string;
  name: string;
  description: string | null;
  columns: string[] | null;
  rowCount: number;
  createdAt: string;
}

export interface CreateDatasetInput {
  name: string;
  description?: string;
  rows?: Array<Record<string, unknown>>;
  csv?: string;
}

export interface AppendDatasetInput {
  datasetId: string;
  rows?: Array<Record<string, unknown>>;
  csv?: string;
}

// ---------- Agent Check ----------

export interface AgentCheckPolicy {
  allowed_actions?: string[];
  blocked_actions?: string[];
  approval_actions?: string[];
  max_amount_cents?: number;
  approval_over_cents?: number;
  max_checks_per_hour?: number;
}

export interface AgentCheckInput {
  agent: { id: string; credential?: string };
  /** Lowercase action name such as "payments.transfer" or "crm.update". */
  action: string;
  risk?: "low" | "medium" | "high";
  amount_cents?: number;
  currency?: string;
  target?: string;
  input?: unknown;
  expected?: Record<string, unknown>;
  requested_by_user?: boolean;
  sources?: Array<{ name: string; text: string }>;
  policy?: AgentCheckPolicy;
  approval?: { check_id: string; approved_by: string };
}

export type Receipt = Record<string, unknown>;

export interface AgentCheckDecision {
  check_id: string;
  decision: "allow" | "deny" | "needs_approval";
  risk: "low" | "medium" | "high";
  code: string;
  checks: unknown[];
  receipt: Receipt;
}

export interface AgentResultInput {
  status: "succeeded" | "failed" | "unknown";
  expected?: Record<string, unknown>;
  observed?: Record<string, unknown>;
  attempt?: number;
  retryable?: boolean;
  reversible?: boolean;
}

export interface AgentResultOutcome {
  verification: "verified" | "mismatch" | "not_done" | "unconfirmed";
  next_step: "none" | "retry" | "check_before_retry" | "reverse" | "escalate";
  mismatched: string[];
  code: string;
  receipt: Receipt;
}

export interface AgentEventResult {
  receipt: Receipt;
  /** Returned once, on "register". */
  credential?: string;
}

// ---------- MCP ----------

export interface McpTool {
  name: string;
  title?: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
  annotations?: Record<string, unknown>;
}

export interface McpToolResult {
  content: Array<{ type: string; text?: string; [key: string]: unknown }>;
  structuredContent?: unknown;
  isError?: boolean;
}
