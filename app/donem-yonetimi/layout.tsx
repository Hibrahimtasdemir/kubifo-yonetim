import type { ReactNode } from "react";
import styles from "./term-management.module.css";

type Props = {
  children: ReactNode;
};

export default function TermManagementLayout({ children }: Props) {
  return <div className={styles.foundation}>{children}</div>;
}
