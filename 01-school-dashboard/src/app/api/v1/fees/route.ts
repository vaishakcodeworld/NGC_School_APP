import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireGuard, recordAudit } from "@/lib/server-guard";

export async function GET(req: Request) {
  const guard = await requireGuard(req, "fees_basic", "view");
  if (!guard.ok) return guard.response;
  const { ctx } = guard;

  const payments = await prisma.feePayment.findMany({
    where:
      ctx.user.role === "parent"
        ? { studentId: { in: ctx.user.linkedStudentIds ?? [] } }
        : undefined,
    include: { student: true },
    orderBy: { paidAt: "desc" },
  });

  const ledger = ["owner", "principal", "accountant"].includes(ctx.user.role)
    ? await prisma.financialLedgerEntry.findMany({ orderBy: { createdAt: "desc" }, take: 50 })
    : [];

  return NextResponse.json({ payments, ledger });
}

export async function POST(req: Request) {
  const guard = await requireGuard(req, "fees_basic", "create");
  if (!guard.ok) return guard.response;
  const { ctx } = guard;

  const body = await req.json().catch(() => null);
  const studentId = String(body?.studentId ?? "");
  const amount = Number(body?.amount ?? 0);
  const method = String(body?.method ?? "UPI");
  const feeHead = String(body?.feeHead ?? "Tuition Fee").trim();
  const idempotencyKey =
    req.headers.get("idempotency-key") ||
    String(body?.idempotencyKey ?? "") ||
    `pay-${studentId}-${Date.now()}`;

  if (!studentId || !Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json(
      { error: "Valid studentId and positive amount are required" },
      { status: 400 }
    );
  }

  // Idempotent replay prevention
  const duplicate = await prisma.feePayment.findUnique({
    where: { idempotencyKey },
  });
  if (duplicate) {
    return NextResponse.json({ status: "idempotent_replay", payment: duplicate });
  }

  const student = await prisma.student.findUnique({
    where: { id: studentId },
    include: {
      invoices: { orderBy: { createdAt: "asc" } },
      payments: { where: { status: "completed" } },
      enrollments: {
        include: { section: { include: { schoolClass: true } } },
        take: 1,
      },
    },
  });
  if (!student) {
    return NextResponse.json({ error: "Student not found" }, { status: 404 });
  }

  const result = await prisma.$transaction(async (tx) => {
    const count = await tx.feePayment.count();
    const receiptNo = `REC-26-${1050 + count + 1}`;
    const openInvoice = student.invoices.find((i) => i.status !== "paid");

    const payment = await tx.feePayment.create({
      data: {
        receiptNo,
        idempotencyKey,
        studentId: student.id,
        invoiceId: openInvoice?.id ?? null,
        feeHead,
        amount,
        method,
        status: "completed",
        recordedBy: ctx.user.fullName,
      },
    });

    // Append-only ledger credit (never overwrite financial rows)
    await tx.financialLedgerEntry.create({
      data: {
        entryType: "credit",
        referenceId: payment.id,
        description: `Receipt ${receiptNo} (${student.fullName} - ${feeHead}) via ${method}`,
        amount,
        createdBy: ctx.user.fullName,
      },
    });

    if (openInvoice) {
      const totalPaidOnInv =
        (
          await tx.feePayment.aggregate({
            where: { invoiceId: openInvoice.id, status: "completed" },
            _sum: { amount: true },
          })
        )._sum.amount ?? 0;

      await tx.feeInvoice.update({
        where: { id: openInvoice.id },
        data: {
          status: totalPaidOnInv >= openInvoice.amountDue ? "paid" : "partial",
        },
      });
    }

    return payment;
  });

  await recordAudit({
    actorId: ctx.user.id,
    actorName: ctx.user.fullName,
    role: ctx.user.role,
    action: "RECORD_PAYMENT",
    entity: "fee_payments",
    entityId: result.id,
    details: `Recorded receipt ${result.receiptNo} for ${student.fullName} — INR ${amount} (${method})`,
  });

  const enr = student.enrollments[0];
  return NextResponse.json(
    {
      status: "recorded",
      record: {
        id: result.id,
        receiptNo: result.receiptNo,
        studentId: student.id,
        studentName: student.fullName,
        className: enr ? `${enr.section.schoolClass.name}-${enr.section.name}` : "N/A",
        feeHead: result.feeHead,
        amount: result.amount,
        method: result.method,
        date: result.paidAt.toISOString().slice(0, 10),
        status: result.status,
        recordedBy: result.recordedBy,
      },
    },
    { status: 201 }
  );
}
