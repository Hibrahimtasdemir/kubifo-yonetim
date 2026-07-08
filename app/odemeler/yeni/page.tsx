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

type AssociationMember = {
  id: string;
  member_number: string | null;
  first_name: string;
  last_name: string;
};

type Donor = {
  id: string;
  donor_type: "person" | "organization";
  display_name: string;
};

type NewGeneralPaymentPageProps = {
  searchParams: Promise<{
    error?: string;
  }>;
};

function getTodayInBerlin() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  return `${year}-${month}-${day}`;
}

export default async function NewGeneralPaymentPage({
  searchParams,
}: NewGeneralPaymentPageProps) {
  await requireAnyRole("admin", "finance");

  const { error: formError } = await searchParams;

  const [studentsResponse, membersResponse, donorsResponse] =
    await Promise.all([
      supabaseAdmin
        .from("students")
        .select("id, first_name, last_name")
        .eq("is_active", true)
        .order("last_name")
        .order("first_name"),

      supabaseAdmin
        .from("association_members")
        .select("id, member_number, first_name, last_name")
        .eq("status", "active")
        .is("deleted_at", null)
        .order("last_name")
        .order("first_name"),

      supabaseAdmin
        .from("donors")
        .select("id, donor_type, display_name")
        .eq("is_active", true)
        .is("deleted_at", null)
        .order("display_name"),
    ]);

  const databaseError =
    studentsResponse.error || membersResponse.error || donorsResponse.error;

  if (databaseError) {
    console.error("[Genel ödeme formu veri hatası]", {
      studentsError: studentsResponse.error,
      membersError: membersResponse.error,
      donorsError: donorsResponse.error,
    });
  }

  const students = (studentsResponse.data ?? []) as Student[];
  const members = (membersResponse.data ?? []) as AssociationMember[];
  const donors = (donorsResponse.data ?? []) as Donor[];

  const today = getTodayInBerlin();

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
            Kurs aidatı, üyelik aidatı, bağış veya diğer tahsilatları buradan
            kaydedebilirsin.
          </p>
        </header>

        {formError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Ödeme kaydedilemedi.</p>
            <p className="mt-1 text-sm">{formError}</p>
          </div>
        )}

        {databaseError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Form verileri alınamadı.</p>
            <p className="mt-1 text-sm">
              Öğrenci, üye veya bağışçı listesi alınırken hata oluştu. VS Code
              terminalindeki hata mesajını kontrol et.
            </p>
          </div>
        )}

        <form
          action={createGeneralPayment}
          className="rounded-2xl bg-white p-6 shadow-sm md:p-8"
        >
          <GeneralPaymentFormFields
            students={students}
            members={members}
            donors={donors}
            today={today}
          />
        </form>
      </div>
    </main>
  );
}