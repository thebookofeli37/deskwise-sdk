# deskwise

Python SDK for [Deskwise](https://deskwise.co), the end-to-end business operations platform. Give your agent bookings, no-show follow-ups, invoices and payment links, with a receipt for every action. No dependencies beyond the standard library.

**Requires a paid Deskwise plan (Solo from $99/mo).** Without an active plan, calls fail with HTTP 402 — subscribe at https://deskwise.co/subscribe.

```bash
pip install deskwise
export DESKWISE_API_KEY=dk_live_...   # Settings -> Developers in Deskwise
```

```python
from deskwise import Deskwise

dw = Deskwise()

dw.appointments.list(date="2026-12-22")
dw.contacts.create(first_name="Jane", email="jane@example.com")

# Any Deskwise MCP tool (deskwise_find_slots, deskwise_book_event, deskwise_activity_today, ...)
dw.mcp.call_tool("deskwise_find_slots", {"serviceId": "...", "day": "tomorrow"})

# Agent Check: ask before acting, report after, keep the signed receipts
d = dw.agent_check.check(agent={"id": "billing-bot"}, action="payments.refund", amount_cents=4500)
if d["decision"] == "allow":
    ...  # act
    dw.agent_check.result(d["check_id"], status="succeeded")
```

Errors raise `DeskwiseError` with `.status` and the parsed `.body`.

Docs: [deskwise.co/developers](https://deskwise.co/developers) · [API reference](https://deskwise.co/docs/api) · [Agent Check](https://deskwise.co/docs/agent-check) · [Source](https://github.com/thebookofeli37/deskwise-sdk)

MIT © Vellor Systems LLC
