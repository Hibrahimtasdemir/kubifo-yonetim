import Link from "next/link";
import { getLocale } from "next-intl/server";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createGeneralPayment } from "./actions";
import GeneralPaymentFormFields from "@/components/GeneralPaymentFormFields";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatusPill from "@/components/ui/StatusPill";
import FormDraftKeeper from "@/components/forms/FormDraftKeeper";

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
    paymentType?: string;
    memberId?: string;
  }>;
};

function getTodayInBerlin() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find(
    (part) => part.type === "year"
  )?.value;
  const month = parts.find(
    (part) => part.type === "month"
  )?.value;
  const day = parts.find(
    (part) => part.type === "day"
  )?.value;

  return `${year}-${month}-${day}`;
}

export default async function NewGeneralPaymentPage({
  searchParams,
}: NewGeneralPaymentPageProps) {
  await requireAnyRole("admin", "finance");

  const locale = await getLocale();
  const isGerman = locale === "de";

  const {
  error: formError,
  paymentType,
  memberId,
} = await searchParams;

  const [
    studentsResponse,
    membersResponse,
    donorsResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select("id, first_name, last_name")
      .eq("is_active", true)
      .order("last_name")
      .order("first_name"),

    supabaseAdmin
      .from("association_members")
      .select(
        "id, member_number, first_name, last_name"
      )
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
    studentsResponse.error ||
    membersResponse.error ||
    donorsResponse.error;

  if (databaseError) {
    console.error(
      "[Genel ödeme formu veri hatası]",
      {
        studentsError: studentsResponse.error,
        membersError: membersResponse.error,
        donorsError: donorsResponse.error,
      }
    );
  }

  const students =
    (studentsResponse.data ?? []) as Student[];
  const members =
    (membersResponse.data ??
      []) as AssociationMember[];
    const defaultPaymentType =
  paymentType === "membership_fee"
    ? "membership_fee"
    : "course_fee";

const defaultAssociationMemberId =
  defaultPaymentType === "membership_fee" &&
  memberId &&
  members.some((member) => member.id === memberId)
  ? memberId : "";
  const donors =
  (donorsResponse.data ?? []) as Donor[];

  const today = getTodayInBerlin();

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
      <div className="mx-auto max-w-5xl">
        <PageHeader
          eyebrow={isGerman ? "FINANZVERWALTUNG" : "FİNANS YÖNETİMİ"}
          title={isGerman ? "Neue Zahlung erfassen" : "Yeni Ödeme Kaydet"}
          description={isGerman ? "Bildungsbeiträge, Mitgliedsbeiträge, Spenden und sonstige Einnahmen der richtigen Person und dem richtigen Zeitraum zuordnen." : "Eğitim aidatı, üyelik aidatı, bağış ve diğer gelirleri doğru kişi ve dönemle ilişkilendirerek kaydet."}
          actions={
            <>
              <Link
                href="/odemeler"
                className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-center font-bold text-slate-700 transition hover:bg-slate-50"
              >
                {isGerman ? "Zurück zu Zahlungen" : "Ödemelere Dön"}
              </Link>

              <Link
                href="/finans-raporlari"
                className="rounded-xl border border-[#264253]/20 bg-[#edf4f7] px-5 py-3 text-center font-bold text-[#264253] transition hover:bg-[#dfecef]"
              >
                {isGerman ? "Finanzbericht" : "Finans Raporu"}
              </Link>
            </>
          }
        />

        {formError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">
              {isGerman ? "Zahlung konnte nicht gespeichert werden." : "Ödeme kaydedilemedi."}
            </p>
            <p className="mt-1 text-sm">
              {formError}
            </p>
          </div>
        )}

        {databaseError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">
              {isGerman ? "Formulardaten konnten nicht geladen werden." : "Form verileri alınamadı."}
            </p>
            <p className="mt-1 text-sm">
              {isGerman
                ? "Beim Laden der Schüler-, Mitglieder- oder Spenderliste ist ein Fehler aufgetreten. Bitte prüfe das Terminal."
                : "Öğrenci, üye veya bağışçı listesi alınırken hata oluştu. Terminaldeki mesajı kontrol et."}
            </p>
          </div>
        )}

        <div className="mb-6 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-black tracking-wider text-blue-700">
                {isGerman ? "AKTIVE SCHÜLER" : "AKTİF ÖĞRENCİ"}
              </p>
              <StatusPill
                tone={
                  students.length > 0
                    ? "info"
                    : "warning"
                }
              >
                {students.length}
              </StatusPill>
            </div>
          </div>

          <div className="rounded-2xl border border-violet-200 bg-violet-50 p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-black tracking-wider text-violet-700">
                {isGerman ? "AKTIVE MITGLIEDER" : "AKTİF ÜYE"}
              </p>
              <StatusPill
                tone={
                  members.length > 0
                    ? "violet"
                    : "warning"
                }
              >
                {members.length}
              </StatusPill>
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-black tracking-wider text-emerald-700">
                {isGerman ? "AKTIVE SPENDER" : "AKTİF BAĞIŞÇI"}
              </p>
              <StatusPill
                tone={
                  donors.length > 0
                    ? "success"
                    : "warning"
                }
              >
                {donors.length}
              </StatusPill>
            </div>
          </div>
        </div>

        <SectionCard
          eyebrow={isGerman ? "NEUE EINNAHME" : "YENİ TAHSİLAT"}
          title={isGerman ? "Zahlungsinformationen" : "Ödeme Bilgileri"}
          description={isGerman ? "Nach Auswahl der Zahlungsart werden die passenden Personen- und Zeitraumfelder automatisch angezeigt." : "Ödeme türünü seçtiğinde ilgili kişi ve dönem alanları otomatik olarak gösterilir."}
        >
          <form action={createGeneralPayment}>
            <FormDraftKeeper hasError={Boolean(formError)} />
            <GeneralPaymentFormFields
  students={students}
  members={members}
  donors={donors}
  today={today}
  defaultPaymentType={defaultPaymentType}
  defaultAssociationMemberId={
    defaultAssociationMemberId
  }
/>
          </form>
        </SectionCard>
      </div>
    </main>
  );
}
