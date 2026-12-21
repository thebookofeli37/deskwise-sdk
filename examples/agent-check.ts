// Ask before an agent acts, report after, keep both receipts.
// Run: DESKWISE_API_KEY=dk_live_... npx tsx examples/agent-check.ts
import { Deskwise } from "@deskwise/sdk";

const dw = new Deskwise();

const decision = await dw.agentCheck.check({
  agent: { id: "billing-bot" },
  action: "payments.refund",
  amount_cents: 4500,
  currency: "usd",
  target: "invoice-1042",
  expected: { status: "refunded", amount: 4500 },
  policy: { allowed_actions: ["payments.*"], approval_over_cents: 10000 },
});

if (decision.decision !== "allow") {
  console.log("Not running:", decision.decision, decision.code);
  process.exit(0);
}

// ... do the refund in your own system, then report what you observed:
const outcome = await dw.agentCheck.result(decision.check_id, {
  status: "succeeded",
  expected: { status: "refunded", amount: 4500 },
  observed: { status: "refunded", amount: 4500 },
});
console.log(outcome.verification, "→ next step:", outcome.next_step);
