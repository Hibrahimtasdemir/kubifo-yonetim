import type { ReactNode } from "react";
import styles from "./teachers.module.css";

export default function TeachersLayout({ children }: { children: ReactNode }) {
  return <div className={styles.foundation}>{children}</div>;
}
