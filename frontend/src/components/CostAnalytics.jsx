import React from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowDownRight, BarChart3, DollarSign, TrendingDown } from "lucide-react";
import {
  formatTimestamp,
  formatUsd,
  shortModelName,
} from "../utils";

function CustomTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const row = payload[0].payload;
  return (
    <div className="rounded-[8px] border border-[#e2e8f0] bg-[#ffffff] p-3 text-xs">
      <div className="mb-1.5 flex items-center justify-between gap-4 border-b border-[#e2e8f0] pb-1.5">
        <span className="font-mono font-semibold text-[#0f172a]">
          Request #{row.id}
        </span>
        <span className="font-mono text-[11px] text-[#475569]">
          {shortModelName(row.routed_model)}
        </span>
      </div>
      <div className="space-y-1 font-mono tabular-nums">
        <div className="flex items-center justify-between gap-6 text-[#475569]">
          <span>Baseline (120B):</span>
          <span className="font-medium text-[#0f172a]">
            {formatUsd(row.baseline_cost_usd)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-6 text-[#475569]">
          <span>Actual Routed:</span>
          <span className="font-medium text-[#059669]">
            {formatUsd(row.actual_cost_usd)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-6 border-t border-[#e2e8f0] pt-1 text-[#059669]">
          <span>Saved:</span>
          <span className="font-semibold">{formatUsd(row.saved_usd)}</span>
        </div>
      </div>
    </div>
  );
}

export default function CostAnalytics({ analytics }) {
  const totals = analytics?.totals || {
    total_requests: 0,
    baseline_usd: 0,
    spent_usd: 0,
    saved_usd: 0,
  };
  const series = analytics?.series || [];

  const savingsRate =
    totals.baseline_usd > 0
      ? ((totals.saved_usd / totals.baseline_usd) * 100).toFixed(1)
      : "0.0";

  const chartData = series.map((item, idx) => ({
    ...item,
    label: `#${item.id ?? idx + 1}`,
    baseline_cost_usd: Number(item.baseline_cost_usd || 0),
    actual_cost_usd: Number(item.actual_cost_usd || 0),
    saved_usd: Number(item.saved_usd || 0),
  }));

  return (
    <div className="space-y-5">
      {/* Header */}
      <div>
        <h1 className="text-base font-semibold text-[#0f172a]">
          Cost &amp; Routing Analytics
        </h1>
        <p className="mt-0.5 text-xs text-[#475569]">
          Live comparison of unrouted <code className="font-mono">gpt-oss-120b</code>{" "}
          baseline spend against actual pre-flight routed spend.
        </p>
      </div>

      {/* 3 Crisp KPI Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-[8px] border border-[#e2e8f0] bg-[#ffffff] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#475569]">
              Baseline Spend
            </span>
            <DollarSign className="h-4 w-4 text-[#94a3b8]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#0f172a]">
            {formatUsd(totals.baseline_usd)}
          </div>
          <div className="mt-1.5 text-[11px] text-[#94a3b8]">
            If all {totals.total_requests} requests ran on gpt-oss-120b
          </div>
        </div>

        <div className="rounded-[8px] border border-[#e2e8f0] bg-[#ffffff] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#475569]">
              Actual Spend
            </span>
            <BarChart3 className="h-4 w-4 text-[#94a3b8]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#0f172a]">
            {formatUsd(totals.spent_usd)}
          </div>
          <div className="mt-1.5 text-[11px] text-[#94a3b8]">
            Measured across pre-flight routed &amp; proxy calls
          </div>
        </div>

        <div className="rounded-[8px] border border-[#10b981] bg-[#ecfdf5]/50 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#059669]">
              Total Saved
            </span>
            <TrendingDown className="h-4 w-4 text-[#059669]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="font-mono text-2xl font-semibold tabular-nums text-[#059669]">
              {formatUsd(totals.saved_usd)}
            </span>
            <span className="inline-flex items-center gap-0.5 rounded-[6px] border border-[#10b981]/30 bg-[#ffffff] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#059669]">
              <ArrowDownRight className="h-3 w-3" />
              {savingsRate}%
            </span>
          </div>
          <div className="mt-1.5 text-[11px] text-emerald-800">
            Net FinOps cost reduction from smart downgrading
          </div>
        </div>
      </div>

      {/* Recharts AreaChart Card */}
      <div className="rounded-[8px] border border-[#e2e8f0] bg-[#ffffff] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#0f172a]">
              Baseline vs. Actual Routed Cost per Request
            </h2>
            <p className="text-xs text-[#475569]">
              Last {chartData.length} proxy requests (USD per execution)
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span className="inline-flex items-center gap-1.5 text-[#475569]">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#94a3b8]" />
              Baseline (120B)
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#059669]">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#059669]" />
              Actual Routed
            </span>
          </div>
        </div>

        {chartData.length === 0 ? (
          <div className="flex h-[280px] items-center justify-center rounded-[8px] border border-dashed border-[#e2e8f0] bg-[#f8fafc] text-xs text-[#94a3b8]">
            No request logs recorded yet. Send a prompt in Chat Workspace to populate
            cost telemetry.
          </div>
        ) : (
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={chartData}
                margin={{ top: 10, right: 16, left: 4, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#e2e8f0"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{
                    fontSize: 11,
                    fill: "#64748b",
                    fontFamily: "JetBrains Mono, monospace",
                  }}
                  axisLine={{ stroke: "#e2e8f0" }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => `$${Number(v).toFixed(4)}`}
                  tick={{
                    fontSize: 11,
                    fill: "#64748b",
                    fontFamily: "JetBrains Mono, monospace",
                  }}
                  axisLine={false}
                  tickLine={false}
                  width={76}
                />
                <Tooltip content={<CustomTooltip />} />
                <Area
                  type="monotone"
                  dataKey="baseline_cost_usd"
                  name="Baseline Cost"
                  stroke="#64748b"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  fill="#e2e8f0"
                  fillOpacity={0.45}
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="actual_cost_usd"
                  name="Actual Cost"
                  stroke="#059669"
                  strokeWidth={2}
                  fill="#ecfdf5"
                  fillOpacity={0.85}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Recent Request Ledger */}
      <div className="overflow-hidden rounded-[8px] border border-[#e2e8f0] bg-[#ffffff]">
        <div className="border-b border-[#e2e8f0] px-5 py-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
            Recent Routed Request Ledger
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-[#e2e8f0] bg-[#f8fafc] text-[11px] font-semibold uppercase tracking-wider text-[#94a3b8]">
                <th className="px-4 py-2.5">ID</th>
                <th className="px-4 py-2.5">Routed Model</th>
                <th className="px-4 py-2.5">Baseline</th>
                <th className="px-4 py-2.5">Actual</th>
                <th className="px-4 py-2.5">Saved</th>
                <th className="px-4 py-2.5">Outcome</th>
                <th className="px-4 py-2.5 text-right">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e2e8f0] font-mono text-xs tabular-nums">
              {[...series].reverse().map((row) => (
                <tr key={row.id} className="hover:bg-[#f8fafc]/70">
                  <td className="px-4 py-2.5 text-[#475569]">#{row.id}</td>
                  <td className="px-4 py-2.5 font-medium text-[#0f172a]">
                    {row.routed_model}
                  </td>
                  <td className="px-4 py-2.5 text-[#475569]">
                    {formatUsd(row.baseline_cost_usd)}
                  </td>
                  <td className="px-4 py-2.5 text-[#0f172a]">
                    {formatUsd(row.actual_cost_usd)}
                  </td>
                  <td className="px-4 py-2.5 font-semibold text-[#059669]">
                    {formatUsd(row.saved_usd)}
                  </td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`inline-block rounded px-1.5 py-0.5 text-[10.5px] font-sans font-medium ${
                        row.outcome_status === "passed"
                          ? "bg-[#ecfdf5] text-[#059669]"
                          : row.outcome_status === "failed"
                          ? "bg-[#fef2f2] text-[#dc2626]"
                          : "bg-slate-100 text-[#475569]"
                      }`}
                    >
                      {row.outcome_status}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right text-[#94a3b8]">
                    {formatTimestamp(row.created_at)}
                  </td>
                </tr>
              ))}
              {series.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center font-sans text-xs text-[#94a3b8]"
                  >
                    No logged executions yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
