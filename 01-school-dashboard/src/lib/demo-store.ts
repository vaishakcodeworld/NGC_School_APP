import type {
  StudentRecord,
  StaffRecord,
  EnquiryRecord,
  FeeTransaction,
  NoticeRecord,
  HomeworkRecord,
  SchoolBranding,
  AuditLogRecord,
} from "./shared-types";

// =============================================================================
// Development / Demo Seed Data (Used ONLY for local preview & testing)
// Replace with PostgreSQL via Prisma in production self-hosted deployments.
// =============================================================================

export const DEFAULT_BRANDING: SchoolBranding = {
  schoolName: "Sunrise Public School",
  shortName: "NexGenCodify",
  board: "CBSE",
  academicYear: "2026-27",
  address: "12th Cross, Indiranagar, Bengaluru, Karnataka 560038",
  phone: "+91 80 4123 7890",
  email: "admin@sunrisepublic.edu.in",
  primaryColor: "#4f46e5",
  secondaryColor: "#0d9488",
  currency: "INR",
  timezone: "Asia/Kolkata",
  defaultLocale: "en",
};

export const INITIAL_STUDENTS: StudentRecord[] = [
  { id: "stu-1", admissionNo: "SPS-2026-001", name: "Aarav Kulkarni", className: "Grade 8", section: "A", gender: "Male", dob: "2013-05-14", parentName: "Ramesh Kulkarni", parentPhone: "+91 98450 11223", parentEmail: "ramesh.k@example.in", address: "Koramangala, Bengaluru", status: "active", feeDue: 45000, feePaid: 45000, attendancePct: 96.4, bloodGroup: "B+", house: "Sapphire" },
  { id: "stu-2", admissionNo: "SPS-2026-002", name: "Ananya Reddy", className: "Grade 10", section: "B", gender: "Female", dob: "2011-08-22", parentName: "Venkatesh Reddy", parentPhone: "+91 98451 33445", address: "Whitefield, Bengaluru", status: "active", feeDue: 52000, feePaid: 32000, attendancePct: 92.8, bloodGroup: "O+", house: "Emerald" },
  { id: "stu-3", admissionNo: "SPS-2026-003", name: "Rohan Gowda", className: "Grade 6", section: "A", gender: "Male", dob: "2015-02-09", parentName: "Suresh Gowda", parentPhone: "+91 99001 55667", address: "Jayanagar, Bengaluru", status: "active", feeDue: 38000, feePaid: 38000, attendancePct: 98.1, bloodGroup: "A+", house: "Ruby" },
  { id: "stu-4", admissionNo: "SPS-2026-004", name: "Diya Nair", className: "Grade 9", section: "A", gender: "Female", dob: "2012-11-30", parentName: "Prakash Nair", parentPhone: "+91 97400 77889", address: "HSR Layout, Bengaluru", status: "active", feeDue: 48000, feePaid: 24000, attendancePct: 89.2, bloodGroup: "AB+", house: "Topaz" },
  { id: "stu-5", admissionNo: "SPS-2026-005", name: "Kabir Deshmukh", className: "Grade 5", section: "C", gender: "Male", dob: "2016-04-18", parentName: "Nitin Deshmukh", parentPhone: "+91 98860 99001", address: "JP Nagar, Bengaluru", status: "active", feeDue: 36000, feePaid: 36000, attendancePct: 95.0, bloodGroup: "O-", house: "Sapphire" },
  { id: "stu-6", admissionNo: "SPS-2026-006", name: "Meenakshi Iyer", className: "Grade 10", section: "A", gender: "Female", dob: "2011-01-25", parentName: "Subramanian Iyer", parentPhone: "+91 96112 22334", address: "Malleshwaram, Bengaluru", status: "active", feeDue: 52000, feePaid: 52000, attendancePct: 97.6, bloodGroup: "B+", house: "Emerald" },
  { id: "stu-7", admissionNo: "SPS-2026-007", name: "Vikram Shetty", className: "Grade 7", section: "B", gender: "Male", dob: "2014-07-07", parentName: "Rajesh Shetty", parentPhone: "+91 98455 44556", address: "Hebbal, Bengaluru", status: "active", feeDue: 42000, feePaid: 20000, attendancePct: 84.5, bloodGroup: "A-", house: "Ruby" },
  { id: "stu-8", admissionNo: "SPS-2026-008", name: "Ishita Sharma", className: "Grade 4", section: "A", gender: "Female", dob: "2017-03-11", parentName: "Anil Sharma", parentPhone: "+91 99801 66778", address: "Yelahanka, Bengaluru", status: "active", feeDue: 34000, feePaid: 34000, attendancePct: 96.9, bloodGroup: "O+", house: "Topaz" },
];

export const INITIAL_STAFF: StaffRecord[] = [
  { id: "stf-1", employeeId: "EMP-101", name: "Dr. Ananya Rao", department: "Administration", designation: "Principal", phone: "+91 98450 00001", email: "principal@sunrisepublic.edu.in", joiningDate: "2019-06-01", status: "active", salary: 125000 },
  { id: "stf-2", employeeId: "EMP-102", name: "Kavitha Murthy", department: "Mathematics", designation: "Senior Teacher", phone: "+91 98450 00002", email: "kavitha@sunrisepublic.edu.in", joiningDate: "2020-07-15", assignedClass: "Grade 10-A", status: "active", salary: 62000 },
  { id: "stf-3", employeeId: "EMP-103", name: "Srinivas Bhat", department: "Science", designation: "HOD Science", phone: "+91 98450 00003", email: "srinivas@sunrisepublic.edu.in", joiningDate: "2018-04-10", assignedClass: "Grade 9-A", status: "active", salary: 74000 },
  { id: "stf-4", employeeId: "EMP-104", name: "Priya Menon", department: "Languages", designation: "Kannada & English Teacher", phone: "+91 98450 00004", email: "priya@sunrisepublic.edu.in", joiningDate: "2022-06-01", assignedClass: "Grade 8-A", status: "active", salary: 48000 },
  { id: "stf-5", employeeId: "EMP-105", name: "Mahesh Joshi", department: "Finance", designation: "Senior Accountant", phone: "+91 98450 00005", email: "accounts@sunrisepublic.edu.in", joiningDate: "2021-01-12", status: "active", salary: 58000 },
  { id: "stf-6", employeeId: "EMP-106", name: "Deepa Hegde", department: "Social Studies", designation: "Teacher", phone: "+91 98450 00006", email: "deepa@sunrisepublic.edu.in", joiningDate: "2023-06-05", assignedClass: "Grade 6-A", status: "on_leave", salary: 44000 },
];

export const INITIAL_ENQUIRIES: EnquiryRecord[] = [
  { id: "enq-1", studentName: "Devansh Patel", parentName: "Rakesh Patel", phone: "+91 98452 10203", interestedClass: "Grade 1", previousSchool: "Little Hearts Preschool", leadSource: "Walk-in", counsellor: "Sneha R.", stage: "new_enquiry", followUpDate: "2026-12-22", enquiryDate: "2026-12-20", notes: "Requested transport details for Bellandur route." },
  { id: "enq-2", studentName: "Sanvi Hegde", parentName: "Harish Hegde", phone: "+91 98452 20304", interestedClass: "Grade 5", previousSchool: "National Public School", leadSource: "Referral", counsellor: "Sneha R.", stage: "visit_scheduled", followUpDate: "2026-12-23", enquiryDate: "2026-12-18", notes: "Campus tour scheduled at 10:30 AM." },
  { id: "enq-3", studentName: "Arjun Rao", parentName: "Madhav Rao", phone: "+91 99002 30405", interestedClass: "Grade 9", previousSchool: "Vidya Mandir", leadSource: "Website", counsellor: "Kiran K.", stage: "application_submitted", followUpDate: "2026-12-24", enquiryDate: "2026-12-15", notes: "Marks sheet & TC pending verification." },
  { id: "enq-4", studentName: "Tanvi Kulkarni", parentName: "Ajay Kulkarni", phone: "+91 97401 40506", interestedClass: "Grade 3", leadSource: "Social Media", counsellor: "Kiran K.", stage: "selected", followUpDate: "2026-12-22", enquiryDate: "2026-12-12", notes: "Admission approved; awaiting Term 1 fee payment." },
  { id: "enq-5", studentName: "Pranav Nair", parentName: "Sandeep Nair", phone: "+91 98861 50607", interestedClass: "Grade 7", leadSource: "Campaign", counsellor: "Sneha R.", stage: "contacted", followUpDate: "2026-12-25", enquiryDate: "2026-12-19", notes: "Parent asked for CBSE syllabus overview." },
  { id: "enq-6", studentName: "Riya Deshpande", parentName: "Sunita Deshpande", phone: "+91 96113 60708", interestedClass: "Grade 11 (Science)", leadSource: "Referral", counsellor: "Kiran K.", stage: "interview", followUpDate: "2026-12-23", enquiryDate: "2026-12-14", notes: "Principal interaction booked." },
  { id: "enq-7", studentName: "Aditya Vernekar", parentName: "Girish Vernekar", phone: "+91 98456 70809", interestedClass: "Grade 2", leadSource: "Walk-in", counsellor: "Sneha R.", stage: "enrolled", followUpDate: "2026-12-20", enquiryDate: "2026-12-08", notes: "Enrolled as SPS-2026-099." },
];

export const INITIAL_FEES: FeeTransaction[] = [
  { id: "fee-1", receiptNo: "REC-26-1041", studentId: "stu-1", studentName: "Aarav Kulkarni", className: "Grade 8-A", feeHead: "Tuition Fee Q3", amount: 15000, method: "UPI", date: "2026-12-21", status: "completed", recordedBy: "Mahesh Joshi" },
  { id: "fee-2", receiptNo: "REC-26-1042", studentId: "stu-2", studentName: "Ananya Reddy", className: "Grade 10-B", feeHead: "Tuition Fee Q2", amount: 16000, method: "NetBanking", date: "2026-12-20", status: "completed", recordedBy: "Mahesh Joshi" },
  { id: "fee-3", receiptNo: "REC-26-1043", studentId: "stu-3", studentName: "Rohan Gowda", className: "Grade 6-A", feeHead: "Transport Fee", amount: 6500, method: "Cash", date: "2026-12-19", status: "completed", recordedBy: "Mahesh Joshi" },
  { id: "fee-4", receiptNo: "REC-26-1044", studentId: "stu-6", studentName: "Meenakshi Iyer", className: "Grade 10-A", feeHead: "Exam & Lab Fee", amount: 4200, method: "Card", date: "2026-12-18", status: "completed", recordedBy: "Mahesh Joshi" },
];

export const INITIAL_NOTICES: NoticeRecord[] = [
  { id: "not-1", title: "Winter Vacation Schedule 2026", body: "School closes Dec 24 and reopens Jan 2, 2027. Holiday homework is posted in the portal.", audience: "All", channel: "WhatsApp", publishedAt: "2026-12-21 09:15", priority: "normal" },
  { id: "not-2", title: "Term-2 Parent-Teacher Meeting (PTM)", body: "PTM for Grades 1–10 will be held this Saturday from 9:00 AM to 1:00 PM. Book your slot online.", audience: "Parents", channel: "In-App", publishedAt: "2026-12-20 14:30", priority: "urgent" },
  { id: "not-3", title: "Annual Sports Day Practice", body: "House captains & participants report to the playground at 7:45 AM with sports uniform.", audience: "Students", channel: "In-App", publishedAt: "2026-12-19 11:00", priority: "normal" },
  { id: "not-4", title: "CBSE Board Practical Submission", body: "Grade 10 teachers must lock internal assessment marks by Dec 28.", audience: "Teachers", channel: "Email", publishedAt: "2026-12-18 16:45", priority: "urgent" },
];

export const INITIAL_HOMEWORK: HomeworkRecord[] = [
  { id: "hw-1", title: "Quadratic Equations — Exercise 4.2", subject: "Mathematics", className: "Grade 10", section: "A", teacher: "Kavitha Murthy", dueDate: "2026-12-23", description: "Solve questions 1 to 10 in your homework notebook and show complete steps.", submissions: 28, totalStudents: 34 },
  { id: "hw-2", title: "Photosynthesis Lab Diagram", subject: "Science", className: "Grade 8", section: "A", teacher: "Srinivas Bhat", dueDate: "2026-12-22", description: "Draw and label a neat diagram of the stomatal apparatus.", submissions: 31, totalStudents: 35 },
  { id: "hw-3", title: "Kannada Essay: ನನ್ನ ಶಾಲೆ", subject: "Kannada", className: "Grade 6", section: "A", teacher: "Priya Menon", dueDate: "2026-12-24", description: "Write 150 words about our school's green campus initiative.", submissions: 19, totalStudents: 32 },
];

export const WEEKLY_ATTENDANCE_DATA = [
  { day: "Mon", present: 95.2, absent: 4.8 },
  { day: "Tue", present: 96.1, absent: 3.9 },
  { day: "Wed", present: 93.8, absent: 6.2 },
  { day: "Thu", present: 94.9, absent: 5.1 },
  { day: "Fri", present: 94.6, absent: 5.4 },
  { day: "Sat", present: 91.4, absent: 8.6 },
];

export const MONTHLY_FEE_DATA = [
  { month: "Jul", collected: 8.4, pending: 1.6 },
  { month: "Aug", collected: 7.2, pending: 2.1 },
  { month: "Sep", collected: 9.1, pending: 1.3 },
  { month: "Oct", collected: 6.5, pending: 2.4 },
  { month: "Nov", collected: 5.8, pending: 1.9 },
  { month: "Dec", collected: 5.8, pending: 1.2 },
];

export const INITIAL_AUDIT_LOGS: AuditLogRecord[] = [
  { id: "aud-1", timestamp: "2026-12-21 10:12", actor: "Dr. Ananya Rao", role: "principal", action: "PUBLISH_NOTICE", entity: "notices", details: "Published Winter Vacation Schedule 2026" },
  { id: "aud-2", timestamp: "2026-12-21 09:40", actor: "Mahesh Joshi", role: "accountant", action: "RECORD_PAYMENT", entity: "fee_payments", details: "Recorded ₹15,000 (REC-26-1041) for Aarav Kulkarni" },
  { id: "aud-3", timestamp: "2026-12-20 16:05", actor: "Kavitha Murthy", role: "teacher", action: "MARK_ATTENDANCE", entity: "student_attendance", details: "Marked attendance for Grade 10-A (33/34 present)" },
];

export const ADMISSION_PIPELINE_STAGES = [
  { key: "new_enquiry", label: "New Enquiry", color: "bg-slate-500" },
  { key: "contacted", label: "Contacted", color: "bg-blue-500" },
  { key: "follow_up", label: "Follow-up", color: "bg-cyan-500" },
  { key: "visit_scheduled", label: "Visit Scheduled", color: "bg-indigo-500" },
  { key: "application_submitted", label: "Application", color: "bg-violet-500" },
  { key: "interview", label: "Interview", color: "bg-purple-500" },
  { key: "selected", label: "Selected", color: "bg-teal-500" },
  { key: "fee_pending", label: "Fee Pending", color: "bg-amber-500" },
  { key: "enrolled", label: "Enrolled", color: "bg-emerald-600" },
  { key: "lost", label: "Lost", color: "bg-rose-500" },
] as const;

export const TIMETABLE_SAMPLE = [
  { day: "Monday", p1: "Maths (10-A)", p2: "Science (9-A)", p3: "English (8-A)", p4: "Kannada (6-A)", p5: "Library", p6: "Sports" },
  { day: "Tuesday", p1: "Science (10-A)", p2: "Maths (8-A)", p3: "Hindi (7-B)", p4: "Social (9-A)", p5: "Computer Lab", p6: "Art" },
  { day: "Wednesday", p1: "English (10-A)", p2: "Kannada (8-A)", p3: "Maths (6-A)", p4: "Physics Lab", p5: "Maths (9-A)", p6: "Club" },
  { day: "Thursday", p1: "Social (10-A)", p2: "English (9-A)", p3: "Science (8-A)", p4: "Maths (10-B)", p5: "Music", p6: "PT" },
  { day: "Friday", p1: "Maths (10-A)", p2: "Biology (9-A)", p3: "Computer (8-A)", p4: "English (6-A)", p5: "Moral Ed", p6: "Assembly" },
];

export const TRANSPORT_ROUTES = [
  { id: "rt-1", name: "Route 01 — Indiranagar / Koramangala", busNo: "KA-01-AB-4521", driver: "Raju Naik", phone: "+91 98450 88101", students: 38, status: "On Route", eta: "8 mins" },
  { id: "rt-2", name: "Route 02 — Whitefield / Marathahalli", busNo: "KA-01-AB-4522", driver: "Shankarappa K.", phone: "+91 98450 88102", students: 42, status: "Completed", eta: "Arrived" },
  { id: "rt-3", name: "Route 03 — Jayanagar / JP Nagar", busNo: "KA-01-AB-4523", driver: "Manjunath R.", phone: "+91 98450 88103", students: 31, status: "On Route", eta: "14 mins" },
];

export const LIBRARY_BOOKS = [
  { id: "bk-1", isbn: "978-0132350884", title: "NCERT Mathematics — Class 10", author: "NCERT", total: 60, issued: 48, available: 12 },
  { id: "bk-2", isbn: "978-8172234980", title: "Wings of Fire", author: "A.P.J. Abdul Kalam", total: 20, issued: 14, available: 6 },
  { id: "bk-3", isbn: "978-9351412236", title: "Malgudi Days", author: "R.K. Narayan", total: 15, issued: 9, available: 6 },
];
