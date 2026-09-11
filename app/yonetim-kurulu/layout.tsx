import type { ReactNode } from "react";
import "./board-foundation.css";

export default function BoardManagementLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <div className="board-management-foundation">{children}</div>;
}
