import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireGuard, recordAudit } from "@/lib/server-guard";
import { findOrCreateGuardian, linkStudentToGuardian } from "@/lib/guardian-helper";

interface ImportRow {
  admissionNo?: string;
  name: string;
  className: string;
  section?: string;
  parentName?: string;
  parentPhone?: string;
  gender?: string;
  address?: string;
  feeDue?: number;
}

export async function POST(req: Request) {
  const guard = await requireGuard(req, "students", "create");
  if (!guard.ok) return guard.response;
  const { ctx } = guard;

  const body = await req.json().catch(() => null);
  const rows: ImportRow[] = Array.isArray(body?.rows) ? body.rows : [];
  const dryRun = Boolean(body?.dryRun);

  if (rows.length === 0) {
    return NextResponse.json({ error: "No rows provided for import" }, { status: 400 });
  }

  const existingAdmNos = new Set(
    (await prisma.student.findMany({ select: { admissionNo: true } })).map((s) =>
      s.admissionNo.toLowerCase()
    )
  );

  const errors: Array<{ row: number; reason: string }> = [];
  const validRows: ImportRow[] = [];

  rows.forEach((r, idx) => {
    const rowNum = idx + 1;
    if (!r.name || !String(r.name).trim()) {
      errors.push({ row: rowNum, reason: "Missing student name" });
      return;
    }
    if (!r.className || !String(r.className).trim()) {
      errors.push({ row: rowNum, reason: "Missing className" });
      return;
    }
    if (r.admissionNo && existingAdmNos.has(String(r.admissionNo).trim().toLowerCase())) {
      errors.push({ row: rowNum, reason: `Duplicate admission number: ${r.admissionNo}` });
      return;
    }
    validRows.push(r);
  });

  if (dryRun) {
    return NextResponse.json({
      dryRun: true,
      totalRows: rows.length,
      validCount: validRows.length,
      errorCount: errors.length,
      errors,
    });
  }

  let imported = 0;
  const ay = await prisma.academicYear.findFirst({ where: { isCurrent: true } });
  if (!ay) {
    return NextResponse.json({ error: "No active academic year found" }, { status: 400 });
  }

  await prisma.$transaction(async (tx) => {
    for (let i = 0; i < validRows.length; i++) {
      const r = validRows[i];
      const clsName = r.className.trim();
      const secName = (r.section || "A").trim();
      let cls = await tx.schoolClass.findFirst({ where: { name: clsName, academicYearId: ay.id } });
      if (!cls) cls = await tx.schoolClass.create({ data: { name: clsName, academicYearId: ay.id } });
      let sec = await tx.section.findFirst({ where: { name: secName, classId: cls.id } });
      if (!sec) sec = await tx.section.create({ data: { name: secName, classId: cls.id } });

      const adm =
        r.admissionNo?.trim() ||
        `IMP-2026-${Date.now().toString().slice(-5)}-${i + 1}`;

      const st = await tx.student.create({
        data: {
          admissionNo: adm,
          fullName: r.name.trim(),
          gender: r.gender || "Male",
          dob: new Date("2015-06-01T00:00:00Z"),
          address: r.address || "Bengaluru, Karnataka",
          status: "active",
        },
      });
      await tx.studentEnrollment.create({
        data: { studentId: st.id, academicYearId: ay.id, sectionId: sec.id, status: "active" },
      });
      const g = await findOrCreateGuardian(tx, {
        fullName: r.parentName || "Guardian",
        phone: r.parentPhone || "+91 98450 00000",
        relation: "Parent",
      });
      await linkStudentToGuardian(tx, {
        studentId: st.id,
        guardianId: g.id,
        isPrimary: true,
      });
      if ((r.feeDue ?? 40000) > 0) {
        await tx.feeInvoice.create({
          data: {
            invoiceNo: `INV-IMP-${Date.now().toString().slice(-5)}-${i + 1}`,
            studentId: st.id,
            feeHead: "Annual Tuition & Term Fee",
            amountDue: Number(r.feeDue ?? 40000),
            dueDate: new Date("2026-07-15T00:00:00Z"),
            status: "pending",
          },
        });
      }
      imported++;
    }
  });

  await recordAudit({
    actorId: ctx.user.id,
    actorName: ctx.user.fullName,
    role: ctx.user.role,
    action: "BULK_IMPORT_STUDENTS",
    entity: "students",
    details: `Imported ${imported} students (${errors.length} rows rejected)`,
  });

  return NextResponse.json({
    imported,
    errorCount: errors.length,
    errors,
  });
}
