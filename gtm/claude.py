"""Runs one agent through Claude Code on this computer, and writes down every move it makes."""

import json
import os
import re
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MODELS = {"haiku": "claude-haiku-5-5", "sonnet": "claude-sonnet-5-6", "opus": "claude-opus-5-6"}


class AgentError(Exception):
    def __init__(self, message, usage=None):
        super().__init__(message)
        self.usage = usage or {"usd": 0, "seconds": 0}


def page(file):
    """Splits a page into its header and its text."""
    _, head, body = Path(file).read_text("utf-8").split("---\n", 2)
    header, last = {}, None
    for line in head.splitlines():
        if line.startswith("  - "):
            header.setdefault(last, []).append(line[4:].strip())
        elif ":" in line:
            last, value = line.split(":", 1)
            if value.strip():
                header[last] = value.strip().strip('"')
    return header, body.strip()


def load_agent(name):
    """An agent is one page of instructions, the skills it uses and the few tools it may call."""
    head, body = page(ROOT / "agents" / f"{name}.md")
    skills = [page(ROOT / "skills" / s / "SKILL.md")[1] for s in head.get("skills", [])]
    tools = [t.strip().removeprefix("mcp__plugin_zero-to-revenue_") for t in head.get("tools", "").split(",") if t.strip().startswith("mcp__")]
    return {"name": name, "model": head["model"], "tools": tools, "skills": head.get("skills", []), "instructions": "\n\n".join([body, *skills])}


def run_agent(name, prompt, schema, desk_file=None, budget=1.0, on_move=lambda move: None, timeout=300):
    """Returns (answer, usage). The answer always fits the schema."""
    agent = load_agent(name)
    servers = {}
    for ref in agent["tools"]:  # A connector only shows an agent the tools on its list.
        connector, tool = ref.split("__")
        start = {"command": sys.executable, "args": [str(ROOT / "gtm/connector.py"), connector], "env": {"LAUNCH_DESK": str(desk_file)}}
        servers.setdefault(connector, start)["args"].append(tool)
    args = [
        "claude", "-p", "--output-format", "stream-json", "--verbose", "--model", MODELS[agent["model"]],
        "--system-prompt", agent["instructions"], "--restricted", "--tools", "", "--permission-mode", "dontAsk",
        "--mcp-config", json.dumps({"mcpServers": servers}), "--strict-mcp-config", "--setting-sources", "",
        "--no-session-persistence", "--max-budget-usd", str(budget), "--json-schema", json.dumps(schema),
    ]
    if agent["tools"]:
        args += ["--allowedTools", *(f"mcp__{t}" for t in agent["tools"])]
    began, final, calls, down = time.monotonic(), {}, {}, []

    def move(**what):
        on_move({"t": round(time.monotonic() - began, 1), "agent": name, **what})

    with tempfile.TemporaryDirectory(prefix="launch-") as empty:
        child = subprocess.Popen(args, cwd=empty, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, encoding="utf-8", env={**os.environ, "MCP_TIMEOUT": "20000"})
        clock = threading.Timer(timeout, child.kill)
        clock.start()
        try:
            child.stdin.write(prompt)
            child.stdin.close()
            for line in child.stdout:
                try:
                    message = json.loads(line)
                except ValueError:
                    continue
                if message.get("subtype") == "init":  # Without its records an agent can only guess, so don't let it start.
                    down = [s["name"] for s in message.get("mcp_servers", []) if s["status"] != "connected"]
                    if down:
                        child.kill()
                        break
                if message.get("type") == "result":
                    final = message
                said = message.get("message")
                content = said.get("content") if isinstance(said, dict) else None
                for part in content if isinstance(content, list) else []:
                    if part.get("type") == "tool_use" and part["name"].startswith("mcp__"):
                        calls[part["id"]] = part["name"].split("__", 2)[1:]
                        move(type="call", tool=".".join(calls[part["id"]]), input=part["input"])
                    elif part.get("type") == "tool_result" and part.get("tool_use_id") in calls:
                        said = part.get("content")
                        said = said if isinstance(said, str) else "".join(c.get("text", "") for c in said or [])
                        stop = re.search(r"\[([a-z-]+)\] (.+)", said, re.S) if part.get("is_error") else None
                        tool = ".".join(calls[part["tool_use_id"]])
                        if stop:
                            move(type="stopped", tool=tool, guardrail=stop[1], reason=stop[2].strip()[:300])
                        elif part.get("is_error"):
                            move(type="failed", tool=tool, reason=said[:300])
            child.wait()
        finally:
            clock.cancel()
            if child.poll() is None:
                child.kill()
                child.wait()
            child.stdout.close()
    usage = {"agent": name, "model": agent["model"], "usd": round(final.get("total_cost_usd") or 0, 4), "seconds": round(time.monotonic() - began, 1)}
    if down:
        raise AgentError(f"The {', '.join(down)} connector didn't start", usage)
    if not final.get("structured_output"):
        raise AgentError(str(final.get("result") or final.get("subtype") or "The agent stopped without an answer")[:300], usage)
    return final["structured_output"], usage
