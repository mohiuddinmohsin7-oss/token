import React, { useState } from "react";
import { KeyRound, ShieldCheck } from "lucide-react";
import { API_BASE_URL } from "../api";
import CodeBlock from "./CodeBlock";

export default function ConnectTools({ lastCreatedRawKey, keys }) {
  const [customKey, setCustomKey] = useState(lastCreatedRawKey || "");
  const effectiveKey = customKey.trim() || "tok_eng_YOUR_VIRTUAL_KEY";
  const proxyBase = `${API_BASE_URL}/v1`;

  const pythonSdkCode = `from openai import OpenAI

client = OpenAI(
    base_url="${proxyBase}",
    api_key="${effectiveKey}",
)

response = client.chat.completions.create(
    model="openai/gpt-oss-120b",  # Auto-downgrades to 20B when Hindsight approves
    messages=[
        {"role": "system", "content": "You are a concise senior engineer."},
        {"role": "user", "content": "Write pytest unit tests for our JWT auth helper."},
    ],
    max_tokens=512,
)

print(response.choices[0].message.content)`;

  const cursorConfigCode = `// Cursor Settings -> Models -> OpenAI API Key & Override Base URL
{
  "openai.apiKey": "${effectiveKey}",
  "openai.baseUrl": "${proxyBase}",
  "models": [
    "openai/gpt-oss-120b",
    "openai/gpt-oss-20b"
  ]
}

# Steps in Cursor IDE:
# 1. Open Cursor Settings (Ctrl + Shift + J) -> Models
# 2. Paste your virtual key (${effectiveKey}) under "OpenAI API Key"
# 3. Enable "Override OpenAI Base URL" and enter: ${proxyBase}
# 4. Add custom model "openai/gpt-oss-120b" — proxy handles pre-flight routing & caps`;

  const claudeCodeSnippet = `# Route Claude Code / OpenAI-compatible CLI agents through Token Intelligence Proxy
export OPENAI_BASE_URL="${proxyBase}"
export OPENAI_API_KEY="${effectiveKey}"

# Verify live proxy routing + X-Payload-SHA256 header via curl:
curl -i -X POST "${proxyBase}/chat/completions" \\
  -H "Authorization: Bearer ${effectiveKey}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "openai/gpt-oss-120b",
    "messages": [
      {"role": "user", "content": "Refactor our SQLite connection helper with contextmanager."}
    ],
    "max_tokens": 512
  }'`;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold text-[#0f172a]">
            Connect IDE &amp; SDK Tools
          </h1>
          <p className="mt-0.5 text-xs text-[#475569]">
            Point any OpenAI-compatible SDK, Cursor, or CLI coding agent to your
            organization&apos;s pre-flight proxy endpoint with zero code changes.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-[8px] border border-[#10b981]/30 bg-[#ecfdf5] px-3 py-1.5 font-mono text-xs text-[#059669]">
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>{proxyBase}</span>
        </div>
      </div>

      {/* Interactive Key Placeholder Strip */}
      <div className="rounded-[8px] border border-[#e2e8f0] bg-[#ffffff] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-medium text-[#0f172a]">
            <KeyRound className="h-4 w-4 text-[#475569]" />
            <span>Inject Virtual Key into Snippets</span>
          </div>
          <span className="font-mono text-[11px] text-[#94a3b8]">
            {(keys || []).filter((k) => k.is_active).length} active key(s) in org
          </span>
        </div>
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={customKey}
            onChange={(e) => setCustomKey(e.target.value)}
            placeholder="Paste a tok_eng_... key to pre-fill copyable commands below"
            className="flex-1 rounded-[8px] border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 font-mono text-xs text-[#0f172a] placeholder-[#94a3b8] outline-none focus:border-[#0f172a] focus:bg-[#ffffff]"
          />
          {customKey && (
            <button
              type="button"
              onClick={() => setCustomKey("")}
              className="rounded-[8px] border border-[#e2e8f0] bg-[#ffffff] px-3 py-2 text-xs font-medium text-[#475569] hover:bg-[#f8fafc] hover:text-[#0f172a]"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Code Blocks */}
      <div className="space-y-4">
        <CodeBlock
          title="OpenAI Python SDK"
          subtitle="Drop-in base_url override with automatic Hindsight routing"
          language="python"
          code={pythonSdkCode}
        />

        <CodeBlock
          title="Cursor IDE"
          subtitle="Enforce per-engineer monthly caps directly inside Cursor"
          language="json"
          code={cursorConfigCode}
        />

        <CodeBlock
          title="Claude Code & CLI Agents"
          subtitle="Environment variables & curl verification for /v1/chat/completions"
          language="bash"
          code={claudeCodeSnippet}
        />
      </div>
    </div>
  );
}
