"use client";

import React from "react";
import { AppShell, NAV_ITEMS } from "@/components/AppShell";
import { useApp } from "@/components/AppContext";
import { LoginView } from "@/components/LoginView";
import { DashboardView } from "@/components/DashboardView";
import { UpgradeGate } from "@/components/UpgradeGate";
import { StaffView, ErpOpsSummaryView } from "@/components/ErpViews";
import {
  StudentsView,
  ParentsView,
  AcademicsView,
  AttendanceView,
  FeesView,
  AdmissionsCrmView,
  NoticesView,
  HomeworkView,
  TimetableView,
  ExamsView,
  ReportsView,
  SettingsView,
} from "@/components/ModuleViews";
import { isModuleEnabled, getRequiredEditionForModule } from "@/lib/entitlements";

export default function HomePage() {
  const { loading, authenticated, activeModule, edition, t } = useApp();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-[#0b1120]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" />
          <div className="text-xs font-semibold text-slate-500">Verifying encrypted session & licence...</div>
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return <LoginView />;
  }

  const navDef = NAV_ITEMS.find((n) => n.id === activeModule);
  const requiredEdition = navDef ? getRequiredEditionForModule(navDef.moduleKey) : "school_dashboard";
  const unlocked = navDef ? isModuleEnabled(edition, navDef.moduleKey) : true;

  const renderContent = () => {
    if (!unlocked && navDef) {
      const features =
        requiredEdition === "school_crm"
          ? [
              "10-Stage Admission Enquiry CRM + Enrolment Conversion",
              "Follow-up Reminders & Conversion Reports",
              "Email / SMS / WhatsApp Communication",
              "Homework, Timetable, Standard Exams & Parent Portal",
            ]
          : [
              "Advanced SIS, Exams & QR Report Cards",
              "HR, Payroll & Approval Workflows",
              "Transport Fleet & Gatekeeper Pickup OTP",
              "Library, Hostel, Inventory & Certificates",
            ];
      return (
        <UpgradeGate
          moduleTitle={t[navDef.labelKey]}
          requiredEdition={requiredEdition}
          features={features}
        />
      );
    }

    switch (activeModule) {
      case "dashboard":
        return <DashboardView />;
      case "students":
      case "parent_portal":
        return <StudentsView />;
      case "parents":
        return <ParentsView />;
      case "academics":
        return <AcademicsView />;
      case "staff":
        return <StaffView />;
      case "hr_payroll":
        return <StaffView showPayroll />;
      case "attendance":
        return <AttendanceView />;
      case "fees":
        return <FeesView />;
      case "admissions":
        return <AdmissionsCrmView />;
      case "notices":
      case "communication":
        return <NoticesView />;
      case "homework":
        return <HomeworkView />;
      case "timetable":
        return <TimetableView />;
      case "exams":
        return <ExamsView />;
      case "reports":
        return <ReportsView />;
      case "settings":
        return <SettingsView />;
      default:
        return <ErpOpsSummaryView module={activeModule} />;
    }
  };

  return <AppShell>{renderContent()}</AppShell>;
}
