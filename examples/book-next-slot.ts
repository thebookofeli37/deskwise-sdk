// Find the next open time for a service and book it over MCP.
// Run: DESKWISE_API_KEY=dk_live_... npx tsx examples/book-next-slot.ts <serviceId> <contactId>
import { Deskwise } from "@deskwise/sdk";

const [serviceId, contactId] = process.argv.slice(2);
const dw = new Deskwise();

const slots = await dw.mcp.callTool("deskwise_find_slots", { serviceId, day: "tomorrow" });
console.log(slots.content.map((c) => c.text).join("\n"));

// Pick a slot from the answer above, then:
// await dw.mcp.callTool("deskwise_book_event", { serviceId, contactId, startsAt: "2026-12-22T15:00:00Z" });
void contactId;
