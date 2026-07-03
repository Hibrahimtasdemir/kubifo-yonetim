"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type SignOutButtonProps = {
  label?: string;
  className?: string;
};

export default function SignOutButton({
  label = "Çıkış Yap",
  className = "",
}: SignOutButtonProps) {
  const router = useRouter();

  const [isLoading, setIsLoading] = useState(false);

  async function handleSignOut() {
    setIsLoading(true);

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
        "rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm font-bold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60"
      }
    >
      {isLoading ? "Çıkış yapılıyor..." : label}
    </button>
  );
}