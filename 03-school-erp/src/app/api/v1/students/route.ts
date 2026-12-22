import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireGuard, recordAudit } from "@/lib/server-guard";
import { findOrCreateGuardian, linkStudentToGuardian } from "@/lib/guardian-helper";

export async function GET(req: Request) {
  const guard = await requireGuard(req, "students", "view");
  if (!guard.ok) return guard.response;
  const { ctx } = guard;

  const where =
    ctx.user.role === "parent"
      ? { id: { in: ctx.user.linkedStudentIds ?? [] } }
      : undefined;

  const rows = await prisma.student.findMany({
    where,
    include: {
      enrollments: {
        include: { section: { include: { schoolClass: true } } },
        take: 1,
        orderBy: { createdAt: "desc" },
      },
      guardians: { include: { guardian: true }, where: { isPrimary: true }, take: 1 },
      invoices: true,
      payments: { where: { status: "completed" } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    source: "database",
    total: rows.length,
    data: rows.map((s) => ({
      id: s.id,
      admissionNo: s.admissionNo,
      name: s.fullName,
      className: s.enrollments[0]?.section.schoolClass.name ?? "Grade 1",
      section: s.enrollments[0]?.section.name ?? "A",
      gender: s.gender,
      dob: s.dob.toISOString().slice(0, 10),
      parentName: s.guardians[0]?.guardian.fullName ?? "Guardian",
      parentPhone: s.guardians[0]?.guardian.phone ?? "",
      address: s.address,
      status: s.status,
      feeDue: s.invoices.reduce((acc, i) => acc + i.amountDue, 0),
      feePaid: s.payments.reduce((acc, p) => acc + p.amount, 0),
    })),
  });
}

export async function POST(req: Request) {
  const guard = await requireGuard(req, "students", "create");
  if (!guard.ok) return guard.response;
  const { ctx } = guard;

  const body = await req.json().catch(() => null);
  const name = String(body?.name ?? "").trim();
  const className = String(body?.className ?? "Grade 6").trim();
  const sectionName = String(body?.section ?? "A").trim();
  const parentName = String(body?.parentName ?? "Guardian").trim();
  const parentPhone = String(body?.parentPhone ?? "+91 98450 00000").trim();
  const gender = String(body?.gender ?? "Male").trim();
  const address = String(body?.address ?? "Bengaluru, Karnataka").trim();
  const feeDue = Number(body?.feeDue ?? 40000);

  if (!name || !className) {
    return NextResponse.json(
      { error: "Student name and className are required" },
      { status: 400 }
    );
  }

  const totalStudents = await prisma.student.count();
  if (totalStudents >= ctx.licence.document.max_students) {
    return NextResponse.json(
      { error: `Licence student capacity (${ctx.licence.document.max_students}) reached` },
      { status: 403 }
    );
  }

  const created = await prisma.$transaction(async (tx) => {
    let ay = await tx.academicYear.findFirst({ where: { isCurrent: true } });
    if (!ay) {
      ay = await tx.academicYear.create({
        data: {
          name: "2026-27",
          startDate: new Date("2026-04-01T00:00:00Z"),
          endDate: new Date("2027-03-31T23:59:59Z"),
          isCurrent: true,
        },
      });
    }

    let cls = await tx.schoolClass.findFirst({
      where: { name: className, academicYearId: ay.id },
    });
    if (!cls) {
      cls = await tx.schoolClass.create({
        data: { name: className, academicYearId: ay.id },
      });
    }

    let sec = await tx.section.findFirst({
      where: { name: sectionName, classId: cls.id },
    });
    if (!sec) {
      sec = await tx.section.create({
        data: { name: sectionName, classId: cls.id },
      });
    }

    const admissionNo =
      String(body?.admissionNo ?? "").trim() ||
      `SPS-2026-${String(totalStudents + 1).padStart(3, "0")}-${Math.floor(10 + Math.random() * 89)}`;

    const student = await tx.student.create({
      data: {
        admissionNo,
        fullName: name,
        gender,
        dob: new Date(body?.dob ? `${body.dob}T00:00:00Z` : "2015-06-01T00:00:00Z"),
        bloodGroup: body?.bloodGroup || null,
        address,
        status: "active",
      },
    });

    await tx.studentEnrollment.create({
      data: {
        studentId: student.id,
        academicYearId: ay.id,
        sectionId: sec.id,
        status: "active",
      },
    });

    const guardian = await findOrCreateGuardian(tx, {
      fullName: parentName,
      phone: parentPhone,
      email: body?.parentEmail || null,
      relation: "Parent",
    });

    await linkStudentToGuardian(tx, {
      studentId: student.id,
      guardianId: guardian.id,
      isPrimary: true,
    });

    await tx.studentAttendance.create({
      data: {
        studentId: student.id,
        dateKey: new Date().toISOString().slice(0, 10),
        status: "present",
        updatedBy: ctx.user.fullName,
      },
    });

    if (feeDue > 0) {
      await tx.feeInvoice.create({
        data: {
          invoiceNo: `INV-26-${Date.now().toString().slice(-6)}`,
          studentId: student.id,
          feeHead: "Annual Tuition & Term Fee",
          amountDue: feeDue,
          dueDate: new Date("2026-07-15T00:00:00Z"),
          status: "pending",
        },
      });
    }

    return student;
  });

  await recordAudit({
    actorId: ctx.user.id,
    actorName: ctx.user.fullName,
    role: ctx.user.role,
    action: "CREATE_STUDENT",
    entity: "students",
    entityId: created.id,
    details: `Created student ${created.fullName} (${created.admissionNo}) in ${className}-${sectionName}`,
  });

  return NextResponse.json(
    {
      status: "created",
      record: {
        id: created.id,
        admissionNo: created.admissionNo,
        name: created.fullName,
        className,
        section: sectionName,
        gender,
        dob: created.dob.toISOString().slice(0, 10),
        parentName,
        parentPhone,
        address,
        status: created.status,
        feeDue,
        feePaid: 0,
        attendancePct: 100,
      },
    },
    { status: 201 }
  );
}
