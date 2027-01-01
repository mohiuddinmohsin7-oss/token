import React, { useState } from "react";
import { motion } from "framer-motion";
import { AlertCircle, ArrowRight, Building2, Lock, Mail, ShieldCheck } from "lucide-react";
import { api } from "../api";
import { ENTERPRISE_EASE } from "../utils";

export default function AuthScreen({ onAuthenticated }) {
  const [mode, setMode] = useState("login"); // "login" | "register"
  const [orgName, setOrgName] = useState("");
  const [email, setEmail] = useState("lead@acme.dev");
  const [password, setPassword] = useState("demo1234");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (mode === "login") {
        await api.login({ email: email.trim(), password });
      } else {
        if (!orgName.trim()) {
          setError("Organization name is required.");
          setLoading(false);
          return;
        }
        await api.registerOrg({
          org_name: orgName.trim(),
          email: email.trim(),
          password,
        });
      }
      onAuthenticated();
    } catch (err) {
      setError(err.message || "Authentication failed. Please check your credentials.");
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (demoEmail) => {
    setMode("login");
    setEmail(demoEmail);
    setPassword("demo1234");
    setError("");
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#f8fafc] px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: ENTERPRISE_EASE }}
        className="w-full max-w-[420px]"
      >
        {/* Brand Header */}
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-[8px] bg-[#0f172a] text-white">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <h1 className="text-lg font-semibold tracking-tight text-[#0f172a]">
            Token Intelligence Agent
          </h1>
          <p className="mt-1 text-xs text-[#475569]">
            AI FinOps &amp; Pre-Flight Routing Proxy
          </p>
        </div>

        {/* Auth Card */}
        <div className="rounded-[8px] border border-[#e2e8f0] bg-[#ffffff] p-6">
          {/* Segmented Toggle */}
          <div className="relative mb-6 grid grid-cols-2 rounded-[8px] border border-[#e2e8f0] bg-[#f8fafc] p-1">
            {[
              { id: "login", label: "Sign In" },
              { id: "register", label: "Register Org" },
            ].map((tab) => {
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setMode(tab.id);
                    setError("");
                  }}
                  className={`relative z-10 rounded-[6px] py-1.5 text-xs font-medium transition-colors ${
                    active ? "text-[#0f172a]" : "text-[#475569] hover:text-[#0f172a]"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="auth-mode-pill"
                      transition={{ duration: 0.2, ease: ENTERPRISE_EASE }}
                      className="absolute inset-0 -z-10 rounded-[6px] border border-[#e2e8f0] bg-[#ffffff]"
                    />
                  )}
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Error Banner */}
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: ENTERPRISE_EASE }}
              className="mb-4 flex items-start gap-2.5 rounded-[8px] border border-red-200 bg-[#fef2f2] px-3.5 py-2.5 text-xs text-[#dc2626]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </motion.div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "register" && (
              <div>
                <label
                  htmlFor="org-name"
                  className="mb-1.5 block text-xs font-medium text-[#0f172a]"
                >
                  Organization Name
                </label>
                <div className="relative">
                  <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94a3b8]" />
                  <input
                    id="org-name"
                    type="text"
                    required
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    placeholder="Acme Engineering"
                    className="w-full rounded-[8px] border border-[#e2e8f0] bg-[#ffffff] py-2 pl-9 pr-3 text-sm text-[#0f172a] placeholder-[#94a3b8] outline-none transition-colors focus:border-[#0f172a]"
                  />
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-xs font-medium text-[#0f172a]"
              >
                Work Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94a3b8]" />
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="lead@acme.dev"
                  className="w-full rounded-[8px] border border-[#e2e8f0] bg-[#ffffff] py-2 pl-9 pr-3 text-sm text-[#0f172a] placeholder-[#94a3b8] outline-none transition-colors focus:border-[#0f172a]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-xs font-medium text-[#0f172a]"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94a3b8]" />
                <input
                  id="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-[8px] border border-[#e2e8f0] bg-[#ffffff] py-2 pl-9 pr-3 text-sm text-[#0f172a] placeholder-[#94a3b8] outline-none transition-colors focus:border-[#0f172a]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-[8px] bg-[#0f172a] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1e293b] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span>
                {loading
                  ? mode === "login"
                    ? "Signing in..."
                    : "Provisioning org..."
                  : mode === "login"
                  ? "Sign In to Console"
                  : "Create Organization"}
              </span>
              {!loading && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          {/* Subtle Demo Seed Note */}
          <div className="mt-5 border-t border-[#e2e8f0] pt-4">
            <div className="flex items-center justify-between text-[11px] text-[#475569]">
              <span>Seeded Demo Org (Acme Dev Team)</span>
              <button
                type="button"
                onClick={() => fillDemo("lead@acme.dev")}
                className="font-medium text-[#0f172a] underline decoration-[#cbd5e1] underline-offset-2 hover:decoration-[#0f172a]"
              >
                Use Lead Demo
              </button>
            </div>
            <div className="mt-2 rounded-[6px] border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 font-mono text-[11px] text-[#475569]">
              <div className="flex items-center justify-between">
                <span>lead@acme.dev</span>
                <span className="text-[#94a3b8]">demo1234</span>
              </div>
            </div>
          </div>
        </div>

        <p className="mt-4 text-center font-mono text-[11px] text-[#94a3b8]">
          Proxy Endpoint • http://localhost:8000/v1
        </p>
      </motion.div>
    </div>
  );
}
