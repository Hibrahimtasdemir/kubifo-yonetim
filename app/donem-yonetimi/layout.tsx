import type { ReactNode } from "react";
import styles from "./term-management.module.css";
import TermManagementEnhancer from "./TermManagementEnhancer";

type Props = {
  children: ReactNode;
};

export default function TermManagementLayout({ children }: Props) {
  return (
    <div className={styles.foundation} data-term-management-root>
      <TermManagementEnhancer />
      {children}
    </div>
  );
}
