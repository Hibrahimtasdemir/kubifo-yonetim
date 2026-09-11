import type { ReactNode } from "react";
import "./announcement-ui.css";

export default function AnnouncementsLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <div className="announcement-scope">{children}</div>;
}
