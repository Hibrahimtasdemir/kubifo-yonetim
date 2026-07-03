import Link from "next/link";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createGeneralPayment } from "./actions";
import GeneralPaymentFormFields from "@/components/GeneralPaymentFormFields";

type Student = {
  id: string;
  first_name: string;
  last_name: string;
};

type NewGeneralPaymentPageProps = {
  searchParams: Promise<{
    error?: string;
  }>;
};

export default async function NewGeneralPaymentPage({
  searchParams,
}: NewGeneralPaymentPageProps) {
  await requireAnyRole("admin", "finance");

  const { error: formError } = await searchParams;

  const { data, error } = await supabaseAdmin
    .from("students")
    .select("id, first_name, last_name")
    .eq("is_active", true)
    .order("last_name")
    .order("first_name");

  if (error) {
    console.error("[Genel ödeme formu öğrenci hatası]", error);
  }

  const students = (data ?? []) as Student[];
  const today = new Date().toISOString().slice(0, 10);

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-4xl">
        <header className="mb-8 rounded-2xl bg-white p-6 shadow-sm">
          <Link
            href="/odemeler"
            className="text-sm font-semibold text-blue-600 hover:underline"
          >
            ← Ödemelere dön
          </Link>

          <p className="mt-5 text-sm font-bold tracking-widest text-blue-600">
            FİNANS YÖNETİMİ
          </p>

          <h1 className="mt-2 text-3xl font-bold">Yeni Ödeme Kaydet</h1>

          <p className="mt-2 text-slate-500">
            Kurs aidatı, Mitgliedschaft, bağış veya diğer tahsilatları buradan
            kaydedebilirsin.
          </p>
        </header>

        {formError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Ödeme kaydedilemedi.</p>
            <p className="mt-1 text-sm">{formError}</p>
          </div>
        )}

        <form
          action={createGeneralPayment}
          className="rounded-2xl bg-white p-6 shadow-sm md:p-8"
        >
          <GeneralPaymentFormFields students={students} today={today} />
        </form>
      </div>
    </main>
  );
}