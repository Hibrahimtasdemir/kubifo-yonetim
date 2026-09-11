import type { ReactNode } from "react";

export default function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="kubifo-final-route kubifo-dashboard-route">
      {children}
    </div>
  );
}
