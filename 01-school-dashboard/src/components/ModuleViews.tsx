"use client";

import React, { useState } from "react";
import {
  Plus,
  Download,
  CheckCircle2,
  XCircle,
  Clock,
  Printer,
  DatabaseBackup,
  KeyRound,
  Upload,
  UserCheck,
  Award,
  BookOpen,
  ArrowRightCircle,
  ShieldCheck,
} from "lucide-react";
import { useApp } from "./AppContext";
import { formatINR } from "@/lib/i18n";
import { EDITION_META, hasPermission } from "@/lib/entitlements";
import { ADMISSION_PIPELINE_STAGES } from "@/lib/demo-store";
import type {
  AdmissionStage,
  EditionCode,
  FeeTransaction,
  StudentRecord,
} from "@/lib/shared-types";

export function StudentsView() {
  const { students, addStudent, role, globalSearch, branding, refreshData, notify } = useApp();
  const [query, setQuery] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [csvText, setCsvText] = useState(
    "name,className,section,parentName,parentPhone,feeDue\nSiddharth Rao,Grade 5,A,Mohan Rao,+91 98450 99881,40000"
  );
  const [importPreview, setImportPreview] = useState<{
    validCount: number;
    errorCount: number;
    errors: Array<{ row: number; reason: string }>;
  } | null>(null);
  const [selectedStudent, setSelectedStudent] = useState<StudentRecord | null>(null);
  const [form, setForm] = useState({ name: "", className: "Grade 6", section: "A", parentName: "", parentPhone: "" });

  const canCreate = hasPermission(role, "students", "create");
  const canExport = hasPermission(role, "students", "export");
  const effectiveQuery = (query || globalSearch).trim().toLowerCase();

  const filtered = students.filter(
    (s) =>
      !effectiveQuery ||
      s.name.toLowerCase().includes(effectiveQuery) ||
      s.admissionNo.toLowerCase().includes(effectiveQuery) ||
      s.className.toLowerCase().includes(effectiveQuery) ||
      s.parentName.toLowerCase().includes(effectiveQuery)
  );

  const exportCSV = () => {
    const header = "AdmissionNo,Name,Class,Section,Parent,Phone,FeeDue,FeePaid,AttendancePct\n";
    const rows = filtered
      .map(
        (s) =>
          `${s.admissionNo},"${s.name}",${s.className},${s.section},"${s.parentName}",${s.parentPhone},${s.feeDue},${s.feePaid},${s.attendancePct}`
      )
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "students_export.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const ok = await addStudent({
      name: form.name,
      className: form.className,
      section: form.section,
      parentName: form.parentName || "Guardian",
      parentPhone: form.parentPhone || "+91 98450 00000",
    });
    if (ok) {
      setForm({ name: "", className: "Grade 6", section: "A", parentName: "", parentPhone: "" });
      setShowAdd(false);
    }
  };

  const parseCsvRows = () => {
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) return [];
    const headers = lines[0].split(",").map((h) => h.trim());
    return lines.slice(1).map((line) => {
      const cols = line.split(",").map((c) => c.trim());
      const obj: Record<string, string | number> = {};
      headers.forEach((h, i) => {
        obj[h] = h === "feeDue" ? Number(cols[i] || 40000) : cols[i] ?? "";
      });
      return obj;
    });
  };

  const runImport = async (dryRun: boolean) => {
    const rows = parseCsvRows();
    const res = await fetch("/api/v1/students/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rows, dryRun }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify("error", data.error || "Import failed");
      return;
    }
    if (dryRun) {
      setImportPreview(data);
    } else {
      setImportPreview(null);
      setShowImport(false);
      await refreshData();
      notify("success", `Imported ${data.imported} students into database`);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            {role === "parent" ? "Linked Student Profiles" : "Students Directory"}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {filtered.length} persistent database records in active academic year
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by name, ID, class..."
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          {canExport && (
            <button
              onClick={exportCSV}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" /> CSV
            </button>
          )}
          {canCreate && (
            <>
              <button
                onClick={() => setShowImport((v) => !v)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Upload className="h-3.5 w-3.5" /> Bulk Import
              </button>
              <button
                onClick={() => setShowAdd((v) => !v)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-3.5 w-3.5" /> Add Student
              </button>
            </>
          )}
        </div>
      </div>

      {showAdd && (
        <form onSubmit={handleAdd} className="grid gap-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 sm:grid-cols-6 dark:border-indigo-500/30 dark:bg-indigo-500/10">
          <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Student Full Name" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
          <input value={form.className} onChange={(e) => setForm({ ...form, className: e.target.value })} placeholder="Class (e.g. Grade 6)" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
          <input value={form.section} onChange={(e) => setForm({ ...form, section: e.target.value })} placeholder="Section" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
          <input value={form.parentName} onChange={(e) => setForm({ ...form, parentName: e.target.value })} placeholder="Parent Name" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
          <input value={form.parentPhone} onChange={(e) => setForm({ ...form, parentPhone: e.target.value })} placeholder="Parent Phone" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
          <button type="submit" className="h-9 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-700">Save Student</button>
        </form>
      )}

      {showImport && (
        <div className="space-y-3 rounded-xl border border-teal-200 bg-teal-50/40 p-4 dark:border-teal-500/30 dark:bg-teal-500/10">
          <div className="text-xs font-bold text-slate-800 dark:text-white">
            Validated CSV Student Import (Checks duplicates & missing columns before commit)
          </div>
          <textarea
            rows={4}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white p-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => runImport(true)} className="rounded-lg border border-teal-600 px-3 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-100 dark:text-teal-300">
              1. Validate & Preview
            </button>
            <button onClick={() => runImport(false)} className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700">
              2. Commit Import
            </button>
            {importPreview && (
              <span className="text-xs text-slate-600 dark:text-slate-300">
                Valid: <strong>{importPreview.validCount}</strong> • Errors: <strong>{importPreview.errorCount}</strong>
              </span>
            )}
          </div>
        </div>
      )}

      {selectedStudent && (
        <div className="rounded-xl border-2 border-indigo-200 bg-white p-5 shadow-sm dark:border-indigo-700 dark:bg-[#111827]">
          <div className="flex items-start justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">{branding.schoolName} • Student Profile</div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">{selectedStudent.name}</h2>
              <div className="text-xs text-slate-500">{selectedStudent.admissionNo} • {selectedStudent.className}-{selectedStudent.section}</div>
            </div>
            <div className="flex gap-2 print:hidden">
              <button onClick={() => window.print()} className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white">
                <Printer className="h-3.5 w-3.5" /> Print PDF
              </button>
              <button onClick={() => setSelectedStudent(null)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold dark:border-slate-700">
                Close
              </button>
            </div>
          </div>
          <div className="mt-3 grid gap-3 text-xs sm:grid-cols-4">
            <div><span className="text-slate-400">DOB:</span> <strong>{selectedStudent.dob}</strong></div>
            <div><span className="text-slate-400">Guardian:</span> <strong>{selectedStudent.parentName}</strong></div>
            <div><span className="text-slate-400">Phone:</span> <strong>{selectedStudent.parentPhone}</strong></div>
            <div><span className="text-slate-400">Fee Paid / Due:</span> <strong>{formatINR(selectedStudent.feePaid)} / {formatINR(selectedStudent.feeDue)}</strong></div>
          </div>
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3">Adm. No</th>
              <th className="px-4 py-3">Student Name</th>
              <th className="px-4 py-3">Class</th>
              <th className="px-4 py-3">Parent & Phone</th>
              <th className="px-4 py-3">Attendance</th>
              <th className="px-4 py-3">Fee Status</th>
              <th className="px-4 py-3">Profile</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((s) => {
              const pending = Math.max(0, s.feeDue - s.feePaid);
              return (
                <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-500 dark:text-slate-400">{s.admissionNo}</td>
                  <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">{s.name}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{s.className}-{s.section}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                    <div>{s.parentName}</div>
                    <div className="text-[10px] text-slate-400">{s.parentPhone}</div>
                  </td>
                  <td className="px-4 py-3 tabular-nums font-medium text-teal-600 dark:text-teal-400">{s.attendancePct}%</td>
                  <td className="px-4 py-3">
                    {pending <= 0 ? (
                      <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[10px] font-semibold text-teal-700 dark:bg-teal-500/15 dark:text-teal-300">Paid</span>
                    ) : (
                      <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">Due {formatINR(pending)}</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <button onClick={() => setSelectedStudent(s)} className="font-semibold text-indigo-600 hover:underline">
                      View / PDF
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ParentsView() {
  const { guardians, students, role, linkChildToParent } = useApp();
  const canEdit = hasPermission(role, "parents", "edit");
  const [selectedGuardianId, setSelectedGuardianId] = useState(guardians[0]?.id || "");
  const [selectedStudentId, setSelectedStudentId] = useState(students[0]?.id || "");

  const handleLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const gId = selectedGuardianId || guardians[0]?.id;
    const sId = selectedStudentId || students[0]?.id;
    if (!gId || !sId) return;
    await linkChildToParent(gId, sId);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-display text-xl font-bold text-slate-900 dark:text-white">
            <UserCheck className="h-5 w-5 text-indigo-600" /> Parents, Guardians & Sibling Links
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Multiple siblings share a single Parent Portal login & unified family dashboard
          </p>
        </div>
      </div>

      {canEdit && guardians.length > 0 && students.length > 0 && (
        <form onSubmit={handleLink} className="grid gap-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 sm:grid-cols-4 dark:border-indigo-500/30 dark:bg-indigo-500/10">
          <select
            value={selectedGuardianId || guardians[0]?.id}
            onChange={(e) => setSelectedGuardianId(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            {guardians.map((g) => (
              <option key={g.id} value={g.id}>Parent: {g.fullName} ({g.phone})</option>
            ))}
          </select>
          <select
            value={selectedStudentId || students[0]?.id}
            onChange={(e) => setSelectedStudentId(e.target.value)}
            className="h-9 sm:col-span-2 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            {students.map((s) => (
              <option key={s.id} value={s.id}>Child: {s.name} ({s.admissionNo} • {s.className}-{s.section})</option>
            ))}
          </select>
          <button type="submit" className="h-9 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-700">
            + Link Child / Sibling
          </button>
        </form>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {guardians.map((g) => (
          <div key={g.id} className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-sm font-bold text-slate-900 dark:text-white">{g.fullName}</div>
                <div className="mt-0.5 text-xs text-slate-500">{g.phone}{g.email ? ` • ${g.email}` : ""}</div>
              </div>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                g.children.length > 1
                  ? "bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300"
                  : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              }`}>
                {g.children.length} {g.children.length === 1 ? "Child" : "Siblings"}
              </span>
            </div>
            <div className="mt-3 space-y-2">
              {g.children.map((c) => (
                <div key={c.id} className="rounded-lg bg-slate-50 p-2.5 text-xs dark:bg-slate-800/50">
                  <div className="font-semibold text-indigo-600 dark:text-indigo-400">{c.name}</div>
                  <div className="text-[11px] text-slate-500">{c.className}-{c.section} • {c.admissionNo}</div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AcademicsView() {
  const { academicYears, subjects, addSubject, role } = useApp();
  const [form, setForm] = useState({ code: "", name: "", className: "Grade 8", teacher: "" });
  const canCreate = hasPermission(role, "academics", "create");

  return (
    <div className="space-y-5">
      <h1 className="flex items-center gap-2 font-display text-xl font-bold text-slate-900 dark:text-white">
        <BookOpen className="h-5 w-5 text-indigo-600" /> Academic Years, Classes & Subjects
      </h1>

      <div className="grid gap-4 sm:grid-cols-2">
        {academicYears.map((ay) => (
          <div key={ay.id} className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900 dark:text-white">Academic Year {ay.name}</span>
              <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[10px] font-semibold text-teal-700 dark:bg-teal-500/15 dark:text-teal-300">
                {ay.isCurrent ? "Current Active" : ay.isClosed ? "Closed" : "Upcoming"}
              </span>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {ay.classes.map((c) => (
                <span key={c.id} className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium dark:border-slate-700 dark:bg-slate-800">
                  {c.name} ({c.sections.map((s) => s.name).join("/")})
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>

      {canCreate && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await addSubject(form);
            if (ok) setForm({ code: "", name: "", className: "Grade 8", teacher: "" });
          }}
          className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-5 dark:border-slate-800 dark:bg-[#111827]"
        >
          <input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="Code (e.g. PHY101)" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-800" />
          <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Subject Name" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-800" />
          <input value={form.className} onChange={(e) => setForm({ ...form, className: e.target.value })} placeholder="Class" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-800" />
          <input value={form.teacher} onChange={(e) => setForm({ ...form, teacher: e.target.value })} placeholder="Teacher Name" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-800" />
          <button type="submit" className="h-9 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-700">+ Add Subject</button>
        </form>
      )}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/50">
            <tr><th className="px-4 py-3">Code</th><th className="px-4 py-3">Subject</th><th className="px-4 py-3">Class</th><th className="px-4 py-3">Assigned Teacher</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {subjects.map((sub) => (
              <tr key={sub.id}><td className="px-4 py-3 font-mono text-[11px] text-indigo-600">{sub.code}</td><td className="px-4 py-3 font-semibold">{sub.name}</td><td className="px-4 py-3">{sub.className}</td><td className="px-4 py-3 text-slate-500">{sub.teacher || "—"}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AttendanceView() {
  const { students, attendanceToday, setAttendanceStatus, role } = useApp();
  const statuses: Array<"present" | "absent" | "late" | "excused"> = ["present", "absent", "late", "excused"];
  const canEdit = hasPermission(role, "attendance", "create");

  const exportRegister = () => {
    const header = "AdmissionNo,Student,Class,Status\n";
    const rows = students
      .map((s) => `${s.admissionNo},"${s.name}",${s.className}-${s.section},${attendanceToday[s.id] ?? "present"}`)
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `attendance_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">Daily Attendance</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            1-tap updates persisted to database & audit logs (auto-queues when offline)
          </p>
        </div>
        <button onClick={exportRegister} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800">
          <Download className="h-3.5 w-3.5" /> Export Register
        </button>
      </div>
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3">Adm. No</th>
              <th className="px-4 py-3">Student</th>
              <th className="px-4 py-3">Class</th>
              <th className="px-4 py-3">Today&apos;s Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {students.map((s) => {
              const current = attendanceToday[s.id] ?? "present";
              return (
                <tr key={s.id}>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-500">{s.admissionNo}</td>
                  <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">{s.name}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{s.className}-{s.section}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      {statuses.map((st) => (
                        <button
                          key={st}
                          disabled={!canEdit}
                          onClick={() => setAttendanceStatus(s.id, st)}
                          className={`rounded-full px-3 py-1 text-[11px] font-semibold capitalize transition disabled:opacity-60 ${
                            current === st
                              ? st === "present"
                                ? "bg-teal-600 text-white"
                                : st === "absent"
                                ? "bg-rose-600 text-white"
                                : st === "late"
                                ? "bg-amber-500 text-white"
                                : "bg-indigo-600 text-white"
                              : "border border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function FeesView() {
  const { students, fees, addFeePayment, role, branding } = useApp();
  const [studentId, setStudentId] = useState(students[0]?.id || "");
  const [amount, setAmount] = useState("5000");
  const [method, setMethod] = useState<"UPI" | "Cash" | "Card" | "NetBanking" | "Cheque">("UPI");
  const [feeHead, setFeeHead] = useState("Tuition Fee");
  const [receipt, setReceipt] = useState<FeeTransaction | null>(null);
  const canCreate = hasPermission(role, "fees_basic", "create");

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = studentId || students[0]?.id;
    const num = Number(amount);
    if (!targetId || !num || num <= 0) return;
    await addFeePayment({
      studentId: targetId,
      feeHead,
      amount: num,
      method,
    });
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">Fees & Receipts</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Atomic append-only payment transactions & immutable financial ledger entries (INR)
        </p>
      </div>

      {canCreate && (
        <form onSubmit={handlePay} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-5 dark:border-slate-800 dark:bg-[#111827]">
          <select value={studentId || students[0]?.id || ""} onChange={(e) => setStudentId(e.target.value)} className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white">
            {students.map((s) => (
              <option key={s.id} value={s.id}>{s.name} ({s.className})</option>
            ))}
          </select>
          <input value={feeHead} onChange={(e) => setFeeHead(e.target.value)} placeholder="Fee Head" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
          <input type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount (₹)" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
          <select value={method} onChange={(e) => setMethod(e.target.value as typeof method)} className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white">
            <option value="UPI">UPI</option>
            <option value="Cash">Cash</option>
            <option value="Card">Card</option>
            <option value="NetBanking">NetBanking</option>
            <option value="Cheque">Cheque</option>
          </select>
          <button type="submit" className="h-9 rounded-lg bg-teal-600 px-3 text-xs font-semibold text-white hover:bg-teal-700">Record Payment</button>
        </form>
      )}

      {receipt && (
        <div className="rounded-xl border-2 border-teal-200 bg-white p-6 shadow-sm dark:border-teal-700 dark:bg-[#111827]">
          <div className="flex items-start justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-teal-600">{branding.schoolName} • Official Fee Receipt</div>
              <div className="mt-1 font-mono text-base font-bold">{receipt.receiptNo}</div>
            </div>
            <div className="flex gap-2 print:hidden">
              <button onClick={() => window.print()} className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white">
                <Printer className="h-3.5 w-3.5" /> Print Receipt
              </button>
              <button onClick={() => setReceipt(null)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold dark:border-slate-700">
                Close
              </button>
            </div>
          </div>
          <div className="mt-4 grid gap-3 text-xs sm:grid-cols-3">
            <div><span className="text-slate-400">Student:</span> <strong>{receipt.studentName} ({receipt.className})</strong></div>
            <div><span className="text-slate-400">Fee Head:</span> <strong>{receipt.feeHead}</strong></div>
            <div><span className="text-slate-400">Amount Paid:</span> <strong className="text-teal-600">{formatINR(receipt.amount)}</strong></div>
            <div><span className="text-slate-400">Payment Mode:</span> <strong>{receipt.method}</strong></div>
            <div><span className="text-slate-400">Date:</span> <strong>{receipt.date}</strong></div>
            <div><span className="text-slate-400">Recorded By:</span> <strong>{receipt.recordedBy}</strong></div>
          </div>
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3">Receipt No</th>
              <th className="px-4 py-3">Student</th>
              <th className="px-4 py-3">Fee Head</th>
              <th className="px-4 py-3">Method</th>
              <th className="px-4 py-3">Amount</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Receipt</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {fees.map((f) => (
              <tr key={f.id}>
                <td className="px-4 py-3 font-mono text-[11px] text-indigo-600 dark:text-indigo-400">{f.receiptNo}</td>
                <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">{f.studentName}</td>
                <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{f.feeHead}</td>
                <td className="px-4 py-3"><span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">{f.method}</span></td>
                <td className="px-4 py-3 font-bold tabular-nums text-teal-600 dark:text-teal-400">{formatINR(f.amount)}</td>
                <td className="px-4 py-3 text-slate-500">{f.date}</td>
                <td className="px-4 py-3">
                  <button onClick={() => setReceipt(f)} className="font-semibold text-indigo-600 hover:underline">Print</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdmissionsCrmView() {
  const { enquiries, addEnquiry, moveEnquiryStage, convertEnquiryToStudent } = useApp();
  const [form, setForm] = useState({ studentName: "", parentName: "", phone: "", interestedClass: "Grade 1" });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.studentName.trim()) return;
    const ok = await addEnquiry({
      studentName: form.studentName,
      parentName: form.parentName || "Parent",
      phone: form.phone || "+91 98450 00000",
      interestedClass: form.interestedClass,
      leadSource: "Walk-in",
    });
    if (ok) setForm({ studentName: "", parentName: "", phone: "", interestedClass: "Grade 1" });
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          Admission Enquiry CRM — 10-Stage Pipeline
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Edition 2 module: Capture leads, move stages, and convert selected leads directly into enrolled Students.
        </p>
      </div>

      <form onSubmit={handleAdd} className="grid gap-3 rounded-xl border border-teal-200 bg-teal-50/40 p-4 sm:grid-cols-5 dark:border-teal-500/30 dark:bg-teal-500/10">
        <input required value={form.studentName} onChange={(e) => setForm({ ...form, studentName: e.target.value })} placeholder="Student Name" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
        <input value={form.parentName} onChange={(e) => setForm({ ...form, parentName: e.target.value })} placeholder="Parent Name" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
        <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Phone" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
        <input value={form.interestedClass} onChange={(e) => setForm({ ...form, interestedClass: e.target.value })} placeholder="Interested Class" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
        <button type="submit" className="h-9 rounded-lg bg-teal-600 px-3 text-xs font-semibold text-white hover:bg-teal-700">+ Add Enquiry</button>
      </form>

      <div className="flex gap-3 overflow-x-auto pb-3">
        {ADMISSION_PIPELINE_STAGES.map((stage) => {
          const cards = enquiries.filter((e) => e.stage === stage.key);
          return (
            <div key={stage.key} className="w-64 shrink-0 rounded-xl border border-slate-200 bg-slate-100/70 p-2.5 dark:border-slate-800 dark:bg-slate-900/60">
              <div className="mb-2 flex items-center justify-between px-1">
                <div className="flex items-center gap-1.5">
                  <span className={`h-2 w-2 rounded-full ${stage.color}`} />
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">{stage.label}</span>
                </div>
                <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">{cards.length}</span>
              </div>
              <div className="space-y-2">
                {cards.map((c) => (
                  <div key={c.id} className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-700 dark:bg-[#111827]">
                    <div className="text-xs font-bold text-slate-900 dark:text-white">{c.studentName}</div>
                    <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{c.interestedClass} • {c.parentName}</div>
                    <div className="mt-1 flex items-center gap-1 text-[10px] text-slate-400">
                      <Clock className="h-3 w-3" /> {c.followUpDate} • {c.leadSource}
                    </div>
                    <select
                      value={c.stage}
                      onChange={(e) => moveEnquiryStage(c.id, e.target.value as AdmissionStage)}
                      className="mt-2 h-7 w-full rounded border border-slate-200 bg-slate-50 px-1.5 text-[10px] font-medium dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      {ADMISSION_PIPELINE_STAGES.map((st) => (
                        <option key={st.key} value={st.key}>Move → {st.label}</option>
                      ))}
                    </select>
                    {["selected", "fee_pending", "interview"].includes(c.stage) && (
                      <button
                        onClick={() => convertEnquiryToStudent(c.id)}
                        className="mt-2 inline-flex w-full items-center justify-center gap-1 rounded-md bg-emerald-600 px-2 py-1 text-[10px] font-semibold text-white hover:bg-emerald-700"
                      >
                        <ArrowRightCircle className="h-3 w-3" /> Convert to Enrolled Student
                      </button>
                    )}
                  </div>
                ))}
                {cards.length === 0 && (
                  <div className="rounded-lg border border-dashed border-slate-300 p-3 text-center text-[10px] text-slate-400 dark:border-slate-700">No leads</div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function NoticesView() {
  const { notices, addNotice, role } = useApp();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [audience, setAudience] = useState("All");
  const [priority, setPriority] = useState<"normal" | "urgent">("normal");
  const canCreate = hasPermission(role, "notices", "create");

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const ok = await addNotice({ title, body: body || title, audience, channel: "In-App", priority });
    if (ok) {
      setTitle("");
      setBody("");
    }
  };

  return (
    <div className="space-y-4">
      <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">Notices & Circulars</h1>
      {canCreate && (
        <form onSubmit={handlePublish} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-6 dark:border-slate-800 dark:bg-[#111827]">
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Notice title" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
          <input value={body} onChange={(e) => setBody(e.target.value)} placeholder="Message details..." className="h-9 sm:col-span-2 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
          <select value={audience} onChange={(e) => setAudience(e.target.value)} className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-800">
            <option value="All">Audience: All</option>
            <option value="Parents">Parents</option>
            <option value="Teachers">Teachers</option>
            <option value="Students">Students</option>
          </select>
          <select value={priority} onChange={(e) => setPriority(e.target.value as "normal" | "urgent")} className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-800">
            <option value="normal">Normal</option>
            <option value="urgent">Urgent</option>
          </select>
          <button type="submit" className="h-9 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-700">Publish Notice</button>
        </form>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {notices.map((n) => (
          <div key={n.id} className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
            <div className="flex items-start justify-between gap-2">
              <div className="text-sm font-bold text-slate-900 dark:text-white">{n.title}</div>
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${n.priority === "urgent" ? "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300" : "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"}`}>
                {n.audience}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">{n.body}</p>
            <div className="mt-2 text-[10px] text-slate-400">{n.publishedAt} • Channel: {n.channel}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function HomeworkView() {
  const { homework, addHomework, role } = useApp();
  const canCreate = hasPermission(role, "homework", "create");
  const [form, setForm] = useState({ title: "", subject: "Mathematics", className: "Grade 8", section: "A", dueDate: "2026-12-28", description: "" });

  return (
    <div className="space-y-4">
      <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">Homework & Daily Class Diary</h1>
      {canCreate && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await addHomework(form);
            if (ok) setForm({ title: "", subject: "Mathematics", className: "Grade 8", section: "A", dueDate: "2026-12-28", description: "" });
          }}
          className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-6 dark:border-slate-800 dark:bg-[#111827]"
        >
          <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Assignment Title" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-800" />
          <input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="Subject" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-800" />
          <input value={form.className} onChange={(e) => setForm({ ...form, className: e.target.value })} placeholder="Class" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-800" />
          <input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-800" />
          <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Instructions" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-800" />
          <button type="submit" className="h-9 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-700">+ Post Homework</button>
        </form>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {homework.map((h) => (
          <div key={h.id} className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">{h.subject}</span>
              <span className="text-[11px] font-medium text-slate-500">{h.className}-{h.section}</span>
            </div>
            <div className="mt-2 text-sm font-bold text-slate-900 dark:text-white">{h.title}</div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{h.description}</p>
            <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
              <span>Due: {h.dueDate}</span>
              <span className="font-semibold text-teal-600 dark:text-teal-400">{h.submissions}/{h.totalStudents} submitted</span>
            </div>
            <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800">
              <div className="h-1.5 rounded-full bg-teal-500" style={{ width: `${Math.round((h.submissions / Math.max(h.totalStudents, 1)) * 100)}%` }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function TimetableView() {
  const { timetable } = useApp();
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri"];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">Weekly Timetable (Grade 8-A)</h1>
        <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 print:hidden">
          <Printer className="h-3.5 w-3.5" /> Print Timetable
        </button>
      </div>
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3">Day</th>
              {[1, 2, 3, 4, 5, 6].map((p) => (
                <th key={p} className="px-4 py-3">P{p}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {days.map((d) => (
              <tr key={d}>
                <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">{d}</td>
                {[1, 2, 3, 4, 5, 6].map((p) => {
                  const slot = timetable.find((t) => t.dayOfWeek === d && t.periodNo === p);
                  return (
                    <td key={p} className="px-4 py-3">
                      <div className="font-semibold">{slot?.subject ?? "—"}</div>
                      {slot && <div className="text-[10px] text-slate-400">{slot.room}</div>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ExamsView() {
  const { exams, students, addExam, recordExamMark, role } = useApp();
  const canCreate = hasPermission(role, "exams_standard", "create");
  const [examForm, setExamForm] = useState({ name: "", examType: "unit_test", className: "Grade 8", startDate: "2026-12-28" });
  const [markForm, setMarkForm] = useState({ examId: exams[0]?.id || "", studentId: students[0]?.id || "", subject: "Mathematics", marksObtained: "85", maxMarks: "100" });

  return (
    <div className="space-y-5">
      <h1 className="flex items-center gap-2 font-display text-xl font-bold text-slate-900 dark:text-white">
        <Award className="h-5 w-5 text-indigo-600" /> Examinations & Report Cards
      </h1>

      {canCreate && (
        <div className="grid gap-4 lg:grid-cols-2">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await addExam(examForm);
              if (ok) setExamForm({ name: "", examType: "unit_test", className: "Grade 8", startDate: "2026-12-28" });
            }}
            className="grid gap-2.5 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-4 dark:border-slate-800 dark:bg-[#111827]"
          >
            <input required value={examForm.name} onChange={(e) => setExamForm({ ...examForm, name: e.target.value })} placeholder="New Exam Name" className="h-9 sm:col-span-2 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <input value={examForm.className} onChange={(e) => setExamForm({ ...examForm, className: e.target.value })} placeholder="Class" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <button type="submit" className="h-9 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-700">+ Create Exam</button>
          </form>

          {exams.length > 0 && students.length > 0 && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await recordExamMark({
                  examId: markForm.examId || exams[0].id,
                  studentId: markForm.studentId || students[0].id,
                  subject: markForm.subject,
                  marksObtained: Number(markForm.marksObtained),
                  maxMarks: Number(markForm.maxMarks),
                });
              }}
              className="grid gap-2.5 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-5 dark:border-slate-800 dark:bg-[#111827]"
            >
              <select value={markForm.examId || exams[0].id} onChange={(e) => setMarkForm({ ...markForm, examId: e.target.value })} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                {exams.map((ex) => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
              </select>
              <select value={markForm.studentId || students[0].id} onChange={(e) => setMarkForm({ ...markForm, studentId: e.target.value })} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                {students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <input value={markForm.subject} onChange={(e) => setMarkForm({ ...markForm, subject: e.target.value })} placeholder="Subject" className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-800" />
              <input type="number" min="0" max="100" value={markForm.marksObtained} onChange={(e) => setMarkForm({ ...markForm, marksObtained: e.target.value })} placeholder="Marks" className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-800" />
              <button type="submit" className="h-9 rounded-lg bg-teal-600 px-3 text-xs font-semibold text-white hover:bg-teal-700">Save Mark</button>
            </form>
          )}
        </div>
      )}

      {exams.map((ex) => (
        <div key={ex.id} className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">{ex.name}</h3>
              <p className="text-xs text-slate-500">{ex.className} • {ex.startDate} • Status: {ex.status}</p>
            </div>
            <button onClick={() => window.print()} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold dark:border-slate-700 print:hidden">
              <Printer className="h-3.5 w-3.5" /> Print Report Card
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/50">
                <tr><th className="px-4 py-2.5">Student</th><th className="px-4 py-2.5">Subject</th><th className="px-4 py-2.5">Marks</th><th className="px-4 py-2.5">Grade</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {ex.marks.map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-2.5 font-semibold">{m.studentName}</td>
                    <td className="px-4 py-2.5">{m.subject}</td>
                    <td className="px-4 py-2.5 tabular-nums">{m.marksObtained} / {m.maxMarks}</td>
                    <td className="px-4 py-2.5"><span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-700 dark:bg-teal-500/15 dark:text-teal-300">{m.grade}</span></td>
                  </tr>
                ))}
                {ex.marks.length === 0 && (
                  <tr><td colSpan={4} className="px-4 py-3 text-slate-400">No marks recorded yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  );
}

export function ReportsView() {
  const { auditLogs, backupLogs } = useApp();
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">Reports, Audit Trail & Backups</h1>
        <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 print:hidden">
          <Printer className="h-3.5 w-3.5" /> Print Report
        </button>
      </div>

      {backupLogs.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
          <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">Verified Database Snapshots</h2>
          <div className="space-y-1.5 text-xs">
            {backupLogs.slice(0, 5).map((b) => (
              <div key={b.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800/50">
                <span className="font-mono text-[11px]">{b.fileName}</span>
                <span className="text-slate-500">{Math.round(b.sizeBytes / 1024)} KB • sha256:{b.checksum.slice(0, 12)}</span>
                <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-700 dark:bg-teal-500/15 dark:text-teal-300">{b.status}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/50">
            <tr><th className="px-4 py-3">Time</th><th className="px-4 py-3">Actor</th><th className="px-4 py-3">Action</th><th className="px-4 py-3">Entity</th><th className="px-4 py-3">Details</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {auditLogs.map((l) => (
              <tr key={l.id}>
                <td className="px-4 py-2.5 font-mono text-[11px] text-slate-500">{l.timestamp}</td>
                <td className="px-4 py-2.5 font-semibold">{l.actor} <span className="text-[10px] capitalize text-slate-400">({l.role})</span></td>
                <td className="px-4 py-2.5 font-mono text-[10px] text-indigo-600 dark:text-indigo-400">{l.action}</td>
                <td className="px-4 py-2.5 text-slate-500">{l.entity}</td>
                <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">{l.details}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function SettingsView() {
  const { branding, updateBranding, edition, switchEdition, licence, runBackup, backupLogs } = useApp();
  const [schoolName, setSchoolName] = useState(branding.schoolName);
  const [primaryColor, setPrimaryColor] = useState(branding.primaryColor);
  const [board, setBoard] = useState(branding.board);

  return (
    <div className="space-y-6">
      <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
        White-Label Branding, Signed Edition Licence & Backups
      </h1>
      <div className="grid gap-5 lg:grid-cols-2">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await updateBranding({ schoolName, primaryColor, board });
          }}
          className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]"
        >
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">School Identity (Persisted White-Label)</h3>
          <label className="block text-xs text-slate-500">School Name
            <input value={schoolName} onChange={(e) => setSchoolName(e.target.value)} className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs text-slate-500">Primary Brand Color
              <input type="color" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-800" />
            </label>
            <label className="block text-xs text-slate-500">Board
              <select value={board} onChange={(e) => setBoard(e.target.value as typeof board)} className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white">
                <option value="CBSE">CBSE</option><option value="ICSE">ICSE</option><option value="STATE">State Board</option><option value="INTERNATIONAL">International</option>
              </select>
            </label>
          </div>
          <button type="submit" className="h-9 rounded-lg bg-indigo-600 px-4 text-xs font-semibold text-white hover:bg-indigo-700">
            Save Branding to Database
          </button>
        </form>

        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
              <KeyRound className="h-4 w-4 text-indigo-600" /> Ed25519 Signed Offline Licence
            </h3>
            {licence?.validSignature && (
              <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-[10px] font-bold text-teal-700 dark:bg-teal-500/15 dark:text-teal-300">
                <ShieldCheck className="h-3 w-3" /> Verified ({licence.daysRemaining}d left)
              </span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2">
            {(["school_dashboard", "school_crm", "school_erp"] as EditionCode[]).map((code) => (
              <button
                key={code}
                onClick={() => switchEdition(code)}
                className={`rounded-lg border p-2.5 text-left text-xs font-semibold transition ${
                  edition === code
                    ? "border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-500/15 dark:text-indigo-300"
                    : "border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                }`}
              >
                <div>Stage {EDITION_META[code].stage}</div>
                <div className="mt-0.5 text-[11px]">{EDITION_META[code].shortName}</div>
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
            <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <DatabaseBackup className="h-4 w-4 text-teal-600" /> Create Verified Snapshot
            </div>
            <button
              onClick={runBackup}
              className="rounded-md bg-teal-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-teal-700"
            >
              Backup Now
            </button>
          </div>
          {backupLogs[0] && (
            <div className="flex items-center gap-1.5 text-xs text-teal-600 dark:text-teal-400">
              <CheckCircle2 className="h-3.5 w-3.5" /> Latest: {backupLogs[0].fileName} ({backupLogs[0].status})
            </div>
          )}
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
            <XCircle className="h-3.5 w-3.5 text-slate-400" /> Zero data deleted when switching or downgrading editions.
          </div>
        </div>
      </div>

      {/* Commercial Package Comparison */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
        <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white mb-3">
          NexGenCodify Commercial Edition Matrix
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/50">
              <tr>
                <th className="px-4 py-2.5">Module Group</th>
                <th className="px-4 py-2.5">Ed 1: School Dashboard</th>
                <th className="px-4 py-2.5">Ed 2: School CRM</th>
                <th className="px-4 py-2.5">Ed 3: Complete ERP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              <tr><td className="px-4 py-2.5 font-semibold">Core SIS, Attendance & Fees</td><td className="px-4 py-2.5 text-teal-600">Included</td><td className="px-4 py-2.5 text-teal-600">Included</td><td className="px-4 py-2.5 text-teal-600">Included</td></tr>
              <tr><td className="px-4 py-2.5 font-semibold">10-Stage Admission CRM & Parent Portal</td><td className="px-4 py-2.5 text-amber-600">Upgrade</td><td className="px-4 py-2.5 text-teal-600">Included</td><td className="px-4 py-2.5 text-teal-600">Included</td></tr>
              <tr><td className="px-4 py-2.5 font-semibold">HR/Payroll, Transport, Gatekeeper, Library, Hostel, Certs</td><td className="px-4 py-2.5 text-amber-600">Upgrade</td><td className="px-4 py-2.5 text-amber-600">Upgrade</td><td className="px-4 py-2.5 text-teal-600">Included</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
