import React from "react";
import { ChevronRight, Loader2, RefreshCw, Settings2 } from "lucide-react";
import { API_BASE_URL } from "../api";

const SECTION_LABELS = {
  chat: "Pre-Flight Routing Proxy",
  keys: "Engineer Virtual Keys",
  memory: "Hindsight Memory Bank",
  analytics: "Cost & Savings Analytics",
  connect: "IDE & SDK Proxy Setup",
};

export default function TopHeader({
  orgSettings,
  session,
  activeTab,
  onTriggerReflect,
  reflecting,
  onOpenSettings,
}) {
  const isLead = session?.role === "lead";

  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-[#e2e8f0] bg-[#ffffff] px-6">
      {/* Left: Breadcrumb */}
      <div className="flex min-w-0 items-center gap-1.5 text-sm">
        <span className="truncate font-medium text-[#475569]">
          {orgSettings?.name || "Acme Dev Team"}
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-[#94a3b8]" />
        <span className="truncate font-semibold text-[#0f172a]">
          {SECTION_LABELS[activeTab] || "Pre-Flight Routing Proxy"}
        </span>
      </div>

      {/* Right: Status Pill, User Badge, Settings, Trigger Reflect */}
      <div className="flex items-center gap-3">
        <div className="hidden items-center gap-2 rounded-[8px] border border-[#10b981]/30 bg-[#ecfdf5] px-2.5 py-1 text-xs font-medium text-[#059669] lg:flex">
          <span className="h-2 w-2 rounded-full bg-[#059669]" />
          <span>Active Proxy</span>
          <span className="text-[#10b981]">•</span>
          <span className="font-mono text-[11px]">{API_BASE_URL}/v1</span>
        </div>

        <div className="hidden items-center gap-2 rounded-[8px] border border-[#e2e8f0] bg-[#f8fafc] px-2.5 py-1 text-xs text-[#475569] sm:flex">
          <span className="font-mono text-[11.5px] text-[#0f172a]">
            {session?.email || "user@acme.dev"}
          </span>
          <span className="rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#475569]">
            {session?.role || "engineer"}
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          title="Organization Policy Settings"
          className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#e2e8f0] bg-[#ffffff] text-[#475569] transition-colors hover:bg-[#f8fafc] hover:text-[#0f172a]"
        >
          <Settings2 className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onTriggerReflect}
          disabled={reflecting || !isLead}
          title={
            isLead
              ? "Synthesize org-wide routing & loop-risk lessons via Hindsight"
              : "Org Lead role required to trigger reflection"
          }
          className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#0f172a] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#1e293b] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {reflecting ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5" />
          )}
          <span>Trigger Reflect</span>
        </button>
      </div>
    </header>
  );
}
