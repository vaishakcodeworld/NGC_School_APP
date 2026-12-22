import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  prisma,
  ensureDatabaseSeeded,
  getRuntimeSecrets,
} from "./db";
import {
  SESSION_COOKIE_NAME,
  verifySessionToken,
  verifyLicenceDocument,
  type LicenceVerificationResult,
} from "./auth";
import { isModuleEnabled, hasPermission } from "./entitlements";
import type {
  AuthUser,
  EditionCode,
  LicenceDocument,
  ModuleKey,
  PermissionAction,
  UserRole,
} from "./shared-types";

export interface ActiveLicenceContext {
  document: LicenceDocument;
  verification: LicenceVerificationResult;
}

export interface GuardContext {
  user: AuthUser;
  sessionId: string;
  licence: ActiveLicenceContext;
}

export async function getActiveLicence(): Promise<ActiveLicenceContext> {
  await ensureDatabaseSeeded();
  const rec = await prisma.licenceRecord.findFirst({
    orderBy: { updatedAt: "desc" },
  });
  if (!rec) {
    throw new Error("No licence record found in database");
  }
  const school = await prisma.schoolProfile.findFirst();
  const doc: LicenceDocument = {
    deployment_id: rec.deploymentId,
    school_name: school?.schoolName ?? "Sunrise Public School",
    edition: rec.edition as EditionCode,
    edition_version: rec.editionVersion,
    licence_status: rec.status as LicenceDocument["licence_status"],
    valid_from: rec.validFrom.toISOString().slice(0, 10),
    valid_until: rec.validUntil.toISOString().slice(0, 10),
    grace_days: rec.graceDays,
    max_students: rec.maxStudents,
    max_users: rec.maxUsers,
    enabled_modules: JSON.parse(rec.enabledModules) as ModuleKey[],
    addons: JSON.parse(rec.addons) as ModuleKey[],
    product_version: "5.0.0",
    signature: rec.rawSignature,
  };
  const verification = verifyLicenceDocument(doc, rec.publicKeyPem);
  return { document: doc, verification };
}

export async function getAuthenticatedContext(req?: Request): Promise<GuardContext | null> {
  await ensureDatabaseSeeded();
  let token: string | undefined;

  if (req) {
    const authHeader = req.headers.get("authorization");
    if (authHeader?.startsWith("Bearer ")) {
      token = authHeader.slice(7).trim();
    }
  }
  if (!token) {
    const cookieStore = cookies();
    token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  }
  if (!token) return null;

  const { sessionSecret } = getRuntimeSecrets();
  const payload = verifySessionToken(token, sessionSecret);
  if (!payload) return null;

  const dbSession = await prisma.userSession.findUnique({
    where: { tokenId: payload.sid },
    include: { user: true },
  });
  if (
    !dbSession ||
    dbSession.revoked ||
    dbSession.expiresAt < new Date() ||
    !dbSession.user ||
    !dbSession.user.isActive
  ) {
    return null;
  }

  const u = dbSession.user;
  let linkedStudentIds: string[] | undefined;
  if (u.role === "parent") {
    let guardianId = u.linkedEntityId;
    if (!guardianId) {
      const matchedGuardian = await prisma.guardian.findFirst({
        where: {
          OR: [
            { email: u.email.toLowerCase() },
            ...(u.phone ? [{ phone: u.phone }] : []),
          ],
        },
      });
      guardianId = matchedGuardian?.id ?? null;
    }
    if (guardianId) {
      const links = await prisma.parentStudentLink.findMany({
        where: { guardianId },
        select: { studentId: true },
      });
      linkedStudentIds = links.map((l) => l.studentId);
    } else {
      linkedStudentIds = [];
    }
  }

  let assignedClasses: string[] | undefined;
  try {
    const parsed = JSON.parse(u.assignedClasses);
    if (Array.isArray(parsed) && parsed.length > 0) {
      assignedClasses = parsed;
    }
  } catch {
    // ignore
  }

  const licence = await getActiveLicence();

  return {
    sessionId: dbSession.tokenId,
    licence,
    user: {
      id: u.id,
      email: u.email,
      fullName: u.fullName,
      role: u.role as UserRole,
      phone: u.phone ?? undefined,
      linkedStudentIds,
      assignedClasses,
      twoFactorOn: u.twoFactorOn,
    },
  };
}

export async function requireGuard(
  req: Request,
  moduleKey: ModuleKey,
  action: PermissionAction
): Promise<
  | { ok: true; ctx: GuardContext }
  | { ok: false; response: NextResponse }
> {
  const ctx = await getAuthenticatedContext(req);
  if (!ctx) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Authentication required", code: "UNAUTHORIZED" },
        { status: 401 }
      ),
    };
  }

  if (!ctx.licence.verification.validSignature || ctx.licence.verification.status === "suspended") {
    return {
      ok: false,
      response: NextResponse.json(
        { error: ctx.licence.verification.reason || "Invalid licence", code: "LICENCE_INVALID" },
        { status: 403 }
      ),
    };
  }

  if (ctx.licence.verification.status === "expired" && action !== "view" && action !== "export") {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Licence expired beyond grace period — read/export only", code: "LICENCE_EXPIRED" },
        { status: 403 }
      ),
    };
  }

  const enabled =
    isModuleEnabled(ctx.licence.document.edition, moduleKey, ctx.licence.document.addons) &&
    (ctx.licence.document.enabled_modules.includes(moduleKey) ||
      ctx.licence.document.addons.includes(moduleKey));

  if (!enabled) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: `Module '${moduleKey}' is not enabled in edition '${ctx.licence.document.edition}'`,
          code: "EDITION_UPGRADE_REQUIRED",
        },
        { status: 403 }
      ),
    };
  }

  if (!hasPermission(ctx.user.role, moduleKey, action)) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: `Role '${ctx.user.role}' lacks '${action}' permission on '${moduleKey}'`,
          code: "FORBIDDEN_ROLE",
        },
        { status: 403 }
      ),
    };
  }

  return { ok: true, ctx };
}

export async function recordAudit(params: {
  actorId?: string;
  actorName: string;
  role: UserRole | string;
  action: string;
  entity: string;
  entityId?: string;
  details: string;
}) {
  await prisma.auditLog.create({
    data: {
      actorId: params.actorId,
      actorName: params.actorName,
      role: params.role,
      action: params.action,
      entity: params.entity,
      entityId: params.entityId,
      details: params.details,
    },
  });
}
