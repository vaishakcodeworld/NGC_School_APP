import { NextResponse } from "next/server";
import { getAuthenticatedContext, getActiveLicence } from "@/lib/server-guard";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const ctx = await getAuthenticatedContext(req);
  const licence = await getActiveLicence();
  const profile = await prisma.schoolProfile.findFirst();

  if (!ctx) {
    return NextResponse.json(
      {
        authenticated: false,
        school: profile,
        edition: licence.document.edition,
        licenceStatus: licence.verification.status,
      },
      { status: 200 }
    );
  }

  return NextResponse.json({
    authenticated: true,
    user: ctx.user,
    school: profile,
    edition: ctx.licence.document.edition,
    licence: {
      deploymentId: ctx.licence.document.deployment_id,
      edition: ctx.licence.document.edition,
      validUntil: ctx.licence.document.valid_until,
      status: ctx.licence.verification.status,
      daysRemaining: ctx.licence.verification.daysRemaining,
      validSignature: ctx.licence.verification.validSignature,
      enabledModules: ctx.licence.document.enabled_modules,
    },
  });
}
