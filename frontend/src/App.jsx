import React, { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, Sparkles, X } from "lucide-react";
import {
  api,
  clearSession,
  decodeJwtPayload,
  getStoredSession,
  getStoredToken,
} from "./api";
import { ENTERPRISE_EASE } from "./utils";
import AuthScreen from "./components/AuthScreen";
import Sidebar from "./components/Sidebar";
import TopHeader from "./components/TopHeader";
import ChatWorkspace from "./components/ChatWorkspace";
import EngineerKeys from "./components/EngineerKeys";
import MemoryLog from "./components/MemoryLog";
import CostAnalytics from "./components/CostAnalytics";
import ConnectTools from "./components/ConnectTools";
import OrgSettingsModal from "./components/OrgSettingsModal";

export default function App() {
  const [token, setToken] = useState(() => getStoredToken());
  const [session, setSession] = useState(() => getStoredSession());
  const [activeTab, setActiveTab] = useState("chat");

  const [orgSettings, setOrgSettings] = useState(null);
  const [keys, setKeys] = useState([]);
  const [analytics, setAnalytics] = useState({
    totals: { total_requests: 0, baseline_usd: 0, spent_usd: 0, saved_usd: 0 },
    series: [],
  });
  const [memoryLogs, setMemoryLogs] = useState([]);
  const [messages, setMessages] = useState([]);
  const [lastCreatedRawKey, setLastCreatedRawKey] = useState("");

  const [reflecting, setReflecting] = useState(false);
  const [reflectBanner, setReflectBanner] = useState(null);
  const [globalError, setGlobalError] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);

  const handleSignOut = useCallback(() => {
    clearSession();
    setToken(null);
    setSession(null);
    setOrgSettings(null);
    setKeys([]);
    setMemoryLogs([]);
    setMessages([]);
    setReflectBanner(null);
    setGlobalError("");
    setActiveTab("chat");
  }, []);

  useEffect(() => {
    const onUnauthorized = () => handleSignOut();
    window.addEventListener("tia:unauthorized", onUnauthorized);
    return () => window.removeEventListener("tia:unauthorized", onUnauthorized);
  }, [handleSignOut]);

  const fetchAllData = useCallback(async () => {
    if (!getStoredToken()) return;
    try {
      const [settingsRes, keysRes, analyticsRes, memoryRes] = await Promise.all([
        api.getOrgSettings(),
        api.listKeys(),
        api.getAnalyticsSummary(),
        api.getMemoryLogs(),
      ]);
      setOrgSettings(settingsRes);
      setKeys(Array.isArray(keysRes) ? keysRes : []);
      setAnalytics(
        analyticsRes || {
          totals: { total_requests: 0, baseline_usd: 0, spent_usd: 0, saved_usd: 0 },
          series: [],
        }
      );
      setMemoryLogs(Array.isArray(memoryRes) ? memoryRes : []);
      setGlobalError("");
    } catch (err) {
      if (err.status !== 401) {
        setGlobalError(err.message || "Failed to sync telemetry from backend.");
      }
    }
  }, []);

  useEffect(() => {
    if (token) {
      const stored = getStoredSession();
      if (!stored?.email) {
        const decoded = decodeJwtPayload(token);
        if (decoded) {
          setSession({
            email: decoded.email || "",
            role: decoded.role || "engineer",
            org_id: decoded.org_id,
          });
        }
      } else {
        setSession(stored);
      }
      fetchAllData();
    }
  }, [token, fetchAllData]);

  const handleAuthenticated = () => {
    setToken(getStoredToken());
    setSession(getStoredSession());
  };

  const handleTriggerReflect = async () => {
    if (reflecting || session?.role !== "lead") return;
    setReflecting(true);
    setGlobalError("");
    try {
      const res = await api.triggerReflect();
      setReflectBanner({
        summary: res.summary,
        mode: res.mode,
      });
      const updatedLogs = await api.getMemoryLogs();
      setMemoryLogs(Array.isArray(updatedLogs) ? updatedLogs : []);
    } catch (err) {
      setGlobalError(err.message || "Failed to trigger Hindsight reflection.");
    } finally {
      setReflecting(false);
    }
  };

  if (!token) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />;
  }

  const isLead = session?.role === "lead";

  // Org monthly cap aggregates active virtual keys; falls back gracefully when org has 0 keys
  const activeKeysList = keys.filter((k) => Boolean(k.is_active));
  const keyPool = activeKeysList.length > 0 ? activeKeysList : keys;
  const totalKeyCap = keyPool.reduce((acc, k) => acc + Number(k.monthly_cap_usd || 0), 0);
  const totalKeySpent = keyPool.reduce((acc, k) => acc + Number(k.spent_usd || 0), 0);
  const budgetCap = totalKeyCap > 0 ? totalKeyCap : 100;
  const budgetSpent =
    keyPool.length > 0
      ? totalKeySpent
      : Number(analytics?.totals?.spent_usd || 0);

  return (
    <div className="flex h-screen overflow-hidden bg-[#f8fafc] text-[#0f172a]">
      {/* Left Persistent Sidebar */}
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        orgSettings={orgSettings}
        budgetSpent={budgetSpent}
        budgetCap={budgetCap}
        onSignOut={handleSignOut}
      />

      {/* Right Main Column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopHeader
          orgSettings={orgSettings}
          session={session}
          activeTab={activeTab}
          onTriggerReflect={handleTriggerReflect}
          reflecting={reflecting}
          onOpenSettings={() => setSettingsOpen(true)}
        />

        {/* Workspace Content */}
        <main className="flex-1 overflow-y-auto px-6 py-5">
          <div className="mx-auto flex h-full max-w-6xl flex-col gap-4">
            {/* Global Backend Sync Error */}
            <AnimatePresence>
              {globalError && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18, ease: ENTERPRISE_EASE }}
                  className="flex items-center justify-between gap-3 rounded-[8px] border border-red-200 bg-[#fef2f2] px-4 py-2.5 text-xs text-[#dc2626]"
                >
                  <div className="flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{globalError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setGlobalError("")}
                    className="rounded p-0.5 hover:bg-red-100"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Hindsight Reflect Banner (Amber) */}
            <AnimatePresence>
              {reflectBanner && (
                <motion.div
                  initial={{ opacity: 0, height: 0, y: -4 }}
                  animate={{ opacity: 1, height: "auto", y: 0 }}
                  exit={{ opacity: 0, height: 0, y: -4 }}
                  transition={{ duration: 0.22, ease: ENTERPRISE_EASE }}
                  className="overflow-hidden"
                >
                  <div className="flex items-start justify-between gap-3 rounded-[8px] border border-amber-300 bg-[#fffbeb] px-4 py-3 text-xs text-[#d97706]">
                    <div className="flex items-start gap-2.5">
                      <Sparkles className="mt-0.5 h-4 w-4 shrink-0" />
                      <div>
                        <div className="flex items-center gap-2 font-semibold">
                          <span>Hindsight Org Reflection Synthesized</span>
                          <span className="rounded border border-amber-300 bg-[#ffffff] px-1.5 py-0.5 font-mono text-[10px] font-medium">
                            {reflectBanner.mode}
                          </span>
                        </div>
                        <p className="mt-1 leading-relaxed text-amber-900">
                          {reflectBanner.summary}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReflectBanner(null)}
                      className="rounded p-1 text-amber-700 hover:bg-amber-100"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Animated Tab Content */}
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: ENTERPRISE_EASE }}
                className={activeTab === "chat" ? "flex-1 min-h-0" : "pb-8"}
              >
                {activeTab === "chat" && (
                  <ChatWorkspace
                    orgSettings={orgSettings}
                    analytics={analytics}
                    keys={keys}
                    budgetSpent={budgetSpent}
                    budgetCap={budgetCap}
                    messages={messages}
                    setMessages={setMessages}
                    onDataMutated={fetchAllData}
                  />
                )}

                {activeTab === "keys" && (
                  <EngineerKeys
                    keys={keys}
                    isLead={isLead}
                    onKeysChanged={fetchAllData}
                    onKeyCreated={(raw) => setLastCreatedRawKey(raw)}
                  />
                )}

                {activeTab === "memory" && (
                  <MemoryLog
                    logs={memoryLogs}
                    orgSettings={orgSettings}
                    isLead={isLead}
                    reflecting={reflecting}
                    onTriggerReflect={handleTriggerReflect}
                    onRefresh={fetchAllData}
                  />
                )}

                {activeTab === "analytics" && (
                  <CostAnalytics analytics={analytics} />
                )}

                {activeTab === "connect" && (
                  <ConnectTools
                    lastCreatedRawKey={lastCreatedRawKey}
                    keys={keys}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>

      {/* Organization Settings Modal */}
      <OrgSettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        orgSettings={orgSettings}
        isLead={isLead}
        onUpdated={(updated) => setOrgSettings(updated)}
      />
    </div>
  );
}
