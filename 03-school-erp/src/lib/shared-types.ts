// =============================================================================
// @nexgencodify/shared-types
// Single source of truth for Editions, Modules, Roles, Permissions & Languages
// =============================================================================

export type EditionCode = "school_dashboard" | "school_crm" | "school_erp";

export type SupportedLocale = "en" | "kn" | "hi" | "te" | "ta" | "ml" | "mr";

export type ThemeMode = "light" | "dark";

export type UserRole =
  | "owner"
  | "principal"
  | "accountant"
  | "teacher"
  | "parent"
  | "student"
  | "driver"
  | "gatekeeper";

export type PermissionAction =
  | "view"
  | "create"
  | "edit"
  | "delete"
  | "approve"
  | "publish"
  | "export"
  | "print"
  | "manage_settings";

export type ModuleKey =
  // Edition 1: School Dashboard
  | "dashboard"
  | "students"
  | "parents"
  | "staff"
  | "academics"
  | "attendance"
  | "fees_basic"
  | "notices"
  | "reports"
  | "settings"
  // Edition 2: School CRM
  | "admission_crm"
  | "communication"
  | "homework"
  | "staff_leave"
  | "timetable"
  | "exams_standard"
  | "fees_standard"
  | "parent_portal"
  | "crm_analytics"
  // Edition 3: Complete School ERP
  | "sis_advanced"
  | "academics_advanced"
  | "attendance_advanced"
  | "timetable_advanced"
  | "exams_erp"
  | "fees_erp"
  | "hr_payroll"
  | "transport"
  | "safety_gatekeeper"
  | "library"
  | "hostel"
  | "inventory"
  | "certificates"
  | "student_portal"
  | "advanced_analytics";

export interface LicenceDocument {
  deployment_id: string;
  school_name: string;
  edition: EditionCode;
  edition_version: string;
  licence_status: "active" | "grace" | "expired" | "suspended";
  valid_from: string;
  valid_until: string;
  grace_days: number;
  max_students: number;
  max_users: number;
  enabled_modules: ModuleKey[];
  addons: ModuleKey[];
  product_version: string;
  signature: string;
}

export interface SchoolBranding {
  schoolName: string;
  shortName: string;
  board: "CBSE" | "ICSE" | "STATE" | "INTERNATIONAL";
  academicYear: string;
  address: string;
  phone: string;
  email: string;
  primaryColor: string;
  secondaryColor: string;
  currency: string;
  timezone: string;
  defaultLocale: SupportedLocale;
}

export type AdmissionStage =
  | "new_enquiry"
  | "contacted"
  | "follow_up"
  | "visit_scheduled"
  | "application_submitted"
  | "interview"
  | "selected"
  | "fee_pending"
  | "enrolled"
  | "lost";

export interface StudentRecord {
  id: string;
  admissionNo: string;
  name: string;
  className: string;
  section: string;
  gender: "Male" | "Female" | "Other";
  dob: string;
  parentName: string;
  parentPhone: string;
  parentEmail?: string;
  address: string;
  status: "active" | "inactive" | "transferred" | "alumni";
  feeDue: number;
  feePaid: number;
  attendancePct: number;
  bloodGroup?: string;
  house?: string;
}

export interface StaffRecord {
  id: string;
  employeeId: string;
  name: string;
  department: string;
  designation: string;
  phone: string;
  email: string;
  joiningDate: string;
  assignedClass?: string;
  status: "active" | "on_leave" | "resigned";
  salary?: number;
}

export interface EnquiryRecord {
  id: string;
  studentName: string;
  parentName: string;
  phone: string;
  email?: string;
  interestedClass: string;
  previousSchool?: string;
  leadSource: "Walk-in" | "Website" | "Referral" | "Social Media" | "Campaign";
  counsellor: string;
  stage: AdmissionStage;
  followUpDate: string;
  enquiryDate: string;
  notes?: string;
  lostReason?: string;
}

export interface AttendanceEntry {
  studentId: string;
  date: string;
  status: "present" | "absent" | "late" | "excused";
  note?: string;
  updatedBy: string;
}

export interface FeeTransaction {
  id: string;
  receiptNo: string;
  studentId: string;
  studentName: string;
  className: string;
  feeHead: string;
  amount: number;
  method: "Cash" | "UPI" | "Card" | "NetBanking" | "Cheque";
  date: string;
  status: "completed" | "refunded" | "pending";
  recordedBy: string;
}

export interface NoticeRecord {
  id: string;
  title: string;
  body: string;
  audience: "All" | "Parents" | "Teachers" | "Students" | "Class Specific";
  channel: "In-App" | "SMS" | "WhatsApp" | "Email";
  publishedAt: string;
  priority: "normal" | "urgent";
}

export interface HomeworkRecord {
  id: string;
  title: string;
  subject: string;
  className: string;
  section: string;
  teacher: string;
  dueDate: string;
  description: string;
  submissions: number;
  totalStudents: number;
}

export interface AuditLogRecord {
  id: string;
  timestamp: string;
  actor: string;
  role: UserRole;
  action: string;
  entity: string;
  details: string;
}

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  phone?: string;
  linkedStudentIds?: string[];
  assignedClasses?: string[];
  twoFactorOn: boolean;
}

export interface ExamRecord {
  id: string;
  name: string;
  examType: "unit_test" | "midterm" | "final" | "practical";
  className: string;
  academicYear: string;
  startDate: string;
  status: "draft" | "submitted" | "approved" | "published";
}

export interface ExamMarkRecord {
  id: string;
  examId: string;
  studentId: string;
  studentName: string;
  subject: string;
  marksObtained: number;
  maxMarks: number;
  grade: string;
}

export interface TimetableSlotRecord {
  id: string;
  className: string;
  section: string;
  dayOfWeek: "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat";
  periodNo: number;
  subject: string;
  teacherName: string;
  room: string;
}

export interface WorkflowRequestRecord {
  id: string;
  workflowType: "fee_concession" | "leave_approval" | "tc_issue" | "marks_correction" | "refund" | "visitor_entry";
  title: string;
  requesterName: string;
  requesterRole: UserRole;
  status: "pending" | "approved" | "rejected" | "returned";
  details: string;
  reviewedBy?: string;
  reviewNote?: string;
  createdAt: string;
}

export interface TransportRouteRecord {
  id: string;
  routeName: string;
  busNo: string;
  driverName: string;
  driverPhone: string;
  studentsCount: number;
  status: "On Route" | "At Campus" | "Delayed" | "Maintenance";
  eta: string;
}

export interface LibraryBookRecord {
  id: string;
  isbn: string;
  title: string;
  author: string;
  category: string;
  totalCopies: number;
  issuedCopies: number;
}

export interface VisitorLogRecord {
  id: string;
  visitorName: string;
  phone: string;
  purpose: string;
  meetingWith: string;
  pickupOtp?: string;
  status: "checked_in" | "checked_out" | "pending_approval";
  entryTime: string;
}

export interface HostelRoomRecord {
  id: string;
  building: string;
  roomNo: string;
  capacity: number;
  occupied: number;
  wardenName: string;
}

export interface InventoryItemRecord {
  id: string;
  sku: string;
  name: string;
  category: string;
  quantity: number;
  reorderLevel: number;
  location: string;
}

export interface CertificateRecord {
  id: string;
  certificateNo: string;
  certType: "Bonafide" | "Transfer Certificate" | "Character Certificate" | "Student ID Card";
  studentId: string;
  studentName: string;
  issuedBy: string;
  issuedAt: string;
  verificationHash: string;
}

export interface BackupLogRecord {
  id: string;
  fileName: string;
  sizeBytes: number;
  status: "verified" | "failed";
  checksum: string;
  createdBy: string;
  createdAt: string;
}

export interface GuardianChildSummary {
  id: string;
  admissionNo: string;
  name: string;
  className: string;
  section: string;
  relation: string;
  isPrimary: boolean;
}

export interface GuardianWithChildren {
  id: string;
  fullName: string;
  phone: string;
  email?: string;
  relation: string;
  children: GuardianChildSummary[];
}
