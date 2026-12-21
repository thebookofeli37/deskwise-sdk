// Offline tests: a fake fetch records each request and returns canned JSON. No network.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Deskwise, DeskwiseError } from "../dist/index.js";

function fake(responses) {
  const calls = [];
  const fetch = async (url, init) => {
    calls.push({ url, init, body: init.body ? JSON.parse(init.body) : undefined });
    const next = responses.shift() ?? { status: 200, json: {} };
    return new Response(JSON.stringify(next.json), { status: next.status ?? 200 });
  };
  return { fetch, calls };
}

test("requires an API key", () => {
  const prev = process.env.DESKWISE_API_KEY;
  delete process.env.DESKWISE_API_KEY;
  assert.throws(() => new Deskwise({ fetch: async () => new Response("{}") }), /DESKWISE_API_KEY/);
  if (prev !== undefined) process.env.DESKWISE_API_KEY = prev;
});

test("contacts.list sends bearer auth and the type filter", async () => {
  const { fetch, calls } = fake([{ json: { contacts: [{ id: "c1" }] } }]);
  const dw = new Deskwise({ apiKey: "dk_live_test", fetch });
  const list = await dw.contacts.list({ type: "customer" });
  assert.equal(list[0].id, "c1");
  assert.equal(calls[0].url, "https://deskwise.co/api/v1/contacts?type=customer");
  assert.equal(calls[0].init.headers.Authorization, "Bearer dk_live_test");
  assert.equal(calls[0].init.method, "GET");
});

test("contacts.create posts JSON and unwraps the contact", async () => {
  const { fetch, calls } = fake([{ status: 201, json: { contact: { id: "c2", email: "jane@example.com" } } }]);
  const dw = new Deskwise({ apiKey: "k", fetch, baseUrl: "http://localhost:3000/" });
  const c = await dw.contacts.create({ first_name: "Jane", email: "jane@example.com" });
  assert.equal(c.id, "c2");
  assert.equal(calls[0].url, "http://localhost:3000/api/v1/contacts");
  assert.deepEqual(calls[0].body, { first_name: "Jane", email: "jane@example.com" });
});

test("appointments.list builds the window query", async () => {
  const { fetch, calls } = fake([{ json: { appointments: [] } }, { json: { appointments: [] } }]);
  const dw = new Deskwise({ apiKey: "k", fetch });
  await dw.appointments.list({ date: "2026-12-22" });
  await dw.appointments.list({ start: "2026-12-22T00:00:00Z", end: "2026-12-29T00:00:00Z" });
  assert.match(calls[0].url, /\/api\/v1\/appointments\?date=2026-12-22$/);
  assert.match(calls[1].url, /start=2026-12-22T00%3A00%3A00Z&end=2026-12-29T00%3A00%3A00Z$/);
  await assert.rejects(dw.appointments.list({ start: "x" }), /both start and end/);
});

test("agentCheck.check and result hit the right routes", async () => {
  const { fetch, calls } = fake([
    { json: { check_id: "abc", decision: "allow", risk: "low", code: "allowed", checks: [], receipt: {} } },
    { json: { verification: "verified", next_step: "none", mismatched: [], code: "verified", receipt: {} } },
  ]);
  const dw = new Deskwise({ apiKey: "k", fetch });
  const d = await dw.agentCheck.check({ agent: { id: "bot-1" }, action: "crm.update" });
  assert.equal(d.decision, "allow");
  const r = await dw.agentCheck.result(d.check_id, { status: "succeeded" });
  assert.equal(r.next_step, "none");
  assert.match(calls[0].url, /\/api\/v1\/agent-actions\/check$/);
  assert.match(calls[1].url, /\/api\/v1\/agent-actions\/abc\/result$/);
});

test("mcp.callTool sends JSON-RPC with the protocol header", async () => {
  const { fetch, calls } = fake([{ json: { jsonrpc: "2.0", id: 1, result: { content: [{ type: "text", text: "ok" }] } } }]);
  const dw = new Deskwise({ apiKey: "k", fetch });
  const out = await dw.mcp.callTool("deskwise_activity_today");
  assert.equal(out.content[0].text, "ok");
  assert.match(calls[0].url, /\/api\/mcp$/);
  assert.equal(calls[0].body.method, "tools/call");
  assert.equal(calls[0].body.params.name, "deskwise_activity_today");
  assert.ok(calls[0].init.headers["MCP-Protocol-Version"]);
});

test("non-2xx responses throw DeskwiseError with the body", async () => {
  const { fetch } = fake([{ status: 403, json: { error: "insufficient_scope", required: "contacts:read" } }]);
  const dw = new Deskwise({ apiKey: "k", fetch });
  await assert.rejects(dw.contacts.list(), (e) => {
    assert.ok(e instanceof DeskwiseError);
    assert.equal(e.status, 403);
    assert.equal(e.body.required, "contacts:read");
    return true;
  });
});

test("402 explains that a paid plan is required", async () => {
  const { fetch } = fake([{ status: 402, json: { error: "plan_required", upgrade_url: "https://deskwise.co/subscribe" } }]);
  const dw = new Deskwise({ apiKey: "k", fetch });
  await assert.rejects(dw.contacts.list(), (e) => {
    assert.ok(e instanceof DeskwiseError);
    assert.equal(e.status, 402);
    assert.match(e.message, /Deskwise plan required — subscribe at https:\/\/deskwise\.co\/subscribe/);
    return true;
  });
});
