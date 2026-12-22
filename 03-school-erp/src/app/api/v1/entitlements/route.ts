import { NextResponse } from "next/server";
import { EDITION_META, validateModuleDependencies } from "@/lib/entitlements";
import { getActiveLicence } from "@/lib/server-guard";

export const dynamic = "force-dynamic";

export async function GET() {
  const { document, verification } = await getActiveLicence();
  const dependencyCheck = validateModuleDependencies(document.enabled_modules);

  return NextResponse.json({
    edition: document.edition,
    meta: EDITION_META[document.edition],
    licence_status: verification.status,
    valid_signature: verification.validSignature,
    days_remaining: verification.daysRemaining,
    grace_days: document.grace_days,
    enabled_modules: document.enabled_modules,
    dependency_validation: dependencyCheck,
  });
}
