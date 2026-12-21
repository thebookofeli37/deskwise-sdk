#!/usr/bin/env node
import { Deskwise, DeskwiseError, VERSION } from "./index.js";

const HELP = `deskwise ${VERSION} — command line for the Deskwise API (https://deskwise.co)

Usage:
  deskwise contacts list [--type customer]
  deskwise contacts create --first-name Jane --email jane@example.com [--phone +15551234567]
  deskwise appointments list [--date YYYY-MM-DD | --start ISO --end ISO]
  deskwise datasets list
  deskwise tools                       List the MCP tools this key can call
  deskwise call <tool> ['{"json":"args"}']   Call an MCP tool, e.g. deskwise call deskwise_activity_today
  deskwise check '<agent-check JSON>'  Ask Agent Check before an agent acts

Auth: set DESKWISE_API_KEY (create one in Settings → Developers).
`;

function flags(args: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a.startsWith("--")) {
      const key = a.slice(2).replace(/-([a-z])/g, (_, c: string) => `_${c}`);
      out[key] = args[i + 1] ?? "";
      i++;
    }
  }
  return out;
}

async function main(argv: string[]): Promise<unknown> {
  const [group, action, ...rest] = argv;
  if (!group || group === "help" || group === "--help" || group === "-h") {
    process.stdout.write(HELP);
    return undefined;
  }
  if (group === "--version" || group === "-v") {
    process.stdout.write(`${VERSION}\n`);
    return undefined;
  }
  const dw = new Deskwise();
  const f = flags(action?.startsWith("--") ? [action, ...rest] : rest);

  switch (group) {
    case "contacts":
      if (action === "list") return dw.contacts.list({ type: f.type });
      if (action === "create") return dw.contacts.create(f);
      break;
    case "appointments":
      if (action === "list") return dw.appointments.list({ date: f.date, start: f.start, end: f.end });
      break;
    case "datasets":
      if (action === "list") return dw.datasets.list();
      break;
    case "tools":
      return (await dw.mcp.listTools()).map((t) => ({ name: t.name, title: t.title }));
    case "call":
      if (!action) break;
      return dw.mcp.callTool(action, rest[0] ? JSON.parse(rest[0]) : {});
    case "check":
      if (!action) break;
      return dw.agentCheck.check(JSON.parse(action));
  }
  throw new Error(`Unknown command: ${argv.join(" ")}\n\n${HELP}`);
}

main(process.argv.slice(2))
  .then((out) => {
    if (out !== undefined) process.stdout.write(`${JSON.stringify(out, null, 2)}\n`);
  })
  .catch((e: unknown) => {
    if (e instanceof DeskwiseError) process.stderr.write(`${e.message}\n${JSON.stringify(e.body, null, 2)}\n`);
    else process.stderr.write(`${e instanceof Error ? e.message : String(e)}\n`);
    process.exit(1);
  });
