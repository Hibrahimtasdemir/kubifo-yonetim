import Link from "next/link";
import { getLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatusPill from "@/components/ui/StatusPill";
import SubmitButton from "@/components/ui/SubmitButton";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { replaceAssociationMemberSepaMandate } from "../actions";
import FormDraftKeeper from "@/components/forms/FormDraftKeeper";

type MemberSepaPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    success?: string;
    error?: string;
  }>;
};

type MemberRow = {
  id: string;
  first_name: string;
  last_name: string;
  member_number: string | null;
  status: "active" | "inactive";
};

type SepaMandateRow = {
  id: string;
  mandate_reference: string;
  account_holder: string;
  iban_last4: string;
  iban_country_code: string;
  bic: string | null;
  bank_name: string | null;
  mandate_place: string;
  mandate_signed_date: string;
  collection_day: number;
  authorization_version: string;
  is_active: boolean;
  revoked_at: string | null;
  revoked_reason: string | null;
  created_at: string;
};

const labelClassName = "grid gap-2 text-sm font-black text-slate-800";
const controlClassName =
  "min-h-12 rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-950 shadow-sm outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10";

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

function formatDate(value: string | null, locale: string) {
  if (!value) {
    return "—";
  }

  const date = new Date(`${value.slice(0, 10)}T12:00:00`);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    dateStyle: "medium",
  }).format(date);
}

function formatMaskedIban(countryCode: string, last4: string) {
  const country = countryCode.trim().toUpperCase().slice(0, 2);
  const suffix = last4.trim().toUpperCase().slice(-4);

  return `${country}•• •••• •••• •••• ${suffix}`;
}

export default async function MemberSepaPage({
  params,
  searchParams,
}: MemberSepaPageProps) {
  await requireAnyRole("admin", "finance");

  const locale = await getLocale();
  const isGerman = locale === "de";
  const { id } = await params;
  const { success, error } = await searchParams;

  const [memberResponse, mandatesResponse] = await Promise.all([
    supabaseAdmin
      .from("association_members")
      .select("id, first_name, last_name, member_number, status")
      .eq("id", id)
      .is("deleted_at", null)
      .maybeSingle(),

    supabaseAdmin
      .from("association_member_sepa_mandates")
      .select(
        "id, mandate_reference, account_holder, iban_last4, iban_country_code, bic, bank_name, mandate_place, mandate_signed_date, collection_day, authorization_version, is_active, revoked_at, revoked_reason, created_at",
      )
      .eq("association_member_id", id)
      .order("created_at", { ascending: false }),
  ]);

  if (memberResponse.error || !memberResponse.data) {
    notFound();
  }

  if (mandatesResponse.error) {
    console.error("[Üye SEPA geçmişi alınamadı]", mandatesResponse.error);
  }

  const member = memberResponse.data as MemberRow;
  const mandates = (mandatesResponse.data ?? []) as SepaMandateRow[];
  const activeMandate = mandates.find((mandate) => mandate.is_active) ?? null;
  const history = mandates.filter((mandate) => !mandate.is_active);
  const memberName = `${member.first_name} ${member.last_name}`.trim();
  const today = getTodayInBerlin();

  return (
    <main className="min-h-screen overflow-x-clip bg-transparent p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-6xl">
        <PageHeader
          eyebrow={isGerman ? "SEPA-VERWALTUNG" : "SEPA YÖNETİMİ"}
          title={
            isGerman
              ? `${memberName} · Bankdaten`
              : `${memberName} · Banka Bilgileri`
          }
          description={
            <>
              {isGerman
                ? "Beim Speichern eines neuen Mandats wird ein bestehendes aktives Mandat sicher deaktiviert und in der Historie erhalten."
                : "Yeni mandat kaydedildiğinde mevcut aktif mandat güvenli biçimde pasife alınır ve geçmişte korunur."}
              {member.member_number && (
                <span className="mt-1 block font-semibold text-slate-700">
                  {isGerman ? "Mitglieds-Nr." : "Üye No"}: {member.member_number}
                </span>
              )}
            </>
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

        {success === "updated" && (
          <div
            role="status"
            className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-950 shadow-sm"
          >
            <p className="font-black">
              {isGerman
                ? "Neues SEPA-Mandat wurde gespeichert."
                : "Yeni SEPA mandatı kaydedildi."}
            </p>
            <p className="mt-1 text-sm font-semibold leading-6">
              {isGerman
                ? "Ein zuvor aktives Mandat wurde deaktiviert und sicher in der Historie aufbewahrt."
                : "Önceki aktif mandat varsa pasife alındı ve geçmişte güvenli biçimde saklandı."}
            </p>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-5 text-red-900 shadow-sm"
          >
            <p className="font-black">
              {isGerman
                ? "SEPA-Informationen konnten nicht aktualisiert werden."
                : "SEPA bilgisi güncellenemedi."}
            </p>
            <p className="mt-1 text-sm font-semibold">{error}</p>
          </div>
        )}

        {mandatesResponse.error && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-950"
          >
            <p className="font-black">
              {isGerman
                ? "Die SEPA-Historie kann derzeit nicht vollständig angezeigt werden."
                : "SEPA geçmişi şu anda tam görüntülenemedi."}
            </p>
          </div>
        )}

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
          <div className="min-w-0 space-y-6">
            <SectionCard
              eyebrow={isGerman ? "AKTIVES MANDAT" : "AKTİF MANDAT"}
              title={
                isGerman
                  ? "Aktuelle Lastschriftermächtigung"
                  : "Mevcut otomatik tahsilat yetkisi"
              }
              description={
                isGerman
                  ? "Die vollständige IBAN wird hier nicht angezeigt. Berechtigte Benutzer können sie bei Bedarf in den Mitglieddetails einblenden."
                  : "Tam IBAN bu ekranda gösterilmez. Yetkili kullanıcılar gerektiğinde üye detayından görüntüleyebilir."
              }
              actions={
                activeMandate ? (
                  <StatusPill tone="success">
                    {isGerman ? "Aktives Mandat" : "Aktif Mandat"}
                  </StatusPill>
                ) : (
                  <StatusPill tone="warning">
                    {isGerman ? "Mandat fehlt" : "Mandat Yok"}
                  </StatusPill>
                )
              }
            >
              {activeMandate ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-2xl border border-[#264253]/20 bg-[#edf4f7] p-4 sm:col-span-2">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-[11px] font-black tracking-[0.12em] text-[#264253]">
                          IBAN
                        </p>
                        <p className="mt-2 font-mono text-base font-black tracking-wide text-slate-950">
                          {formatMaskedIban(
                            activeMandate.iban_country_code,
                            activeMandate.iban_last4,
                          )}
                        </p>
                      </div>
                      <StatusPill tone="success">
                        {isGerman ? "Aktiv" : "Aktif"}
                      </StatusPill>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-300 bg-white p-4">
                    <p className="text-[11px] font-black tracking-[0.12em] text-slate-500">
                      {isGerman ? "KONTOINHABER" : "HESAP SAHİBİ"}
                    </p>
                    <p className="mt-2 break-words font-bold text-slate-900">
                      {activeMandate.account_holder}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-300 bg-white p-4">
                    <p className="text-[11px] font-black tracking-[0.12em] text-slate-500">
                      {isGerman ? "MANDATSREFERENZ" : "MANDAT REFERANSI"}
                    </p>
                    <p className="mt-2 break-all font-mono text-sm font-bold text-slate-900">
                      {activeMandate.mandate_reference}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-300 bg-white p-4">
                    <p className="text-[11px] font-black tracking-[0.12em] text-slate-500">
                      {isGerman ? "BIC / BANK" : "BIC / BANKA"}
                    </p>
                    <p className="mt-2 break-words font-bold text-slate-900">
                      {[activeMandate.bic, activeMandate.bank_name]
                        .filter(Boolean)
                        .join(" · ") || "—"}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-300 bg-white p-4">
                    <p className="text-[11px] font-black tracking-[0.12em] text-slate-500">
                      {isGerman ? "MANDAT" : "TALİMAT"}
                    </p>
                    <p className="mt-2 font-bold text-slate-900">
                      {formatDate(activeMandate.mandate_signed_date, locale)} ·{" "}
                      {activeMandate.mandate_place}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-500">
                      {isGerman
                        ? `Einzug jeweils am ${activeMandate.collection_day}. des Monats`
                        : `Her ayın ${activeMandate.collection_day}. günü tahsilat`}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6">
                  <p className="font-black text-slate-800">
                    {isGerman
                      ? "Kein aktives SEPA-Mandat vorhanden."
                      : "Aktif SEPA mandatı yok."}
                  </p>
                  <p className="mt-2 text-sm font-semibold leading-6 text-slate-500">
                    {isGerman
                      ? "Über das Formular rechts kann das erste Mandat angelegt werden."
                      : "Sağdaki form ile ilk mandatı oluşturabilirsin."}
                  </p>
                </div>
              )}
            </SectionCard>

            <SectionCard
              eyebrow={isGerman ? "MANDATSHISTORIE" : "MANDAT GEÇMİŞİ"}
              title={isGerman ? "Frühere Bankmandate" : "Önceki banka yetkileri"}
              description={
                isGerman
                  ? "Alte Mandate werden nur zur Nachvollziehbarkeit aufbewahrt; die vollständige IBAN wird auch in der Historie nicht angezeigt."
                  : "Eski mandatlar yalnızca izlenebilirlik için tutulur; tam IBAN geçmişte de gösterilmez."
              }
            >
              {history.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-sm font-semibold text-slate-500">
                  {isGerman
                    ? "Noch keine früheren Mandate vorhanden."
                    : "Henüz eski mandat bulunmuyor."}
                </div>
              ) : (
                <div className="overflow-hidden rounded-2xl border border-slate-300 bg-white">
                  {history.map((mandate, index) => (
                    <div
                      key={mandate.id}
                      className={`grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center ${
                        index === 0 ? "" : "border-t border-slate-200"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-sm font-black text-slate-900">
                            {formatMaskedIban(
                              mandate.iban_country_code,
                              mandate.iban_last4,
                            )}
                          </span>
                          <StatusPill tone="neutral">
                            {isGerman ? "Inaktiv" : "Pasif"}
                          </StatusPill>
                        </div>

                        <p className="mt-2 text-sm font-bold text-slate-700">
                          {mandate.account_holder}
                        </p>
                        <p className="mt-1 break-all text-xs font-semibold text-slate-500">
                          {mandate.mandate_reference}
                        </p>
                      </div>

                      <div className="text-sm font-semibold text-slate-500 sm:text-right">
                        <p>
                          {isGerman ? "Mandat" : "Talimat"}: {" "}
                          {formatDate(mandate.mandate_signed_date, locale)}
                        </p>
                        <p className="mt-1">
                          {isGerman ? "Deaktiviert" : "Pasif"}: {" "}
                          {formatDate(mandate.revoked_at, locale)}
                        </p>
                        {mandate.revoked_reason && (
                          <p className="mt-1 max-w-sm text-xs">
                            {mandate.revoked_reason}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          </div>

          <aside className="min-w-0 xl:sticky xl:top-6 xl:self-start">
            <SectionCard
              eyebrow={
                activeMandate
                  ? isGerman
                    ? "NEUES MANDAT"
                    : "YENİ MANDAT"
                  : isGerman
                    ? "ERSTES MANDAT"
                    : "İLK MANDAT"
              }
              title={
                activeMandate
                  ? isGerman
                    ? "Bankverbindung ersetzen"
                    : "Banka bilgisini değiştir"
                  : isGerman
                    ? "SEPA-Daten hinzufügen"
                    : "SEPA bilgisi ekle"
              }
              description={
                activeMandate
                  ? isGerman
                    ? "Beim Speichern wird das aktuelle Mandat deaktiviert und das neue Mandat aktiv."
                    : "Kaydettiğinde mevcut mandat pasife alınır ve yeni mandat aktif olur."
                  : isGerman
                    ? "Erfasse die vom Mitglied erteilte Bankvollmacht für den automatischen Einzug."
                    : "Üyenin otomatik tahsilat için verdiği banka yetkisini kaydet."
              }
            >
              <form
                action={replaceAssociationMemberSepaMandate}
                className="space-y-4"
              >
                <FormDraftKeeper hasError={Boolean(error)} />
                <input type="hidden" name="memberId" value={member.id} />

                <label className={labelClassName}>
                  {isGerman ? "Kontoinhaber *" : "Hesap Sahibi *"}
                  <input
                    name="accountHolder"
                    required
                    defaultValue={activeMandate?.account_holder ?? memberName}
                    className={controlClassName}
                  />
                </label>

                <label className={labelClassName}>
                  {isGerman ? "Neue IBAN *" : "Yeni IBAN *"}
                  <input
                    name="iban"
                    required
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="DE00 0000 0000 0000 0000 00"
                    className={`${controlClassName} font-mono uppercase`}
                  />
                  <span className="text-xs font-semibold leading-5 text-slate-500">
                    {isGerman
                      ? "Aus Sicherheitsgründen wird die bestehende IBAN nicht in dieses Formular zurückgeschrieben."
                      : "Güvenlik nedeniyle mevcut IBAN bu forma geri doldurulmaz."}
                  </span>
                </label>

                <label className={labelClassName}>
                  BIC
                  <input
                    name="bic"
                    autoComplete="off"
                    spellCheck={false}
                    defaultValue={activeMandate?.bic ?? ""}
                    className={`${controlClassName} font-mono uppercase`}
                  />
                </label>

                <label className={labelClassName}>
                  {isGerman ? "Bank" : "Banka"}
                  <input
                    name="bankName"
                    defaultValue={activeMandate?.bank_name ?? ""}
                    className={controlClassName}
                  />
                </label>

                <label className={labelClassName}>
                  {isGerman ? "Ort der Mandatserteilung *" : "Talimatın Verildiği Yer *"}
                  <input
                    name="mandatePlace"
                    required
                    defaultValue={activeMandate?.mandate_place ?? "Bad Honnef"}
                    className={controlClassName}
                  />
                </label>

                <label className={labelClassName}>
                  {isGerman ? "Datum des neuen Mandats *" : "Yeni Talimat Tarihi *"}
                  <input
                    type="date"
                    name="mandateSignedDate"
                    required
                    max={today}
                    defaultValue={today}
                    className={controlClassName}
                  />
                </label>

                <label className={labelClassName}>
                  {isGerman ? "Einzugstag *" : "Tahsilat Günü *"}
                  <input
                    type="number"
                    name="collectionDay"
                    min={1}
                    max={28}
                    required
                    defaultValue={activeMandate?.collection_day ?? 5}
                    className={controlClassName}
                  />
                </label>

                <label className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold leading-6 text-emerald-950">
                  <input
                    type="checkbox"
                    name="consent"
                    required
                    className="mt-1 h-4 w-4 shrink-0"
                  />
                  <span>
                    {isGerman
                      ? "Ich bestätige, dass das Mitglied die neue SEPA-Lastschriftermächtigung erteilt hat und die Bankdaten zu diesem Zweck gespeichert werden dürfen."
                      : "Üyenin yeni SEPA otomatik tahsilat yetkisini verdiğini ve banka bilgilerinin bu amaçla kaydedilmesini onaylıyorum."}
                  </span>
                </label>

                {activeMandate && (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-semibold leading-5 text-amber-900">
                    {isGerman
                      ? "Dieser Vorgang deaktiviert das aktuell aktive Mandat. Der Wechsel erfolgt innerhalb einer einzigen Transaktion."
                      : "Bu işlem mevcut aktif mandatı pasife alır. Değişiklik tek transaction içinde gerçekleşir."}
                  </div>
                )}

                <SubmitButton
                  className="w-full"
                  pendingText={
                    isGerman ? "Mandat wird gespeichert..." : "Mandat kaydediliyor..."
                  }
                >
                  {activeMandate
                    ? isGerman
                      ? "Neues Mandat speichern"
                      : "Yeni Mandatı Kaydet"
                    : isGerman
                      ? "SEPA-Mandat speichern"
                      : "SEPA Mandatını Kaydet"}
                </SubmitButton>
              </form>
            </SectionCard>
          </aside>
        </div>
      </div>
    </main>
  );
}
