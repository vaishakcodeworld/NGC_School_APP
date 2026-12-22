import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireGuard, recordAudit } from "@/lib/server-guard";

export async function GET(req: Request) {
  const guard = await requireGuard(req, "attendance", "view");
  if (!guard.ok) return guard.response;
  const { ctx } = guard;

  const url = new URL(req.url);
  const dateKey = url.searchParams.get("date") || new Date().toISOString().slice(0, 10);

  const rows = await prisma.studentAttendance.findMany({
    where: {
      dateKey,
      ...(ctx.user.role === "parent"
        ? { studentId: { in: ctx.user.linkedStudentIds ?? [] } }
        : {}),
    },
  });

  return NextResponse.json({ dateKey, records: rows });
}

export async function POST(req: Request) {
  const guard = await requireGuard(req, "attendance", "create");
  if (!guard.ok) return guard.response;
  const { ctx } = guard;

  const body = await req.json().catch(() => null);
  const studentId = String(body?.studentId ?? "");
  const status = String(body?.status ?? "");
  const dateKey = String(body?.dateKey ?? new Date().toISOString().slice(0, 10));
  const note = body?.note ? String(body.note) : undefined;

  if (!studentId || !["present", "absent", "late", "excused"].includes(status)) {
    return NextResponse.json(
      { error: "Valid studentId and status (present|absent|late|excused) required" },
      { status: 400 }
    );
  }

  const record = await prisma.studentAttendance.upsert({
    where: {
      studentId_dateKey: { studentId, dateKey },
    },
    update: {
      status,
      note,
      updatedBy: ctx.user.fullName,
    },
    create: {
      studentId,
      dateKey,
      status,
      note,
      updatedBy: ctx.user.fullName,
    },
  });

  await recordAudit({
    actorId: ctx.user.id,
    actorName: ctx.user.fullName,
    role: ctx.user.role,
    action: "MARK_ATTENDANCE",
    entity: "student_attendance",
    entityId: record.id,
    details: `Marked student ${studentId} as ${status} on ${dateKey}${note ? ` (${note})` : ""}`,
  });

  return NextResponse.json({ status: "saved", record });
}
