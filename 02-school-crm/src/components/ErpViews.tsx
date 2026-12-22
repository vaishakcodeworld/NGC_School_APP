"use client";

import React, { useState } from "react";
import {
  Bus,
  Library,
  ShieldCheck,
  Building2,
  Package,
  FileBadge2,
  CheckCircle2,
  XCircle,
  Plus,
  Printer,
  KeyRound,
  LogOut,
} from "lucide-react";
import { useApp } from "./AppContext";
import { formatINR } from "@/lib/i18n";
import { isModuleEnabled, hasPermission } from "@/lib/entitlements";
import type { CertificateRecord } from "@/lib/shared-types";

export function StaffView({ showPayroll }: { showPayroll?: boolean }) {
  const { staff, edition, role, workflows, actOnWorkflow, addStaffMember } = useApp();
  const payrollUnlocked = showPayroll || isModuleEnabled(edition, "hr_payroll");
  const canApprove = hasPermission(role, "hr_payroll", "approve");
  const canCreate = hasPermission(role, "staff", "create");
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ name: "", department: "Science", designation: "Teacher", phone: "", email: "", salary: "45000" });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) return;
    const ok = await addStaffMember({
      name: form.name,
      department: form.department,
      designation: form.designation,
      phone: form.phone || "+91 98450 00000",
      email: form.email,
      salary: Number(form.salary) || 45000,
    });
    if (ok) {
      setForm({ name: "", department: "Science", designation: "Teacher", phone: "", email: "", salary: "45000" });
      setShowAdd(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            {showPayroll ? "HR, Payroll & Approval Workflows (ERP)" : "Teachers & Staff Directory"}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {staff.length} active records • Salary column strictly gated by ERP entitlement & finance role
          </p>
        </div>
        {canCreate && (
          <button
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" /> Add Staff
          </button>
        )}
      </div>

      {showAdd && (
        <form onSubmit={handleAdd} className="grid gap-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 sm:grid-cols-6 dark:border-indigo-500/30 dark:bg-indigo-500/10">
          <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Full Name" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
          <input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} placeholder="Department" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
          <input value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} placeholder="Designation" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
          <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="Email" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
          <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Phone" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
          <button type="submit" className="h-9 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-700">Save Staff</button>
        </form>
      )}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3">Emp ID</th>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Department</th>
              <th className="px-4 py-3">Designation</th>
              <th className="px-4 py-3">Status</th>
              {payrollUnlocked && staff.some((s) => s.salary !== undefined) && <th className="px-4 py-3">Monthly Salary</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {staff.map((st) => (
              <tr key={st.id}>
                <td className="px-4 py-3 font-mono text-[11px] text-slate-500">{st.employeeId}</td>
                <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                  <div>{st.name}</div>
                  <div className="text-[10px] font-normal text-slate-400">{st.email}</div>
                </td>
                <td className="px-4 py-3">{st.department}</td>
                <td className="px-4 py-3">{st.designation}</td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${st.status === "active" ? "bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300" : "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"}`}>
                    {st.status.replace("_", " ")}
                  </span>
                </td>
                {payrollUnlocked && staff.some((s) => s.salary !== undefined) && (
                  <td className="px-4 py-3 font-semibold tabular-nums">{st.salary ? formatINR(st.salary) : "—"}</td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showPayroll && workflows.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Approval Workflow Queue</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {workflows.map((w) => (
              <div key={w.id} className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white">{w.title}</div>
                    <div className="text-[11px] text-slate-500">By {w.requesterName} ({w.requesterRole}) • {w.createdAt}</div>
                  </div>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${
                    w.status === "approved"
                      ? "bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300"
                      : w.status === "rejected"
                      ? "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
                      : "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                  }`}>
                    {w.status}
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">{w.details}</p>
                {w.status === "pending" && canApprove && (
                  <div className="mt-3 flex gap-2">
                    <button
                      onClick={() => actOnWorkflow(w.id, "approved")}
                      className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                    </button>
                    <button
                      onClick={() => actOnWorkflow(w.id, "rejected")}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300"
                    >
                      <XCircle className="h-3.5 w-3.5" /> Reject
                    </button>
                  </div>
                )}
                {w.reviewedBy && (
                  <div className="mt-2 text-[10px] text-slate-400">Reviewed by {w.reviewedBy}</div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function ErpOpsSummaryView({ module }: { module: string }) {
  const {
    transportRoutes,
    updateTransportStatus,
    visitors,
    checkInVisitor,
    checkOutVisitor,
    libraryBooks,
    issueLibraryBook,
    students,
    hostelRooms,
    inventoryItems,
    addInventoryItem,
    certificates,
    issueCertificate,
    branding,
  } = useApp();

  const [visForm, setVisForm] = useState({ visitorName: "", phone: "", purpose: "Parent Meeting", meetingWith: "Front Desk" });
  const [libStudentId, setLibStudentId] = useState(students[0]?.id || "");
  const [certStudentId, setCertStudentId] = useState(students[0]?.id || "");
  const [certType, setCertType] = useState("Bonafide");
  const [previewCert, setPreviewCert] = useState<CertificateRecord | null>(null);
  const [invForm, setInvForm] = useState({ sku: "", name: "", category: "IT Assets", quantity: "5", location: "Main Store" });

  if (module === "transport") {
    return (
      <div className="space-y-4">
        <h1 className="flex items-center gap-2 font-display text-xl font-bold text-slate-900 dark:text-white">
          <Bus className="h-5 w-5 text-indigo-600" /> Transport & Fleet Management (ERP)
        </h1>
        <div className="grid gap-4 sm:grid-cols-3">
          {transportRoutes.map((r) => (
            <div key={r.id} className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
              <div className="text-sm font-bold text-slate-900 dark:text-white">{r.routeName}</div>
              <div className="mt-1 text-xs text-slate-500">Bus: {r.busNo} • Driver: {r.driverName}</div>
              <div className="mt-0.5 text-[11px] text-slate-400">{r.driverPhone} • {r.studentsCount} students</div>
              <div className="mt-3 flex items-center justify-between gap-2 text-xs">
                <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-700 dark:bg-teal-500/15 dark:text-teal-300">
                  {r.status} • {r.eta}
                </span>
                <select
                  value={r.status}
                  onChange={(e) => updateTransportStatus(r.id, e.target.value)}
                  className="h-7 rounded border border-slate-200 bg-slate-50 px-1.5 text-[10px] dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="On Route">On Route</option>
                  <option value="At Campus">At Campus</option>
                  <option value="Delayed">Delayed</option>
                  <option value="Maintenance">Maintenance</option>
                </select>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (module === "safety") {
    return (
      <div className="space-y-4">
        <h1 className="flex items-center gap-2 font-display text-xl font-bold text-slate-900 dark:text-white">
          <ShieldCheck className="h-5 w-5 text-indigo-600" /> Campus Safety & Gatekeeper (Pickup OTP)
        </h1>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await checkInVisitor(visForm);
            if (ok) setVisForm({ visitorName: "", phone: "", purpose: "Parent Meeting", meetingWith: "Front Desk" });
          }}
          className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-5 dark:border-slate-800 dark:bg-[#111827]"
        >
          <input required value={visForm.visitorName} onChange={(e) => setVisForm({ ...visForm, visitorName: e.target.value })} placeholder="Visitor Name" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
          <input required value={visForm.phone} onChange={(e) => setVisForm({ ...visForm, phone: e.target.value })} placeholder="Phone" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
          <input value={visForm.purpose} onChange={(e) => setVisForm({ ...visForm, purpose: e.target.value })} placeholder="Purpose" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
          <input value={visForm.meetingWith} onChange={(e) => setVisForm({ ...visForm, meetingWith: e.target.value })} placeholder="Meeting With" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
          <button type="submit" className="h-9 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-700">Check In + Issue OTP</button>
        </form>
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/50">
              <tr><th className="px-4 py-3">Visitor</th><th className="px-4 py-3">Purpose</th><th className="px-4 py-3">Pickup OTP</th><th className="px-4 py-3">Time</th><th className="px-4 py-3">Action</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {visitors.map((v) => (
                <tr key={v.id}>
                  <td className="px-4 py-3 font-semibold">{v.visitorName} <span className="block text-[10px] font-normal text-slate-400">{v.phone}</span></td>
                  <td className="px-4 py-3">{v.purpose} <span className="block text-[10px] text-slate-400">With: {v.meetingWith}</span></td>
                  <td className="px-4 py-3 font-mono font-bold text-indigo-600 dark:text-indigo-400"><KeyRound className="mr-1 inline h-3 w-3" />{v.pickupOtp || "—"}</td>
                  <td className="px-4 py-3 text-slate-500">{v.entryTime}</td>
                  <td className="px-4 py-3">
                    {v.status === "checked_in" ? (
                      <button onClick={() => checkOutVisitor(v.id)} className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-200 dark:bg-slate-800">
                        <LogOut className="h-3 w-3" /> Check Out
                      </button>
                    ) : (
                      <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-700 dark:bg-teal-500/15 dark:text-teal-300">Checked Out</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (module === "library") {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="flex items-center gap-2 font-display text-xl font-bold text-slate-900 dark:text-white">
            <Library className="h-5 w-5 text-indigo-600" /> Library Catalogue & Issue
          </h1>
          {students.length > 0 && (
            <select value={libStudentId || students[0]?.id} onChange={(e) => setLibStudentId(e.target.value)} className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-800">
              {students.map((s) => (
                <option key={s.id} value={s.id}>Issue to: {s.name} ({s.className})</option>
              ))}
            </select>
          )}
        </div>
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/50">
              <tr><th className="px-4 py-3">ISBN</th><th className="px-4 py-3">Title</th><th className="px-4 py-3">Author</th><th className="px-4 py-3">Issued</th><th className="px-4 py-3">Available</th><th className="px-4 py-3">Action</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {libraryBooks.map((b) => {
                const avail = b.totalCopies - b.issuedCopies;
                return (
                  <tr key={b.id}>
                    <td className="px-4 py-3 font-mono text-[11px]">{b.isbn}</td>
                    <td className="px-4 py-3 font-semibold">{b.title}</td>
                    <td className="px-4 py-3">{b.author}</td>
                    <td className="px-4 py-3">{b.issuedCopies}/{b.totalCopies}</td>
                    <td className="px-4 py-3 font-bold text-teal-600">{avail}</td>
                    <td className="px-4 py-3">
                      <button
                        disabled={avail <= 0 || !(libStudentId || students[0]?.id)}
                        onClick={() => issueLibraryBook(b.id, libStudentId || students[0]?.id)}
                        className="rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
                      >
                        Issue Copy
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

  if (module === "hostel") {
    return (
      <div className="space-y-4">
        <h1 className="flex items-center gap-2 font-display text-xl font-bold text-slate-900 dark:text-white">
          <Building2 className="h-5 w-5 text-indigo-600" /> Hostel & Room Allocation (ERP)
        </h1>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {hostelRooms.map((r) => (
            <div key={r.id} className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 dark:text-white">{r.roomNo}</span>
                <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                  {r.occupied}/{r.capacity} Beds
                </span>
              </div>
              <div className="mt-1 text-xs text-slate-500">{r.building}</div>
              <div className="mt-1 text-[11px] text-slate-400">Warden: {r.wardenName}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (module === "inventory") {
    return (
      <div className="space-y-4">
        <h1 className="flex items-center gap-2 font-display text-xl font-bold text-slate-900 dark:text-white">
          <Package className="h-5 w-5 text-indigo-600" /> Inventory & Asset Management (ERP)
        </h1>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await addInventoryItem({ ...invForm, quantity: Number(invForm.quantity) || 1 });
            if (ok) setInvForm({ sku: "", name: "", category: "IT Assets", quantity: "5", location: "Main Store" });
          }}
          className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-5 dark:border-slate-800 dark:bg-[#111827]"
        >
          <input required value={invForm.sku} onChange={(e) => setInvForm({ ...invForm, sku: e.target.value })} placeholder="SKU (e.g. LAB-09)" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-800" />
          <input required value={invForm.name} onChange={(e) => setInvForm({ ...invForm, name: e.target.value })} placeholder="Item Name" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-800" />
          <input value={invForm.category} onChange={(e) => setInvForm({ ...invForm, category: e.target.value })} placeholder="Category" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-800" />
          <input type="number" min="1" value={invForm.quantity} onChange={(e) => setInvForm({ ...invForm, quantity: e.target.value })} placeholder="Qty" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-800" />
          <button type="submit" className="h-9 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-700">+ Add Asset</button>
        </form>
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/50">
              <tr><th className="px-4 py-3">SKU</th><th className="px-4 py-3">Item</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Qty</th><th className="px-4 py-3">Location</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {inventoryItems.map((i) => (
                <tr key={i.id}><td className="px-4 py-3 font-mono text-[11px]">{i.sku}</td><td className="px-4 py-3 font-semibold">{i.name}</td><td className="px-4 py-3">{i.category}</td><td className="px-4 py-3 font-bold tabular-nums">{i.quantity}</td><td className="px-4 py-3 text-slate-500">{i.location}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="flex items-center gap-2 font-display text-xl font-bold text-slate-900 dark:text-white">
        <FileBadge2 className="h-5 w-5 text-indigo-600" /> Certificates & Verification Documents (ERP)
      </h1>
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
        <select value={certStudentId || students[0]?.id} onChange={(e) => setCertStudentId(e.target.value)} className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-800">
          {students.map((s) => (
            <option key={s.id} value={s.id}>{s.name} ({s.admissionNo})</option>
          ))}
        </select>
        <select value={certType} onChange={(e) => setCertType(e.target.value)} className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-800">
          <option value="Bonafide">Bonafide Certificate</option>
          <option value="Transfer Certificate">Transfer Certificate</option>
          <option value="Character Certificate">Character Certificate</option>
          <option value="Student ID Card">Student ID Card</option>
        </select>
        <button
          disabled={!(certStudentId || students[0]?.id)}
          onClick={() => issueCertificate(certStudentId || students[0]?.id, certType)}
          className="h-9 rounded-lg bg-indigo-600 px-4 text-xs font-semibold text-white hover:bg-indigo-700"
        >
          Generate & Sign Hash
        </button>
      </div>

      {previewCert && (
        <div className="rounded-xl border-2 border-indigo-200 bg-white p-6 shadow-sm dark:border-indigo-700 dark:bg-[#111827]">
          <div className="flex items-start justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-indigo-600">{branding.schoolName}</div>
              <h2 className="mt-1 font-display text-lg font-bold">{previewCert.certType}</h2>
              <div className="text-xs text-slate-500">Certificate No: {previewCert.certificateNo}</div>
            </div>
            <div className="flex gap-2 print:hidden">
              <button onClick={() => window.print()} className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white">
                <Printer className="h-3.5 w-3.5" /> Print
              </button>
              <button onClick={() => setPreviewCert(null)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold dark:border-slate-700">
                Close
              </button>
            </div>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            This is to certify that <strong>{previewCert.studentName}</strong> is a bonafide student of <strong>{branding.schoolName}</strong> ({branding.board}) for academic year {branding.academicYear}.
          </p>
          <div className="mt-6 flex items-center justify-between text-xs text-slate-500">
            <span>Issued by: {previewCert.issuedBy} on {previewCert.issuedAt}</span>
            <span className="font-mono text-[11px] text-teal-600">Verify Hash: {previewCert.verificationHash}</span>
          </div>
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/50">
            <tr><th className="px-4 py-3">Cert No</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Student</th><th className="px-4 py-3">Verify Hash</th><th className="px-4 py-3">Date</th><th className="px-4 py-3">Preview</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {certificates.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-3 font-mono text-[11px] text-indigo-600">{c.certificateNo}</td>
                <td className="px-4 py-3 font-semibold">{c.certType}</td>
                <td className="px-4 py-3">{c.studentName}</td>
                <td className="px-4 py-3 font-mono text-[11px] text-teal-600">{c.verificationHash}</td>
                <td className="px-4 py-3 text-slate-500">{c.issuedAt}</td>
                <td className="px-4 py-3">
                  <button onClick={() => setPreviewCert(c)} className="text-xs font-semibold text-indigo-600 hover:underline">View / Print</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
