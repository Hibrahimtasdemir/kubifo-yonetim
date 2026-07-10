"use server";

import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

function getStringValue(formData: FormData, key: string) {
  const value = formData.get(key);

  return typeof value === "string" ? value.trim() : "";
}

export async function createTeacher(formData: FormData) {
  await requireAnyRole("admin");

  const displayName = getStringValue(formData, "displayName");

  if (!displayName) {
    redirect(
      "/ogretmenler/yeni?error=Öğretmen adı soyadı boş bırakılamaz."
    );
  }

  const { error } = await supabaseAdmin.from("teachers").insert({
    display_name: displayName,
    is_active: true,
  });

  if (error) {
    console.error("[Öğretmen oluşturulamadı]", {
      message: error.message,
      code: error.code,
    });

    redirect(
      `/ogretmenler/yeni?error=${encodeURIComponent(
        "Öğretmen oluşturulamadı. Lütfen tekrar dene."
      )}`
    );
  }

  redirect("/ogretmenler?success=teacher-created");
}