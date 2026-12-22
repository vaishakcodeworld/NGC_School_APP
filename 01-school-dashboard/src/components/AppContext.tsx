"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type {
  EditionCode,
  SupportedLocale,
  ThemeMode,
  UserRole,
  StudentRecord,
  StaffRecord,
  EnquiryRecord,
  FeeTransaction,
  NoticeRecord,
  HomeworkRecord,
  SchoolBranding,
  AdmissionStage,
  AuditLogRecord,
  AuthUser,
  TimetableSlotRecord,
  WorkflowRequestRecord,
  TransportRouteRecord,
  VisitorLogRecord,
  LibraryBookRecord,
  HostelRoomRecord,
  InventoryItemRecord,
  CertificateRecord,
  BackupLogRecord,
  ExamMarkRecord,
  GuardianWithChildren,
} from "@/lib/shared-types";
import { TRANSLATIONS, type TranslationKeys } from "@/lib/i18n";
import { DEFAULT_BRANDING } from "@/lib/demo-store";

export interface ExamWithMarks {
  id: string;
  name: string;
  examType: string;
  className: string;
  academicYear: string;
  startDate: string;
  status: string;
  marks: ExamMarkRecord[];
}

export interface AcademicYearView {
  id: string;
  name: string;
  isCurrent: boolean;
  isClosed: boolean;
  classes: Array<{
    id: string;
    name: string;
    sections: Array<{ id: string; name: string }>;
  }>;
}

export interface SubjectView {
  id: string;
  code: string;
  name: string;
  className: string;
  teacher?: string | null;
}

export interface LicenceSummary {
  deploymentId: string;
  validFrom: string;
  validUntil: string;
  graceDays: number;
  status: string;
  daysRemaining: number;
  validSignature: boolean;
  enabledModules: string[];
}

interface ToastMessage {
  id: number;
  type: "success" | "error" | "info";
  text: string;
}

interface AppContextValue {
  loading: boolean;
  authenticated: boolean;
  user: AuthUser | null;
  edition: EditionCode;
  licence: LicenceSummary | null;
  locale: SupportedLocale;
  setLocale: (l: SupportedLocale) => void;
  t: TranslationKeys;
  theme: ThemeMode;
  toggleTheme: () => void;
  role: UserRole;
  activeModule: string;
  setActiveModule: (m: string) => void;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  branding: SchoolBranding;
  isOnline: boolean;
  offlineQueueCount: number;
  syncOfflineQueue: () => Promise<void>;
  toast: ToastMessage | null;
  notify: (type: ToastMessage["type"], text: string) => void;

  // Auth
  signIn: (email: string, password: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  refreshData: () => Promise<void>;

  // Domain Data
  students: StudentRecord[];
  guardians: GuardianWithChildren[];
  staff: StaffRecord[];
  enquiries: EnquiryRecord[];
  fees: FeeTransaction[];
  notices: NoticeRecord[];
  homework: HomeworkRecord[];
  attendanceToday: Record<string, "present" | "absent" | "late" | "excused">;
  subjects: SubjectView[];
  academicYears: AcademicYearView[];
  timetable: TimetableSlotRecord[];
  exams: ExamWithMarks[];
  workflows: WorkflowRequestRecord[];
  transportRoutes: TransportRouteRecord[];
  visitors: VisitorLogRecord[];
  libraryBooks: LibraryBookRecord[];
  hostelRooms: HostelRoomRecord[];
  inventoryItems: InventoryItemRecord[];
  certificates: CertificateRecord[];
  auditLogs: AuditLogRecord[];
  backupLogs: BackupLogRecord[];

  // Persistent Mutations
  addStudent: (s: {
    name: string;
    className: string;
    section: string;
    parentName: string;
    parentPhone: string;
    gender?: string;
    address?: string;
    feeDue?: number;
  }) => Promise<boolean>;
  addStaffMember: (s: {
    name: string;
    department: string;
    designation: string;
    phone: string;
    email: string;
    salary?: number;
  }) => Promise<boolean>;
  addSubject: (s: { code: string; name: string; className: string; teacher?: string }) => Promise<boolean>;
  setAttendanceStatus: (studentId: string, status: "present" | "absent" | "late" | "excused", note?: string) => Promise<void>;
  addFeePayment: (f: {
    studentId: string;
    feeHead: string;
    amount: number;
    method: "Cash" | "UPI" | "Card" | "NetBanking" | "Cheque";
  }) => Promise<boolean>;
  addNotice: (n: { title: string; body: string; audience?: string; channel?: string; priority?: "normal" | "urgent" }) => Promise<boolean>;
  addEnquiry: (e: {
    studentName: string;
    parentName: string;
    phone: string;
    interestedClass: string;
    leadSource?: string;
    notes?: string;
  }) => Promise<boolean>;
  moveEnquiryStage: (id: string, stage: AdmissionStage) => Promise<void>;
  convertEnquiryToStudent: (id: string) => Promise<boolean>;
  addHomework: (h: { title: string; subject: string; className: string; section: string; dueDate: string; description: string }) => Promise<boolean>;
  addExam: (e: { name: string; examType: string; className: string; startDate: string }) => Promise<boolean>;
  recordExamMark: (m: { examId: string; studentId: string; subject: string; marksObtained: number; maxMarks: number }) => Promise<boolean>;
  actOnWorkflow: (id: string, decision: "approved" | "rejected", note?: string) => Promise<void>;
  checkInVisitor: (v: { visitorName: string; phone: string; purpose: string; meetingWith: string }) => Promise<boolean>;
  checkOutVisitor: (id: string) => Promise<void>;
  issueLibraryBook: (bookId: string, studentId: string) => Promise<boolean>;
  issueCertificate: (studentId: string, certType: string) => Promise<boolean>;
  linkChildToParent: (guardianId: string, studentId: string) => Promise<boolean>;
  addInventoryItem: (item: { sku: string; name: string; category: string; quantity: number; location: string }) => Promise<boolean>;
  updateTransportStatus: (id: string, status: string) => Promise<void>;
  updateBranding: (b: Partial<SchoolBranding>) => Promise<boolean>;
  switchEdition: (edition: EditionCode) => Promise<boolean>;
  runBackup: () => Promise<boolean>;
}

const AppContext = createContext<AppContextValue | null>(null);

const OFFLINE_QUEUE_KEY = "ngc_offline_attendance_queue_v1";

export function AppProvider({ children }: { children: React.ReactNode }) {
  const envDefaultEdition = (
    process.env.NEXT_PUBLIC_DEFAULT_EDITION === "school_dashboard" ||
    process.env.NEXT_PUBLIC_DEFAULT_EDITION === "school_crm" ||
    process.env.NEXT_PUBLIC_DEFAULT_EDITION === "school_erp"
      ? process.env.NEXT_PUBLIC_DEFAULT_EDITION
      : "school_dashboard"
  ) as EditionCode;

  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [edition, setEdition] = useState<EditionCode>(envDefaultEdition);
  const [licence, setLicence] = useState<LicenceSummary | null>(null);
  const [locale, setLocaleState] = useState<SupportedLocale>("en");
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [activeModule, setActiveModule] = useState<string>("dashboard");
  const [globalSearch, setGlobalSearch] = useState<string>("");
  const [branding, setBranding] = useState<SchoolBranding>(DEFAULT_BRANDING);
  const [isOnline, setIsOnline] = useState(true);
  const [offlineQueueCount, setOfflineQueueCount] = useState(0);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [guardians, setGuardians] = useState<GuardianWithChildren[]>([]);
  const [staff, setStaff] = useState<StaffRecord[]>([]);
  const [enquiries, setEnquiries] = useState<EnquiryRecord[]>([]);
  const [fees, setFees] = useState<FeeTransaction[]>([]);
  const [notices, setNotices] = useState<NoticeRecord[]>([]);
  const [homework, setHomework] = useState<HomeworkRecord[]>([]);
  const [attendanceToday, setAttendanceToday] = useState<Record<string, "present" | "absent" | "late" | "excused">>({});
  const [subjects, setSubjects] = useState<SubjectView[]>([]);
  const [academicYears, setAcademicYears] = useState<AcademicYearView[]>([]);
  const [timetable, setTimetable] = useState<TimetableSlotRecord[]>([]);
  const [exams, setExams] = useState<ExamWithMarks[]>([]);
  const [workflows, setWorkflows] = useState<WorkflowRequestRecord[]>([]);
  const [transportRoutes, setTransportRoutes] = useState<TransportRouteRecord[]>([]);
  const [visitors, setVisitors] = useState<VisitorLogRecord[]>([]);
  const [libraryBooks, setLibraryBooks] = useState<LibraryBookRecord[]>([]);
  const [hostelRooms, setHostelRooms] = useState<HostelRoomRecord[]>([]);
  const [inventoryItems, setInventoryItems] = useState<InventoryItemRecord[]>([]);
  const [certificates, setCertificates] = useState<CertificateRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [backupLogs, setBackupLogs] = useState<BackupLogRecord[]>([]);

  const notify = useCallback((type: ToastMessage["type"], text: string) => {
    setToast({ id: Date.now(), type, text });
    setTimeout(() => {
      setToast((prev) => (prev && prev.text === text ? null : prev));
    }, 4000);
  }, []);

  const loadBootstrap = useCallback(async () => {
    const res = await fetch("/api/v1/bootstrap", { cache: "no-store" });
    if (res.status === 401) {
      setAuthenticated(false);
      setUser(null);
      return;
    }
    if (!res.ok) {
      throw new Error("Failed to load workspace data");
    }
    const data = await res.json();
    setAuthenticated(true);
    setUser(data.user);
    setEdition(data.edition);
    setLicence(data.licence);
    if (data.branding) setBranding(data.branding);
    setStudents(data.students ?? []);
    setGuardians(data.guardians ?? []);
    setStaff(data.staff ?? []);
    setEnquiries(data.enquiries ?? []);
    setFees(data.fees ?? []);
    setNotices(data.notices ?? []);
    setHomework(data.homework ?? []);
    setAttendanceToday(data.attendanceToday ?? {});
    setSubjects(data.subjects ?? []);
    setAcademicYears(data.academicYears ?? []);
    setTimetable(data.timetable ?? []);
    setExams(data.exams ?? []);
    setWorkflows(data.workflows ?? []);
    setTransportRoutes(data.transportRoutes ?? []);
    setVisitors(data.visitors ?? []);
    setLibraryBooks(data.libraryBooks ?? []);
    setHostelRooms(data.hostelRooms ?? []);
    setInventoryItems(data.inventoryItems ?? []);
    setCertificates(data.certificates ?? []);
    setAuditLogs(data.auditLogs ?? []);
    setBackupLogs(data.backupLogs ?? []);
  }, []);

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem("ngc_theme") as ThemeMode | null;
      const savedLocale = localStorage.getItem("ngc_locale") as SupportedLocale | null;
      if (savedTheme === "dark" || savedTheme === "light") setTheme(savedTheme);
      if (savedLocale && TRANSLATIONS[savedLocale]) setLocaleState(savedLocale);
      const q = JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || "[]");
      setOfflineQueueCount(Array.isArray(q) ? q.length : 0);
    } catch {
      // ignore
    }

    (async () => {
      try {
        const meRes = await fetch("/api/v1/auth/me", { cache: "no-store" });
        const me = await meRes.json();
        if (me.school) setBranding((prev) => ({ ...prev, ...me.school }));
        if (me.edition) setEdition(me.edition);
        if (me.authenticated) {
          await loadBootstrap();
        } else {
          setAuthenticated(false);
        }
      } catch {
        setAuthenticated(false);
      } finally {
        setLoading(false);
      }
    })();
  }, [loadBootstrap]);

  useEffect(() => {
    const updateOnline = () => setIsOnline(navigator.onLine);
    updateOnline();
    window.addEventListener("online", updateOnline);
    window.addEventListener("offline", updateOnline);
    return () => {
      window.removeEventListener("online", updateOnline);
      window.removeEventListener("offline", updateOnline);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") root.classList.add("dark");
    else root.classList.remove("dark");
    try {
      localStorage.setItem("ngc_theme", theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const setLocale = (l: SupportedLocale) => {
    setLocaleState(l);
    try {
      localStorage.setItem("ngc_locale", l);
    } catch {
      // ignore
    }
  };

  const toggleTheme = () => setTheme((prev) => (prev === "light" ? "dark" : "light"));

  const signIn = async (email: string, password: string): Promise<boolean> => {
    const res = await fetch("/api/v1/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify("error", data.error || "Sign in failed");
      return false;
    }
    await loadBootstrap();
    setActiveModule("dashboard");
    notify("success", `Signed in as ${data.user.fullName} (${data.user.role})`);
    return true;
  };

  const signOut = async () => {
    await fetch("/api/v1/auth/logout", { method: "POST" });
    setAuthenticated(false);
    setUser(null);
    setActiveModule("dashboard");
    notify("info", "Signed out securely");
  };

  const apiMutate = async (
    url: string,
    method: "POST" | "PATCH",
    payload: Record<string, unknown>,
    successMsg?: string
  ): Promise<boolean> => {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      notify("error", data.error || "Action denied");
      return false;
    }
    await loadBootstrap();
    if (successMsg) notify("success", successMsg);
    return true;
  };

  const syncOfflineQueue = async () => {
    const raw = JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || "[]") as Array<{
      studentId: string;
      status: string;
      note?: string;
    }>;
    if (!raw.length) return;
    for (const item of raw) {
      await fetch("/api/v1/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(item),
      });
    }
    localStorage.setItem(OFFLINE_QUEUE_KEY, "[]");
    setOfflineQueueCount(0);
    await loadBootstrap();
    notify("success", `Synced ${raw.length} offline attendance updates`);
  };

  const setAttendanceStatus = async (
    studentId: string,
    status: "present" | "absent" | "late" | "excused",
    note?: string
  ) => {
    setAttendanceToday((prev) => ({ ...prev, [studentId]: status }));
    if (!navigator.onLine) {
      const existing = JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || "[]");
      existing.push({ studentId, status, note });
      localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(existing));
      setOfflineQueueCount(existing.length);
      notify("info", "Saved offline — queued for sync");
      return;
    }
    await apiMutate("/api/v1/attendance", "POST", { studentId, status, note });
  };

  return (
    <AppContext.Provider
      value={{
        loading,
        authenticated,
        user,
        edition,
        licence,
        locale,
        setLocale,
        t: TRANSLATIONS[locale],
        theme,
        toggleTheme,
        role: user?.role ?? "principal",
        activeModule,
        setActiveModule,
        globalSearch,
        setGlobalSearch,
        branding,
        isOnline,
        offlineQueueCount,
        syncOfflineQueue,
        toast,
        notify,
        signIn,
        signOut,
        refreshData: loadBootstrap,
        students,
        guardians,
        staff,
        enquiries,
        fees,
        notices,
        homework,
        attendanceToday,
        subjects,
        academicYears,
        timetable,
        exams,
        workflows,
        transportRoutes,
        visitors,
        libraryBooks,
        hostelRooms,
        inventoryItems,
        certificates,
        auditLogs,
        backupLogs,
        addStudent: (s) => apiMutate("/api/v1/students", "POST", s, `Added student ${s.name}`),
        addStaffMember: (s) => apiMutate("/api/v1/staff", "POST", s, `Added staff ${s.name}`),
        addSubject: (s) => apiMutate("/api/v1/academics", "POST", { mode: "subject", ...s }, `Added subject ${s.code}`),
        setAttendanceStatus,
        addFeePayment: (f) =>
          apiMutate(
            "/api/v1/fees",
            "POST",
            { ...f, idempotencyKey: `ui-${f.studentId}-${Date.now()}` },
            `Receipt generated for ₹${f.amount}`
          ),
        addNotice: (n) => apiMutate("/api/v1/notices", "POST", n, `Published notice: ${n.title}`),
        addEnquiry: (e) => apiMutate("/api/v1/enquiries", "POST", e, `Added enquiry for ${e.studentName}`),
        moveEnquiryStage: async (id, stage) => {
          await apiMutate("/api/v1/enquiries", "PATCH", { id, stage }, "Updated pipeline stage");
        },
        convertEnquiryToStudent: (id) =>
          apiMutate("/api/v1/enquiries", "PATCH", { id, action: "convert" }, "Enquiry converted to enrolled student!"),
        addHomework: (h) => apiMutate("/api/v1/homework", "POST", h, `Posted homework: ${h.title}`),
        addExam: (e) => apiMutate("/api/v1/exams", "POST", { mode: "create_exam", ...e }, `Created exam ${e.name}`),
        recordExamMark: (m) => apiMutate("/api/v1/exams", "POST", { mode: "record_mark", ...m }, "Marks saved"),
        actOnWorkflow: async (id, decision, note) => {
          await apiMutate("/api/v1/erp", "POST", { resource: "workflow_action", id, decision, note }, `Request ${decision}`);
        },
        checkInVisitor: (v) =>
          apiMutate("/api/v1/erp", "POST", { resource: "visitor_checkin", ...v }, `Visitor checked in with Pickup OTP`),
        checkOutVisitor: async (id) => {
          await apiMutate("/api/v1/erp", "POST", { resource: "visitor_checkout", id }, "Visitor checked out");
        },
        issueLibraryBook: (bookId, studentId) =>
          apiMutate("/api/v1/erp", "POST", { resource: "library_issue", bookId, studentId }, "Book issued"),
        issueCertificate: (studentId, certType) =>
          apiMutate("/api/v1/erp", "POST", { resource: "certificate_issue", studentId, certType }, `${certType} generated`),
        linkChildToParent: (guardianId, studentId) =>
          apiMutate("/api/v1/parents", "POST", { guardianId, studentId }, "Child linked to parent account"),
        addInventoryItem: (item) =>
          apiMutate("/api/v1/erp", "POST", { resource: "inventory_add", ...item }, `Added inventory ${item.sku}`),
        updateTransportStatus: async (id, status) => {
          await apiMutate("/api/v1/erp", "POST", { resource: "transport_status", id, status }, "Route status updated");
        },
        updateBranding: (b) =>
          apiMutate("/api/v1/settings", "PATCH", { action: "branding", ...b }, "School branding saved"),
        switchEdition: (ed) =>
          apiMutate("/api/v1/settings", "PATCH", { action: "switch_edition", edition: ed }, `Activated ${ed} (zero data loss)`),
        runBackup: () =>
          apiMutate("/api/v1/settings", "PATCH", { action: "run_backup" }, "Verified database snapshot created"),
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
