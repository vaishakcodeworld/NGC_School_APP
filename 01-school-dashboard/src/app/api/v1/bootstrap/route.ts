import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isModuleEnabled, hasPermission } from "@/lib/entitlements";
import { getAuthenticatedContext } from "@/lib/server-guard";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const ctx = await getAuthenticatedContext(req);
  if (!ctx) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const edition = ctx.licence.document.edition;
  const addons = ctx.licence.document.addons;
  const can = (mod: Parameters<typeof isModuleEnabled>[1]) =>
    isModuleEnabled(edition, mod, addons);

  const profile = await prisma.schoolProfile.findFirst();
  const todayKey = new Date().toISOString().slice(0, 10);

  // Record-level scoping for parent role
  const studentWhere =
    ctx.user.role === "parent"
      ? { id: { in: ctx.user.linkedStudentIds ?? [] } }
      : undefined;

  const rawStudents = await prisma.student.findMany({
    where: studentWhere,
    include: {
      enrollments: {
        include: {
          section: { include: { schoolClass: true } },
          academicYear: true,
        },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
      guardians: {
        include: { guardian: true },
        where: { isPrimary: true },
        take: 1,
      },
      invoices: true,
      payments: { where: { status: "completed" } },
      attendance: { orderBy: { dateKey: "desc" }, take: 30 },
    },
    orderBy: { createdAt: "desc" },
  });

  const students = rawStudents.map((s) => {
    const enr = s.enrollments[0];
    const g = s.guardians[0]?.guardian;
    const feeDue = s.invoices.reduce((sum, inv) => sum + inv.amountDue, 0);
    const feePaid = s.payments.reduce((sum, pay) => sum + pay.amount, 0);
    const presentDays = s.attendance.filter(
      (a) => a.status === "present" || a.status === "late"
    ).length;
    const attendancePct =
      s.attendance.length > 0
        ? Math.round((presentDays / s.attendance.length) * 1000) / 10
        : 100;

    return {
      id: s.id,
      admissionNo: s.admissionNo,
      name: s.fullName,
      className: enr?.section.schoolClass.name ?? "Unassigned",
      section: enr?.section.name ?? "A",
      gender: s.gender,
      dob: s.dob.toISOString().slice(0, 10),
      parentName: g?.fullName ?? "Guardian",
      parentPhone: g?.phone ?? "",
      parentEmail: g?.email ?? undefined,
      address: s.address,
      status: s.status,
      feeDue,
      feePaid,
      attendancePct,
      bloodGroup: s.bloodGroup ?? undefined,
      house: s.house ?? undefined,
    };
  });

  const todayAttRows = await prisma.studentAttendance.findMany({
    where: {
      dateKey: todayKey,
      ...(studentWhere ? { studentId: { in: ctx.user.linkedStudentIds ?? [] } } : {}),
    },
  });
  const attendanceToday: Record<string, string> = {};
  for (const row of todayAttRows) {
    attendanceToday[row.studentId] = row.status;
  }

  // Staff (strip salary unless hr_payroll unlocked & role authorized)
  const canViewSalary =
    can("hr_payroll") &&
    ["owner", "principal", "accountant"].includes(ctx.user.role);
  const rawStaff = hasPermission(ctx.user.role, "staff", "view")
    ? await prisma.staffProfile.findMany({ orderBy: { employeeId: "asc" } })
    : [];
  const staff = rawStaff.map((st) => ({
    id: st.id,
    employeeId: st.employeeId,
    name: st.fullName,
    department: st.department,
    designation: st.designation,
    phone: st.phone,
    email: st.email,
    joiningDate: st.joiningDate.toISOString().slice(0, 10),
    assignedClass: st.assignedClass ?? undefined,
    status: st.status,
    salary: canViewSalary ? st.baseSalary ?? undefined : undefined,
  }));

  const rawFees = hasPermission(ctx.user.role, "fees_basic", "view")
    ? await prisma.feePayment.findMany({
        where:
          ctx.user.role === "parent"
            ? { studentId: { in: ctx.user.linkedStudentIds ?? [] } }
            : undefined,
        include: {
          student: {
            include: {
              enrollments: {
                include: { section: { include: { schoolClass: true } } },
                take: 1,
              },
            },
          },
        },
        orderBy: { paidAt: "desc" },
        take: 100,
      })
    : [];

  const fees = rawFees.map((f) => {
    const enr = f.student.enrollments[0];
    return {
      id: f.id,
      receiptNo: f.receiptNo,
      studentId: f.studentId,
      studentName: f.student.fullName,
      className: enr ? `${enr.section.schoolClass.name}-${enr.section.name}` : "N/A",
      feeHead: f.feeHead,
      amount: f.amount,
      method: f.method,
      date: f.paidAt.toISOString().slice(0, 10),
      status: f.status,
      recordedBy: f.recordedBy,
    };
  });

  const notices = await prisma.notice.findMany({
    orderBy: { publishedAt: "desc" },
    take: 50,
  });

  const subjects = await prisma.subject.findMany({ orderBy: { code: "asc" } });
  const academicYears = await prisma.academicYear.findMany({
    include: { classes: { include: { sections: true } } },
    orderBy: { name: "desc" },
  });

  const enquiries =
    can("admission_crm") && hasPermission(ctx.user.role, "admission_crm", "view")
      ? await prisma.enquiry.findMany({ orderBy: { updatedAt: "desc" } })
      : [];

  const parentClassNames = Array.from(new Set(students.map((s) => s.className)));

  const rawGuardians = await prisma.guardian.findMany({
    where:
      ctx.user.role === "parent"
        ? { students: { some: { studentId: { in: ctx.user.linkedStudentIds ?? [] } } } }
        : undefined,
    include: {
      students: {
        include: {
          student: {
            include: {
              enrollments: {
                include: { section: { include: { schoolClass: true } } },
                orderBy: { createdAt: "desc" },
                take: 1,
              },
            },
          },
        },
      },
    },
    orderBy: { fullName: "asc" },
  });

  const guardians = rawGuardians.map((g) => ({
    id: g.id,
    fullName: g.fullName,
    phone: g.phone,
    email: g.email ?? undefined,
    relation: g.relation,
    children: g.students.map((link) => {
      const enr = link.student.enrollments[0];
      return {
        id: link.student.id,
        admissionNo: link.student.admissionNo,
        name: link.student.fullName,
        className: enr?.section.schoolClass.name ?? "Unassigned",
        section: enr?.section.name ?? "A",
        relation: g.relation,
        isPrimary: link.isPrimary,
      };
    }),
  }));

  const homework = can("homework")
    ? await prisma.homework.findMany({
        where:
          ctx.user.role === "parent"
            ? { className: { in: parentClassNames } }
            : undefined,
        orderBy: { createdAt: "desc" },
      })
    : [];

  const timetable = can("timetable")
    ? await prisma.timetableSlot.findMany({
        where:
          ctx.user.role === "parent"
            ? { className: { in: parentClassNames } }
            : undefined,
        orderBy: [{ dayOfWeek: "asc" }, { periodNo: "asc" }],
      })
    : [];

  const exams = can("exams_standard")
    ? await prisma.exam.findMany({
        include: {
          marks: {
            where:
              ctx.user.role === "parent"
                ? { studentId: { in: ctx.user.linkedStudentIds ?? [] } }
                : undefined,
            include: { student: true },
          },
        },
        orderBy: { createdAt: "desc" },
      })
    : [];

  // Edition 3 ERP operational tables
  const workflows = can("fees_erp") || can("hr_payroll")
    ? await prisma.workflowRequest.findMany({ orderBy: { createdAt: "desc" } })
    : [];
  const transportRoutes = can("transport")
    ? await prisma.transportRoute.findMany({ orderBy: { busNo: "asc" } })
    : [];
  const visitors = can("safety_gatekeeper")
    ? await prisma.visitorLog.findMany({ orderBy: { entryTime: "desc" }, take: 50 })
    : [];
  const libraryBooks = can("library")
    ? await prisma.libraryBook.findMany({ orderBy: { title: "asc" } })
    : [];
  const hostelRooms = can("hostel")
    ? await prisma.hostelRoom.findMany({ orderBy: { roomNo: "asc" } })
    : [];
  const inventoryItems = can("inventory")
    ? await prisma.inventoryItem.findMany({ orderBy: { sku: "asc" } })
    : [];
  const certificates = can("certificates")
    ? await prisma.certificateRecord.findMany({
        where:
          ctx.user.role === "parent"
            ? { studentId: { in: ctx.user.linkedStudentIds ?? [] } }
            : undefined,
        include: { student: true },
        orderBy: { issuedAt: "desc" },
      })
    : [];

  const auditLogs = ["owner", "principal", "accountant"].includes(ctx.user.role)
    ? await prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 100 })
    : [];

  const backupLogs = ["owner", "principal"].includes(ctx.user.role)
    ? await prisma.backupLog.findMany({ orderBy: { createdAt: "desc" }, take: 20 })
    : [];

  return NextResponse.json({
    user: ctx.user,
    edition,
    licence: {
      deploymentId: ctx.licence.document.deployment_id,
      validFrom: ctx.licence.document.valid_from,
      validUntil: ctx.licence.document.valid_until,
      graceDays: ctx.licence.document.grace_days,
      status: ctx.licence.verification.status,
      daysRemaining: ctx.licence.verification.daysRemaining,
      validSignature: ctx.licence.verification.validSignature,
      enabledModules: ctx.licence.document.enabled_modules,
    },
    branding: profile
      ? {
          schoolName: profile.schoolName,
          shortName: profile.shortName,
          board: profile.board,
          academicYear: profile.academicYear,
          address: profile.address,
          phone: profile.phone,
          email: profile.email,
          primaryColor: profile.primaryColor,
          secondaryColor: profile.secondaryColor,
          currency: profile.currency,
          timezone: profile.timezone,
          defaultLocale: profile.defaultLocale,
        }
      : null,
    students,
    guardians,
    attendanceToday,
    staff,
    fees,
    notices: notices.map((n) => ({
      id: n.id,
      title: n.title,
      body: n.body,
      audience: n.audience,
      channel: n.channel,
      priority: n.priority,
      publishedAt: n.publishedAt.toISOString().slice(0, 16).replace("T", " "),
    })),
    subjects,
    academicYears,
    enquiries: enquiries.map((e) => ({
      id: e.id,
      studentName: e.studentName,
      parentName: e.parentName,
      phone: e.phone,
      email: e.email ?? undefined,
      interestedClass: e.interestedClass,
      previousSchool: e.previousSchool ?? undefined,
      leadSource: e.leadSource,
      counsellor: e.counsellor,
      stage: e.stage,
      followUpDate: e.followUpDate,
      enquiryDate: e.createdAt.toISOString().slice(0, 10),
      notes: e.notes ?? undefined,
      lostReason: e.lostReason ?? undefined,
    })),
    homework: homework.map((h) => ({
      id: h.id,
      title: h.title,
      subject: h.subject,
      className: h.className,
      section: h.section,
      teacher: h.teacherName,
      dueDate: h.dueDate,
      description: h.description,
      submissions: h.submissions,
      totalStudents: h.totalCount,
    })),
    timetable,
    exams: exams.map((ex) => ({
      id: ex.id,
      name: ex.name,
      examType: ex.examType,
      className: ex.className,
      academicYear: ex.academicYear,
      startDate: ex.startDate,
      status: ex.status,
      marks: ex.marks.map((m) => ({
        id: m.id,
        examId: m.examId,
        studentId: m.studentId,
        studentName: m.student.fullName,
        subject: m.subject,
        marksObtained: m.marksObtained,
        maxMarks: m.maxMarks,
        grade: m.grade,
      })),
    })),
    workflows: workflows.map((w) => ({
      ...w,
      createdAt: w.createdAt.toISOString().slice(0, 16).replace("T", " "),
    })),
    transportRoutes,
    visitors: visitors.map((v) => ({
      ...v,
      entryTime: v.entryTime.toISOString().slice(0, 16).replace("T", " "),
    })),
    libraryBooks,
    hostelRooms,
    inventoryItems,
    certificates: certificates.map((c) => ({
      id: c.id,
      certificateNo: c.certificateNo,
      certType: c.certType,
      studentId: c.studentId,
      studentName: c.student.fullName,
      issuedBy: c.issuedBy,
      issuedAt: c.issuedAt.toISOString().slice(0, 10),
      verificationHash: c.verificationHash,
    })),
    auditLogs: auditLogs.map((a) => ({
      id: a.id,
      timestamp: a.createdAt.toISOString().slice(0, 16).replace("T", " "),
      actor: a.actorName,
      role: a.role,
      action: a.action,
      entity: a.entity,
      details: a.details ?? "",
    })),
    backupLogs: backupLogs.map((b) => ({
      ...b,
      createdAt: b.createdAt.toISOString().slice(0, 16).replace("T", " "),
    })),
  });
}
