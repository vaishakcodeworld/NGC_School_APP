import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireGuard, recordAudit } from "@/lib/server-guard";
import type { ModuleKey } from "@/lib/shared-types";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const resource = String(body?.resource ?? "");

  const moduleMap: Record<string, ModuleKey> = {
    workflow_action: "hr_payroll",
    visitor_checkin: "safety_gatekeeper",
    visitor_checkout: "safety_gatekeeper",
    library_issue: "library",
    library_return: "library",
    certificate_issue: "certificates",
    inventory_add: "inventory",
    transport_status: "transport",
  };

  const targetMod = moduleMap[resource];
  if (!targetMod) {
    return NextResponse.json({ error: "Unknown ERP resource" }, { status: 400 });
  }

  const actionType =
    resource === "workflow_action" ? "approve" : resource === "transport_status" ? "edit" : "create";
  const guard = await requireGuard(req, targetMod, actionType);
  if (!guard.ok) return guard.response;
  const { ctx } = guard;

  if (resource === "workflow_action") {
    const id = String(body?.id ?? "");
    const decision = String(body?.decision ?? "");
    if (!id || !["approved", "rejected", "returned"].includes(decision)) {
      return NextResponse.json({ error: "Valid id and decision required" }, { status: 400 });
    }
    const updated = await prisma.workflowRequest.update({
      where: { id },
      data: {
        status: decision,
        reviewedBy: ctx.user.fullName,
        reviewNote: body?.note ? String(body.note) : null,
      },
    });
    await recordAudit({
      actorId: ctx.user.id,
      actorName: ctx.user.fullName,
      role: ctx.user.role,
      action: `WORKFLOW_${decision.toUpperCase()}`,
      entity: "workflow_requests",
      entityId: id,
      details: `${decision} request "${updated.title}"`,
    });
    return NextResponse.json({ status: "updated", record: updated });
  }

  if (resource === "visitor_checkin") {
    const visitorName = String(body?.visitorName ?? "").trim();
    const phone = String(body?.phone ?? "").trim();
    const purpose = String(body?.purpose ?? "Parent Meeting").trim();
    const meetingWith = String(body?.meetingWith ?? "Front Desk").trim();
    if (!visitorName || !phone) {
      return NextResponse.json({ error: "visitorName and phone required" }, { status: 400 });
    }
    const pickupOtp = String(Math.floor(100000 + Math.random() * 899999));
    const created = await prisma.visitorLog.create({
      data: {
        visitorName,
        phone,
        purpose,
        meetingWith,
        pickupOtp,
        status: "checked_in",
      },
    });
    await recordAudit({
      actorId: ctx.user.id,
      actorName: ctx.user.fullName,
      role: ctx.user.role,
      action: "VISITOR_CHECKIN",
      entity: "visitor_logs",
      entityId: created.id,
      details: `Visitor ${visitorName} checked in (${purpose})`,
    });
    return NextResponse.json({ status: "created", record: created }, { status: 201 });
  }

  if (resource === "visitor_checkout") {
    const id = String(body?.id ?? "");
    const updated = await prisma.visitorLog.update({
      where: { id },
      data: { status: "checked_out" },
    });
    return NextResponse.json({ status: "updated", record: updated });
  }

  if (resource === "library_issue") {
    const bookId = String(body?.bookId ?? "");
    const studentId = String(body?.studentId ?? "");
    const book = await prisma.libraryBook.findUnique({ where: { id: bookId } });
    if (!book || book.issuedCopies >= book.totalCopies) {
      return NextResponse.json({ error: "No copies available" }, { status: 400 });
    }
    const issue = await prisma.$transaction(async (tx) => {
      await tx.libraryBook.update({
        where: { id: bookId },
        data: { issuedCopies: { increment: 1 } },
      });
      return tx.libraryIssue.create({
        data: {
          bookId,
          studentId,
          dueDate: new Date(Date.now() + 86400000 * 14).toISOString().slice(0, 10),
        },
      });
    });
    await recordAudit({
      actorId: ctx.user.id,
      actorName: ctx.user.fullName,
      role: ctx.user.role,
      action: "ISSUE_BOOK",
      entity: "library_issues",
      entityId: issue.id,
      details: `Issued "${book.title}" to student ${studentId}`,
    });
    return NextResponse.json({ status: "issued", record: issue }, { status: 201 });
  }

  if (resource === "certificate_issue") {
    const studentId = String(body?.studentId ?? "");
    const certType = String(body?.certType ?? "Bonafide");
    const student = await prisma.student.findUnique({ where: { id: studentId } });
    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }
    const count = await prisma.certificateRecord.count();
    const certificateNo = `CERT-${certType.slice(0, 3).toUpperCase()}-2026-${String(count + 1).padStart(3, "0")}`;
    const verificationHash = crypto
      .createHash("sha256")
      .update(`${certificateNo}:${student.admissionNo}:${Date.now()}`)
      .digest("hex")
      .slice(0, 16);

    const cert = await prisma.certificateRecord.create({
      data: {
        certificateNo,
        certType,
        studentId: student.id,
        issuedBy: ctx.user.fullName,
        verificationHash,
      },
    });
    await recordAudit({
      actorId: ctx.user.id,
      actorName: ctx.user.fullName,
      role: ctx.user.role,
      action: "ISSUE_CERTIFICATE",
      entity: "certificate_records",
      entityId: cert.id,
      details: `Issued ${certType} (${certificateNo}) for ${student.fullName}`,
    });
    return NextResponse.json(
      {
        status: "created",
        record: {
          ...cert,
          studentName: student.fullName,
          issuedAt: cert.issuedAt.toISOString().slice(0, 10),
        },
      },
      { status: 201 }
    );
  }

  if (resource === "inventory_add") {
    const sku = String(body?.sku ?? "").trim().toUpperCase();
    const name = String(body?.name ?? "").trim();
    const category = String(body?.category ?? "General").trim();
    const quantity = Number(body?.quantity ?? 1);
    const location = String(body?.location ?? "Main Store").trim();
    if (!sku || !name) {
      return NextResponse.json({ error: "sku and name required" }, { status: 400 });
    }
    const item = await prisma.inventoryItem.create({
      data: { sku, name, category, quantity, reorderLevel: 5, location },
    });
    return NextResponse.json({ status: "created", record: item }, { status: 201 });
  }

  if (resource === "transport_status") {
    const id = String(body?.id ?? "");
    const status = String(body?.status ?? "On Route");
    const updated = await prisma.transportRoute.update({
      where: { id },
      data: { status },
    });
    return NextResponse.json({ status: "updated", record: updated });
  }

  return NextResponse.json({ error: "Unhandled resource" }, { status: 400 });
}
