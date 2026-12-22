# Deskwise SDK

[![Deskwise MCP connector](https://glama.ai/mcp/connectors/co.deskwise/mcp/badges/score.svg)](https://glama.ai/mcp/connectors/co.deskwise/mcp)

Official SDKs, CLI, MCP config and Claude Code plugin for **[Deskwise](https://deskwise.co)**, the end-to-end business operations platform.

Give your agent bookings, no-show follow-ups, invoices and payment links, with a receipt for every action.

**Requires a paid Deskwise plan (Solo from $99/mo).** The code here is open source; API keys, the MCP server and Agent Check only work while your Deskwise plan is active. Without one, calls return HTTP 402 — subscribe at https://deskwise.co/subscribe.

| What | Where | Install |
| --- | --- | --- |
| MCP server | `https://deskwise.co/api/mcp` | `claude mcp add --transport http deskwise https://deskwise.co/api/mcp` |
| TypeScript SDK + `deskwise` CLI | [`packages/typescript`](packages/typescript) | `npm i @deskwise/sdk` (coming soon) |
| Python SDK | [`packages/python`](packages/python) | `pip install deskwise` (coming soon) |
| Claude Code plugin + skill | [`.claude-plugin`](.claude-plugin), [`skills/deskwise`](skills/deskwise/SKILL.md) | `/plugin marketplace add thebookofeli37/deskwise-sdk` then `/plugin install deskwise@deskwise` |
| MCP config snippets | [`mcp/`](mcp) | |

Until the packages are on npm and PyPI, install from this repo: `pip install "git+https://github.com/thebookofeli37/deskwise-sdk#subdirectory=packages/python"`, or for TypeScript clone it and run `npm install && npm run build` in `packages/typescript`.

## What an agent can do with Deskwise

- **Bookings**: find open times, book, reschedule, cancel, manage the waitlist (`deskwise_find_slots`, `deskwise_book_event`, …).
- **No-show follow-ups and customers**: look up and create customers, log outcomes, send email and texts from the business's own number, ask for reviews.
- **Invoices and payment links**: through `deskwise_ask_assistant`, using the payment and accounting apps the business connected.
- **Receipts**: `deskwise_activity_today` lists every action with a signed receipt, verifiable at [deskwise.co/verify](https://deskwise.co/verify).
- **Agent Check** for agents you build: ask before acting (`allow` / `deny` / `needs_approval`), report after, get a signed receipt for both.

First contact with a new person always comes back as `confirmation_required` with a preview, and anything above the workspace's limits waits for a person's approval.

## Try it on Glama

Deskwise is listed as an MCP connector on [Glama](https://glama.ai/mcp/connectors/co.deskwise/mcp). There you can browse the server's tools, check its quality score and test it online with the [MCP Inspector](https://glama.ai/mcp/inspector) before connecting it to your own agent.

## Quickstart

Create an API key in Deskwise under **Settings → Developers**, then:

```bash
export DESKWISE_API_KEY=dk_live_...
```

TypeScript:

```ts
import { Deskwise } from "@deskwise/sdk";

const dw = new Deskwise();
const today = await dw.appointments.list();
const customer = await dw.contacts.create({ first_name: "Jane", email: "jane@example.com" });
const tools = await dw.mcp.listTools();
const slots = await dw.mcp.callTool("deskwise_find_slots", { serviceId: "…", day: "tomorrow" });
```

Python:

```python
from deskwise import Deskwise

dw = Deskwise()
today = dw.appointments.list()
customer = dw.contacts.create(first_name="Jane", email="jane@example.com")
decision = dw.agent_check.check(agent={"id": "billing-bot"}, action="payments.refund", amount_cents=4500)
```

CLI:

```bash
npx @deskwise/sdk tools
npx @deskwise/sdk appointments list --date 2026-12-22
npx @deskwise/sdk call deskwise_activity_today
```

More in [`examples/`](examples).

## API surface

| SDK | HTTP | Scope |
| --- | --- | --- |
| `contacts.list` / `contacts.create` | `GET` / `POST /api/v1/contacts` | `contacts:read` / `contacts:write` |
| `contacts.importCsv` / `import_csv` | `POST /api/v1/import/contacts` | `contacts:write` |
| `appointments.list` | `GET /api/v1/appointments` | `appointments:read` |
| `datasets.list` / `create` / `append` | `GET` / `POST` / `PATCH /api/v1/datasets` | `datasets:read` / `datasets:write` |
| `agentCheck.check` / `agent_check.check` | `POST /api/v1/agent-actions/check` | `agent-actions:check` |
| `agentCheck.result` | `POST /api/v1/agent-actions/{check_id}/result` | `agent-actions:check` |
| `agentCheck.agent` | `POST /api/v1/agent-actions/agents` | `agent-actions:manage` |
| `mcp.listTools` / `mcp.callTool` | `POST /api/mcp` (JSON-RPC) | key or OAuth |

Reference: [deskwise.co/docs/api](https://deskwise.co/docs/api) · [OpenAPI](https://deskwise.co/openapi-v1.json) · [Agents quickstart](https://deskwise.co/docs/agents) · [Agent Check](https://deskwise.co/docs/agent-check) · [llms.txt](https://deskwise.co/llms.txt)

## Pricing

Solo is $99/mo. Larger plans are priced with the Deskwise team: [deskwise.co/pricing](https://deskwise.co/pricing).

## Development

```bash
cd packages/typescript && npm install && npm test     # build + offline tests
cd packages/python && python -m unittest discover -s tests
```

Tests never touch the network.

## License

MIT © Vellor Systems LLC. Deskwise at deskwise.co is not affiliated with the IT service-management product of a similar name.
