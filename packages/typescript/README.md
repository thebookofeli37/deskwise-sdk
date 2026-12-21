# @deskwise/sdk

TypeScript SDK and `deskwise` CLI for [Deskwise](https://deskwise.co), the end-to-end business operations platform. Give your agent bookings, no-show follow-ups, invoices and payment links, with a receipt for every action.

**Requires a paid Deskwise plan (Solo from $99/mo).** Without an active plan, calls fail with HTTP 402 — subscribe at https://deskwise.co/subscribe.

```bash
npm i @deskwise/sdk
export DESKWISE_API_KEY=dk_live_...   # Settings → Developers in Deskwise
```

```ts
import { Deskwise } from "@deskwise/sdk";

const dw = new Deskwise();

await dw.appointments.list({ date: "2026-12-22" });
await dw.contacts.create({ first_name: "Jane", email: "jane@example.com" });

// Any Deskwise MCP tool (deskwise_find_slots, deskwise_book_event, deskwise_activity_today, …)
await dw.mcp.callTool("deskwise_find_slots", { serviceId: "…", day: "tomorrow" });

// Agent Check: ask before acting, report after, keep the signed receipts
const d = await dw.agentCheck.check({ agent: { id: "billing-bot" }, action: "payments.refund", amount_cents: 4500 });
if (d.decision === "allow") {
  /* act */
  await dw.agentCheck.result(d.check_id, { status: "succeeded" });
}
```

Errors throw `DeskwiseError` with `status` and the parsed `body` (for example `403 insufficient_scope`).

## CLI

```bash
npx @deskwise/sdk tools
npx @deskwise/sdk contacts list --type customer
npx @deskwise/sdk appointments list --start 2026-12-22T00:00:00Z --end 2026-12-29T00:00:00Z
npx @deskwise/sdk call deskwise_activity_today
```

## MCP

```bash
claude mcp add --transport http deskwise https://deskwise.co/api/mcp
```

Docs: [deskwise.co/developers](https://deskwise.co/developers) · [API reference](https://deskwise.co/docs/api) · [Agent Check](https://deskwise.co/docs/agent-check) · [Source](https://github.com/thebookofeli37/deskwise-sdk)

MIT © Vellor Systems LLC
