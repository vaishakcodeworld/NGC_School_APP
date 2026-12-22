import type { EditionCode, ModuleKey, UserRole, PermissionAction } from "./shared-types";

// =============================================================================
// Central Edition & Module Entitlement Engine
// Controls access for Edition 1 (Dashboard), Edition 2 (CRM) & Edition 3 (ERP)
// Zero code duplication — same modules, backend-enforced entitlements.
// =============================================================================

export const EDITION_META: Record<
  EditionCode,
  {
    code: EditionCode;
    stage: 1 | 2 | 3;
    name: string;
    shortName: string;
    tagline: string;
    target: string;
    accentColor: string;
  }
> = {
  school_dashboard: {
    code: "school_dashboard",
    stage: 1,
    name: "School Dashboard",
    shortName: "Dashboard",
    tagline: "Essential school records & daily visibility for small schools",
    target: "Small Schools",
    accentColor: "#2563eb",
  },
  school_crm: {
    code: "school_crm",
    stage: 2,
    name: "School CRM",
    shortName: "CRM",
    tagline: "Admission pipeline, parent communication & academic workflows",
    target: "Medium Schools",
    accentColor: "#0d9488",
  },
  school_erp: {
    code: "school_erp",
    stage: 3,
    name: "Complete School ERP",
    shortName: "Complete ERP",
    tagline: "Full enterprise school operations, finance, HR, transport & safety",
    target: "Large Schools & Groups",
    accentColor: "#7c3aed",
  },
};

export const DASHBOARD_MODULES: ModuleKey[] = [
  "dashboard",
  "students",
  "parents",
  "staff",
  "academics",
  "attendance",
  "fees_basic",
  "notices",
  "reports",
  "settings",
];

export const CRM_MODULES: ModuleKey[] = [
  ...DASHBOARD_MODULES,
  "admission_crm",
  "communication",
  "homework",
  "staff_leave",
  "timetable",
  "exams_standard",
  "fees_standard",
  "parent_portal",
  "crm_analytics",
];

export const ERP_MODULES: ModuleKey[] = [
  ...CRM_MODULES,
  "sis_advanced",
  "academics_advanced",
  "attendance_advanced",
  "timetable_advanced",
  "exams_erp",
  "fees_erp",
  "hr_payroll",
  "transport",
  "safety_gatekeeper",
  "library",
  "hostel",
  "inventory",
  "certificates",
  "student_portal",
  "advanced_analytics",
];

export const EDITION_MODULES: Record<EditionCode, ModuleKey[]> = {
  school_dashboard: DASHBOARD_MODULES,
  school_crm: CRM_MODULES,
  school_erp: ERP_MODULES,
};

export const MODULE_DEPENDENCIES: Partial<Record<ModuleKey, ModuleKey[]>> = {
  students: ["academics"],
  parents: ["students"],
  attendance: ["students", "academics"],
  fees_basic: ["students", "academics"],
  admission_crm: ["academics", "communication"],
  homework: ["students", "staff", "academics"],
  staff_leave: ["staff"],
  timetable: ["academics", "staff"],
  exams_standard: ["students", "academics", "staff"],
  fees_standard: ["fees_basic"],
  parent_portal: ["parents", "students"],
  academics_advanced: ["academics"],
  attendance_advanced: ["attendance"],
  timetable_advanced: ["timetable"],
  exams_erp: ["exams_standard"],
  fees_erp: ["fees_standard"],
  hr_payroll: ["staff", "attendance"],
  transport: ["students", "staff", "fees_basic"],
  safety_gatekeeper: ["students", "parents", "staff"],
  library: ["students", "staff"],
  hostel: ["students", "staff"],
  inventory: ["staff"],
  certificates: ["students", "staff"],
  student_portal: ["students", "academics"],
};

export function getRequiredEditionForModule(moduleKey: ModuleKey): EditionCode {
  if (DASHBOARD_MODULES.includes(moduleKey)) return "school_dashboard";
  if (CRM_MODULES.includes(moduleKey)) return "school_crm";
  return "school_erp";
}

export function isModuleEnabled(
  edition: EditionCode,
  moduleKey: ModuleKey,
  addons: ModuleKey[] = []
): boolean {
  return (
    EDITION_MODULES[edition].includes(moduleKey) || addons.includes(moduleKey)
  );
}

export function validateModuleDependencies(enabled: ModuleKey[]): {
  valid: boolean;
  missing: Array<{ module: ModuleKey; requires: ModuleKey }>;
} {
  const missing: Array<{ module: ModuleKey; requires: ModuleKey }> = [];
  for (const mod of enabled) {
    const deps = MODULE_DEPENDENCIES[mod] ?? [];
    for (const dep of deps) {
      if (!enabled.includes(dep)) {
        missing.push({ module: mod, requires: dep });
      }
    }
  }
  return { valid: missing.length === 0, missing };
}

// Simplified Role-Based Permission Matrix (API + UI enforcement)
export const ROLE_PERMISSIONS: Record<
  UserRole,
  Partial<Record<ModuleKey | "*", PermissionAction[]>>
> = {
  owner: { "*": ["view", "create", "edit", "delete", "approve", "publish", "export", "print", "manage_settings"] },
  principal: { "*": ["view", "create", "edit", "approve", "publish", "export", "print", "manage_settings"] },
  accountant: {
    dashboard: ["view"],
    students: ["view"],
    fees_basic: ["view", "create", "edit", "export", "print"],
    fees_standard: ["view", "create", "edit", "export", "print"],
    fees_erp: ["view", "create", "edit", "export", "print"],
    reports: ["view", "export", "print"],
    certificates: ["view", "print"],
  },
  teacher: {
    dashboard: ["view"],
    students: ["view"],
    academics: ["view"],
    attendance: ["view", "create", "edit"],
    homework: ["view", "create", "edit"],
    timetable: ["view"],
    exams_standard: ["view", "create", "edit"],
    staff_leave: ["view", "create"],
    notices: ["view", "create"],
  },
  parent: {
    dashboard: ["view"],
    students: ["view"],
    parents: ["view"],
    parent_portal: ["view"],
    attendance: ["view"],
    homework: ["view"],
    timetable: ["view"],
    fees_basic: ["view", "print"],
    exams_standard: ["view", "print"],
    notices: ["view"],
  },
  student: {
    dashboard: ["view"],
    student_portal: ["view"],
    attendance: ["view"],
    homework: ["view", "create"],
    timetable: ["view"],
    exams_standard: ["view"],
    notices: ["view"],
  },
  driver: {
    dashboard: ["view"],
    transport: ["view", "edit"],
  },
  gatekeeper: {
    dashboard: ["view"],
    safety_gatekeeper: ["view", "create", "edit"],
  },
};

export function hasPermission(
  role: UserRole,
  moduleKey: ModuleKey,
  action: PermissionAction
): boolean {
  const perms = ROLE_PERMISSIONS[role];
  if (perms["*"]?.includes(action)) return true;
  return perms[moduleKey]?.includes(action) ?? false;
}
