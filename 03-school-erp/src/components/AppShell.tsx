"use client";

import React, { useState } from "react";
import {
  LayoutDashboard,
  Users,
  UserCheck,
  Briefcase,
  BookOpen,
  CalendarCheck,
  IndianRupee,
  Bell,
  FileBarChart2,
  Settings,
  UserPlus,
  MessageSquare,
  ClipboardList,
  CalendarDays,
  Award,
  Bus,
  ShieldCheck,
  Library,
  Building2,
  Package,
  FileBadge2,
  GraduationCap,
  Search,
  Sun,
  Moon,
  Globe,
  Lock,
  Menu,
  X,
  ChevronDown,
  LogOut,
  Wifi,
  WifiOff,
  RefreshCw,
} from "lucide-react";
import { useApp } from "./AppContext";
import {
  isModuleEnabled,
  getRequiredEditionForModule,
  EDITION_META,
  hasPermission,
} from "@/lib/entitlements";
import { SUPPORTED_LOCALES } from "@/lib/i18n";
import type { EditionCode, ModuleKey, SupportedLocale } from "@/lib/shared-types";

export interface NavItemDef {
  id: string;
  moduleKey: ModuleKey;
  labelKey: keyof typeof import("@/lib/i18n").TRANSLATIONS.en;
  icon: React.ComponentType<{ className?: string }>;
  group: "core" | "crm" | "erp" | "system";
}

export const NAV_ITEMS: NavItemDef[] = [
  // Edition 1: Core Dashboard
  { id: "dashboard", moduleKey: "dashboard", labelKey: "navDashboard", icon: LayoutDashboard, group: "core" },
  { id: "students", moduleKey: "students", labelKey: "navStudents", icon: Users, group: "core" },
  { id: "parents", moduleKey: "parents", labelKey: "navParents", icon: UserCheck, group: "core" },
  { id: "staff", moduleKey: "staff", labelKey: "navStaff", icon: Briefcase, group: "core" },
  { id: "academics", moduleKey: "academics", labelKey: "navAcademics", icon: BookOpen, group: "core" },
  { id: "attendance", moduleKey: "attendance", labelKey: "navAttendance", icon: CalendarCheck, group: "core" },
  { id: "fees", moduleKey: "fees_basic", labelKey: "navFees", icon: IndianRupee, group: "core" },
  { id: "notices", moduleKey: "notices", labelKey: "navNotices", icon: Bell, group: "core" },
  // Edition 2: School CRM
  { id: "admissions", moduleKey: "admission_crm", labelKey: "navAdmissions", icon: UserPlus, group: "crm" },
  { id: "communication", moduleKey: "communication", labelKey: "navCommunication", icon: MessageSquare, group: "crm" },
  { id: "homework", moduleKey: "homework", labelKey: "navHomework", icon: ClipboardList, group: "crm" },
  { id: "timetable", moduleKey: "timetable", labelKey: "navTimetable", icon: CalendarDays, group: "crm" },
  { id: "exams", moduleKey: "exams_standard", labelKey: "navExams", icon: Award, group: "crm" },
  { id: "parent_portal", moduleKey: "parent_portal", labelKey: "navParentPortal", icon: GraduationCap, group: "crm" },
  // Edition 3: Complete ERP
  { id: "hr_payroll", moduleKey: "hr_payroll", labelKey: "navHrPayroll", icon: Briefcase, group: "erp" },
  { id: "transport", moduleKey: "transport", labelKey: "navTransport", icon: Bus, group: "erp" },
  { id: "safety", moduleKey: "safety_gatekeeper", labelKey: "navSafety", icon: ShieldCheck, group: "erp" },
  { id: "library", moduleKey: "library", labelKey: "navLibrary", icon: Library, group: "erp" },
  { id: "hostel", moduleKey: "hostel", labelKey: "navHostel", icon: Building2, group: "erp" },
  { id: "inventory", moduleKey: "inventory", labelKey: "navInventory", icon: Package, group: "erp" },
  { id: "certificates", moduleKey: "certificates", labelKey: "navCertificates", icon: FileBadge2, group: "erp" },
  // System
  { id: "reports", moduleKey: "reports", labelKey: "navReports", icon: FileBarChart2, group: "system" },
  { id: "settings", moduleKey: "settings", labelKey: "navSettings", icon: Settings, group: "system" },
];

const GROUP_LABELS: Record<string, string> = {
  core: "Core • Dashboard",
  crm: "Growth • CRM",
  erp: "Enterprise • ERP",
  system: "System",
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    user,
    edition,
    licence,
    switchEdition,
    locale,
    setLocale,
    t,
    theme,
    toggleTheme,
    role,
    activeModule,
    setActiveModule,
    globalSearch,
    setGlobalSearch,
    branding,
    notices,
    isOnline,
    offlineQueueCount,
    syncOfflineQueue,
    toast,
    signOut,
  } = useApp();

  const [mobileOpen, setMobileOpen] = useState(false);

  const edMeta = EDITION_META[edition];
  const isAdmin = role === "owner" || role === "principal";
  const initials = (user?.fullName || "NG")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const groups: Array<"core" | "crm" | "erp" | "system"> = ["core","crm","erp","system"];

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col">
      {/* Brand Header */}
      <div className="flex h-16 items-center gap-3 border-b border-slate-200 px-4 dark:border-slate-800">
        <div
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white font-bold text-sm shadow-sm"
          style={{ backgroundColor: branding.primaryColor }}
        >
          {branding.shortName.slice(0, 3)}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate font-display text-sm font-bold text-slate-900 dark:text-white">
            {branding.schoolName}
          </div>
          <div className="flex items-center gap-1.5">
            <span
              className="inline-block rounded-full px-1.5 py-0.5 text-[10px] font-semibold text-white"
              style={{ backgroundColor: edMeta.accentColor }}
            >
              {edMeta.shortName}
            </span>
            <span className="text-[10px] text-slate-500 dark:text-slate-400">
              {licence?.validSignature ? "Signed ✓" : "v5.0"}
            </span>
          </div>
        </div>
        <button
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 lg:hidden dark:hover:bg-slate-800"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Grouped Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {groups.map((grp) => {
          const items = NAV_ITEMS.filter((i) => {
            if (i.group !== grp) return false;
            // Hide modules the user's role cannot view at all unless it's an upgrade prompt for admin
            const rolePermitted = hasPermission(role, i.moduleKey, "view");
            if (!rolePermitted && !isAdmin) return false;
            return true;
          });
          if (items.length === 0) return null;
          return (
            <div key={grp}>
              <div className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {GROUP_LABELS[grp]}
              </div>
              <div className="space-y-0.5">
                {items.map((item) => {
                  const Icon = item.icon;
                  const unlocked = isModuleEnabled(edition, item.moduleKey);
                  const active = activeModule === item.id;
                  const reqEd = getRequiredEditionForModule(item.moduleKey);
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        setActiveModule(item.id);
                        setMobileOpen(false);
                      }}
                      className={`group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium transition-colors ${
                        active
                          ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                          : unlocked
                          ? "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white"
                          : "text-slate-400 hover:bg-slate-50 dark:text-slate-500 dark:hover:bg-slate-800/40"
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active
                            ? "text-indigo-600 dark:text-indigo-400"
                            : unlocked
                            ? "text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300"
                            : "text-slate-300 dark:text-slate-600"
                        }`}
                      />
                      <span className="truncate flex-1">{t[item.labelKey]}</span>
                      {!unlocked && (
                        <span
                          className="inline-flex items-center gap-0.5 rounded px-1 py-0.5 text-[9px] font-semibold bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400"
                          title={`Requires ${EDITION_META[reqEd].name}`}
                        >
                          <Lock className="h-2.5 w-2.5" />
                          {reqEd === "school_crm" ? "CRM" : "ERP"}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Footer Info */}
      <div className="border-t border-slate-200 p-3 dark:border-slate-800">
        <div className="rounded-lg bg-slate-50 p-2.5 dark:bg-slate-800/60">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700 dark:text-slate-200">
            <span>Self-Hosted DB</span>
            <span className="text-teal-600 dark:text-teal-400">Encrypted</span>
          </div>
          <div className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
            {branding.board} • {branding.currency} • {branding.timezone}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 rounded-xl border px-4 py-3 text-xs font-semibold shadow-lg transition ${
            toast.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200"
              : toast.type === "info"
              ? "border-indigo-200 bg-indigo-50 text-indigo-800 dark:border-indigo-800 dark:bg-indigo-950 dark:text-indigo-200"
              : "border-teal-200 bg-teal-50 text-teal-800 dark:border-teal-800 dark:bg-teal-950 dark:text-teal-200"
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-slate-200 bg-white lg:block dark:border-slate-800 dark:bg-[#111827] print:hidden">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden print:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 w-64 bg-white shadow-xl dark:bg-[#111827]">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Layout */}
      <div className="lg:pl-60 print:pl-0">
        {/* Top Utility Bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur-md lg:px-6 dark:border-slate-800 dark:bg-[#111827]/90 print:hidden">
          <div className="flex flex-1 items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="relative hidden max-w-xs flex-1 md:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:focus:bg-slate-800"
              />
            </div>

            <span className="hidden rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 xl:inline-flex dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
              AY {branding.academicYear}
            </span>

            {/* Online & Sync Indicator */}
            <div className="hidden items-center gap-1.5 sm:flex">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  isOnline
                    ? "bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300"
                    : "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                }`}
              >
                {isOnline ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
                {isOnline ? "Synced" : "Offline"}
              </span>
              {offlineQueueCount > 0 && isOnline && (
                <button
                  onClick={syncOfflineQueue}
                  className="inline-flex items-center gap-1 rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-indigo-700"
                >
                  <RefreshCw className="h-2.5 w-2.5" /> Sync ({offlineQueueCount})
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Edition Switcher Pill (Admin only triggers signed licence transition) */}
            {isAdmin ? (
              <div
                className="hidden sm:flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-800"
                role="group"
                aria-label="Edition Switcher"
              >
                {(["school_dashboard", "school_crm", "school_erp"] as EditionCode[]).map((code) => {
                  const active = edition === code;
                  const label = code === "school_dashboard" ? "Dashboard" : code === "school_crm" ? "CRM" : "ERP";
                  return (
                    <button
                      key={code}
                      onClick={() => switchEdition(code)}
                      className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                        active
                          ? "bg-white text-indigo-700 shadow-sm dark:bg-indigo-600 dark:text-white"
                          : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            ) : (
              <span
                className="hidden sm:inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold text-white"
                style={{ backgroundColor: edMeta.accentColor }}
              >
                {edMeta.shortName}
              </span>
            )}

            {/* 7-Language Selector */}
            <div className="relative flex items-center">
              <Globe className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
              <select
                value={locale}
                onChange={(e) => setLocale(e.target.value as SupportedLocale)}
                aria-label="Language Switcher"
                className="h-9 appearance-none rounded-lg border border-slate-200 bg-white pl-7 pr-6 text-xs font-medium text-slate-700 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {SUPPORTED_LOCALES.map((loc) => (
                  <option key={loc.code} value={loc.code}>
                    {loc.nativeName} ({loc.code.toUpperCase()})
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-1.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            </div>

            {/* Dark / Light Mode Toggle */}
            <button
              onClick={toggleTheme}
              title={theme === "light" ? t.darkMode : t.lightMode}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-400 dark:hover:bg-slate-700"
              aria-label="Toggle theme"
            >
              {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>

            {/* Notifications */}
            <button
              onClick={() => setActiveModule("notices")}
              className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {notices.some((n) => n.priority === "urgent") && (
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-slate-800" />
              )}
            </button>

            {/* User Pill + Sign Out */}
            <div className="flex items-center gap-2 border-l border-slate-200 pl-2.5 dark:border-slate-700">
              <div
                className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold text-white"
                style={{ backgroundColor: branding.primaryColor }}
              >
                {initials}
              </div>
              <div className="hidden md:block leading-tight">
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                  {user?.fullName}
                </div>
                <div className="text-[10px] capitalize text-slate-500 dark:text-slate-400">
                  {role}
                </div>
              </div>
              <button
                onClick={signOut}
                title="Sign Out"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
                aria-label="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="mx-auto max-w-[1440px] p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
