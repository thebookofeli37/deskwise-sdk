import type {
  AgentCheckDecision,
  AgentCheckInput,
  AgentEventResult,
  AgentResultInput,
  AgentResultOutcome,
  AppendDatasetInput,
  Appointment,
  Contact,
  CreateContactInput,
  CreateDatasetInput,
  Dataset,
  ImportContactsInput,
  ImportContactsResult,
  ListAppointmentsInput,
  McpTool,
  McpToolResult,
} from "./types.js";

export * from "./types.js";

export const DEFAULT_BASE_URL = "https://deskwise.co";
export const MCP_PROTOCOL_VERSION = "2025-06-18";
export const VERSION = "0.1.1";
/** What a 402 means: the key or token is valid, but the business has no active paid plan. */
export const PLAN_REQUIRED_MESSAGE = "Deskwise plan required — subscribe at https://deskwise.co/subscribe";

export interface DeskwiseOptions {
  /** A workspace API key (dk_live_…). Defaults to process.env.DESKWISE_API_KEY. */
  apiKey?: string;
  /** Defaults to https://deskwise.co (or DESKWISE_BASE_URL). */
  baseUrl?: string;
  /** Custom fetch (tests, proxies). Defaults to the global fetch. */
  fetch?: typeof fetch;
}

/** Thrown for any non-2xx response. `body` is the parsed JSON error when there is one. 402 means a paid Deskwise plan is required. */
export class DeskwiseError extends Error {
  readonly status: number;
  readonly body: unknown;
  constructor(status: number, body: unknown) {
    const code = body && typeof body === "object" && "error" in body ? String((body as { error: unknown }).error) : `http_${status}`;
    super(status === 402 ? PLAN_REQUIRED_MESSAGE : `Deskwise API error ${status}: ${code}`);
    this.name = "DeskwiseError";
    this.status = status;
    this.body = body;
  }
}

function env(name: string): string | undefined {
  const p = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  return p?.env?.[name];
}

export class Deskwise {
  readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly fetchImpl: typeof fetch;
  private rpcId = 0;

  constructor(options: DeskwiseOptions = {}) {
    const apiKey = options.apiKey ?? env("DESKWISE_API_KEY");
    if (!apiKey) throw new Error("Deskwise: pass { apiKey } or set DESKWISE_API_KEY. Create a key in Settings → Developers at https://deskwise.co.");
    this.apiKey = apiKey;
    this.baseUrl = (options.baseUrl ?? env("DESKWISE_BASE_URL") ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    const f = options.fetch ?? globalThis.fetch;
    if (!f) throw new Error("Deskwise: no fetch available. Use Node 18+ or pass { fetch }.");
    this.fetchImpl = f;
  }

  /** Low-level request. Returns parsed JSON; throws DeskwiseError on non-2xx. */
  async request<T>(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<T> {
    const res = await this.fetchImpl(`${this.baseUrl}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        Accept: "application/json",
        "User-Agent": `deskwise-sdk-js/${VERSION}`,
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    let parsed: unknown = undefined;
    if (text) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = text;
      }
    }
    if (!res.ok) throw new DeskwiseError(res.status, parsed);
    return parsed as T;
  }

  /** Customers and other contacts. Scopes: contacts:read / contacts:write. */
  readonly contacts = {
    list: async (opts: { type?: string } = {}): Promise<Contact[]> => {
      const q = opts.type ? `?type=${encodeURIComponent(opts.type)}` : "";
      return (await this.request<{ contacts: Contact[] }>("GET", `/api/v1/contacts${q}`)).contacts;
    },
    create: async (input: CreateContactInput): Promise<Contact> =>
      (await this.request<{ contact: Contact }>("POST", "/api/v1/contacts", input)).contact,
    /** Bulk import from CSV, deduped by phone then email. Use dryRun to preview. */
    importCsv: (input: ImportContactsInput): Promise<ImportContactsResult> =>
      this.request<ImportContactsResult>("POST", "/api/v1/import/contacts", input),
  };

  /** Bookings on the workspace calendar. Scope: appointments:read. */
  readonly appointments = {
    list: async (opts: ListAppointmentsInput = {}): Promise<Appointment[]> => {
      const params = new URLSearchParams();
      if (opts.start || opts.end) {
        if (!opts.start || !opts.end) throw new Error("appointments.list: pass both start and end");
        params.set("start", opts.start);
        params.set("end", opts.end);
      } else if (opts.date) {
        params.set("date", opts.date);
      }
      const q = params.toString();
      const res = await this.request<{ appointments: Appointment[] }>("GET", `/api/v1/appointments${q ? `?${q}` : ""}`);
      return res.appointments;
    },
  };

  /** Push your own tables into the workspace. Scopes: datasets:read / datasets:write. */
  readonly datasets = {
    list: async (): Promise<Dataset[]> => (await this.request<{ datasets: Dataset[] }>("GET", "/api/v1/datasets")).datasets,
    create: (input: CreateDatasetInput): Promise<{ id: string; name: string; rows: number; columns: string[] }> =>
      this.request("POST", "/api/v1/datasets", input),
    append: (input: AppendDatasetInput): Promise<{ id: string; appended: number }> => this.request("PATCH", "/api/v1/datasets", input),
  };

  /**
   * Agent Check: ask before an agent acts, report what happened after, and keep a signed receipt for both.
   * Scopes: agent-actions:check / agent-actions:manage. Docs: https://deskwise.co/docs/agent-check
   */
  readonly agentCheck = {
    check: (input: AgentCheckInput): Promise<AgentCheckDecision> => this.request("POST", "/api/v1/agent-actions/check", input),
    result: (checkId: string, input: AgentResultInput): Promise<AgentResultOutcome> =>
      this.request("POST", `/api/v1/agent-actions/${encodeURIComponent(checkId)}/result`, input),
    agent: (id: string, event: "register" | "suspend" | "resume"): Promise<AgentEventResult> =>
      this.request("POST", "/api/v1/agent-actions/agents", { id, event }),
  };

  /**
   * The Deskwise MCP server (https://deskwise.co/api/mcp) over plain JSON-RPC.
   * Tool names start with "deskwise_", e.g. deskwise_find_slots, deskwise_book_event, deskwise_activity_today.
   */
  readonly mcp = {
    rpc: async <T>(method: string, params?: Record<string, unknown>): Promise<T> => {
      const res = await this.request<{ result?: T; error?: { code: number; message: string } }>(
        "POST",
        "/api/mcp",
        { jsonrpc: "2.0", id: ++this.rpcId, method, ...(params ? { params } : {}) },
        { "MCP-Protocol-Version": MCP_PROTOCOL_VERSION, Accept: "application/json, text/event-stream" },
      );
      if (res.error) throw new DeskwiseError(200, { error: "mcp_error", code: res.error.code, message: res.error.message });
      return res.result as T;
    },
    listTools: async (): Promise<McpTool[]> => (await this.mcp.rpc<{ tools: McpTool[] }>("tools/list")).tools,
    callTool: (name: string, args: Record<string, unknown> = {}): Promise<McpToolResult> =>
      this.mcp.rpc<McpToolResult>("tools/call", { name, arguments: args }),
  };
}

export default Deskwise;
