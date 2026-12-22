import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isModuleEnabled } from "@/lib/entitlements";
import { requireGuard, recordAudit } from "@/lib/server-guard";

export async function GET(req: Request) {
  const guard = await requireGuard(req, "staff", "view");
  if (!guard.ok) return guard.response;
  const { ctx } = guard;

  const canSalary =
    isModuleEnabled(ctx.licence.document.edition, "hr_payroll", ctx.licence.document.addons) &&
    ["owner", "principal", "accountant"].includes(ctx.user.role);

  const staff = await prisma.staffProfile.findMany({ orderBy: { employeeId: "asc" } });
  return NextResponse.json({
    staff: staff.map((st) => ({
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
      salary: canSalary ? st.baseSalary ?? undefined : undefined,
    })),
  });
}

export async function POST(req: Request) {
  const guard = await requireGuard(req, "staff", "create");
  if (!guard.ok) return guard.response;
  const { ctx } = guard;

  const body = await req.json().catch(() => null);
  const fullName = String(body?.name ?? "").trim();
  const department = String(body?.department ?? "Academics").trim();
  const designation = String(body?.designation ?? "Teacher").trim();
  const phone = String(body?.phone ?? "+91 98450 00000").trim();
  const email = String(body?.email ?? "").trim();

  if (!fullName || !email) {
    return NextResponse.json({ error: "Staff name and email required" }, { status: 400 });
  }

  const count = await prisma.staffProfile.count();
  const employeeId = `EMP-${101 + count + 1}`;
  const created = await prisma.staffProfile.create({
    data: {
      employeeId,
      fullName,
      department,
      designation,
      phone,
      email,
      joiningDate: new Date(),
      assignedClass: body?.assignedClass || null,
      status: "active",
      baseSalary: body?.salary ? Number(body.salary) : 45000,
    },
  });

  await recordAudit({
    actorId: ctx.user.id,
    actorName: ctx.user.fullName,
    role: ctx.user.role,
    action: "CREATE_STAFF",
    entity: "staff_profiles",
    entityId: created.id,
    details: `Added staff ${created.fullName} (${created.employeeId})`,
  });

  return NextResponse.json({ status: "created", record: created }, { status: 201 });
}
