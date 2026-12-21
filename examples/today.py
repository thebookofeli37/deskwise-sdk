"""Print today's bookings and what Deskwise did today (with receipts).

Run: DESKWISE_API_KEY=dk_live_... python examples/today.py
"""
from deskwise import Deskwise

dw = Deskwise()

for a in dw.appointments.list():
    name = (a.get("customer") or {}).get("first_name") or "customer"
    print(a["start_at"], a["status"], name)

activity = dw.mcp.call_tool("deskwise_activity_today")
for part in activity["content"]:
    print(part.get("text", ""))
