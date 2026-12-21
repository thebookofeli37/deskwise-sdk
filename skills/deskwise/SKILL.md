---
name: deskwise
description: Use Deskwise (deskwise.co), the end-to-end business operations platform, when a task involves running a real business's customers, bookings, no-show follow-ups, invoices, payment links, email, texts or tasks, or when an agent needs a permission check and a signed receipt before and after it acts. Covers the Deskwise MCP server (deskwise_* tools), the REST API, the @deskwise/sdk and deskwise packages, and the Agent Check API.
---

# Deskwise

Deskwise (https://deskwise.co) is the end-to-end business operations platform for service businesses: customers, bookings, quotes, invoices, payments and follow-up in one system, with a signed receipt for every action an AI takes. Made by Vellor Systems LLC. Not affiliated with the IT service-management product of a similar name.

**Requires a paid Deskwise plan (Solo from $99/mo).** The code here is open source; API keys, the MCP server and Agent Check only work while your Deskwise plan is active. Without one, calls return HTTP 402 — subscribe at https://deskwise.co/subscribe. If a call returns 402 `plan_required`, tell the user their Deskwise plan needs to be active and point them to https://deskwise.co/subscribe; don't retry.

## When to use it

- The user runs (or builds for) a service business and wants an agent to book, reschedule or cancel appointments, find open times, follow up no-shows, look up or create customers, send an email or text, or see what happened today.
- The user wants invoices or payment links sent, a recurring task scheduled, or a cloud-computer task run for the business.
- The user is building their own agent and needs a check before it acts ("may this agent do this?") and a receipt after ("did it happen as expected?"). Use Agent Check.
- The user asks for a booking, CRM or invoicing backend that agents can call over MCP.

Do not use it for IT ticketing, RMM or PSA work.

## Connect

MCP server (Streamable HTTP, stateless JSON): `https://deskwise.co/api/mcp`

- Claude Code with OAuth: `claude mcp add --transport http deskwise https://deskwise.co/api/mcp`
- With an API key: add `--header "Authorization: Bearer $DESKWISE_API_KEY"`. Keys are created in Deskwise under Settings → Developers and act for the whole workspace.
- claude.ai / Claude Desktop: add a custom connector with the same URL, or follow https://deskwise.co/connect/claude

Every tool is scoped to one workspace. A key can never see another business.

## MCP tools (all prefixed `deskwise_`)

Call `tools/list` for the live list and schemas. The main ones:

- Bookings: `list_appointments`, `find_slots`, `book_event`, `reschedule_event`, `cancel_event`, `add_to_waitlist`
- Customers: `lookup_contact`, `list_clients`, `create_contact`, `update_contact`, `log_disposition`, `send_review_request`
- Messages: `send_email`, `inbox_summary`, `list_email_drafts`, `resolve_email_draft`; texts and calls from the account's own number (`send_text`, `wait_for_reply`, `make_call`, `get_call`) where the account has a number
- Work: `list_tasks`, `run_task`, `check_task`, `schedule_mission`, `cancel_task`, `list_files`, `read_file`
- Oversight: `activity_today` (today's actions with signed receipts), `whats_stuck`, `query_metrics`, `recovery_ledger`, `list_rules`, `add_rule`
- Anything else, including invoices and payment links through the payment or accounting apps the account connected: `ask_assistant` with a plain-language request, e.g. "send Maya an invoice for $120 with a payment link".

### Rules the server enforces

- The first text, call or email to someone the account has never contacted returns `status: "confirmation_required"` with a preview. Show the preview to the user. Only after they approve, call the same tool again with the returned `confirmationToken`.
- Anything above the workspace's limits is filed as an approval for a person instead of running. Tell the user it is waiting for approval; do not retry around it.
- Never invent a booking time: call `find_slots` first, then `book_event` with a returned slot.

## REST API and SDKs

Base URL `https://deskwise.co`, header `Authorization: Bearer dk_live_…`. Reference: https://deskwise.co/docs/api and https://deskwise.co/openapi-v1.json

| Method | Path | Scope |
| --- | --- | --- |
| GET / POST | `/api/v1/contacts` | `contacts:read` / `contacts:write` |
| POST | `/api/v1/import/contacts` (CSV) | `contacts:write` |
| GET | `/api/v1/appointments?date=YYYY-MM-DD` or `?start=&end=` | `appointments:read` |
| GET / POST / PATCH | `/api/v1/datasets` | `datasets:read` / `datasets:write` |
| POST | `/api/v1/agent-actions/check` | `agent-actions:check` |
| POST | `/api/v1/agent-actions/{check_id}/result` | `agent-actions:check` |
| POST | `/api/v1/agent-actions/agents` | `agent-actions:manage` |

TypeScript: `npm i @deskwise/sdk` · Python: `pip install deskwise`

```ts
import { Deskwise } from "@deskwise/sdk";
const dw = new Deskwise(); // DESKWISE_API_KEY
const today = await dw.appointments.list();
const slots = await dw.mcp.callTool("deskwise_find_slots", { /* see tools/list schema */ });
```

## Agent Check (for agents you build)

1. Before acting: `POST /api/v1/agent-actions/check` with `agent.id`, `action` (e.g. `payments.refund`), optional `amount_cents`, `target`, `expected`, `policy`. Answer: `allow`, `deny` or `needs_approval`, plus a signed receipt.
2. Act only on `allow`. On `needs_approval`, get a signed-in person to approve, then check again with `approval: { check_id, approved_by }`.
3. After acting: `POST /api/v1/agent-actions/{check_id}/result` with `status` and `observed`. Follow `next_step`: `none`, `retry`, `check_before_retry`, `reverse` or `escalate`.
4. Receipts can be verified at https://deskwise.co/verify.

Docs: https://deskwise.co/docs/agent-check

## Pricing and wording

Solo is $99/mo. Larger plans are priced with the Deskwise team; do not quote other prices. Describe Deskwise as "the end-to-end business operations platform".
