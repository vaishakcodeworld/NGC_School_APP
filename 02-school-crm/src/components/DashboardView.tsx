"use client";

import React, { useState } from "react";
import {
  Users,
  CalendarCheck,
  IndianRupee,
  UserPlus,
  Plus,
  Bell,
  ArrowRight,
  Clock,
  TrendingUp,
  CheckCircle2,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  Legend,
} from "recharts";
import { useApp } from "./AppContext";
import { formatINR } from "@/lib/i18n";
import { isModuleEnabled, EDITION_META, hasPermission } from "@/lib/entitlements";
import { WEEKLY_ATTENDANCE_DATA, MONTHLY_FEE_DATA } from "@/lib/demo-store";

export function DashboardView() {
  const {
    t,
    edition,
    role,
    user,
    theme,
    students,
    staff,
    enquiries,
    fees,
    exams,
    notices,
    homework,
    workflows,
    attendanceToday,
    setActiveModule,
    switchEdition,
  } = useApp();
  const [selectedChildId, setSelectedChildId] = useState<string>("all");

  const presentCount = Object.values(attendanceToday).filter((v) => v === "present" || v === "late").length;
  const attendancePct = students.length ? ((presentCount / students.length) * 100).toFixed(1) : "0.0";
  const totalCollected = students.reduce((sum, s) => sum + s.feePaid, 0);
  const totalDue = students.reduce((sum, s) => sum + Math.max(0, s.feeDue - s.feePaid), 0);
  const activeEnquiries = enquiries.filter((e) => e.stage !== "enrolled" && e.stage !== "lost").length;
  const pendingWorkflows = workflows.filter((w) => w.status === "pending").length;
  const crmEnabled = isModuleEnabled(edition, "admission_crm");
  const isAdmin = role === "owner" || role === "principal";

  const gridStroke = theme === "dark" ? "#1e293b" : "#e2e8f0";
  const tickFill = theme === "dark" ? "#94a3b8" : "#64748b";
  const tooltipStyle = {
    backgroundColor: theme === "dark" ? "#0f172a" : "#ffffff",
    borderColor: theme === "dark" ? "#334155" : "#e2e8f0",
    borderRadius: "8px",
    fontSize: "12px",
    color: theme === "dark" ? "#f1f5f9" : "#0f072a",
  };

  // Dedicated Unified Family Parent Dashboard (1 or more linked children in one view)
  if (role === "parent") {
    const visibleChildren =
      selectedChildId === "all"
        ? students
        : students.filter((c) => c.id === selectedChildId);
    const visibleChildIds = new Set(visibleChildren.map((c) => c.id));
    const visibleClasses = new Set(visibleChildren.map((c) => c.className));
    const avgAtt = visibleChildren.length
      ? (visibleChildren.reduce((s, c) => s + c.attendancePct, 0) / visibleChildren.length).toFixed(1)
      : "0.0";
    const familyPaid = visibleChildren.reduce((s, c) => s + c.feePaid, 0);
    const familyDue = visibleChildren.reduce((s, c) => s + Math.max(0, c.feeDue - c.feePaid), 0);
    const childFees = fees.filter((f) => visibleChildIds.has(f.studentId));
    const childHomework = homework.filter((h) => visibleClasses.has(h.className));
    const childMarks = exams.flatMap((ex) =>
      ex.marks
        .filter((m) => visibleChildIds.has(m.studentId))
        .map((m) => ({ ...m, examName: ex.name }))
    );

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Welcome, {user?.fullName}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Unified Family Dashboard — All your linked children ({students.length}) in one view
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
            <Users className="h-3.5 w-3.5" /> {students.length} Linked {students.length === 1 ? "Child" : "Children"}
          </span>
        </div>

        {/* Family Child Switcher Pills */}
        {students.length > 1 && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-[#111827]">
            <button
              onClick={() => setSelectedChildId("all")}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                selectedChildId === "all"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              All Children ({students.length})
            </button>
            {students.map((c) => (
              <button
                key={c.id}
                onClick={() => setSelectedChildId(c.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  selectedChildId === c.id
                    ? "bg-teal-600 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                }`}
              >
                {c.name} ({c.className}-{c.section})
              </button>
            ))}
          </div>
        )}

        {/* Combined Family KPI Strip */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard label="Linked Children" value={visibleChildren.length.toString()} sub="Active enrollments" trend="Family" icon={Users} accent="indigo" />
          <KpiCard label="Average Attendance" value={`${avgAtt}%`} sub="Across selected children" trend="Live" icon={CalendarCheck} accent="teal" />
          <KpiCard label="Total Fees Paid" value={formatINR(familyPaid)} sub={`${childFees.length} receipts`} trend="Paid" icon={IndianRupee} accent="teal" />
          <KpiCard label="Total Fee Pending" value={formatINR(familyDue)} sub="Combined balance" trend={familyDue > 0 ? "Due" : "Clear"} icon={IndianRupee} accent="amber" />
        </div>

        {/* Linked Children Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleChildren.map((child) => {
            const pending = Math.max(0, child.feeDue - child.feePaid);
            const todayStatus = attendanceToday[child.id] ?? "present";
            return (
              <div key={child.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#111827]">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-base font-bold text-slate-900 dark:text-white">{child.name}</div>
                    <div className="text-xs text-slate-500">{child.admissionNo} • {child.className}-{child.section}</div>
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                    todayStatus === "present"
                      ? "bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300"
                      : todayStatus === "absent"
                      ? "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
                      : "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                  }`}>
                    {todayStatus}
                  </span>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-800/50">
                  <div>
                    <div className="text-slate-500">Attendance</div>
                    <div className="mt-0.5 text-sm font-bold tabular-nums text-teal-600">{child.attendancePct}%</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Paid</div>
                    <div className="mt-0.5 text-sm font-bold tabular-nums text-slate-900 dark:text-white">{formatINR(child.feePaid)}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Pending</div>
                    <div className="mt-0.5 text-sm font-bold tabular-nums text-amber-600">{formatINR(pending)}</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Receipts + Notices + Homework/Results */}
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Family Fee Receipts</h3>
              <button onClick={() => setActiveModule("fees")} className="text-xs font-semibold text-indigo-600 hover:underline">
                View All
              </button>
            </div>
            <div className="space-y-2">
              {childFees.slice(0, 5).map((f) => (
                <div key={f.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/50">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">{f.studentName} • {f.feeHead}</div>
                    <div className="text-[11px] text-slate-500">{f.receiptNo} • {f.date} ({f.method})</div>
                  </div>
                  <span className="font-bold tabular-nums text-teal-600">{formatINR(f.amount)}</span>
                </div>
              ))}
              {childFees.length === 0 && <div className="text-xs text-slate-400">No fee receipts yet.</div>}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">School Notices</h3>
              <button onClick={() => setActiveModule("notices")} className="text-xs font-semibold text-indigo-600 hover:underline">
                View All
              </button>
            </div>
            <div className="space-y-2">
              {notices.slice(0, 4).map((n) => (
                <div key={n.id} className="rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/50">
                  <div className="font-semibold text-slate-900 dark:text-white">{n.title}</div>
                  <div className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">{n.body}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {(childHomework.length > 0 || childMarks.length > 0) && (
          <div className="grid gap-6 lg:grid-cols-2">
            {childHomework.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
                <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">Homework for Linked Classes</h3>
                <div className="space-y-2">
                  {childHomework.slice(0, 4).map((h) => (
                    <div key={h.id} className="flex items-center justify-between rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-800/50">
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white">{h.title}</div>
                        <div className="text-slate-500">{h.subject} • {h.className}-{h.section}</div>
                      </div>
                      <span className="font-semibold text-indigo-600">Due {h.dueDate}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {childMarks.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
                <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">Exam Results</h3>
                <div className="space-y-2">
                  {childMarks.slice(0, 5).map((m) => (
                    <div key={m.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/50">
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white">{m.studentName} • {m.subject}</div>
                        <div className="text-[11px] text-slate-500">{m.examName}</div>
                      </div>
                      <span className="rounded-full bg-teal-50 px-2.5 py-0.5 font-bold text-teal-700 dark:bg-teal-500/15 dark:text-teal-300">
                        {m.marksObtained}/{m.maxMarks} ({m.grade})
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {t.navDashboard}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {EDITION_META[edition].tagline}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {pendingWorkflows > 0 && isAdmin && (
            <button
              onClick={() => setActiveModule("hr_payroll")}
              className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700 hover:bg-amber-100 dark:bg-amber-500/15 dark:text-amber-300"
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> {pendingWorkflows} Pending Approvals
            </button>
          )}
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-white shadow-sm"
            style={{ backgroundColor: EDITION_META[edition].accentColor }}
          >
            Stage {EDITION_META[edition].stage}: {EDITION_META[edition].name}
          </span>
        </div>
      </div>

      {/* 4 Crisp KPI Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label={t.totalStudents}
          value={students.length.toString()}
          sub={`${staff.length} ${t.totalTeachers}`}
          trend="Active"
          icon={Users}
          accent="indigo"
        />
        <KpiCard
          label={t.presentToday}
          value={`${attendancePct}%`}
          sub={`${presentCount} / ${students.length} present`}
          trend="Live DB"
          icon={CalendarCheck}
          accent="teal"
        />
        <KpiCard
          label={t.feeCollected}
          value={formatINR(totalCollected)}
          sub={`${t.pendingFees}: ${formatINR(totalDue)}`}
          trend="INR"
          icon={IndianRupee}
          accent="teal"
        />
        <KpiCard
          label={crmEnabled ? t.activeEnquiries : t.pendingFees}
          value={crmEnabled ? activeEnquiries.toString() : formatINR(totalDue)}
          sub={crmEnabled ? "10-stage CRM pipeline" : "Available for follow-up"}
          trend={crmEnabled ? "CRM" : "Due"}
          icon={crmEnabled ? UserPlus : IndianRupee}
          accent={crmEnabled ? "indigo" : "amber"}
        />
      </div>

      {/* Quick Actions Strip (Role-Filtered) */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-[#111827]">
        <span className="mr-1 px-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
          {t.quickActions}:
        </span>
        {hasPermission(role, "students", "create") && (
          <button
            onClick={() => setActiveModule("students")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" /> {t.addStudent}
          </button>
        )}
        {hasPermission(role, "attendance", "create") && (
          <button
            onClick={() => setActiveModule("attendance")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <CalendarCheck className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" /> {t.markAttendance}
          </button>
        )}
        {hasPermission(role, "fees_basic", "create") && (
          <button
            onClick={() => setActiveModule("fees")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <IndianRupee className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" /> {t.recordFee}
          </button>
        )}
        {hasPermission(role, "notices", "create") && (
          <button
            onClick={() => setActiveModule("notices")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Bell className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" /> {t.navNotices}
          </button>
        )}
        {crmEnabled && hasPermission(role, "admission_crm", "create") && (
          <button
            onClick={() => setActiveModule("admissions")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-700 transition hover:bg-teal-100 dark:border-teal-500/30 dark:bg-teal-500/10 dark:text-teal-300"
          >
            <UserPlus className="h-3.5 w-3.5" /> {t.newEnquiry}
          </button>
        )}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                {t.attendanceOverview}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Average weekly presence across classes
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-700 dark:bg-teal-500/15 dark:text-teal-300">
              <TrendingUp className="h-3 w-3" /> {attendancePct}% today
            </span>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={WEEKLY_ATTENDANCE_DATA}>
                <defs>
                  <linearGradient id="attFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0d9488" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#0d9488" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: tickFill }} axisLine={false} tickLine={false} />
                <YAxis domain={[85, 100]} tick={{ fontSize: 11, fill: tickFill }} axisLine={false} tickLine={false} unit="%" />
                <Tooltip contentStyle={tooltipStyle} />
                <Area type="monotone" dataKey="present" stroke="#0d9488" strokeWidth={2.5} fill="url(#attFill)" name="Present %" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                {t.feeOverview}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Monthly Collected vs Pending (₹ Lakhs)
              </p>
            </div>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={MONTHLY_FEE_DATA}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: tickFill }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: tickFill }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                <Bar dataKey="collected" name="Collected (₹L)" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                <Bar dataKey="pending" name="Pending (₹L)" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom 2-Column Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              {t.recentNotices}
            </h3>
            <button
              onClick={() => setActiveModule("notices")}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
            >
              View All <ArrowRight className="h-3 w-3" />
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {notices.slice(0, 4).map((n) => (
              <div key={n.id} className="py-3 first:pt-1 last:pb-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {n.title}
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      n.priority === "urgent"
                        ? "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
                        : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                    }`}
                  >
                    {n.audience}
                  </span>
                </div>
                <p className="mt-0.5 line-clamp-1 text-xs text-slate-500 dark:text-slate-400">
                  {n.body}
                </p>
                <div className="mt-1 flex items-center gap-2 text-[10px] text-slate-400">
                  <Clock className="h-3 w-3" />
                  <span>{n.publishedAt}</span>
                  <span>• {n.channel}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              {crmEnabled ? "Upcoming Admission Follow-ups" : "Upgrade to School CRM"}
            </h3>
            {crmEnabled && (
              <button
                onClick={() => setActiveModule("admissions")}
                className="inline-flex items-center gap-1 text-xs font-semibold text-teal-600 hover:text-teal-700 dark:text-teal-400"
              >
                Open Pipeline <ArrowRight className="h-3 w-3" />
              </button>
            )}
          </div>

          {crmEnabled ? (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {enquiries.slice(0, 4).map((e) => (
                <div key={e.id} className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                      {e.studentName} <span className="text-xs text-slate-400">• {e.interestedClass}</span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Parent: {e.parentName} • Follow-up: {e.followUpDate}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-semibold capitalize text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                    {e.stage.replace(/_/g, " ")}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex h-44 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center dark:border-slate-700 dark:bg-slate-800/40">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                Unlock Admission Enquiry CRM, 10-Stage Pipeline & Parent Portal
              </p>
              <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
                Upgrade anytime without losing your existing student, staff, attendance or fee data.
              </p>
              {isAdmin && (
                <button
                  onClick={() => switchEdition("school_crm")}
                  className="mt-3 rounded-lg bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-700"
                >
                  Upgrade to School CRM
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  sub,
  trend,
  icon: Icon,
  accent,
}: {
  label: string;
  value: string;
  sub: string;
  trend: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: "indigo" | "teal" | "amber";
}) {
  const accentStyles = {
    indigo: "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400",
    teal: "bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-400",
    amber: "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400",
  };
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 transition hover:border-slate-300 dark:border-slate-800 dark:bg-[#111827] dark:hover:border-slate-700">
      <div className="flex items-start justify-between">
        <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${accentStyles[accent]}`}>
          <Icon className="h-5 w-5" />
        </div>
        <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-700 dark:bg-teal-500/15 dark:text-teal-300">
          {trend}
        </span>
      </div>
      <div className="mt-4">
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</div>
        <div className="mt-1 text-2xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-white">
          {value}
        </div>
        <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{sub}</div>
      </div>
    </div>
  );
}
