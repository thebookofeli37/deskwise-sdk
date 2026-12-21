"""Deskwise API client. Standard library only (urllib), so it installs anywhere."""

from __future__ import annotations

import json
import os
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Callable, Dict, List, Optional, Tuple

__all__ = ["Deskwise", "DeskwiseError", "DEFAULT_BASE_URL", "MCP_PROTOCOL_VERSION", "PLAN_REQUIRED_MESSAGE"]

DEFAULT_BASE_URL = "https://deskwise.co"
MCP_PROTOCOL_VERSION = "2025-06-18"
VERSION = "0.1.1"
# What a 402 means: the key or token is valid, but the business has no active paid plan.
PLAN_REQUIRED_MESSAGE = "Deskwise plan required — subscribe at https://deskwise.co/subscribe"

# (method, url, headers, body bytes or None) -> (status, body text)
Transport = Callable[[str, str, Dict[str, str], Optional[bytes]], Tuple[int, str]]


class DeskwiseError(Exception):
    """Raised for any non-2xx response. `body` holds the parsed JSON error when there is one. 402 means a paid Deskwise plan is required."""

    def __init__(self, status: int, body: Any) -> None:
        code = body.get("error") if isinstance(body, dict) and "error" in body else "http_%d" % status
        super().__init__(PLAN_REQUIRED_MESSAGE if status == 402 else "Deskwise API error %d: %s" % (status, code))
        self.status = status
        self.body = body


def _urllib_transport(method: str, url: str, headers: Dict[str, str], body: Optional[bytes]) -> Tuple[int, str]:
    req = urllib.request.Request(url, data=body, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=60) as res:
            return res.status, res.read().decode("utf-8")
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode("utf-8")


class _Contacts:
    def __init__(self, c: "Deskwise") -> None:
        self._c = c

    def list(self, type: Optional[str] = None) -> List[Dict[str, Any]]:
        """List contacts. Scope: contacts:read."""
        q = "?" + urllib.parse.urlencode({"type": type}) if type else ""
        return self._c.request("GET", "/api/v1/contacts" + q)["contacts"]

    def create(self, **fields: Any) -> Dict[str, Any]:
        """Create a contact: first_name, last_name, email, phone, address, type, tags, custom_fields. Scope: contacts:write."""
        return self._c.request("POST", "/api/v1/contacts", fields)["contact"]

    def import_csv(self, csv: str, dry_run: bool = False) -> Dict[str, Any]:
        """Bulk import from CSV text with a header row, deduped by phone then email. Scope: contacts:write."""
        return self._c.request("POST", "/api/v1/import/contacts", {"csv": csv, "dryRun": dry_run})


class _Appointments:
    def __init__(self, c: "Deskwise") -> None:
        self._c = c

    def list(self, date: Optional[str] = None, start: Optional[str] = None, end: Optional[str] = None) -> List[Dict[str, Any]]:
        """Today by default; or one `date` (YYYY-MM-DD); or an ISO `start`/`end` window. Scope: appointments:read."""
        params: Dict[str, str] = {}
        if start or end:
            if not (start and end):
                raise ValueError("appointments.list: pass both start and end")
            params = {"start": start, "end": end}
        elif date:
            params = {"date": date}
        q = "?" + urllib.parse.urlencode(params) if params else ""
        return self._c.request("GET", "/api/v1/appointments" + q)["appointments"]


class _Datasets:
    def __init__(self, c: "Deskwise") -> None:
        self._c = c

    def list(self) -> List[Dict[str, Any]]:
        return self._c.request("GET", "/api/v1/datasets")["datasets"]

    def create(self, name: str, rows: Optional[List[Dict[str, Any]]] = None, csv: Optional[str] = None, description: Optional[str] = None) -> Dict[str, Any]:
        body: Dict[str, Any] = {"name": name}
        if description is not None:
            body["description"] = description
        if rows is not None:
            body["rows"] = rows
        if csv is not None:
            body["csv"] = csv
        return self._c.request("POST", "/api/v1/datasets", body)

    def append(self, dataset_id: str, rows: Optional[List[Dict[str, Any]]] = None, csv: Optional[str] = None) -> Dict[str, Any]:
        body: Dict[str, Any] = {"datasetId": dataset_id}
        if rows is not None:
            body["rows"] = rows
        if csv is not None:
            body["csv"] = csv
        return self._c.request("PATCH", "/api/v1/datasets", body)


class _AgentCheck:
    """Ask before an agent acts, report what happened after, keep a signed receipt. Docs: https://deskwise.co/docs/agent-check"""

    def __init__(self, c: "Deskwise") -> None:
        self._c = c

    def check(self, **request: Any) -> Dict[str, Any]:
        """Fields: agent, action, risk, amount_cents, currency, target, input, expected, requested_by_user, sources, policy, approval."""
        return self._c.request("POST", "/api/v1/agent-actions/check", request)

    def result(self, check_id: str, **report: Any) -> Dict[str, Any]:
        """Fields: status (succeeded|failed|unknown), expected, observed, attempt, retryable, reversible."""
        return self._c.request("POST", "/api/v1/agent-actions/%s/result" % urllib.parse.quote(check_id, safe=""), report)

    def agent(self, id: str, event: str) -> Dict[str, Any]:
        """event: register | suspend | resume. Register returns a credential once."""
        return self._c.request("POST", "/api/v1/agent-actions/agents", {"id": id, "event": event})


class _Mcp:
    """The Deskwise MCP server (https://deskwise.co/api/mcp) over plain JSON-RPC. Tools are named deskwise_*."""

    def __init__(self, c: "Deskwise") -> None:
        self._c = c
        self._id = 0

    def rpc(self, method: str, params: Optional[Dict[str, Any]] = None) -> Any:
        self._id += 1
        msg: Dict[str, Any] = {"jsonrpc": "2.0", "id": self._id, "method": method}
        if params is not None:
            msg["params"] = params
        res = self._c.request(
            "POST",
            "/api/mcp",
            msg,
            headers={"MCP-Protocol-Version": MCP_PROTOCOL_VERSION, "Accept": "application/json, text/event-stream"},
        )
        if isinstance(res, dict) and res.get("error"):
            raise DeskwiseError(200, {"error": "mcp_error", **res["error"]})
        return res.get("result") if isinstance(res, dict) else res

    def list_tools(self) -> List[Dict[str, Any]]:
        return self.rpc("tools/list")["tools"]

    def call_tool(self, name: str, arguments: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        return self.rpc("tools/call", {"name": name, "arguments": arguments or {}})


class Deskwise:
    """Client for Deskwise, the end-to-end business operations platform.

    >>> dw = Deskwise()  # reads DESKWISE_API_KEY
    >>> dw.appointments.list(date="2026-12-22")
    """

    def __init__(self, api_key: Optional[str] = None, base_url: Optional[str] = None, transport: Optional[Transport] = None) -> None:
        key = api_key or os.environ.get("DESKWISE_API_KEY")
        if not key:
            raise ValueError("Deskwise: pass api_key or set DESKWISE_API_KEY. Create a key in Settings -> Developers at https://deskwise.co.")
        self._api_key = key
        self.base_url = (base_url or os.environ.get("DESKWISE_BASE_URL") or DEFAULT_BASE_URL).rstrip("/")
        self._transport = transport or _urllib_transport
        self.contacts = _Contacts(self)
        self.appointments = _Appointments(self)
        self.datasets = _Datasets(self)
        self.agent_check = _AgentCheck(self)
        self.mcp = _Mcp(self)

    def request(self, method: str, path: str, body: Any = None, headers: Optional[Dict[str, str]] = None) -> Any:
        h = {
            "Authorization": "Bearer " + self._api_key,
            "Accept": "application/json",
            "User-Agent": "deskwise-sdk-python/" + VERSION,
        }
        data = None
        if body is not None:
            h["Content-Type"] = "application/json"
            data = json.dumps(body).encode("utf-8")
        if headers:
            h.update(headers)
        status, text = self._transport(method, self.base_url + path, h, data)
        try:
            parsed: Any = json.loads(text) if text else None
        except ValueError:
            parsed = text
        if status < 200 or status >= 300:
            raise DeskwiseError(status, parsed)
        return parsed
