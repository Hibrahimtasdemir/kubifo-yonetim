import Link from "next/link";
import { getLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import MembershipSupportSelector from "@/components/members/MembershipSupportSelector";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatusPill from "@/components/ui/StatusPill";
import SubmitButton from "@/components/ui/SubmitButton";
import { requirePermission } from "@/lib/auth";
import {
  isMembershipFeePeriod,
  isMembershipSupportLevel,
  type MembershipFeePeriod,
  type MembershipSupportLevel,
} from "@/lib/membership/support-levels";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { updateAssociationMemberFeePlan } from "./actions";
import FormDraftKeeper from "@/components/forms/FormDraftKeeper";

type EditMemberFeePlanPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    error?: string;
  }>;
};

type MemberFeePlan = {
  id: string;
  first_name: string;
  last_name: string;
  status: "active" | "inactive";
  membership_support_level: string;
  membership_fee_amount: number | string;
  membership_fee_period: string;
};

function formatEuro(value: number | string) {
  const amount = Number(value);

  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(Number.isFinite(amount) ? amount : 0);
}

function supportLevelLabel(
  level: MembershipSupportLevel,
  isGerman: boolean,
) {
  const labels: Record<MembershipSupportLevel, { tr: string; de: string }> = {
    standard: { tr: "Temel Üyelik", de: "Basismitgliedschaft" },
    bronze: { tr: "Bronz Destek", de: "Bronze-Unterstützung" },
    silver: { tr: "Gümüş Destek", de: "Silber-Unterstützung" },
    gold: { tr: "Altın Destek", de: "Gold-Unterstützung" },
    platinum: { tr: "Platin Destek", de: "Platin-Unterstützung" },
    custom: { tr: "Özel Tutar", de: "Individueller Betrag" },
  };

  return isGerman ? labels[level].de : labels[level].tr;
}

function periodLabel(period: MembershipFeePeriod, isGerman: boolean) {
  if (period === "monthly") {
    return isGerman ? "Monatlich" : "Aylık";
  }

  return isGerman ? "Jährlich" : "Yıllık";
}

export default async function EditMemberFeePlanPage({
  params,
  searchParams,
}: EditMemberFeePlanPageProps) {
  await requirePermission("association.members.manage");

  const locale = await getLocale();
  const isGerman = locale === "de";
  const { id } = await params;
  const { error: formError } = await searchParams;

  const { data, error } = await supabaseAdmin
    .from("association_members")
    .select(
      "id, first_name, last_name, status, membership_support_level, membership_fee_amount, membership_fee_period",
    )
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();

  if (error || !data) {
    notFound();
  }

  const member = data as MemberFeePlan;

  if (member.status !== "active") {
    notFound();
  }

  const defaultLevel: MembershipSupportLevel =
    isMembershipSupportLevel(member.membership_support_level)
      ? member.membership_support_level
      : "custom";

  const defaultPeriod: MembershipFeePeriod =
    isMembershipFeePeriod(member.membership_fee_period)
      ? member.membership_fee_period
      : "monthly";

  const defaultAmount = Number(member.membership_fee_amount);
  const fullName = `${member.first_name} ${member.last_name}`.trim();

  return (
    <main className="min-h-screen bg-transparent p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-5xl">
        <PageHeader
          eyebrow={isGerman ? "MITGLIEDSBEITRAG" : "ÜYELİK AİDATI"}
          title={isGerman ? "Beitragsplan bearbeiten" : "Aidat Planını Düzenle"}
          description={
            isGerman
              ? `Passe Beitragshöhe und freiwillige Unterstützungsstufe für ${fullName} an.`
              : `${fullName} için üyelik aidatı ve gönüllü destek seviyesini güncelle.`
          }
          actions={
            <Link
              href={`/uyeler/${member.id}`}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-black text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50"
            >
              {isGerman ? "Zurück zu Mitglieddetails" : "Üye Detayına Dön"}
            </Link>
          }
        />

        {formError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800 shadow-sm"
          >
            <p className="font-black">
              {isGerman
                ? "Beitragsplan konnte nicht aktualisiert werden."
                : "Aidat planı güncellenemedi."}
            </p>
            <p className="mt-1 text-sm">{formError}</p>
          </div>
        )}

        <SectionCard
          className="mb-6"
          eyebrow={isGerman ? "AKTUELLER PLAN" : "MEVCUT PLAN"}
          title={isGerman ? "Derzeit hinterlegte Beitragsdaten" : "Şu an kayıtlı aidat bilgileri"}
          description={
            isGerman
              ? "Die folgenden Werte gelten aktuell für dieses Mitglied. Änderungen wirken sich nur auf den Mitgliedsbeitrag dieses Datensatzes aus."
              : "Aşağıdaki değerler bu üye için şu anda geçerlidir. Yapacağın değişiklik yalnızca bu üyenin aidat planını etkiler."
          }
          actions={
            <StatusPill tone="success">
              {isGerman ? "Aktives Mitglied" : "Aktif Üye"}
            </StatusPill>
          }
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <article className="rounded-2xl border border-[#264253]/20 bg-[#edf4f7] p-4">
              <p className="text-[11px] font-black tracking-[0.12em] text-[#264253]">
                {isGerman ? "BEITRAG" : "AİDAT"}
              </p>
              <p className="mt-2 text-2xl font-black tabular-nums text-slate-950">
                {formatEuro(member.membership_fee_amount)}
              </p>
            </article>

            <article className="rounded-2xl border border-slate-300 bg-white p-4">
              <p className="text-[11px] font-black tracking-[0.12em] text-slate-500">
                {isGerman ? "ZAHLUNGSZYKLUS" : "ÖDEME DÖNEMİ"}
              </p>
              <p className="mt-2 text-lg font-black text-slate-950">
                {periodLabel(defaultPeriod, isGerman)}
              </p>
            </article>

            <article className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
              <p className="text-[11px] font-black tracking-[0.12em] text-emerald-700">
                {isGerman ? "UNTERSTÜTZUNGSSTUFE" : "DESTEK SEVİYESİ"}
              </p>
              <p className="mt-2 text-lg font-black text-emerald-950">
                {supportLevelLabel(defaultLevel, isGerman)}
              </p>
            </article>
          </div>
        </SectionCard>

        <form action={updateAssociationMemberFeePlan} className="space-y-6">
          <FormDraftKeeper hasError={Boolean(formError)} />
          <input type="hidden" name="memberId" value={member.id} />

          <SectionCard
            eyebrow={isGerman ? "NEUER PLAN" : "YENİ PLAN"}
            title={isGerman ? "Beitrag und Unterstützungsstufe festlegen" : "Aidat ve destek seviyesini belirle"}
            description={
              isGerman
                ? "Der reguläre Mitgliedsbeitrag beträgt 10 € pro Monat. Höhere Unterstützungsstufen sind freiwillig und verändern die Mitgliedsrechte nicht."
                : "Temel üyelik aidatı aylık 10 € olarak belirlenmiştir. Daha yüksek destek seviyeleri gönüllüdür ve üyelik haklarını değiştirmez."
            }
          >
            <MembershipSupportSelector
              defaultLevel={defaultLevel}
              defaultPeriod={defaultPeriod}
              defaultAmount={
                Number.isFinite(defaultAmount) ? defaultAmount : undefined
              }
            />
          </SectionCard>

          <div className="flex flex-col-reverse gap-3 pb-2 sm:flex-row sm:justify-end">
            <Link
              href={`/uyeler/${member.id}`}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-center text-sm font-black text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50"
            >
              {isGerman ? "Abbrechen" : "Vazgeç"}
            </Link>

            <SubmitButton
              pendingText={
                isGerman
                  ? "Beitragsplan wird gespeichert..."
                  : "Aidat planı kaydediliyor..."
              }
            >
              {isGerman ? "Beitragsplan speichern" : "Aidat Planını Kaydet"}
            </SubmitButton>
          </div>
        </form>
      </div>
    </main>
  );
}
