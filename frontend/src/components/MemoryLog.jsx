import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  BrainCircuit,
  Database,
  Loader2,
  RefreshCw,
  RotateCw,
  Sparkles,
} from "lucide-react";
import {
  ENTERPRISE_EASE,
  formatTimestamp,
  safeJsonParse,
} from "../utils";

export default function MemoryLog({
  logs,
  orgSettings,
  isLead,
  reflecting,
  onTriggerReflect,
  onRefresh,
}) {
  const [filter, setFilter] = useState("all"); // "all" | "retain" | "reflect"
  const [refreshing, setRefreshing] = useState(false);

  const filteredLogs = (logs || []).filter((item) =>
    filter === "all" ? true : item.event_type === filter
  );

  const retainCount = (logs || []).filter((l) => l.event_type === "retain").length;
  const reflectCount = (logs || []).filter((l) => l.event_type === "reflect").length;

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base font-semibold text-[#0f172a]">
              Hindsight Memory Log
            </h1>
            <span className="inline-flex items-center gap-1 rounded-[6px] border border-[#e2e8f0] bg-[#ffffff] px-2 py-0.5 font-mono text-[11px] text-[#475569]">
              <Database className="h-3 w-3 text-[#94a3b8]" />
              {orgSettings?.hindsight_bank_id || "org_bank"}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-[#475569]">
            Org-isolated stream of Hindsight <code className="font-mono">retain</code>{" "}
            observations and synthesized <code className="font-mono">reflect</code>{" "}
            routing rules.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#e2e8f0] bg-[#ffffff] px-3 py-1.5 text-xs font-medium text-[#475569] transition-colors hover:bg-[#f8fafc] hover:text-[#0f172a]"
          >
            <RotateCw
              className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
            />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={onTriggerReflect}
            disabled={reflecting || !isLead}
            title={
              isLead
                ? "Run Hindsight reflect synthesis for this organization"
                : "Org Lead role required"
            }
            className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#0f172a] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#1e293b] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {reflecting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            <span>Trigger Reflect</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[#e2e8f0] bg-[#ffffff] px-4 py-2.5">
        <div className="flex items-center gap-1.5">
          {[
            { id: "all", label: `All Events (${(logs || []).length})` },
            { id: "retain", label: `Retain (${retainCount})` },
            { id: "reflect", label: `Reflect (${reflectCount})` },
          ].map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-[6px] px-2.5 py-1 text-xs font-medium transition-colors ${
                  active
                    ? "bg-[#0f172a] text-white"
                    : "text-[#475569] hover:bg-[#f8fafc] hover:text-[#0f172a]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <span className="font-mono text-[11px] text-[#94a3b8]">
          Showing {filteredLogs.length} latest entries
        </span>
      </div>

      {/* Memory Event Feed */}
      <div className="space-y-2.5">
        {filteredLogs.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-[8px] border border-[#e2e8f0] bg-[#ffffff] px-6 py-12 text-center">
            <BrainCircuit className="mb-2.5 h-6 w-6 text-[#94a3b8]" />
            <div className="text-sm font-medium text-[#0f172a]">
              No memory events found
            </div>
            <p className="mt-1 text-xs text-[#475569]">
              Execute routed chats, submit pass/fail feedback, or click Trigger Reflect
              to populate this bank.
            </p>
          </div>
        ) : (
          filteredLogs.map((entry, idx) => {
            const isReflect = entry.event_type === "reflect";
            const meta = safeJsonParse(entry.metadata_json, {});
            const outcome = meta.outcome;

            return (
              <motion.div
                key={entry.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.2,
                  delay: idx * 0.03,
                  ease: ENTERPRISE_EASE,
                }}
                className={`rounded-[8px] border bg-[#ffffff] p-4 ${
                  isReflect
                    ? "border-amber-300 bg-[#fffbeb]/40"
                    : "border-[#e2e8f0]"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {isReflect ? (
                      <span className="inline-flex items-center gap-1 rounded-[6px] border border-amber-300 bg-[#fffbeb] px-2 py-0.5 font-mono text-[11px] font-semibold uppercase text-[#d97706]">
                        <Sparkles className="h-3 w-3" />
                        reflect
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-[6px] border border-[#10b981]/30 bg-[#ecfdf5] px-2 py-0.5 font-mono text-[11px] font-semibold uppercase text-[#059669]">
                        retain
                      </span>
                    )}

                    {outcome && (
                      <span
                        className={`rounded-[6px] border px-2 py-0.5 font-mono text-[11px] font-medium ${
                          outcome === "passed"
                            ? "border-[#10b981]/30 bg-[#ecfdf5] text-[#059669]"
                            : outcome === "failed"
                            ? "border-red-200 bg-[#fef2f2] text-[#dc2626]"
                            : "border-[#e2e8f0] bg-[#f8fafc] text-[#475569]"
                        }`}
                      >
                        outcome: {outcome}
                      </span>
                    )}

                    {meta.model && (
                      <span className="rounded-[6px] border border-[#e2e8f0] bg-[#f8fafc] px-2 py-0.5 font-mono text-[11px] text-[#475569]">
                        {meta.model}
                      </span>
                    )}

                    {meta.engineer_id && (
                      <span className="font-mono text-[11px] text-[#94a3b8]">
                        by {meta.engineer_id}
                      </span>
                    )}
                  </div>

                  <span className="font-mono text-[11px] tabular-nums text-[#94a3b8]">
                    #{entry.id} • {formatTimestamp(entry.created_at)}
                  </span>
                </div>

                <p className="mt-2.5 text-sm leading-relaxed text-[#0f172a]">
                  {entry.content}
                </p>
              </motion.div>
            );
          })
        )}
      </div>
    </div>
  );
}
