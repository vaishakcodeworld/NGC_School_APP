import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireGuard, recordAudit } from "@/lib/server-guard";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const guard = await requireGuard(req, "parents", "view");
  if (!guard.ok) return guard.response;
  const { ctx } = guard;

  const where =
    ctx.user.role === "parent"
      ? {
          students: {
            some: { studentId: { in: ctx.user.linkedStudentIds ?? [] } },
          },
        }
      : undefined;

  const guardians = await prisma.guardian.findMany({
    where,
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

  return NextResponse.json({
    total: guardians.length,
    guardians: guardians.map((g) => ({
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
    })),
  });
}

export async function POST(req: Request) {
  const guard = await requireGuard(req, "parents", "edit");
  if (!guard.ok) return guard.response;
  const { ctx } = guard;

  const body = await req.json().catch(() => null);
  const guardianId = String(body?.guardianId ?? "").trim();
  const studentId = String(body?.studentId ?? "").trim();
  const isPrimary = body?.isPrimary !== false;

  if (!guardianId || !studentId) {
    return NextResponse.json(
      { error: "guardianId and studentId are required" },
      { status: 400 }
    );
  }

  const [guardian, student] = await Promise.all([
    prisma.guardian.findUnique({ where: { id: guardianId } }),
    prisma.student.findUnique({ where: { id: studentId } }),
  ]);

  if (!guardian || !student) {
    return NextResponse.json(
      { error: "Guardian or student not found" },
      { status: 404 }
    );
  }

  const link = await prisma.parentStudentLink.upsert({
    where: {
      studentId_guardianId: { studentId, guardianId },
    },
    update: { isPrimary },
    create: { studentId, guardianId, isPrimary },
  });

  // Ensure any parent portal user matching this guardian's email/phone is also linked
  if (guardian.email) {
    await prisma.user.updateMany({
      where: {
        role: "parent",
        email: guardian.email.toLowerCase(),
        linkedEntityId: null,
      },
      data: { linkedEntityId: guardian.id },
    });
  }

  await recordAudit({
    actorId: ctx.user.id,
    actorName: ctx.user.fullName,
    role: ctx.user.role,
    action: "LINK_PARENT_CHILD",
    entity: "parent_student_links",
    entityId: link.id,
    details: `Linked child ${student.fullName} (${student.admissionNo}) to parent ${guardian.fullName}`,
  });

  return NextResponse.json({ status: "linked", link }, { status: 201 });
}
