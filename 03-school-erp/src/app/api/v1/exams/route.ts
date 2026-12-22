import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireGuard, recordAudit } from "@/lib/server-guard";

function computeGrade(marks: number, max: number): string {
  const pct = (marks / Math.max(max, 1)) * 100;
  if (pct >= 91) return "A1";
  if (pct >= 81) return "A2";
  if (pct >= 71) return "B1";
  if (pct >= 61) return "B2";
  if (pct >= 51) return "C1";
  if (pct >= 41) return "C2";
  if (pct >= 33) return "D";
  return "E";
}

export async function GET(req: Request) {
  const guard = await requireGuard(req, "exams_standard", "view");
  if (!guard.ok) return guard.response;
  const { ctx } = guard;

  const exams = await prisma.exam.findMany({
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
  });

  return NextResponse.json({ exams });
}

export async function POST(req: Request) {
  const guard = await requireGuard(req, "exams_standard", "create");
  if (!guard.ok) return guard.response;
  const { ctx } = guard;

  const body = await req.json().catch(() => null);
  const mode = String(body?.mode ?? "create_exam");

  if (mode === "record_mark") {
    const examId = String(body?.examId ?? "");
    const studentId = String(body?.studentId ?? "");
    const subject = String(body?.subject ?? "Mathematics").trim();
    const marksObtained = Number(body?.marksObtained ?? 0);
    const maxMarks = Number(body?.maxMarks ?? 100);

    if (!examId || !studentId || !Number.isFinite(marksObtained) || marksObtained < 0 || marksObtained > maxMarks) {
      return NextResponse.json({ error: "Invalid examId, studentId, or marks" }, { status: 400 });
    }

    const grade = computeGrade(marksObtained, maxMarks);
    const mark = await prisma.examMark.upsert({
      where: { examId_studentId_subject: { examId, studentId, subject } },
      update: { marksObtained, maxMarks, grade },
      create: { examId, studentId, subject, marksObtained, maxMarks, grade },
    });

    await recordAudit({
      actorId: ctx.user.id,
      actorName: ctx.user.fullName,
      role: ctx.user.role,
      action: "ENTER_EXAM_MARKS",
      entity: "exam_marks",
      entityId: mark.id,
      details: `Entered ${marksObtained}/${maxMarks} (${grade}) in ${subject}`,
    });

    return NextResponse.json({ status: "saved", mark }, { status: 201 });
  }

  const name = String(body?.name ?? "").trim();
  const className = String(body?.className ?? "Grade 8").trim();
  const examType = String(body?.examType ?? "unit_test");
  const startDate = String(body?.startDate ?? new Date().toISOString().slice(0, 10));
  if (!name) {
    return NextResponse.json({ error: "Exam name required" }, { status: 400 });
  }

  const exam = await prisma.exam.create({
    data: {
      name,
      examType,
      className,
      academicYear: "2026-27",
      startDate,
      status: "published",
    },
  });

  await recordAudit({
    actorId: ctx.user.id,
    actorName: ctx.user.fullName,
    role: ctx.user.role,
    action: "CREATE_EXAM",
    entity: "exams",
    entityId: exam.id,
    details: `Created exam ${exam.name} for ${exam.className}`,
  });

  return NextResponse.json({ status: "created", exam }, { status: 201 });
}
