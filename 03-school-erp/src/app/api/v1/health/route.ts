import { NextResponse } from "next/server";
import { prisma, ensureDatabaseSeeded } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureDatabaseSeeded();
  const studentCount = await prisma.student.count();
  const licence = await prisma.licenceRecord.findFirst();

  return NextResponse.json({
    status: "ok",
    platform: "NexGenCodify School Management Platform",
    version: "5.0.0",
    architecture: "self-hosted-single-tenant-modular-monolith",
    database: "connected",
    edition: licence?.edition ?? "unknown",
    studentsCount: studentCount,
    timestamp: new Date().toISOString(),
  });
}
