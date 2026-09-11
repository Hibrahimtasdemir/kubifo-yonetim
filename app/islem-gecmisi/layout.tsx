import type { ReactNode } from "react";
import styles from "./audit-log.module.css";

export default function AuditLogLayout({ children }: { children: ReactNode }) {
  return <div className={styles.foundation}>{children}</div>;
}
