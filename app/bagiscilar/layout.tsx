import type { ReactNode } from "react";
import styles from "./donors.module.css";

type DonorsLayoutProps = {
  children: ReactNode;
};

export default function DonorsLayout({ children }: DonorsLayoutProps) {
  return <div className={styles.foundation}>{children}</div>;
}
