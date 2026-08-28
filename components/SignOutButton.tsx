"use client";

import { useTranslations } from "next-intl";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type SignOutButtonProps = {
  label?: string;
  className?: string;
  onBeforeSignOut?: () => void;
};

export default function SignOutButton({
  label,
  className = "",
  onBeforeSignOut,
}: SignOutButtonProps) {
  const tAudit4 = useTranslations("FinalI18nAudit4");
  const resolvedLabel = label ?? tAudit4("signOut.label");
  const router = useRouter();

  const [isLoading, setIsLoading] = useState(false);

  async function handleSignOut() {
    setIsLoading(true);
    onBeforeSignOut?.();

    const supabase = createClient();

    await supabase.auth.signOut();

    router.replace("/giris");
    router.refresh();
  }

  return (
   <button
  type="button"
  onClick={handleSignOut}
  disabled={isLoading}
  className={
    className ||
    "group inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 px-3 pr-4 text-sm font-black text-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:from-red-700 hover:to-rose-700 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
  }
>
  <span className="grid h-8 w-8 place-items-center rounded-xl bg-white/15 transition group-hover:bg-white/25">
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M10 17l5-5-5-5" />
      <path d="M15 12H3" />
      <path d="M21 5v14a2 2 0 0 1-2 2h-6" />
      <path d="M13 3h6a2 2 0 0 1 2 2" />
    </svg>
  </span>

  <span>{isLoading ? tAudit4("signOut.loading") : resolvedLabel}</span>
</button>
  );
}