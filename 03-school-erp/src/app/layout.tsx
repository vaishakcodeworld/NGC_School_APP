import type { Metadata } from "next";
import "./globals.css";
import { AppProvider } from "@/components/AppContext";

export const metadata: Metadata = {
  title: "NexGenCodify — Complete School ERP (Edition 3)",
  description:
    "Three-Edition Modular School Platform (Dashboard, CRM & Complete ERP) with persistent self-hosted database, Ed25519 licensing, RBAC, and 7-language support.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="font-sans antialiased">
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}
