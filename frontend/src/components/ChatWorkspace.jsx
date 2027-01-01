import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Cpu,
  Hash,
  KeyRound,
  Loader2,
  Send,
  ShieldAlert,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  X,
} from "lucide-react";
import { api } from "../api";
import {
  ENTERPRISE_EASE,
  MODEL_LARGE,
  MODEL_SMALL,
  formatTokens,
  formatUsd,
  formatUsdShort,
  shortHash,
  shortModelName,
} from "../utils";

const SAMPLE_PROMPTS = [
  {
    id: "unit-test",
    tag: "Routine Task",
    label: "Write pytest unit tests for JWT auth helper",
    prompt:
      "Write pytest unit tests for our JWT auth helper covering expired tokens, invalid signatures, and role checks.",
  },
  {
    id: "async-loop",
    tag: "Loop Risk",
    label: "Debug async websocket reconnect loop",
    prompt:
      "Debug our async websocket reconnect loop where concurrent tasks deadlock and retry infinitely under backoff.",
  },
];

export default function ChatWorkspace({
  orgSettings,
  analytics,
  keys,
  budgetSpent,
  budgetCap,
  messages,
  setMessages,
  onDataMutated,
}) {
  const [prompt, setPrompt] = useState("");
  const [selectedKeyId, setSelectedKeyId] = useState("");
  const [preflightLoading, setPreflightLoading] = useState(false);
  const [preflightData, setPreflightData] = useState(null);
  const [pendingPrompt, setPendingPrompt] = useState("");
  const [executingModel, setExecutingModel] = useState(null);
  const [error, setError] = useState("");
  const [feedbackBusy, setFeedbackBusy] = useState({});
  const historyEndRef = useRef(null);

  const activeKeys = (keys || []).filter((k) => Boolean(k.is_active));

  // Default to first active virtual key if none chosen yet
  useEffect(() => {
    if (!selectedKeyId && activeKeys.length > 0) {
      setSelectedKeyId(String(activeKeys[0].id));
    } else if (
      selectedKeyId &&
      selectedKeyId !== "none" &&
      !activeKeys.some((k) => String(k.id) === selectedKeyId)
    ) {
      setSelectedKeyId(activeKeys.length > 0 ? String(activeKeys[0].id) : "none");
    }
  }, [keys]);

  useEffect(() => {
    historyEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, preflightData]);

  const totals = analytics?.totals || {
    total_requests: 0,
    baseline_usd: 0,
    spent_usd: 0,
    saved_usd: 0,
  };

  const capPct =
    budgetCap > 0 ? Math.min(100, Math.max(0, (budgetSpent / budgetCap) * 100)) : 0;

  const handleRunPreflight = async (e) => {
    if (e) e.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed || preflightLoading || executingModel) return;

    setError("");
    setPreflightLoading(true);
    setPendingPrompt(trimmed);

    try {
      const data = await api.preflight({
        prompt: trimmed,
        requested_model: MODEL_LARGE,
      });
      setPreflightData(data);
    } catch (err) {
      setError(err.message || "Pre-flight analysis failed.");
      setPreflightData(null);
    } finally {
      setPreflightLoading(false);
    }
  };

  const handleExecuteModel = async (selectedModel) => {
    if (!pendingPrompt || executingModel) return;
    setError("");
    setExecutingModel(selectedModel);

    const submittedPrompt = pendingPrompt;
    const virtualKeyId =
      selectedKeyId && selectedKeyId !== "none" ? Number(selectedKeyId) : undefined;

    try {
      const res = await api.executeChat({
        prompt: submittedPrompt,
        requested_model: MODEL_LARGE,
        selected_model: selectedModel,
        virtual_key_id: virtualKeyId,
      });

      const nowLabel = new Date().toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `u-${res.log_id}-${Date.now()}`,
          role: "user",
          content: submittedPrompt,
          timestamp: nowLabel,
        },
        {
          id: `a-${res.log_id}-${Date.now()}`,
          role: "assistant",
          log_id: res.log_id,
          content: res.reply,
          model: res.model,
          input_tokens: res.input_tokens,
          output_tokens: res.output_tokens,
          actual_cost_usd: res.actual_cost_usd,
          saved_usd: res.saved_usd,
          latency_ms: res.latency_ms,
          payload_sha256: res.payload_sha256,
          mode: res.mode,
          feedback: null,
          timestamp: nowLabel,
        },
      ]);

      setPreflightData(null);
      setPendingPrompt("");
      setPrompt("");
      onDataMutated();
    } catch (err) {
      setError(err.message || "Model execution failed.");
    } finally {
      setExecutingModel(null);
    }
  };

  const handleFeedback = async (msgId, logId, outcome) => {
    if (feedbackBusy[logId]) return;
    setFeedbackBusy((prev) => ({ ...prev, [logId]: true }));
    setError("");

    try {
      await api.sendFeedback(logId, { outcome });
      setMessages((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, feedback: outcome } : m))
      );
      onDataMutated();
    } catch (err) {
      setError(err.message || "Failed to record quality feedback.");
    } finally {
      setFeedbackBusy((prev) => ({ ...prev, [logId]: false }));
    }
  };

  const smallCard = preflightData?.comparison?.small;
  const largeCard = preflightData?.comparison?.large;
  const savingsPct =
    largeCard && smallCard && largeCard.projected_cost_usd > 0
      ? Math.round(
          ((largeCard.projected_cost_usd - smallCard.projected_cost_usd) /
            largeCard.projected_cost_usd) *
            100
        )
      : 49;

  const isSmallRecommended = preflightData?.recommended_model === MODEL_SMALL;
  const isLargeRecommended = preflightData?.recommended_model === MODEL_LARGE;

  return (
    <div className="flex h-full flex-col gap-4">
      {/* Compact KPI Strip separated by vertical hairlines */}
      <div className="grid grid-cols-1 divide-y divide-[#e2e8f0] rounded-[8px] border border-[#e2e8f0] bg-[#ffffff] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="px-5 py-3.5">
          <div className="text-[11px] font-medium uppercase tracking-wider text-[#94a3b8]">
            Total Requests
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-mono text-xl font-semibold tabular-nums text-[#0f172a]">
              {formatTokens(totals.total_requests)}
            </span>
            <span className="text-xs text-[#475569]">routed via proxy</span>
          </div>
        </div>

        <div className="px-5 py-3.5">
          <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-[#94a3b8]">
            <span>Monthly Cap Progress</span>
            <span className="font-mono tabular-nums text-[#475569]">
              {capPct.toFixed(1)}%
            </span>
          </div>
          <div className="mt-1 flex items-baseline gap-1.5 font-mono text-sm tabular-nums">
            <span className="text-lg font-semibold text-[#0f172a]">
              {formatUsdShort(budgetSpent)}
            </span>
            <span className="text-xs text-[#94a3b8]">
              / {formatUsdShort(budgetCap)}
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <motion.div
              className={`h-full rounded-full ${
                capPct >= 100
                  ? "bg-[#dc2626]"
                  : capPct >= 80
                  ? "bg-[#d97706]"
                  : "bg-[#0f172a]"
              }`}
              initial={false}
              animate={{ width: `${Math.max(capPct, budgetSpent > 0 ? 2 : 0)}%` }}
              transition={{ duration: 0.24, ease: ENTERPRISE_EASE }}
            />
          </div>
        </div>

        <div className="px-5 py-3.5">
          <div className="text-[11px] font-medium uppercase tracking-wider text-[#94a3b8]">
            Total Saved
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-mono text-xl font-semibold tabular-nums text-[#059669]">
              {formatUsd(totals.saved_usd)}
            </span>
            <span className="rounded bg-[#ecfdf5] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#059669]">
              vs. 120B baseline
            </span>
          </div>
        </div>
      </div>

      {/* Error Banner */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: ENTERPRISE_EASE }}
            className="flex items-center justify-between gap-3 rounded-[8px] border border-red-200 bg-[#fef2f2] px-4 py-2.5 text-xs text-[#dc2626]"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => setError("")}
              className="rounded p-0.5 hover:bg-red-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Chat History Scroll Container */}
      <div className="flex-1 overflow-y-auto rounded-[8px] border border-[#e2e8f0] bg-[#ffffff] p-5">
        {messages.length === 0 ? (
          <div className="flex h-full min-h-[260px] flex-col items-center justify-center text-center">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-[8px] border border-[#e2e8f0] bg-[#f8fafc] text-[#0f172a]">
              <Cpu className="h-5 w-5" />
            </div>
            <h2 className="text-sm font-semibold text-[#0f172a]">
              {orgSettings?.bot_name || "Token Intelligence Proxy"} Ready
            </h2>
            <p className="mt-1 max-w-md text-xs leading-relaxed text-[#475569]">
              Every prompt runs a local <code className="font-mono">tiktoken</code> count,
              queries your org&apos;s Hindsight memory bank for loop risks, and compares{" "}
              <code className="font-mono">gpt-oss-120b</code> vs.{" "}
              <code className="font-mono">gpt-oss-20b</code> before spending a cent.
            </p>
            <div className="mt-5 grid w-full max-w-xl grid-cols-1 gap-2.5 text-left sm:grid-cols-3">
              {[
                {
                  step: "01",
                  title: "Token & SHA-256",
                  desc: "Local cl100k_base count + deterministic payload fingerprint",
                },
                {
                  step: "02",
                  title: "Hindsight Recall",
                  desc: "Checks prior org failures, retry loops, and 20B pass history",
                },
                {
                  step: "03",
                  title: "Routed Execution",
                  desc: "Switch to 20B to cut cost ~49% or keep 120B for deep debugging",
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="rounded-[8px] border border-[#e2e8f0] bg-[#f8fafc] p-3"
                >
                  <div className="font-mono text-[11px] font-semibold text-[#94a3b8]">
                    STEP {item.step}
                  </div>
                  <div className="mt-1 text-xs font-semibold text-[#0f172a]">
                    {item.title}
                  </div>
                  <div className="mt-0.5 text-[11px] leading-snug text-[#475569]">
                    {item.desc}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((msg) =>
              msg.role === "user" ? (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, ease: ENTERPRISE_EASE }}
                  className="flex justify-end"
                >
                  <div className="max-w-2xl rounded-[8px] border border-[#e2e8f0] bg-[#f8fafc] px-4 py-3">
                    <div className="mb-1 flex items-center justify-between gap-4">
                      <span className="text-[11px] font-semibold text-[#475569]">
                        Prompt
                      </span>
                      <span className="font-mono text-[10px] text-[#94a3b8]">
                        {msg.timestamp}
                      </span>
                    </div>
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#0f172a]">
                      {msg.content}
                    </p>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, ease: ENTERPRISE_EASE }}
                  className="overflow-hidden rounded-[8px] border border-[#e2e8f0] bg-[#ffffff]"
                >
                  <div className="flex items-center justify-between border-b border-[#e2e8f0] bg-[#f8fafc]/60 px-4 py-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#0f172a]">
                        {orgSettings?.bot_name || "Token Intel Assistant"}
                      </span>
                      <span className="rounded border border-[#e2e8f0] bg-[#ffffff] px-1.5 py-0.5 font-mono text-[11px] text-[#475569]">
                        {msg.model}
                      </span>
                      {msg.mode === "mock" && (
                        <span className="rounded border border-amber-200 bg-[#fffbeb] px-1.5 py-0.5 text-[10px] font-medium text-[#d97706]">
                          Mock Mode
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-[10px] text-[#94a3b8]">
                      log #{msg.log_id} • {msg.timestamp}
                    </span>
                  </div>

                  <div className="px-4 py-3.5">
                    <div className="whitespace-pre-wrap text-sm leading-relaxed text-[#0f172a]">
                      {msg.content}
                    </div>
                  </div>

                  {/* Telemetry + Feedback Footer Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e2e8f0] bg-[#f8fafc] px-4 py-2.5">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-[11.5px] tabular-nums text-[#475569]">
                      <span>
                        Cost:{" "}
                        <strong className="font-semibold text-[#0f172a]">
                          {formatUsd(msg.actual_cost_usd)}
                        </strong>
                      </span>

                      {Number(msg.saved_usd) > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded bg-[#ecfdf5] px-1.5 py-0.5 font-semibold text-[#059669]">
                          Saved {formatUsd(msg.saved_usd)}
                        </span>
                      ) : (
                        <span className="text-[#94a3b8]">Saved $0.00</span>
                      )}

                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3 text-[#94a3b8]" />
                        {msg.latency_ms} ms
                      </span>

                      <span className="hidden items-center gap-1 text-[#94a3b8] md:inline-flex">
                        <Hash className="h-3 w-3" />
                        {shortHash(msg.payload_sha256, 10)}
                      </span>
                    </div>

                    {/* Hindsight Feedback Buttons */}
                    <div className="flex items-center gap-1.5">
                      {msg.feedback ? (
                        <span
                          className={`inline-flex items-center gap-1 rounded-[6px] border px-2 py-1 text-[11px] font-medium ${
                            msg.feedback === "passed"
                              ? "border-[#10b981]/30 bg-[#ecfdf5] text-[#059669]"
                              : "border-red-200 bg-[#fef2f2] text-[#dc2626]"
                          }`}
                        >
                          {msg.feedback === "passed" ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : (
                            <AlertCircle className="h-3 w-3" />
                          )}
                          <span>
                            {msg.feedback === "passed"
                              ? "Passed • Retained"
                              : "Failed • Retained"}
                          </span>
                        </span>
                      ) : (
                        <>
                          <span className="mr-1 text-[11px] text-[#94a3b8]">
                            Quality:
                          </span>
                          <button
                            type="button"
                            disabled={feedbackBusy[msg.log_id]}
                            onClick={() =>
                              handleFeedback(msg.id, msg.log_id, "passed")
                            }
                            className="inline-flex items-center gap-1 rounded-[6px] border border-[#e2e8f0] bg-[#ffffff] px-2 py-1 text-[11px] font-medium text-[#475569] transition-colors hover:border-[#10b981] hover:bg-[#ecfdf5] hover:text-[#059669] disabled:opacity-50"
                          >
                            <ThumbsUp className="h-3 w-3" />
                            <span>Pass</span>
                          </button>
                          <button
                            type="button"
                            disabled={feedbackBusy[msg.log_id]}
                            onClick={() =>
                              handleFeedback(msg.id, msg.log_id, "failed")
                            }
                            className="inline-flex items-center gap-1 rounded-[6px] border border-[#e2e8f0] bg-[#ffffff] px-2 py-1 text-[11px] font-medium text-[#475569] transition-colors hover:border-red-300 hover:bg-[#fef2f2] hover:text-[#dc2626] disabled:opacity-50"
                          >
                            <ThumbsDown className="h-3 w-3" />
                            <span>Fail</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </motion.div>
              )
            )}
            <div ref={historyEndRef} />
          </div>
        )}
      </div>

      {/* Flex-Sliding Pre-Flight Check Panel */}
      <AnimatePresence>
        {preflightData && (
          <motion.div
            key="preflight-panel"
            initial={{ opacity: 0, height: 0, y: 8 }}
            animate={{ opacity: 1, height: "auto", y: 0 }}
            exit={{ opacity: 0, height: 0, y: 8 }}
            transition={{ duration: 0.22, ease: ENTERPRISE_EASE }}
            className="overflow-hidden"
          >
            <div className="rounded-[8px] border border-[#e2e8f0] bg-[#ffffff] p-4">
              {/* Header & Telemetry Badges */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e2e8f0] pb-3">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] bg-[#0f172a] text-white">
                    <Sparkles className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <h3 className="text-xs font-semibold text-[#0f172a]">
                      Pre-Flight Routing Analysis
                    </h3>
                    <p className="text-[11px] text-[#475569]">
                      Inspect token cost &amp; Hindsight recall before invoking Groq
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] tabular-nums">
                  <span className="rounded-[6px] border border-[#e2e8f0] bg-[#f8fafc] px-2 py-1 text-[#0f172a]">
                    Input:{" "}
                    <strong>{formatTokens(preflightData.input_tokens)}</strong> tok
                  </span>
                  <span className="rounded-[6px] border border-[#e2e8f0] bg-[#f8fafc] px-2 py-1 text-[#0f172a]">
                    Pred Out:{" "}
                    <strong>
                      {formatTokens(preflightData.predicted_output_tokens)}
                    </strong>{" "}
                    tok
                  </span>
                  <span
                    title={`SHA-256: ${preflightData.prompt_sha256}`}
                    className="inline-flex items-center gap-1 rounded-[6px] border border-[#e2e8f0] bg-[#f8fafc] px-2 py-1 text-[#475569]"
                  >
                    <Hash className="h-3 w-3 text-[#94a3b8]" />
                    SHA-256: {shortHash(preflightData.prompt_sha256, 12)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPreflightData(null)}
                    disabled={Boolean(executingModel)}
                    title="Dismiss pre-flight check"
                    className="rounded-[6px] p-1 text-[#94a3b8] hover:bg-[#f8fafc] hover:text-[#0f172a]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Conditional Amber Hindsight Recall Warning */}
              {preflightData.loop_risk && (
                <div className="mt-3 flex items-start gap-2.5 rounded-[8px] border border-amber-300 bg-[#fffbeb] px-3.5 py-2.5 text-xs text-[#d97706]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <div className="font-semibold">
                      Hindsight Recall Warning — High Loop Risk Detected
                    </div>
                    <p className="mt-0.5 text-[11.5px] leading-relaxed text-amber-800">
                      {preflightData.warning ||
                        "Similar prompts previously looped or failed on the smaller 20B model. Keeping gpt-oss-120b is advised to prevent retry waste."}
                    </p>
                  </div>
                </div>
              )}

              {/* Side-by-side Model Comparison Cards */}
              <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                {/* Big Model Card */}
                <motion.div
                  animate={{
                    borderColor: isLargeRecommended ? "#10b981" : "#e2e8f0",
                  }}
                  transition={{ duration: 0.2, ease: ENTERPRISE_EASE }}
                  className={`rounded-[8px] border p-3.5 ${
                    isLargeRecommended ? "bg-[#ecfdf5]/40" : "bg-[#f8fafc]/60"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-medium uppercase tracking-wider text-[#94a3b8]">
                        Requested • Big Model
                      </div>
                      <div className="mt-0.5 font-mono text-sm font-semibold text-[#0f172a]">
                        {largeCard?.model || MODEL_LARGE}
                      </div>
                    </div>
                    {isLargeRecommended ? (
                      <span className="inline-flex items-center gap-1 rounded-[6px] border border-[#10b981]/40 bg-[#ecfdf5] px-2 py-0.5 text-[11px] font-semibold text-[#059669]">
                        <Check className="h-3 w-3" />
                        Recommended by Hindsight
                      </span>
                    ) : (
                      <span className="rounded-[6px] border border-[#e2e8f0] bg-[#ffffff] px-2 py-0.5 text-[11px] font-medium text-[#475569]">
                        Baseline
                      </span>
                    )}
                  </div>

                  <div className="mt-3 flex items-baseline justify-between border-t border-[#e2e8f0] pt-2.5">
                    <div>
                      <div className="text-[11px] text-[#475569]">
                        Projected Cost
                      </div>
                      <div className="font-mono text-lg font-semibold tabular-nums text-[#0f172a]">
                        {formatUsd(largeCard?.projected_cost_usd)}
                      </div>
                    </div>
                    <div className="text-right font-mono text-[11px] tabular-nums text-[#475569]">
                      <div>
                        In: ${largeCard?.rates?.input ?? "0.33"} / 1M
                      </div>
                      <div>
                        Out: ${largeCard?.rates?.output ?? "0.71"} / 1M
                      </div>
                    </div>
                  </div>
                </motion.div>

                {/* Small Model Card */}
                <motion.div
                  animate={{
                    borderColor: isSmallRecommended ? "#10b981" : "#e2e8f0",
                  }}
                  transition={{ duration: 0.2, ease: ENTERPRISE_EASE }}
                  className={`rounded-[8px] border p-3.5 ${
                    isSmallRecommended ? "bg-[#ecfdf5]/40" : "bg-[#f8fafc]/60"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-medium uppercase tracking-wider text-[#94a3b8]">
                        Alternative • Small Model
                      </div>
                      <div className="mt-0.5 font-mono text-sm font-semibold text-[#0f172a]">
                        {smallCard?.model || MODEL_SMALL}
                      </div>
                    </div>
                    {isSmallRecommended ? (
                      <span className="inline-flex items-center gap-1 rounded-[6px] border border-[#10b981]/40 bg-[#ecfdf5] px-2 py-0.5 text-[11px] font-semibold text-[#059669]">
                        <Check className="h-3 w-3" />
                        Recommended by Hindsight
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-[6px] border border-amber-200 bg-[#fffbeb] px-2 py-0.5 text-[11px] font-medium text-[#d97706]">
                        <ShieldAlert className="h-3 w-3" />
                        Loop Risk
                      </span>
                    )}
                  </div>

                  <div className="mt-3 flex items-baseline justify-between border-t border-[#e2e8f0] pt-2.5">
                    <div>
                      <div className="flex items-center gap-2 text-[11px] text-[#475569]">
                        <span>Projected Cost</span>
                        <span className="rounded bg-[#ecfdf5] px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-[#059669]">
                          -{savingsPct}%
                        </span>
                      </div>
                      <div className="font-mono text-lg font-semibold tabular-nums text-[#059669]">
                        {formatUsd(smallCard?.projected_cost_usd)}
                      </div>
                    </div>
                    <div className="text-right font-mono text-[11px] tabular-nums text-[#475569]">
                      <div>
                        In: ${smallCard?.rates?.input ?? "0.17"} / 1M
                      </div>
                      <div>
                        Out: ${smallCard?.rates?.output ?? "0.36"} / 1M
                      </div>
                    </div>
                  </div>
                </motion.div>
              </div>

              {/* Action Buttons */}
              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-[#e2e8f0] pt-3">
                <div className="font-mono text-[11px] text-[#475569]">
                  Est. Savings on 20B:{" "}
                  <span className="font-semibold text-[#059669]">
                    {formatUsd(preflightData.comparison?.estimated_savings_usd)}
                  </span>{" "}
                  <span className="text-[#94a3b8]">
                    • memory: {preflightData.memory_mode}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={Boolean(executingModel)}
                    onClick={() => handleExecuteModel(MODEL_LARGE)}
                    className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#e2e8f0] bg-[#ffffff] px-3.5 py-2 text-xs font-medium text-[#0f172a] transition-colors hover:bg-[#f8fafc] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {executingModel === MODEL_LARGE && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    <span>Keep {shortModelName(MODEL_LARGE)}</span>
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(executingModel)}
                    onClick={() => handleExecuteModel(MODEL_SMALL)}
                    className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#0f172a] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#1e293b] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {executingModel === MODEL_SMALL ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ArrowRight className="h-3.5 w-3.5" />
                    )}
                    <span>Switch &amp; Route to 20B</span>
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Prompt Input Bar & Sample Pills */}
      <div className="rounded-[8px] border border-[#e2e8f0] bg-[#ffffff] p-3.5">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-medium text-[#94a3b8]">
              Quick Fill:
            </span>
            {SAMPLE_PROMPTS.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => {
                  setPrompt(sample.prompt);
                  setPreflightData(null);
                  setError("");
                }}
                className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#e2e8f0] bg-[#f8fafc] px-2.5 py-1 text-[11.5px] text-[#475569] transition-colors hover:border-[#0f172a] hover:text-[#0f172a]"
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    sample.id === "unit-test" ? "bg-[#059669]" : "bg-[#d97706]"
                  }`}
                />
                <span className="font-medium text-[#0f172a]">{sample.tag}:</span>
                <span className="max-w-[220px] truncate">{sample.label}</span>
              </button>
            ))}
          </div>

          {/* Virtual Key Attribution Selector */}
          <div className="flex items-center gap-1.5">
            <KeyRound className="h-3.5 w-3.5 text-[#94a3b8]" />
            <select
              value={selectedKeyId}
              onChange={(e) => setSelectedKeyId(e.target.value)}
              aria-label="Attribute spend to virtual key"
              className="rounded-[6px] border border-[#e2e8f0] bg-[#f8fafc] px-2 py-1 font-mono text-[11px] text-[#475569] outline-none focus:border-[#0f172a]"
            >
              <option value="none">Org Direct (no key)</option>
              {activeKeys.map((k) => (
                <option key={k.id} value={String(k.id)}>
                  {k.engineer_label} ({formatUsdShort(k.spent_usd)}/{formatUsdShort(k.monthly_cap_usd)})
                </option>
              ))}
            </select>
          </div>
        </div>

        <form onSubmit={handleRunPreflight} className="flex items-end gap-2.5">
          <div className="flex-1">
            <textarea
              rows={2}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                  handleRunPreflight(e);
                }
              }}
              placeholder="Enter an engineering prompt to run local tiktoken estimation & Hindsight recall..."
              className="block w-full resize-none rounded-[8px] border border-[#e2e8f0] bg-[#f8fafc] px-3.5 py-2.5 text-sm text-[#0f172a] placeholder-[#94a3b8] outline-none transition-colors focus:border-[#0f172a] focus:bg-[#ffffff]"
            />
          </div>
          <button
            type="submit"
            disabled={!prompt.trim() || preflightLoading || Boolean(executingModel)}
            className="inline-flex h-[42px] shrink-0 items-center gap-2 rounded-[8px] bg-[#0f172a] px-4 text-xs font-medium text-white transition-colors hover:bg-[#1e293b] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {preflightLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            <span>{preflightLoading ? "Checking..." : "Check & Send"}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
