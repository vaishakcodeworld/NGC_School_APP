import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireGuard, recordAudit } from "@/lib/server-guard";
import { findOrCreateGuardian, linkStudentToGuardian } from "@/lib/guardian-helper";

export async function GET(req: Request) {
  const guard = await requireGuard(req, "admission_crm", "view");
  if (!guard.ok) return guard.response;

  const enquiries = await prisma.enquiry.findMany({
    include: { followups: { orderBy: { createdAt: "desc" } } },
    orderBy: { updatedAt: "desc" },
  });
  return NextResponse.json({ enquiries });
}

export async function POST(req: Request) {
  const guard = await requireGuard(req, "admission_crm", "create");
  if (!guard.ok) return guard.response;
  const { ctx } = guard;

  const body = await req.json().catch(() => null);
  const studentName = String(body?.studentName ?? "").trim();
  const parentName = String(body?.parentName ?? "").trim();
  const phone = String(body?.phone ?? "").trim();
  const interestedClass = String(body?.interestedClass ?? "Grade 1").trim();

  if (!studentName || !parentName || !phone) {
    return NextResponse.json(
      { error: "studentName, parentName, and phone are required" },
      { status: 400 }
    );
  }

  // Duplicate lead check
  const duplicate = await prisma.enquiry.findFirst({
    where: { phone, studentName },
  });

  const created = await prisma.enquiry.create({
    data: {
      studentName,
      parentName,
      phone,
      email: body?.email || null,
      interestedClass,
      previousSchool: body?.previousSchool || null,
      leadSource: body?.leadSource || "Walk-in",
      counsellor: body?.counsellor || ctx.user.fullName,
      stage: "new_enquiry",
      followUpDate: body?.followUpDate || new Date(Date.now() + 86400000 * 2).toISOString().slice(0, 10),
      notes: duplicate ? `Potential duplicate of ${duplicate.id}` : body?.notes || null,
    },
  });

  await recordAudit({
    actorId: ctx.user.id,
    actorName: ctx.user.fullName,
    role: ctx.user.role,
    action: "CREATE_ENQUIRY",
    entity: "enquiries",
    entityId: created.id,
    details: `New enquiry for ${created.studentName} (${created.interestedClass})`,
  });

  return NextResponse.json(
    {
      status: "created",
      duplicateWarning: Boolean(duplicate),
      record: {
        ...created,
        enquiryDate: created.createdAt.toISOString().slice(0, 10),
      },
    },
    { status: 201 }
  );
}

export async function PATCH(req: Request) {
  const guard = await requireGuard(req, "admission_crm", "edit");
  if (!guard.ok) return guard.response;
  const { ctx } = guard;

  const body = await req.json().catch(() => null);
  const id = String(body?.id ?? "");
  const action = String(body?.action ?? "move_stage");

  if (!id) {
    return NextResponse.json({ error: "Enquiry id required" }, { status: 400 });
  }

  const enquiry = await prisma.enquiry.findUnique({ where: { id } });
  if (!enquiry) {
    return NextResponse.json({ error: "Enquiry not found" }, { status: 404 });
  }

  if (action === "convert") {
    if (enquiry.convertedStudentId) {
      return NextResponse.json({ error: "Enquiry already converted" }, { status: 409 });
    }
    const result = await prisma.$transaction(async (tx) => {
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
        where: { name: enquiry.interestedClass, academicYearId: ay.id },
      });
      if (!cls) {
        cls = await tx.schoolClass.create({
          data: { name: enquiry.interestedClass, academicYearId: ay.id },
        });
      }
      let sec = await tx.section.findFirst({
        where: { name: "A", classId: cls.id },
      });
      if (!sec) {
        sec = await tx.section.create({ data: { name: "A", classId: cls.id } });
      }

      const count = await tx.student.count();
      const admissionNo = `SPS-2026-${String(count + 1).padStart(3, "0")}`;

      const student = await tx.student.create({
        data: {
          admissionNo,
          fullName: enquiry.studentName,
          gender: "Other",
          dob: new Date("2016-01-01T00:00:00Z"),
          address: "Bengaluru, Karnataka",
          status: "active",
        },
      });
      await tx.studentEnrollment.create({
        data: { studentId: student.id, academicYearId: ay.id, sectionId: sec.id, status: "active" },
      });
      const guardian = await findOrCreateGuardian(tx, {
        fullName: enquiry.parentName,
        phone: enquiry.phone,
        email: enquiry.email,
        relation: "Parent",
      });
      await linkStudentToGuardian(tx, {
        studentId: student.id,
        guardianId: guardian.id,
        isPrimary: true,
      });
      await tx.feeInvoice.create({
        data: {
          invoiceNo: `INV-ADM-${Date.now().toString().slice(-6)}`,
          studentId: student.id,
          feeHead: "Admission & Term 1 Fee",
          amountDue: 42000,
          dueDate: new Date("2026-07-15T00:00:00Z"),
          status: "pending",
        },
      });
      const updatedEnq = await tx.enquiry.update({
        where: { id: enquiry.id },
        data: { stage: "enrolled", convertedStudentId: student.id },
      });
      return { student, updatedEnq };
    });

    await recordAudit({
      actorId: ctx.user.id,
      actorName: ctx.user.fullName,
      role: ctx.user.role,
      action: "CONVERT_ADMISSION",
      entity: "enquiries",
      entityId: enquiry.id,
      details: `Converted enquiry ${enquiry.studentName} to enrolled student ${result.student.admissionNo}`,
    });

    return NextResponse.json({
      status: "converted",
      studentId: result.student.id,
      admissionNo: result.student.admissionNo,
    });
  }

  const stage = String(body?.stage ?? enquiry.stage);
  const updated = await prisma.enquiry.update({
    where: { id },
    data: {
      stage,
      lostReason: body?.lostReason ?? enquiry.lostReason,
      notes: body?.notes ?? enquiry.notes,
    },
  });

  if (body?.followupNote) {
    await prisma.enquiryFollowup.create({
      data: {
        enquiryId: id,
        note: String(body.followupNote),
        outcome: stage,
        actorName: ctx.user.fullName,
      },
    });
  }

  await recordAudit({
    actorId: ctx.user.id,
    actorName: ctx.user.fullName,
    role: ctx.user.role,
    action: "UPDATE_ENQUIRY_STAGE",
    entity: "enquiries",
    entityId: id,
    details: `Moved ${enquiry.studentName} to stage ${stage}`,
  });

  return NextResponse.json({ status: "updated", record: updated });
}
