# Option A: sign in with OAuth (Claude Code opens a browser the first time)
claude mcp add --transport http deskwise https://deskwise.co/api/mcp

# Option B: a workspace API key (server-side agents, CI)
claude mcp add --transport http deskwise https://deskwise.co/api/mcp \
  --header "Authorization: Bearer $DESKWISE_API_KEY"
