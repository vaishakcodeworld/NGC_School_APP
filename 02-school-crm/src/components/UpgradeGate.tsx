"use client";

import React from "react";
import { Lock, ArrowUpRight, ShieldCheck } from "lucide-react";
import { EDITION_META } from "@/lib/entitlements";
import type { EditionCode } from "@/lib/shared-types";
import { useApp } from "./AppContext";

export function UpgradeGate({
  moduleTitle,
  requiredEdition,
  features,
}: {
  moduleTitle: string;
  requiredEdition: EditionCode;
  features: string[];
}) {
  const { t, edition, switchEdition, role } = useApp();
  const targetMeta = EDITION_META[requiredEdition];
  const canUpgrade = role === "owner" || role === "principal";

  return (
    <div className="mx-auto max-w-2xl py-10">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-[#111827]">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
          <Lock className="h-6 w-6" />
        </div>

        <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
          Current: {EDITION_META[edition].name}
        </span>

        <h2 className="mt-3 font-display text-xl font-bold text-slate-900 dark:text-white">
          {moduleTitle} — {t.upgradeRequired}
        </h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          <strong>{moduleTitle}</strong> {t.upgradeDesc}
        </p>

        <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/40">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Included in {targetMeta.name}
          </div>
          <ul className="grid gap-1.5 sm:grid-cols-2 text-sm text-slate-700 dark:text-slate-300">
            {features.map((f) => (
              <li key={f} className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
                <span>{f}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          {canUpgrade ? (
            <button
              onClick={() => switchEdition(requiredEdition)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              Upgrade & Activate: {targetMeta.name}
              <ArrowUpRight className="h-4 w-4" />
            </button>
          ) : (
            <span className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
              Ask your School Owner / Principal to upgrade to {targetMeta.name}
            </span>
          )}
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Contact NexGenCodify for signed licence upgrade. Zero data loss guaranteed.
          </span>
        </div>
      </div>
    </div>
  );
}
