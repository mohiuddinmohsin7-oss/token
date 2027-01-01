import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  Check,
  Copy,
  KeyRound,
  Loader2,
  Plus,
  Power,
  ShieldCheck,
  X,
} from "lucide-react";
import { api } from "../api";
import {
  ENTERPRISE_EASE,
  formatTimestamp,
  formatUsdShort,
} from "../utils";

export default function EngineerKeys({
  keys,
  isLead,
  onKeysChanged,
  onKeyCreated,
}) {
  const [engineerLabel, setEngineerLabel] = useState("");
  const [monthlyCap, setMonthlyCap] = useState("25");
  const [creating, setCreating] = useState(false);
  const [togglingId, setTogglingId] = useState(null);
  const [newKeyBanner, setNewKeyBanner] = useState(null);
  const [copiedRaw, setCopiedRaw] = useState(false);
  const [error, setError] = useState("");

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!isLead) return;
    const label = engineerLabel.trim();
    const cap = parseFloat(monthlyCap);
    if (!label || Number.isNaN(cap) || cap <= 0) {
      setError("Enter a valid engineer label and positive monthly cap.");
      return;
    }

    setError("");
    setCreating(true);
    try {
      const created = await api.createKey({
        engineer_label: label,
        monthly_cap_usd: cap,
      });
      setNewKeyBanner(created);
      setCopiedRaw(false);
      setEngineerLabel("");
      setMonthlyCap("25");
      if (onKeyCreated) onKeyCreated(created.raw_key);
      await onKeysChanged();
    } catch (err) {
      setError(err.message || "Failed to create virtual key.");
    } finally {
      setCreating(false);
    }
  };

  const handleToggle = async (id) => {
    if (!isLead || togglingId === id) return;
    setError("");
    setTogglingId(id);
    try {
      await api.toggleKey(id);
      await onKeysChanged();
    } catch (err) {
      setError(err.message || "Failed to toggle key state.");
    } finally {
      setTogglingId(null);
    }
  };

  const handleCopyRaw = async () => {
    if (!newKeyBanner?.raw_key) return;
    try {
      await navigator.clipboard.writeText(newKeyBanner.raw_key);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = newKeyBanner.raw_key;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopiedRaw(true);
    setTimeout(() => setCopiedRaw(false), 1800);
  };

  return (
    <div className="space-y-5">
      {/* Page Title & Policy Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold text-[#0f172a]">
            Engineer Virtual Keys
          </h1>
          <p className="mt-0.5 text-xs text-[#475569]">
            Issue SHA-256 hashed virtual keys (<code className="font-mono">tok_eng_...</code>)
            with per-engineer monthly USD hard caps for IDE &amp; SDK proxy routing.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#e2e8f0] bg-[#ffffff] px-3 py-1.5 font-mono text-xs tabular-nums text-[#475569]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#059669]" />
          <span>
            {(keys || []).filter((k) => k.is_active).length} Active /{" "}
            {(keys || []).length} Total
          </span>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="flex items-center justify-between gap-2 rounded-[8px] border border-red-200 bg-[#fef2f2] px-4 py-2.5 text-xs text-[#dc2626]">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={() => setError("")}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* One-Time Copyable Raw Key Banner */}
      <AnimatePresence>
        {newKeyBanner && (
          <motion.div
            initial={{ opacity: 0, height: 0, y: 6 }}
            animate={{ opacity: 1, height: "auto", y: 0 }}
            exit={{ opacity: 0, height: 0, y: 6 }}
            transition={{ duration: 0.22, ease: ENTERPRISE_EASE }}
            className="overflow-hidden"
          >
            <div className="rounded-[8px] border border-[#10b981] bg-[#ecfdf5] p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#059669]">
                    <KeyRound className="h-4 w-4" />
                    <span>
                      Virtual Key Issued for {newKeyBanner.engineer_label} — Shown Once Only
                    </span>
                  </div>
                  <p className="mt-1 text-[11.5px] text-emerald-900">
                    Copy this secret key now. Only its SHA-256 hash is stored in SQLite; it
                    cannot be retrieved after you dismiss this banner.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setNewKeyBanner(null)}
                  className="rounded p-1 text-emerald-700 hover:bg-emerald-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <code className="flex-1 overflow-x-auto rounded-[6px] border border-[#10b981]/40 bg-[#ffffff] px-3 py-2 font-mono text-xs font-medium text-[#0f172a]">
                  {newKeyBanner.raw_key}
                </code>
                <button
                  type="button"
                  onClick={handleCopyRaw}
                  className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#0f172a] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1e293b]"
                >
                  {copiedRaw ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#10b981]" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy Key</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Create Key Form (Lead Console) */}
      <div className="rounded-[8px] border border-[#e2e8f0] bg-[#ffffff] p-5">
        <div className="mb-3.5 flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
            Provision New Virtual Key
          </h2>
          {!isLead && (
            <span className="rounded-[6px] border border-amber-200 bg-[#fffbeb] px-2 py-0.5 text-[11px] font-medium text-[#d97706]">
              Lead Role Required
            </span>
          )}
        </div>

        <form
          onSubmit={handleCreate}
          className="grid grid-cols-1 gap-3 sm:grid-cols-12"
        >
          <div className="sm:col-span-6">
            <label
              htmlFor="engineer-label"
              className="mb-1 block text-xs font-medium text-[#0f172a]"
            >
              Engineer Label
            </label>
            <input
              id="engineer-label"
              type="text"
              required
              disabled={!isLead}
              value={engineerLabel}
              onChange={(e) => setEngineerLabel(e.target.value)}
              placeholder="e.g. eng_03_backend or priya-cursor"
              className="w-full rounded-[8px] border border-[#e2e8f0] bg-[#ffffff] px-3 py-2 text-sm text-[#0f172a] placeholder-[#94a3b8] outline-none focus:border-[#0f172a] disabled:bg-[#f8fafc] disabled:text-[#94a3b8]"
            />
          </div>

          <div className="sm:col-span-3">
            <label
              htmlFor="monthly-cap"
              className="mb-1 block text-xs font-medium text-[#0f172a]"
            >
              Monthly Cap (USD)
            </label>
            <input
              id="monthly-cap"
              type="number"
              min="1"
              step="0.5"
              required
              disabled={!isLead}
              value={monthlyCap}
              onChange={(e) => setMonthlyCap(e.target.value)}
              className="w-full rounded-[8px] border border-[#e2e8f0] bg-[#ffffff] px-3 py-2 font-mono text-sm tabular-nums text-[#0f172a] outline-none focus:border-[#0f172a] disabled:bg-[#f8fafc] disabled:text-[#94a3b8]"
            />
          </div>

          <div className="flex items-end sm:col-span-3">
            <button
              type="submit"
              disabled={!isLead || creating}
              className="inline-flex h-[38px] w-full items-center justify-center gap-1.5 rounded-[8px] bg-[#0f172a] px-4 text-xs font-medium text-white transition-colors hover:bg-[#1e293b] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {creating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              <span>{creating ? "Generating..." : "Create Virtual Key"}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Keys Table */}
      <div className="overflow-hidden rounded-[8px] border border-[#e2e8f0] bg-[#ffffff]">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-[#e2e8f0] bg-[#f8fafc] text-[11px] font-semibold uppercase tracking-wider text-[#94a3b8]">
                <th className="px-4 py-3">Engineer</th>
                <th className="px-4 py-3">Key Prefix</th>
                <th className="px-4 py-3">Spend vs. Monthly Cap</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Created</th>
                <th className="px-4 py-3 text-right">Control</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e2e8f0] text-sm">
              {(!keys || keys.length === 0) ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-xs text-[#94a3b8]"
                  >
                    No virtual keys provisioned yet. Create one above to route IDE or SDK
                    traffic through the proxy.
                  </td>
                </tr>
              ) : (
                keys.map((k, idx) => {
                  const active = Boolean(k.is_active);
                  const cap = Number(k.monthly_cap_usd || 0);
                  const spent = Number(k.spent_usd || 0);
                  const pct = cap > 0 ? Math.min(100, (spent / cap) * 100) : 0;
                  const exceeded = cap > 0 && spent >= cap;

                  return (
                    <motion.tr
                      key={k.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.2,
                        delay: idx * 0.03,
                        ease: ENTERPRISE_EASE,
                      }}
                      className="transition-colors hover:bg-[#f8fafc]/70"
                    >
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-[#0f172a]">
                          {k.engineer_label}
                        </div>
                        <div className="font-mono text-[11px] text-[#94a3b8]">
                          id #{k.id}
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <code className="rounded-[6px] border border-[#e2e8f0] bg-[#f8fafc] px-2 py-1 font-mono text-xs text-[#0f172a]">
                          {k.key_prefix}••••••••
                        </code>
                      </td>

                      <td className="min-w-[220px] px-4 py-3.5">
                        <div className="flex items-baseline justify-between font-mono text-xs tabular-nums">
                          <span
                            className={`font-semibold ${
                              exceeded ? "text-[#dc2626]" : "text-[#0f172a]"
                            }`}
                          >
                            {formatUsdShort(spent)}
                          </span>
                          <span className="text-[#94a3b8]">
                            / {formatUsdShort(cap)} ({pct.toFixed(1)}%)
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <motion.div
                            className={`h-full rounded-full ${
                              exceeded
                                ? "bg-[#dc2626]"
                                : pct >= 80
                                ? "bg-[#d97706]"
                                : "bg-[#059669]"
                            }`}
                            initial={false}
                            animate={{ width: `${Math.max(pct, spent > 0 ? 2 : 0)}%` }}
                            transition={{ duration: 0.24, ease: ENTERPRISE_EASE }}
                          />
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        {exceeded ? (
                          <span className="inline-flex items-center gap-1.5 rounded-[6px] border border-red-200 bg-[#fef2f2] px-2 py-0.5 text-xs font-medium text-[#dc2626]">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#dc2626]" />
                            Cap Exceeded
                          </span>
                        ) : active ? (
                          <span className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#10b981]/30 bg-[#ecfdf5] px-2 py-0.5 text-xs font-medium text-[#059669]">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" />
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-[6px] border border-red-200 bg-[#fef2f2] px-2 py-0.5 text-xs font-medium text-[#dc2626]">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#dc2626]" />
                            Revoked
                          </span>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs text-[#475569]">
                        {formatTimestamp(k.created_at)}
                      </td>

                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          disabled={!isLead || togglingId === k.id}
                          onClick={() => handleToggle(k.id)}
                          className={`inline-flex items-center gap-1.5 rounded-[6px] border px-2.5 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                            active
                              ? "border-red-200 bg-[#ffffff] text-[#dc2626] hover:bg-[#fef2f2]"
                              : "border-[#10b981]/40 bg-[#ffffff] text-[#059669] hover:bg-[#ecfdf5]"
                          }`}
                        >
                          {togglingId === k.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Power className="h-3 w-3" />
                          )}
                          <span>{active ? "Revoke" : "Activate"}</span>
                        </button>
                      </td>
                    </motion.tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
