"""Offline tests: a fake transport records requests and returns canned JSON. No network."""

import json
import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "src"))

from deskwise import Deskwise, DeskwiseError  # noqa: E402


class Fake:
    def __init__(self, *responses):
        self.responses = list(responses)
        self.calls = []

    def __call__(self, method, url, headers, body):
        self.calls.append({"method": method, "url": url, "headers": headers, "body": json.loads(body) if body else None})
        status, payload = self.responses.pop(0) if self.responses else (200, {})
        return status, json.dumps(payload)


class ClientTests(unittest.TestCase):
    def test_requires_key(self):
        old = os.environ.pop("DESKWISE_API_KEY", None)
        try:
            with self.assertRaises(ValueError):
                Deskwise(transport=Fake())
        finally:
            if old is not None:
                os.environ["DESKWISE_API_KEY"] = old

    def test_contacts_list_auth_and_filter(self):
        t = Fake((200, {"contacts": [{"id": "c1"}]}))
        dw = Deskwise(api_key="dk_live_test", transport=t)
        self.assertEqual(dw.contacts.list(type="customer")[0]["id"], "c1")
        self.assertEqual(t.calls[0]["url"], "https://deskwise.co/api/v1/contacts?type=customer")
        self.assertEqual(t.calls[0]["headers"]["Authorization"], "Bearer dk_live_test")

    def test_contacts_create(self):
        t = Fake((201, {"contact": {"id": "c2"}}))
        dw = Deskwise(api_key="k", base_url="http://localhost:3000/", transport=t)
        self.assertEqual(dw.contacts.create(first_name="Jane", email="jane@example.com")["id"], "c2")
        self.assertEqual(t.calls[0]["url"], "http://localhost:3000/api/v1/contacts")
        self.assertEqual(t.calls[0]["body"], {"first_name": "Jane", "email": "jane@example.com"})

    def test_appointments_window(self):
        t = Fake((200, {"appointments": []}), (200, {"appointments": []}))
        dw = Deskwise(api_key="k", transport=t)
        dw.appointments.list(date="2026-12-22")
        dw.appointments.list(start="2026-12-22T00:00:00Z", end="2026-12-29T00:00:00Z")
        self.assertTrue(t.calls[0]["url"].endswith("/api/v1/appointments?date=2026-12-22"))
        self.assertIn("start=2026-12-22T00%3A00%3A00Z", t.calls[1]["url"])
        with self.assertRaises(ValueError):
            dw.appointments.list(start="x")

    def test_agent_check_routes(self):
        t = Fake(
            (200, {"check_id": "abc", "decision": "allow", "receipt": {}}),
            (200, {"verification": "verified", "next_step": "none", "receipt": {}}),
        )
        dw = Deskwise(api_key="k", transport=t)
        d = dw.agent_check.check(agent={"id": "bot-1"}, action="crm.update")
        r = dw.agent_check.result(d["check_id"], status="succeeded")
        self.assertEqual(r["next_step"], "none")
        self.assertTrue(t.calls[0]["url"].endswith("/api/v1/agent-actions/check"))
        self.assertTrue(t.calls[1]["url"].endswith("/api/v1/agent-actions/abc/result"))

    def test_mcp_call_tool(self):
        t = Fake((200, {"jsonrpc": "2.0", "id": 1, "result": {"content": [{"type": "text", "text": "ok"}]}}))
        dw = Deskwise(api_key="k", transport=t)
        out = dw.mcp.call_tool("deskwise_activity_today")
        self.assertEqual(out["content"][0]["text"], "ok")
        self.assertEqual(t.calls[0]["body"]["method"], "tools/call")
        self.assertIn("MCP-Protocol-Version", t.calls[0]["headers"])

    def test_error(self):
        t = Fake((403, {"error": "insufficient_scope", "required": "contacts:read"}))
        dw = Deskwise(api_key="k", transport=t)
        with self.assertRaises(DeskwiseError) as ctx:
            dw.contacts.list()
        self.assertEqual(ctx.exception.status, 403)
        self.assertEqual(ctx.exception.body["required"], "contacts:read")

    def test_plan_required(self):
        t = Fake((402, {"error": "plan_required", "upgrade_url": "https://deskwise.co/subscribe"}))
        dw = Deskwise(api_key="k", transport=t)
        with self.assertRaises(DeskwiseError) as ctx:
            dw.contacts.list()
        self.assertEqual(ctx.exception.status, 402)
        self.assertIn("Deskwise plan required", str(ctx.exception))
        self.assertIn("https://deskwise.co/subscribe", str(ctx.exception))


if __name__ == "__main__":
    unittest.main()
