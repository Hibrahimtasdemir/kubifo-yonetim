import Link from "next/link";
import type { ReactNode } from "react";
import { buttonClass } from "@/lib/ui/button-class";

type DelightActionLinkProps = {
  href: string;
  children: ReactNode;
  variant?: "primary" | "secondary";
  showArrow?: boolean;
  className?: string;
};

/** Panellerin üst kısmındaki bağlantı butonu; görünüm ortak sistemden gelir. */
export default function DelightActionLink({
  href,
  children,
  variant = "primary",
  showArrow = false,
  className,
}: DelightActionLinkProps) {
  return (
    <Link href={href} className={buttonClass({ variant, className })}>
      {children}
      {showArrow && <span aria-hidden="true">→</span>}
    </Link>
  );
}
