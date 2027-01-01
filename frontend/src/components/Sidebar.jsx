import React from "react";
import { motion } from "framer-motion";
import {
  BarChart3,
  BrainCircuit,
  KeyRound,
  LogOut,
  MessageSquareCode,
  Plug,
  ShieldCheck,
} from "lucide-react";
import { ENTERPRISE_EASE, formatUsdShort } from "../utils";

export const NAV_ITEMS = [
  { id: "chat", label: "Chat Workspace", icon: MessageSquareCode },
  { id: "keys", label: "Engineer Keys", icon: KeyRound },
  { id: "memory", label: "Memory Log", icon: BrainCircuit },
  { id: "analytics", label: "Cost Analytics", icon: BarChart3 },
  { id: "connect", label: "Connect Tools", icon: Plug },
];

export default function Sidebar({
  activeTab,
  onSelectTab,
  orgSettings,
  budgetSpent,
  budgetCap,
  onSignOut,
}) {
  const safeCap = budgetCap > 0 ? budgetCap : 100;
  const pct = Math.min(100, Math.max(0, (budgetSpent / safeCap) * 100));
  const isOver = budgetCap > 0 && budgetSpent >= budgetCap;
  const isWarn = !isOver && pct >= 80;

  const barColor = isOver
    ? "bg-[#dc2626]"
    : isWarn
    ? "bg-[#d97706]"
    : "bg-[#059669]";

  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-[#e2e8f0] bg-[#ffffff]">
      {/* Org Identity */}
      <div className="flex h-14 items-center gap-2.5 border-b border-[#e2e8f0] px-4">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-[#0f172a] text-white">
          <ShieldCheck className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-[#0f172a]">
            {orgSettings?.name || "Acme Dev Team"}
          </div>
          <div className="truncate font-mono text-[11px] text-[#94a3b8]">
            {orgSettings?.hindsight_bank_id || "org_bank"}
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <nav className="flex-1 space-y-1 px-3 py-4">
        <div className="mb-2 px-2 text-[11px] font-medium uppercase tracking-wider text-[#94a3b8]">
          Control Plane
        </div>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`relative flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-[13px] font-medium transition-colors ${
                isActive
                  ? "text-[#0f172a]"
                  : "text-[#475569] hover:bg-slate-50 hover:text-[#0f172a]"
              }`}
            >
              {isActive && (
                <motion.div
                  layoutId="sidebar-active-indicator"
                  transition={{ duration: 0.2, ease: ENTERPRISE_EASE }}
                  className="absolute inset-0 rounded-[8px] border border-[#e2e8f0] bg-[#f8fafc]"
                >
                  <span className="absolute bottom-1.5 left-0 top-1.5 w-[3px] rounded-r bg-[#0f172a]" />
                </motion.div>
              )}
              <Icon
                className={`relative z-10 h-4 w-4 shrink-0 ${
                  isActive ? "text-[#0f172a]" : "text-[#94a3b8]"
                }`}
              />
              <span className="relative z-10">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Bottom Budget Cap & Sign Out */}
      <div className="border-t border-[#e2e8f0] p-3">
        <div className="mb-3 rounded-[8px] border border-[#e2e8f0] bg-[#f8fafc] p-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#475569]">
              Monthly Budget Cap
            </span>
            <span
              className={`font-mono text-[11px] font-semibold tabular-nums ${
                isOver
                  ? "text-[#dc2626]"
                  : isWarn
                  ? "text-[#d97706]"
                  : "text-[#059669]"
              }`}
            >
              {pct.toFixed(1)}%
            </span>
          </div>

          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
            <motion.div
              className={`h-full rounded-full ${barColor}`}
              initial={false}
              animate={{ width: `${Math.max(pct, budgetSpent > 0 ? 2 : 0)}%` }}
              transition={{ duration: 0.24, ease: ENTERPRISE_EASE }}
            />
          </div>

          <div className="mt-2 flex items-baseline justify-between font-mono text-[11px] tabular-nums">
            <span className="font-medium text-[#0f172a]">
              {formatUsdShort(budgetSpent)}
            </span>
            <span className="text-[#94a3b8]">
              of {formatUsdShort(budgetCap)}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onSignOut}
          className="flex w-full items-center justify-center gap-2 rounded-[8px] border border-[#e2e8f0] bg-[#ffffff] px-3 py-2 text-xs font-medium text-[#475569] transition-colors hover:bg-[#f8fafc] hover:text-[#0f172a]"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
}
