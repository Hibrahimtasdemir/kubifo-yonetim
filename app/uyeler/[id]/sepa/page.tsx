import Link from "next/link";
import { getLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatusPill from "@/components/ui/StatusPill";
import { replaceAssociationMemberSepaMandate } from "../actions";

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

function getTodayInBerlin() {
  const parts = new Intl.DateTimeFormat(
    "en-CA",
    {
      timeZone: "Europe/Berlin",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    },
  ).formatToParts(new Date());

  const year = parts.find(
    (part) => part.type === "year",
  )?.value;
  const month = parts.find(
    (part) => part.type === "month",
  )?.value;
  const day = parts.find(
    (part) => part.type === "day",
  )?.value;

  return `${year}-${month}-${day}`;
}

function formatDate(
  value: string | null,
  locale: string,
) {
  if (!value) {
    return "—";
  }

  return new Intl.DateTimeFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    {
      dateStyle: "medium",
    },
  ).format(
    new Date(
      `${value.slice(0, 10)}T12:00:00`,
    ),
  );
}

function formatMaskedIban(
  countryCode: string,
  last4: string,
) {
  const country = countryCode
    .trim()
    .toUpperCase()
    .slice(0, 2);

  const suffix = last4
    .trim()
    .toUpperCase()
    .slice(-4);

  return `${country}•• •••• •••• •••• ${suffix}`;
}

export default async function MemberSepaPage({
  params,
  searchParams,
}: MemberSepaPageProps) {
  await requireAnyRole(
    "admin",
    "finance",
  );

  const locale = await getLocale();
  const isGerman = locale === "de";

  const { id } = await params;
  const { success, error } =
    await searchParams;

  const [
    memberResponse,
    mandatesResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("association_members")
      .select(
        "id, first_name, last_name, member_number, status",
      )
      .eq("id", id)
      .is("deleted_at", null)
      .maybeSingle(),

    supabaseAdmin
      .from(
        "association_member_sepa_mandates",
      )
      .select(
        "id, mandate_reference, account_holder, iban_last4, iban_country_code, bic, bank_name, mandate_place, mandate_signed_date, collection_day, authorization_version, is_active, revoked_at, revoked_reason, created_at",
      )
      .eq(
        "association_member_id",
        id,
      )
      .order("created_at", {
        ascending: false,
      }),
  ]);

  if (
    memberResponse.error ||
    !memberResponse.data
  ) {
    notFound();
  }

  if (mandatesResponse.error) {
    console.error(
      "[Üye SEPA geçmişi alınamadı]",
      mandatesResponse.error,
    );
  }

  const member =
    memberResponse.data as MemberRow;

  const mandates =
    (mandatesResponse.data ??
      []) as SepaMandateRow[];

  const activeMandate =
    mandates.find(
      (mandate) =>
        mandate.is_active,
    ) ?? null;

  const history = mandates.filter(
    (mandate) =>
      !mandate.is_active,
  );

  const memberName =
    `${member.first_name} ${member.last_name}`.trim();

  const today = getTodayInBerlin();

  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
      <div className="mx-auto max-w-6xl">
        <PageHeader
          eyebrow={isGerman ? "SEPA-VERWALTUNG" : "SEPA YÖNETİMİ"}
          title={isGerman ? `${memberName} · Bankdaten` : `${memberName} · Banka Bilgileri`}
          description={
            <>
              Yeni mandat oluşturulduğunda
              önceki aktif mandat güvenli
              biçimde pasife alınır ve
              geçmişte korunur.
              {member.member_number && (
                <span className="mt-1 block font-semibold text-slate-700">
                  {isGerman ? "Mitglieds-Nr." : "Üye No"}:{" "}
                  {member.member_number}
                </span>
              )}
            </>
          }
          actions={
            <Link
              href={`/uyeler/${member.id}`}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-black text-slate-700 transition hover:bg-slate-50"
            >
              {isGerman ? "← Zurück zu Mitglieddetails" : "← Üye Detayına Dön"}
            </Link>
          }
        />

        {success === "updated" && (
          <div
            role="status"
            className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-950"
          >
            <p className="font-black">
              {isGerman ? "Neues SEPA-Mandat wurde gespeichert." : "Yeni SEPA mandatı kaydedildi."}
            </p>
            <p className="mt-1 text-sm font-semibold">
              Önceki aktif mandat varsa
              pasife alındı ve geçmişte
              saklandı.
            </p>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-5 text-red-900"
          >
            <p className="font-black">
              {isGerman ? "SEPA-Informationen konnten nicht aktualisiert werden." : "SEPA bilgisi güncellenemedi."}
            </p>
            <p className="mt-1 text-sm font-semibold">
              {error}
            </p>
          </div>
        )}

        {mandatesResponse.error && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-950"
          >
            {isGerman ? "Die SEPA-Historie kann derzeit nicht vollständig angezeigt werden." : "SEPA geçmişi şu anda tam görüntülenemedi."}
          </div>
        )}

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="min-w-0 space-y-6">
            <SectionCard
              eyebrow={isGerman ? "AKTIVES MANDAT" : "AKTİF MANDAT"}
              title={isGerman ? "Aktuelle Lastschriftermächtigung" : "Mevcut otomatik tahsilat yetkisi"}
              description={isGerman ? "Die vollständige IBAN wird hier nicht angezeigt. Sie kann bei Bedarf in den Mitglieddetails von berechtigten Benutzern eingeblendet werden." : "Tam IBAN bu ekranda gösterilmez. Üye detayında yetkili kullanıcı tarafından gerektiğinde açılabilir."}
            >
              {activeMandate ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:col-span-2">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-black tracking-wider text-slate-500">
                          IBAN
                        </p>
                        <p className="mt-2 font-mono text-base font-black tracking-wide text-slate-900">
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

                  <div className="rounded-2xl border border-slate-200 bg-white p-4">
                    <p className="text-xs font-black tracking-wider text-slate-500">
                      {isGerman ? "KONTOINHABER" : "HESAP SAHİBİ"}
                    </p>
                    <p className="mt-2 font-bold">
                      {activeMandate.account_holder}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-4">
                    <p className="text-xs font-black tracking-wider text-slate-500">
                      {isGerman ? "MANDATSREFERENZ" : "MANDAT REFERANSI"}
                    </p>
                    <p className="mt-2 break-all font-mono text-sm font-bold">
                      {activeMandate.mandate_reference}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-4">
                    <p className="text-xs font-black tracking-wider text-slate-500">
                      {isGerman ? "BIC / BANK" : "BIC / BANKA"}
                    </p>
                    <p className="mt-2 font-bold">
                      {[
                        activeMandate.bic,
                        activeMandate.bank_name,
                      ]
                        .filter(Boolean)
                        .join(" · ") ||
                        "—"}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-4">
                    <p className="text-xs font-black tracking-wider text-slate-500">
                      {isGerman ? "MANDAT" : "TALİMAT"}
                    </p>
                    <p className="mt-2 font-bold">
                      {formatDate(
                        activeMandate.mandate_signed_date,
                        locale
                      )}
                      {" · "}
                      {activeMandate.mandate_place}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-500">
                      Her ayın{" "}
                      {activeMandate.collection_day}.
                      günü
                    </p>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6">
                  <p className="font-black text-slate-800">
                    {isGerman ? "Kein aktives SEPA-Mandat vorhanden." : "Aktif SEPA mandatı yok."}
                  </p>
                  <p className="mt-2 text-sm font-semibold leading-6 text-slate-500">
                    Sağdaki form ile ilk
                    mandatı oluşturabilirsin.
                  </p>
                </div>
              )}
            </SectionCard>

            <SectionCard
              eyebrow={isGerman ? "MANDATSHISTORIE" : "MANDAT GEÇMİŞİ"}
              title={isGerman ? "Frühere Bankmandate" : "Önceki banka yetkileri"}
              description={isGerman ? "Alte Mandate werden nur zur Nachvollziehbarkeit aufbewahrt; die vollständige IBAN wird auch in der Historie nicht angezeigt." : "Eski mandatlar yalnızca izlenebilirlik için tutulur; tam IBAN geçmişte de gösterilmez."}
            >
              {history.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-sm font-semibold text-slate-500">
                  {isGerman ? "Noch keine früheren Mandate vorhanden." : "Henüz eski mandat bulunmuyor."}
                </div>
              ) : (
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                  {history.map(
                    (mandate, index) => (
                      <div
                        key={mandate.id}
                        className={`grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center ${
                          index === 0
                            ? ""
                            : "border-t border-slate-100"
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
                            Talimat:{" "}
                            {formatDate(
                              mandate.mandate_signed_date,
                              locale
                            )}
                          </p>
                          <p className="mt-1">
                            Pasif:{" "}
                            {formatDate(
                              mandate.revoked_at,
                              locale
                            )}
                          </p>
                          {mandate.revoked_reason && (
                            <p className="mt-1 max-w-sm text-xs">
                              {mandate.revoked_reason}
                            </p>
                          )}
                        </div>
                      </div>
                    ),
                  )}
                </div>
              )}
            </SectionCard>
          </div>

          <aside className="min-w-0">
            <SectionCard
              eyebrow={
                activeMandate
                  ? "YENİ MANDAT"
                  : "İLK MANDAT"
              }
              title={
                activeMandate
                  ? "Banka bilgisini değiştir"
                  : "SEPA bilgisi ekle"
              }
              description={
                activeMandate
                  ? "Kaydettiğinde mevcut mandat pasife alınır ve bu yeni mandat aktif olur."
                  : "Üyenin otomatik tahsilat için verdiği banka yetkisini kaydet."
              }
            >
              <form
                action={
                  replaceAssociationMemberSepaMandate
                }
                className="space-y-4"
              >
                <input
                  type="hidden"
                  name="memberId"
                  value={member.id}
                />

                <label className="grid gap-1.5 text-sm font-bold text-slate-700">
                  Hesap Sahibi *
                  <input
                    name="accountHolder"
                    required
                    defaultValue={
                      activeMandate?.account_holder ??
                      memberName
                    }
                    className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 outline-none focus:border-[#264253]"
                  />
                </label>

                <label className="grid gap-1.5 text-sm font-bold text-slate-700">
                  Yeni IBAN *
                  <input
                    name="iban"
                    required
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="DE00 0000 0000 0000 0000 00"
                    className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 font-mono uppercase outline-none focus:border-[#264253]"
                  />
                  <span className="text-xs font-semibold text-slate-500">
                    Güvenlik nedeniyle mevcut
                    IBAN bu forma geri
                    doldurulmaz.
                  </span>
                </label>

                <label className="grid gap-1.5 text-sm font-bold text-slate-700">
                  BIC
                  <input
                    name="bic"
                    autoComplete="off"
                    spellCheck={false}
                    defaultValue={
                      activeMandate?.bic ?? ""
                    }
                    className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 font-mono uppercase outline-none focus:border-[#264253]"
                  />
                </label>

                <label className="grid gap-1.5 text-sm font-bold text-slate-700">
                  Banka
                  <input
                    name="bankName"
                    defaultValue={
                      activeMandate?.bank_name ??
                      ""
                    }
                    className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 outline-none focus:border-[#264253]"
                  />
                </label>

                <label className="grid gap-1.5 text-sm font-bold text-slate-700">
                  Talimatın Verildiği Yer *
                  <input
                    name="mandatePlace"
                    required
                    defaultValue={
                      activeMandate?.mandate_place ??
                      "Bad Honnef"
                    }
                    className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 outline-none focus:border-[#264253]"
                  />
                </label>

                <label className="grid gap-1.5 text-sm font-bold text-slate-700">
                  Yeni Talimat Tarihi *
                  <input
                    type="date"
                    name="mandateSignedDate"
                    required
                    max={today}
                    defaultValue={today}
                    className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 outline-none focus:border-[#264253]"
                  />
                </label>

                <label className="grid gap-1.5 text-sm font-bold text-slate-700">
                  Tahsilat Günü *
                  <input
                    type="number"
                    name="collectionDay"
                    min={1}
                    max={28}
                    required
                    defaultValue={
                      activeMandate?.collection_day ??
                      5
                    }
                    className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 outline-none focus:border-[#264253]"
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
                    Üyenin yeni SEPA
                    otomatik tahsilat yetkisini
                    verdiğini ve banka
                    bilgilerinin bu amaçla
                    kaydedilmesini
                    onaylıyorum.
                  </span>
                </label>

                {activeMandate && (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-semibold leading-5 text-amber-900">
                    Bu işlem mevcut aktif
                    mandatı pasife alacak.
                    İşlem tek transaction
                    içinde gerçekleşir.
                  </div>
                )}

                <button
                  type="submit"
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#264253] px-5 py-3 text-sm font-black text-white transition hover:bg-[#1b3140]"
                >
                  {activeMandate
                    ? "Yeni Mandatı Kaydet"
                    : "SEPA Mandatını Kaydet"}
                </button>
              </form>
            </SectionCard>
          </aside>
        </div>
      </div>
    </main>
  );
}