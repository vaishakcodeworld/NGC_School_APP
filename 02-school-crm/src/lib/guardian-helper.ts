import type { Prisma } from "@prisma/client";

type DbClient = Prisma.TransactionClient;

export function normalizePhoneDigits(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return digits.length > 10 ? digits.slice(-10) : digits;
}

/**
 * Finds an existing guardian by email or last-10-digit phone so siblings
 * automatically link to the same parent account without duplicating guardians.
 */
export async function findOrCreateGuardian(
  tx: DbClient,
  params: {
    fullName: string;
    phone: string;
    email?: string | null;
    relation?: string;
  }
) {
  const cleanEmail = params.email?.trim().toLowerCase() || null;
  const targetDigits = normalizePhoneDigits(params.phone);

  const candidates = await tx.guardian.findMany();
  const matched = candidates.find((g) => {
    if (cleanEmail && g.email && g.email.trim().toLowerCase() === cleanEmail) {
      return true;
    }
    if (targetDigits.length >= 7 && normalizePhoneDigits(g.phone) === targetDigits) {
      return true;
    }
    return false;
  });

  if (matched) {
    return matched;
  }

  return tx.guardian.create({
    data: {
      fullName: params.fullName.trim(),
      phone: params.phone.trim(),
      email: cleanEmail,
      relation: params.relation || "Parent",
    },
  });
}

export async function linkStudentToGuardian(
  tx: DbClient,
  params: {
    studentId: string;
    guardianId: string;
    isPrimary?: boolean;
  }
) {
  return tx.parentStudentLink.upsert({
    where: {
      studentId_guardianId: {
        studentId: params.studentId,
        guardianId: params.guardianId,
      },
    },
    update: {
      isPrimary: params.isPrimary ?? true,
    },
    create: {
      studentId: params.studentId,
      guardianId: params.guardianId,
      isPrimary: params.isPrimary ?? true,
    },
  });
}
