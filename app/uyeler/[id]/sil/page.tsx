import Link from "next/link";
import { getLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatCard from "@/components/ui/StatCard";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import {
  archiveMemberInstead,
  deleteMemberPermanently,
} from "./actions";

type DeleteMemberPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    error?: string;
  }>;
};

type AssociationMember = {
  id: string;
  member_number: string | null;
  first_name: string;
  last_name: string;
  phone: string | null;
  email: string | null;
  city: string | null;
  status: "active" | "inactive";
};

export default async function DeleteMemberPage({
  params,
  searchParams,
}: DeleteMemberPageProps) {
  await requireAnyRole("admin", "finance");

  const locale = await getLocale();
  const isGerman = locale === "de";
  const { id } = await params;
  const { error: formError } = await searchParams;

  const [memberResponse, paymentsResponse] = await Promise.all([
    supabaseAdmin
      .from("association_members")
      .select(
        "id, member_number, first_name, last_name, phone, email, city, status",
      )
      .eq("id", id)
      .is("deleted_at", null)
      .maybeSingle(),

    supabaseAdmin
      .from("payments")
      .select("id", { count: "exact", head: true })
      .eq("association_member_id", id),
  ]);

  if (memberResponse.error || !memberResponse.data) {
    notFound();
  }

  const member = memberResponse.data as AssociationMember;
  const databaseError = paymentsResponse.error;

  if (databaseError) {
    console.error("[Üye silme sayfası hatası]", {
      paymentsError: paymentsResponse.error,
    });
  }

  const paymentCount = paymentsResponse.count ?? 0;
  const hasPayments = paymentCount > 0;
  const canDeletePermanently = !databaseError && !hasPayments;
  const memberName = `${member.first_name} ${member.last_name}`.trim();

  const decisionValue = databaseError
    ? isGerman
      ? "Prüfung nötig"
      : "Kontrol Gerekli"
    : canDeletePermanently
      ? isGerman
        ? "Vollständig löschen"
        : "Tam Silme"
      : isGerman
        ? "Archivieren"
        : "Arşiv";

  const decisionDescription = databaseError
    ? isGerman
      ? "Die Zahlungshistorie konnte nicht sicher geprüft werden."
      : "Ödeme geçmişi güvenli biçimde doğrulanamadı."
    : canDeletePermanently
      ? isGerman
        ? "Keine Zahlungshistorie vorhanden; vollständiges Löschen ist möglich."
        : "Ödeme geçmişi olmadığı için kayıt tamamen silinebilir."
      : isGerman
        ? "Die Zahlungshistorie muss erhalten bleiben; der Datensatz wird archiviert."
        : "Ödeme geçmişi korunacağı için kayıt arşive alınır.";

  return (
    <main className="min-h-screen bg-transparent p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-5xl">
        <PageHeader
          eyebrow={isGerman ? "SICHERE LÖSCHPRÜFUNG" : "GÜVENLİ SİLME KONTROLÜ"}
          title={memberName}
          description={
            isGerman
              ? "Vor dem vollständigen Löschen werden Zahlungs- und Mitgliedschaftshistorie geprüft."
              : "Üyeyi tamamen silmeden önce ödeme ve üyelik geçmişi kontrol edilir."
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
                ? "Vorgang konnte nicht abgeschlossen werden."
                : "İşlem tamamlanamadı."}
            </p>
            <p className="mt-1 text-sm">{formError}</p>
          </div>
        )}

        {databaseError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800 shadow-sm"
          >
            <p className="font-black">
              {isGerman
                ? "Verknüpfte Zahlungseinträge konnten nicht geprüft werden."
                : "Bağlı ödeme kayıtları kontrol edilemedi."}
            </p>
            <p className="mt-1 text-sm leading-6">
              {isGerman
                ? "Die Entscheidung über vollständiges Löschen oder Archivieren kann aktuell nicht zuverlässig getroffen werden. Bitte prüfe die Fehlermeldung im Terminal."
                : "Tam silme veya arşivleme kararı şu anda güvenilir biçimde verilemiyor. Terminaldeki hata mesajını kontrol et."}
            </p>
          </div>
        )}

        <section className="mb-8 grid gap-4 sm:grid-cols-3">
          <StatCard
            title={isGerman ? "ZAHLUNGSHISTORIE" : "ÖDEME GEÇMİŞİ"}
            value={databaseError ? "—" : paymentCount.toString()}
            description={
              databaseError
                ? isGerman
                  ? "Prüfung fehlgeschlagen"
                  : "Kontrol tamamlanamadı"
                : isGerman
                  ? "Verknüpfte Zahlungsdatensätze"
                  : "Bağlı ödeme kayıtları"
            }
            tone={databaseError ? "red" : paymentCount > 0 ? "amber" : "emerald"}
          />

          <StatCard
            title={isGerman ? "MITGLIEDSSTATUS" : "ÜYE DURUMU"}
            value={
              member.status === "active"
                ? isGerman
                  ? "Aktiv"
                  : "Aktif"
                : isGerman
                  ? "Inaktiv"
                  : "Pasif"
            }
            description={
              member.status === "active"
                ? isGerman
                  ? "Mitglied erscheint in aktiven Listen."
                  : "Üye aktif listelerde görünüyor."
                : isGerman
                  ? "Mitglied ist bereits inaktiv."
                  : "Üye zaten pasif durumda."
            }
            tone={member.status === "active" ? "brand" : "slate"}
          />

          <StatCard
            title={isGerman ? "SICHERE ENTSCHEIDUNG" : "GÜVENLİ KARAR"}
            value={decisionValue}
            description={decisionDescription}
            tone={databaseError ? "red" : canDeletePermanently ? "emerald" : "amber"}
          />
        </section>

        <SectionCard
          className="mb-8"
          eyebrow={isGerman ? "GEPRÜFTER DATENSATZ" : "KONTROL EDİLEN KAYIT"}
          title={isGerman ? "Mitgliedsdaten vor der Aktion" : "İşlem öncesi üye bilgileri"}
          description={
            isGerman
              ? "Prüfe noch einmal, ob der richtige Mitgliedsdatensatz ausgewählt wurde."
              : "İşlemden önce doğru üye kaydını seçtiğini bir kez daha kontrol et."
          }
        >
          <div className="grid gap-3 text-sm sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-300 bg-slate-50 p-4">
              <p className="text-[11px] font-black tracking-[0.12em] text-slate-500">
                {isGerman ? "MITGLIEDS-NR." : "ÜYE NO"}
              </p>
              <p className="mt-2 break-words font-mono font-bold text-slate-900">
                {member.member_number ?? "—"}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-300 bg-slate-50 p-4">
              <p className="text-[11px] font-black tracking-[0.12em] text-slate-500">
                {isGerman ? "STATUS" : "DURUM"}
              </p>
              <p className="mt-2 font-bold text-slate-900">
                {member.status === "active"
                  ? isGerman
                    ? "Aktiv"
                    : "Aktif"
                  : isGerman
                    ? "Inaktiv"
                    : "Pasif"}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-300 bg-slate-50 p-4">
              <p className="text-[11px] font-black tracking-[0.12em] text-slate-500">
                {isGerman ? "TELEFON" : "TELEFON"}
              </p>
              <p className="mt-2 break-words font-bold text-slate-900">
                {member.phone ?? "—"}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-300 bg-slate-50 p-4">
              <p className="text-[11px] font-black tracking-[0.12em] text-slate-500">
                {isGerman ? "E-MAIL" : "E-POSTA"}
              </p>
              <p className="mt-2 break-all font-bold text-slate-900">
                {member.email ?? "—"}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-300 bg-slate-50 p-4 sm:col-span-2">
              <p className="text-[11px] font-black tracking-[0.12em] text-slate-500">
                {isGerman ? "STADT" : "ŞEHİR"}
              </p>
              <p className="mt-2 font-bold text-slate-900">
                {member.city ?? "—"}
              </p>
            </div>
          </div>
        </SectionCard>

        {databaseError ? (
          <SectionCard
            className="border-red-200 bg-red-50/40"
            eyebrow={isGerman ? "SICHERHEITSSPERRE" : "GÜVENLİK KİLİDİ"}
            title={isGerman ? "Aktion vorübergehend gesperrt" : "İşlem geçici olarak kilitlendi"}
            description={
              isGerman
                ? "Solange die Zahlungshistorie nicht zuverlässig geprüft werden kann, wird weder vollständig gelöscht noch archiviert."
                : "Ödeme geçmişi güvenilir biçimde doğrulanamadığı sürece tam silme veya arşivleme işlemi yapılmaz."
            }
            actions={
              <Link
                href={`/uyeler/${member.id}`}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-black text-slate-700 transition hover:bg-slate-50"
              >
                {isGerman ? "Zurück zu Mitglieddetails" : "Üye Detayına Dön"}
              </Link>
            }
          >
            <p className="text-sm font-semibold leading-6 text-red-800">
              {isGerman
                ? "Bitte behebe zuerst den Datenbank- oder Abfragefehler und öffne diese Sicherheitsprüfung anschließend erneut."
                : "Önce veritabanı veya sorgu hatasını giderip ardından bu güvenlik kontrolünü yeniden aç."}
            </p>
          </SectionCard>
        ) : canDeletePermanently ? (
          <SectionCard
            className="border-red-200 bg-red-50/30"
            eyebrow={isGerman ? "VOLLSTÄNDIGES LÖSCHEN" : "TAM SİLME"}
            title={
              isGerman
                ? "Dieser Mitgliedsdatensatz kann vollständig gelöscht werden"
                : "Bu üye kaydı tamamen silinebilir"
            }
            description={
              isGerman
                ? "Es gibt keine verknüpfte Zahlungshistorie. Der Mitgliedsdatensatz kann daher vollständig aus der Datenbank entfernt werden."
                : "Bağlı ödeme geçmişi bulunmuyor. Bu nedenle üye kaydı veritabanından tamamen kaldırılabilir."
            }
          >
            <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-red-900">
              <p className="font-black">{isGerman ? "Achtung" : "Dikkat"}</p>
              <p className="mt-2 text-sm leading-6">
                {isGerman
                  ? "Diese Aktion kann nicht rückgängig gemacht werden. Der Mitgliedsdatensatz wird vollständig entfernt."
                  : "Bu işlem geri alınamaz. Üye kaydı sistemden tamamen silinir."}
              </p>
            </div>

            <form action={deleteMemberPermanently} className="mt-6 space-y-5">
              <input type="hidden" name="memberId" value={member.id} />

              <label className="flex gap-3 rounded-2xl border border-slate-300 bg-white p-4 text-sm font-semibold text-slate-700">
                <input
                  type="checkbox"
                  name="confirmDelete"
                  className="mt-1 h-4 w-4 rounded border-slate-300"
                />
                <span>
                  {isGerman
                    ? `Ich bestätige, dass der Mitgliedsdatensatz von ${memberName} vollständig gelöscht werden soll.`
                    : `${memberName} adlı üyeyi tamamen silmek istediğimi onaylıyorum.`}
                </span>
              </label>

              <div className="flex flex-col-reverse gap-3 border-t border-red-200 pt-6 sm:flex-row sm:justify-end">
                <Link
                  href={`/uyeler/${member.id}`}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-black text-slate-700 transition hover:bg-slate-50"
                >
                  {isGerman ? "Abbrechen" : "Vazgeç"}
                </Link>

                <button
                  type="submit"
                  className="inline-flex min-h-11 items-center justify-center rounded-xl bg-red-700 px-6 py-3 text-sm font-black text-white transition hover:bg-red-800"
                >
                  {isGerman ? "Mitglied vollständig löschen" : "Üyeyi Tamamen Sil"}
                </button>
              </div>
            </form>
          </SectionCard>
        ) : (
          <SectionCard
            className="border-amber-200 bg-amber-50/30"
            eyebrow={isGerman ? "ARCHIVIERUNG ERFORDERLICH" : "ARŞİVLEME GEREKLİ"}
            title={isGerman ? "Die Finanzhistorie muss erhalten bleiben" : "Finansal geçmiş korunmalı"}
            description={
              isGerman
                ? "Da Zahlungen mit diesem Mitglied verknüpft sind, wird der Datensatz nicht vollständig gelöscht. Das Mitglied wird archiviert und aus den aktiven Listen entfernt."
                : "Bu üyeye bağlı ödeme kayıtları olduğu için kayıt tamamen silinmez. Üye arşive alınır ve aktif listelerden çıkarılır."
            }
          >
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-950">
              <p className="font-black">
                {isGerman ? "Warum wird archiviert?" : "Neden arşivleniyor?"}
              </p>
              <p className="mt-2 text-sm leading-6">
                {isGerman
                  ? `${paymentCount} verknüpfte Zahlungseinträge müssen aus Gründen der finanziellen Nachvollziehbarkeit erhalten bleiben.`
                  : `${paymentCount} bağlı ödeme kaydı finansal izlenebilirlik için korunmalıdır.`}
              </p>
            </div>

            <form action={archiveMemberInstead} className="mt-6 space-y-5">
              <input type="hidden" name="memberId" value={member.id} />

              <div>
                <label
                  htmlFor="deletionReason"
                  className="mb-2 block text-sm font-black text-slate-800"
                >
                  {isGerman ? "Archivierungsgrund *" : "Arşivleme / silme nedeni *"}
                </label>

                <textarea
                  id="deletionReason"
                  name="deletionReason"
                  required
                  rows={4}
                  defaultValue={
                    isGerman
                      ? "Mitgliedschaft wurde beendet."
                      : "Üyelik ilişiği sona erdi."
                  }
                  className="w-full resize-y rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 shadow-sm outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
                />
              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-amber-200 pt-6 sm:flex-row sm:justify-end">
                <Link
                  href={`/uyeler/${member.id}`}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-black text-slate-700 transition hover:bg-slate-50"
                >
                  {isGerman ? "Abbrechen" : "Vazgeç"}
                </Link>

                <button
                  type="submit"
                  className="inline-flex min-h-11 items-center justify-center rounded-xl bg-amber-700 px-6 py-3 text-sm font-black text-white transition hover:bg-amber-800"
                >
                  {isGerman ? "Mitglied archivieren" : "Üyeyi Arşive Al"}
                </button>
              </div>
            </form>
          </SectionCard>
        )}
      </div>
    </main>
  );
}
