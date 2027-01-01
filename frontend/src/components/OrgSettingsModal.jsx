import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, CheckCircle2, Save, X } from "lucide-react";
import { api } from "../api";
import { ENTERPRISE_EASE } from "../utils";

export default function OrgSettingsModal({
  open,
  onClose,
  orgSettings,
  isLead,
  onUpdated,
}) {
  const [botName, setBotName] = useState("");
  const [systemPrompt, setSystemPrompt] = useState("");
  const [warnThreshold, setWarnThreshold] = useState("0.005");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (orgSettings && open) {
      setBotName(orgSettings.bot_name || "");
      setSystemPrompt(orgSettings.system_prompt || "");
      setWarnThreshold(String(orgSettings.warn_threshold_usd ?? 0.005));
      setError("");
      setSaved(false);
    }
  }, [orgSettings, open]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!isLead) return;
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      const updated = await api.updateOrgSettings({
        bot_name: botName.trim(),
        system_prompt: systemPrompt.trim(),
        warn_threshold_usd: parseFloat(warnThreshold) || 0.005,
      });
      onUpdated(updated);
      setSaved(true);
      setTimeout(() => {
        onClose();
      }, 650);
    } catch (err) {
      setError(err.message || "Failed to update organization settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4">
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.2, ease: ENTERPRISE_EASE }}
            className="w-full max-w-lg rounded-[8px] border border-[#e2e8f0] bg-[#ffffff]"
          >
            <div className="flex items-center justify-between border-b border-[#e2e8f0] px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold text-[#0f172a]">
                  Organization Proxy Policy
                </h2>
                <p className="mt-0.5 font-mono text-[11px] text-[#94a3b8]">
                  bank_id: {orgSettings?.hindsight_bank_id || "—"}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-[6px] p-1 text-[#94a3b8] hover:bg-[#f8fafc] hover:text-[#0f172a]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 p-5">
              {!isLead && (
                <div className="rounded-[8px] border border-amber-200 bg-[#fffbeb] px-3.5 py-2.5 text-xs text-[#d97706]">
                  Read-only view. Only an Organization Lead can modify proxy settings.
                </div>
              )}

              {error && (
                <div className="flex items-start gap-2 rounded-[8px] border border-red-200 bg-[#fef2f2] px-3.5 py-2.5 text-xs text-[#dc2626]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {saved && (
                <div className="flex items-center gap-2 rounded-[8px] border border-[#10b981]/30 bg-[#ecfdf5] px-3.5 py-2.5 text-xs text-[#059669]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>Settings saved to organization policy.</span>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#0f172a]">
                  Assistant Display Name
                </label>
                <input
                  type="text"
                  disabled={!isLead}
                  value={botName}
                  onChange={(e) => setBotName(e.target.value)}
                  className="w-full rounded-[8px] border border-[#e2e8f0] bg-[#ffffff] px-3 py-2 text-sm text-[#0f172a] outline-none focus:border-[#0f172a] disabled:bg-[#f8fafc] disabled:text-[#475569]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#0f172a]">
                  Org System Prompt
                </label>
                <textarea
                  rows={3}
                  disabled={!isLead}
                  value={systemPrompt}
                  onChange={(e) => setSystemPrompt(e.target.value)}
                  className="w-full rounded-[8px] border border-[#e2e8f0] bg-[#ffffff] px-3 py-2 text-sm text-[#0f172a] outline-none focus:border-[#0f172a] disabled:bg-[#f8fafc] disabled:text-[#475569]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#0f172a]">
                  Pre-Flight Warning Threshold (USD)
                </label>
                <input
                  type="number"
                  step="0.001"
                  min="0"
                  disabled={!isLead}
                  value={warnThreshold}
                  onChange={(e) => setWarnThreshold(e.target.value)}
                  className="w-full rounded-[8px] border border-[#e2e8f0] bg-[#ffffff] px-3 py-2 font-mono text-sm tabular-nums text-[#0f172a] outline-none focus:border-[#0f172a] disabled:bg-[#f8fafc] disabled:text-[#475569]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#e2e8f0] pt-4">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-[8px] border border-[#e2e8f0] bg-[#ffffff] px-3.5 py-2 text-xs font-medium text-[#475569] hover:bg-[#f8fafc] hover:text-[#0f172a]"
                >
                  Close
                </button>
                {isLead && (
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#0f172a] px-4 py-2 text-xs font-medium text-white hover:bg-[#1e293b] disabled:opacity-60"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>{saving ? "Saving..." : "Save Policy"}</span>
                  </button>
                )}
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
