import type { ReactNode } from "react";

export default function AttendanceLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="kubifo-final-route kubifo-attendance-route">
      {children}
    </div>
  );
}
