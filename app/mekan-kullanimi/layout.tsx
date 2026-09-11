import type { ReactNode } from "react";

export default function FacilityLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="kubifo-final-route kubifo-facility-route">
      {children}
    </div>
  );
}
