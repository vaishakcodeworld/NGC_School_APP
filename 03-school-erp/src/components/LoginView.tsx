"use client";

import React, { useState } from "react";
import { ShieldCheck, Lock, ArrowRight, CheckCircle2, KeyRound, Building2 } from "lucide-react";
import { useApp } from "./AppContext";
import { EDITION_META } from "@/lib/entitlements";

const DEMO_ACCOUNTS = [
  { label: "Principal", email: "principal@sunrise.edu.in", pass: "Principal@2026", desc: "Full school ops & approvals" },
  { label: "Owner / Trustee", email: "owner@sunrise.edu.in", pass: "Owner@2026", desc: "All controls & edition switch" },
  { label: "Accountant", email: "accountant@sunrise.edu.in", pass: "Accountant@2026", desc: "Fees, receipts & finance" },
  { label: "Teacher", email: "teacher@sunrise.edu.in", pass: "Teacher@2026", desc: "Attendance, homework, marks" },
  { label: "Parent", email: "parent@sunrise.edu.in", pass: "Parent@2026", desc: "Linked siblings (Aarav & Kavya)" },
  { label: "Driver", email: "driver@sunrise.edu.in", pass: "Driver@2026", desc: "Transport routes (ERP)" },
  { label: "Gatekeeper", email: "gatekeeper@sunrise.edu.in", pass: "Gate@2026", desc: "Visitors & Pickup OTP (ERP)" },
];

export function LoginView() {
  const { branding, edition, signIn, toast } = useApp();
  const [email, setEmail] = useState("principal@sunrise.edu.in");
  const [password, setPassword] = useState("Principal@2026");
  const [submitting, setSubmitting] = useState(false);

  const edMeta = EDITION_META[edition];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    await signIn(email, password);
    setSubmitting(false);
  };

  const quickLogin = async (accEmail: string, accPass: string) => {
    setEmail(accEmail);
    setPassword(accPass);
    setSubmitting(true);
    await signIn(accEmail, accPass);
    setSubmitting(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0b1120] flex items-center justify-center p-4 sm:p-8">
      {toast && (
        <div
          className={`fixed right-5 top-5 z-50 rounded-xl border px-4 py-3 text-xs font-semibold shadow-lg ${
            toast.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200"
              : "border-teal-200 bg-teal-50 text-teal-800 dark:border-teal-800 dark:bg-teal-950 dark:text-teal-200"
          }`}
        >
          {toast.text}
        </div>
      )}

      <div className="grid w-full max-w-5xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl lg:grid-cols-12 dark:border-slate-800 dark:bg-[#111827]">
        {/* Left Identity & Edition Panel */}
        <div
          className="flex flex-col justify-between p-8 text-white lg:col-span-5"
          style={{
            background: `linear-gradient(155deg, #0f172a 0%, ${branding.primaryColor} 65%, #0d9488 100%)`,
          }}
        >
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider">
              <Building2 className="h-3.5 w-3.5" />
              {edMeta.name} • v5.0
            </div>
            <h1 className="mt-5 font-display text-3xl font-bold tracking-tight">
              {branding.schoolName}
            </h1>
            <p className="mt-2 text-sm text-indigo-100/90">
              Self-hosted, single-tenant school platform powered by <strong>NexGenCodify</strong>. All student, parent, attendance & financial records are persisted locally and isolated on this installation.
            </p>

            <div className="mt-7 space-y-3">
              {[
                "Ed25519 cryptographically signed offline licence",
                "Scrypt password hashing + HTTP-only session cookies",
                "Role-based & record-level access control (Parent / Teacher isolation)",
                "Zero data loss across Dashboard → CRM → ERP upgrades",
              ].map((item) => (
                <div key={item} className="flex items-start gap-2.5 text-xs text-slate-100">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-300" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-8 rounded-xl border border-white/20 bg-black/20 p-3.5 text-xs">
            <div className="font-semibold text-amber-300">Active Edition Scope</div>
            <div className="mt-1 text-slate-200">{edMeta.tagline}</div>
            <div className="mt-1.5 text-[11px] text-slate-300">
              {branding.board} • {branding.currency} • {branding.timezone}
            </div>
          </div>
        </div>

        {/* Right Sign-In Form + Role Cards */}
        <div className="p-8 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                Secure Portal Sign-In
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Authenticate with your school account to access permitted modules
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
              <Lock className="h-5 w-5" />
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {submitting ? "Verifying session..." : "Sign In Securely"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-7 border-t border-slate-200 pt-5 dark:border-slate-800">
            <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
              <KeyRound className="h-3.5 w-3.5 text-indigo-600" />
              Quick Role Sign-In (Verify Real RBAC & Record Isolation)
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {DEMO_ACCOUNTS.filter((a) => ["Principal","Owner / Trustee","Accountant","Teacher","Parent","Driver","Gatekeeper"].includes(a.label)).map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  disabled={submitting}
                  onClick={() => quickLogin(acc.email, acc.pass)}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left transition hover:border-indigo-400 hover:bg-indigo-50/50 dark:border-slate-700 dark:bg-slate-800/60 dark:hover:border-indigo-500"
                >
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      {acc.label}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      {acc.desc}
                    </div>
                  </div>
                  <ShieldCheck className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
