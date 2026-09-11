import type { ReactNode } from "react";

export default function ParentPortalLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="kubifo-final-route kubifo-parent-route">
      {children}
    </div>
  );
}
