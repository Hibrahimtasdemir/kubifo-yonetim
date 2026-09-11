import type { ReactNode } from "react";
import styles from "./fee-plans.module.css";

type Props = {
  children: ReactNode;
};

export default function FeePlansLayout({ children }: Props) {
  return <div className={styles.foundation}>{children}</div>;
}
