import { Lexend } from "next/font/google";
import { DashboardShell } from "@/components/dashboard/shell";

/** Geometric face for the dashboard: hairline numbers, heavy titles. */
const lexend = Lexend({ variable: "--font-lexend", subsets: ["latin"] });

/**
 * The signed-in area. There is no sign-in yet: pages run on hard-coded data
 * kept in the browser, and each page shows a skeleton until it loads.
 */
export default function AppLayout({ children }: LayoutProps<"/app">) {
  return (
    <div className={`dashboard ${lexend.variable} flex min-h-full flex-1 flex-col`}>
      <DashboardShell>{children}</DashboardShell>
    </div>
  );
}
