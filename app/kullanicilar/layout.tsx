import type { ReactNode } from "react";
import "./users-foundation.css";

export default function UserManagementLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <div className="user-management-foundation">{children}</div>;
}
