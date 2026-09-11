import type { ReactNode } from "react";
import styles from "./members.module.css";

type MembersLayoutProps = {
  children: ReactNode;
};

export default function MembersLayout({ children }: MembersLayoutProps) {
  return <div className={styles.foundation}>{children}</div>;
}
