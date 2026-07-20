import Link from "next/link";
import EmptyState from "@/components/ui/EmptyState";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatCard from "@/components/ui/StatCard";
import StatusPill from "@/components/ui/StatusPill";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import {
  createEducationFeePlan,
  setEducationFeePlanStatus,
  updateEducationFeePlan,
} from "./actions";

type EducationFeePlan = {
  id: string;
  academic_year: string;
  monthly_fee: number | string;
  registration_fee: number | string;
  annual_material_fee: number | string;
  collection_day: number;
  valid_from: string;
  valid_until: string;
  note: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

type FeePlansPageProps = {
  searchParams: Promise<{
    success?: string;
    error?: string;
  }>;
};

function toNumber(
  value:
    | number
    | string
    | null
    | undefined
) {
  const numberValue = Number(
    value ?? 0
  );

  return Number.isFinite(numberValue)
    ? numberValue
    : 0;
}

function formatEuro(
  value:
    | number
    | string
) {
  return new Intl.NumberFormat(
    "de-DE",
    {
      style: "currency",
      currency: "EUR",
    }
  ).format(toNumber(value));
}

function formatInputAmount(
  value:
    | number
    | string
) {
  return toNumber(value)
    .toFixed(2)
    .replace(".", ",");
}

function formatDate(
  value: string
) {
  const date = new Date(
    `${value.slice(
      0,
      10
    )}T12:00:00`
  );

  if (
    Number.isNaN(date.getTime())
  ) {
    return "—";
  }

  return new Intl.DateTimeFormat(
    "tr-TR",
    {
      dateStyle: "medium",
    }
  ).format(date);
}

function getCurrentAcademicYear() {
  const today = new Date();
  const currentYear =
    today.getFullYear();

  const month =
    today.getMonth() + 1;

  if (month >= 8) {
    return `${currentYear}/${
      currentYear + 1
    }`;
  }

  return `${
    currentYear - 1
  }/${currentYear}`;
}

function getAcademicYearDates(
  academicYear: string
) {
  const [firstYearText] =
    academicYear.split("/");

  const firstYear = Number(
    firstYearText
  );

  return {
    validFrom: `${firstYear}-08-01`,
    validUntil: `${
      firstYear + 1
    }-07-31`,
  };
}

function getSuccessMessage(
  success?: string
) {
  const messages: Record<
    string,
    string
  > = {
    "fee-plan-created":
      "Yeni ücret tarifesi oluşturuldu.",
    "fee-plan-updated":
      "Ücret tarifesi güncellendi.",
    "fee-plan-activated":
      "Ücret tarifesi aktif edildi.",
    "fee-plan-deactivated":
      "Ücret tarifesi pasife alındı.",
  };

  return success
    ? messages[success] ?? null
    : null;
}

export default async function FeePlansPage({
  searchParams,
}: FeePlansPageProps) {
  await requireAnyRole("admin");

  const {
    success,
    error: formError,
  } = await searchParams;

  const {
    data,
    error,
  } = await supabaseAdmin
    .from(
      "education_fee_plans"
    )
    .select(
      "id, academic_year, monthly_fee, registration_fee, annual_material_fee, collection_day, valid_from, valid_until, note, is_active, created_at, updated_at"
    )
    .order("is_active", {
      ascending: false,
    })
    .order("valid_from", {
      ascending: false,
    });

  if (error) {
    console.error(
      "[Ücret tarifeleri alınamadı]",
      error
    );
  }

  const feePlans =
    (data ??
      []) as EducationFeePlan[];

  const activePlan =
    feePlans.find(
      (plan) =>
        plan.is_active
    ) ?? null;

  const currentAcademicYear =
    getCurrentAcademicYear();

  const defaultDates =
    getAcademicYearDates(
      currentAcademicYear
    );

  const activeInitialTotal =
    activePlan
      ? toNumber(
          activePlan.monthly_fee
        ) +
        toNumber(
          activePlan.registration_fee
        ) +
        toNumber(
          activePlan.annual_material_fee
        )
      : 0;

  const successMessage =
    getSuccessMessage(success);

  const summaryCards = [
    {
      title:
        "AYLIK EĞİTİM AİDATI",
      value: activePlan
        ? formatEuro(
            activePlan.monthly_fee
          )
        : "—",
      description: activePlan
        ? `${activePlan.academic_year} aktif tarifesi`
        : "Aktif tarife tanımlanmadı",
      tone: "brand",
    },
    {
      title: "KAYIT ÜCRETİ",
      value: activePlan
        ? formatEuro(
            activePlan.registration_fee
          )
        : "—",
      description:
        "Bir defaya mahsus Anmeldegebühr",
      tone: "violet",
    },
    {
      title:
        "YILLIK MATERYAL ÜCRETİ",
      value: activePlan
        ? formatEuro(
            activePlan.annual_material_fee
          )
        : "—",
      description:
        "Her eğitim dönemi için materyal bedeli",
      tone: "amber",
    },
    {
      title:
        "İLK TAHSİLAT TOPLAMI",
      value: activePlan
        ? formatEuro(
            activeInitialTotal
          )
        : "—",
      description: activePlan
        ? `Tahsilat günü: Her ayın ${activePlan.collection_day}. günü`
        : "Aidat + kayıt + materyal",
      tone: "emerald",
    },
  ] as const;

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1400px]">
        <PageHeader
          eyebrow="AYARLAR"
          title="Ücret Tarifeleri"
          description="Eğitim dönemlerine göre aylık Eğitim Aidatı, bir defalık kayıt ücreti, yıllık materyal ücreti ve SEPA tahsilat gününü yönet."
          actions={
            <>
              <Link
                href="/donem-yonetimi"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 px-5 py-3 text-sm font-bold text-blue-700 transition hover:bg-blue-100"
              >
                Dönem Yönetimi
              </Link>

              <Link
                href="/ogrenciler/yeni"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#1b3140]"
              >
                Yeni Öğrenci Kaydı
              </Link>
            </>
          }
        />

        {successMessage && (
          <div
            role="status"
            className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-800"
          >
            <p className="font-bold">
              {successMessage}
            </p>
          </div>
        )}

        {formError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">
              İşlem tamamlanamadı.
            </p>

            <p className="mt-1 break-words text-sm leading-6">
              {formError}
            </p>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">
              Ücret tarifeleri alınamadı.
            </p>

            <p className="mt-1 text-sm leading-6">
              Önce SQL dosyasını Supabase SQL Editor içinde çalıştır ve terminaldeki hata mesajını kontrol et.
            </p>
          </div>
        )}

        {!activePlan &&
          !error && (
          <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
            <p className="font-bold">
              Aktif ücret tarifesi bulunmuyor.
            </p>

            <p className="mt-1 text-sm leading-6">
              Yeni öğrenci kayıtlarında ücretlerin otomatik gelmesi için aşağıdan bir tarife oluşturup aktif et.
            </p>
          </div>
        )}

        <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {summaryCards.map(
            (card) => (
              <StatCard
                key={card.title}
                title={card.title}
                value={card.value}
                description={
                  card.description
                }
                tone={card.tone}
              />
            )
          )}
        </section>

        <SectionCard
          className="mb-6"
          eyebrow="ÇALIŞMA MANTIĞI"
          title="Tarife varsayılan değer sağlar"
          description="Aktif tarife yeni öğrenci kayıt ekranına otomatik aktarılır. Öğrenci kaydedildiğinde ücretler öğrencinin kendi kayıt verisine kopyalanır; daha sonra tarifeyi değiştirmen eski öğrencilerin ücretlerini değiştirmez."
          actions={
            <StatusPill tone="success">
              Geçmiş kayıtlar korunur
            </StatusPill>
          }
        >
          <div className="grid min-w-0 gap-3 md:grid-cols-3">
            <article className="rounded-xl border border-blue-200 bg-blue-50 p-4">
              <p className="text-xs font-black tracking-[0.12em] text-blue-700">
                1. AKTİF TARİFE
              </p>

              <p className="mt-2 text-sm leading-6 text-blue-900">
                Yönetici eğitim dönemi için varsayılan ücretleri tanımlar.
              </p>
            </article>

            <article className="rounded-xl border border-violet-200 bg-violet-50 p-4">
              <p className="text-xs font-black tracking-[0.12em] text-violet-700">
                2. YENİ KAYIT
              </p>

              <p className="mt-2 text-sm leading-6 text-violet-900">
                Ücretler yeni öğrenci formuna otomatik gelir ve gerektiğinde öğrenciye özel değiştirilebilir.
              </p>
            </article>

            <article className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <p className="text-xs font-black tracking-[0.12em] text-emerald-700">
                3. TARİHÇE
              </p>

              <p className="mt-2 text-sm leading-6 text-emerald-900">
                Yeni tarife eski öğrenci kayıtlarını ve geçmiş kayıt formlarını etkilemez.
              </p>
            </article>
          </div>
        </SectionCard>

        <SectionCard
          className="mb-6"
          eyebrow="YENİ TARİFE"
          title="Eğitim dönemi ücretlerini tanımla"
          description="Aynı anda yalnızca bir tarife aktif olabilir. Yeni tarifeyi aktif kaydedersen mevcut aktif tarife otomatik olarak pasife alınır."
        >
          <form
            action={
              createEducationFeePlan
            }
            className="grid min-w-0 gap-4 md:grid-cols-2 xl:grid-cols-4"
          >
            <div className="min-w-0">
              <label
                htmlFor="academicYear"
                className="mb-2 block text-sm font-bold"
              >
                Eğitim Dönemi *
              </label>

              <input
                id="academicYear"
                name="academicYear"
                required
                defaultValue={
                  currentAcademicYear
                }
                placeholder="2026/2027"
                pattern="\d{4}/\d{4}"
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="monthlyFee"
                className="mb-2 block text-sm font-bold"
              >
                Aylık Eğitim Aidatı (€) *
              </label>

              <input
                id="monthlyFee"
                name="monthlyFee"
                required
                inputMode="decimal"
                defaultValue="30,00"
                placeholder="30,00"
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="registrationFee"
                className="mb-2 block text-sm font-bold"
              >
                Kayıt Ücreti (€) *
              </label>

              <input
                id="registrationFee"
                name="registrationFee"
                required
                inputMode="decimal"
                defaultValue="30,00"
                placeholder="30,00"
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="annualMaterialFee"
                className="mb-2 block text-sm font-bold"
              >
                Yıllık Materyal Ücreti (€) *
              </label>

              <input
                id="annualMaterialFee"
                name="annualMaterialFee"
                required
                inputMode="decimal"
                defaultValue="20,00"
                placeholder="20,00"
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="collectionDay"
                className="mb-2 block text-sm font-bold"
              >
                Aylık Tahsilat Günü *
              </label>

              <input
                id="collectionDay"
                name="collectionDay"
                type="number"
                min="1"
                max="28"
                required
                defaultValue="1"
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="validFrom"
                className="mb-2 block text-sm font-bold"
              >
                Geçerlilik Başlangıcı *
              </label>

              <input
                id="validFrom"
                name="validFrom"
                type="date"
                required
                defaultValue={
                  defaultDates.validFrom
                }
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="validUntil"
                className="mb-2 block text-sm font-bold"
              >
                Geçerlilik Bitişi *
              </label>

              <input
                id="validUntil"
                name="validUntil"
                type="date"
                required
                defaultValue={
                  defaultDates.validUntil
                }
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
              />
            </div>

            <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800">
              <input
                name="isActive"
                type="checkbox"
                defaultChecked={
                  !activePlan
                }
                className="h-4 w-4 rounded border-emerald-300"
              />

              Aktif tarife yap
            </label>

            <div className="min-w-0 md:col-span-2 xl:col-span-4">
              <label
                htmlFor="note"
                className="mb-2 block text-sm font-bold"
              >
                Açıklama / Not
              </label>

              <textarea
                id="note"
                name="note"
                rows={3}
                maxLength={1000}
                placeholder="Örn. 2026/2027 eğitim dönemi yönetim kurulu kararı."
                className="w-full resize-y rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
              />
            </div>

            <div className="flex justify-end md:col-span-2 xl:col-span-4">
              <button
                type="submit"
                className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#264253] px-6 py-3 font-bold text-white transition hover:bg-[#1b3140] sm:w-auto"
              >
                Tarifeyi Kaydet
              </button>
            </div>
          </form>
        </SectionCard>

        <SectionCard
          eyebrow="TARİFE GEÇMİŞİ"
          title="Tüm ücret tarifeleri"
          description="Tarifeler silinmez. Geçmiş dönemlerin ücret bilgileri korunur ve gerektiğinde yeniden aktif edilebilir."
          actions={
            <>
              <StatusPill tone="success">
                Aktif:{" "}
                {
                  feePlans.filter(
                    (plan) =>
                      plan.is_active
                  ).length
                }
              </StatusPill>

              <StatusPill tone="neutral">
                Toplam:{" "}
                {feePlans.length}
              </StatusPill>
            </>
          }
        >
          {feePlans.length > 0 ? (
            <div className="grid min-w-0 gap-4 xl:grid-cols-2">
              {feePlans.map(
                (plan) => {
                  const initialTotal =
                    toNumber(
                      plan.monthly_fee
                    ) +
                    toNumber(
                      plan.registration_fee
                    ) +
                    toNumber(
                      plan.annual_material_fee
                    );

                  return (
                    <article
                      key={plan.id}
                      className={`min-w-0 rounded-2xl border p-4 sm:p-5 ${
                        plan.is_active
                          ? "border-emerald-200 bg-emerald-50/30"
                          : "border-slate-200 bg-white"
                      }`}
                    >
                      <div className="flex min-w-0 items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-black tracking-[0.14em] text-slate-400">
                            EĞİTİM DÖNEMİ
                          </p>

                          <h3 className="mt-2 break-words text-2xl font-black text-slate-950">
                            {
                              plan.academic_year
                            }
                          </h3>

                          <p className="mt-1 text-sm text-slate-500">
                            {formatDate(
                              plan.valid_from
                            )}{" "}
                            –{" "}
                            {formatDate(
                              plan.valid_until
                            )}
                          </p>
                        </div>

                        <StatusPill
                          tone={
                            plan.is_active
                              ? "success"
                              : "neutral"
                          }
                          shine={
                            plan.is_active
                          }
                          className="shrink-0"
                        >
                          {plan.is_active
                            ? "Aktif Tarife"
                            : "Pasif"}
                        </StatusPill>
                      </div>

                      <div className="mt-4 grid min-w-0 gap-3 sm:grid-cols-2">
                        <div className="rounded-xl bg-blue-50 p-3">
                          <p className="text-[11px] font-black tracking-[0.1em] text-blue-700">
                            AYLIK AİDAT
                          </p>

                          <p className="mt-2 break-words text-lg font-black tabular-nums text-blue-900">
                            {formatEuro(
                              plan.monthly_fee
                            )}
                          </p>
                        </div>

                        <div className="rounded-xl bg-violet-50 p-3">
                          <p className="text-[11px] font-black tracking-[0.1em] text-violet-700">
                            KAYIT ÜCRETİ
                          </p>

                          <p className="mt-2 break-words text-lg font-black tabular-nums text-violet-900">
                            {formatEuro(
                              plan.registration_fee
                            )}
                          </p>
                        </div>

                        <div className="rounded-xl bg-amber-50 p-3">
                          <p className="text-[11px] font-black tracking-[0.1em] text-amber-700">
                            MATERYAL ÜCRETİ
                          </p>

                          <p className="mt-2 break-words text-lg font-black tabular-nums text-amber-900">
                            {formatEuro(
                              plan.annual_material_fee
                            )}
                          </p>
                        </div>

                        <div className="rounded-xl bg-emerald-50 p-3">
                          <p className="text-[11px] font-black tracking-[0.1em] text-emerald-700">
                            İLK TAHSİLAT
                          </p>

                          <p className="mt-2 break-words text-lg font-black tabular-nums text-emerald-900">
                            {formatEuro(
                              initialTotal
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 flex min-w-0 flex-wrap gap-2">
                        <StatusPill tone="info">
                          Her ayın{" "}
                          {
                            plan.collection_day
                          }. günü
                        </StatusPill>

                        {plan.note && (
                          <StatusPill tone="neutral">
                            Açıklama mevcut
                          </StatusPill>
                        )}
                      </div>

                      {plan.note && (
                        <p className="mt-3 break-words rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm leading-6 text-slate-600">
                          {plan.note}
                        </p>
                      )}

                      <details className="group mt-4 min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
                          <div>
                            <p className="font-black text-slate-900">
                              Tarifeyi Düzenle
                            </p>

                            <p className="mt-1 text-xs text-slate-500">
                              Ücret ve dönem bilgilerini güncelle.
                            </p>
                          </div>

                          <span
                            aria-hidden="true"
                            className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-slate-100 text-lg font-black text-slate-600 transition group-open:rotate-45 motion-reduce:transition-none"
                          >
                            +
                          </span>
                        </summary>

                        <form
                          action={
                            updateEducationFeePlan
                          }
                          className="grid min-w-0 gap-4 border-t border-slate-200 p-4 sm:grid-cols-2"
                        >
                          <input
                            type="hidden"
                            name="planId"
                            value={plan.id}
                          />

                          <div className="min-w-0">
                            <label
                              htmlFor={`academicYear-${plan.id}`}
                              className="mb-2 block text-sm font-bold"
                            >
                              Eğitim Dönemi *
                            </label>

                            <input
                              id={`academicYear-${plan.id}`}
                              name="academicYear"
                              required
                              pattern="\d{4}/\d{4}"
                              defaultValue={
                                plan.academic_year
                              }
                              className="min-h-11 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                            />
                          </div>

                          <div className="min-w-0">
                            <label
                              htmlFor={`collectionDay-${plan.id}`}
                              className="mb-2 block text-sm font-bold"
                            >
                              Tahsilat Günü *
                            </label>

                            <input
                              id={`collectionDay-${plan.id}`}
                              name="collectionDay"
                              type="number"
                              min="1"
                              max="28"
                              required
                              defaultValue={
                                plan.collection_day
                              }
                              className="min-h-11 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                            />
                          </div>

                          <div className="min-w-0">
                            <label
                              htmlFor={`monthlyFee-${plan.id}`}
                              className="mb-2 block text-sm font-bold"
                            >
                              Aylık Aidat (€) *
                            </label>

                            <input
                              id={`monthlyFee-${plan.id}`}
                              name="monthlyFee"
                              required
                              inputMode="decimal"
                              defaultValue={formatInputAmount(
                                plan.monthly_fee
                              )}
                              className="min-h-11 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                            />
                          </div>

                          <div className="min-w-0">
                            <label
                              htmlFor={`registrationFee-${plan.id}`}
                              className="mb-2 block text-sm font-bold"
                            >
                              Kayıt Ücreti (€) *
                            </label>

                            <input
                              id={`registrationFee-${plan.id}`}
                              name="registrationFee"
                              required
                              inputMode="decimal"
                              defaultValue={formatInputAmount(
                                plan.registration_fee
                              )}
                              className="min-h-11 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                            />
                          </div>

                          <div className="min-w-0">
                            <label
                              htmlFor={`annualMaterialFee-${plan.id}`}
                              className="mb-2 block text-sm font-bold"
                            >
                              Materyal Ücreti (€) *
                            </label>

                            <input
                              id={`annualMaterialFee-${plan.id}`}
                              name="annualMaterialFee"
                              required
                              inputMode="decimal"
                              defaultValue={formatInputAmount(
                                plan.annual_material_fee
                              )}
                              className="min-h-11 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                            />
                          </div>

                          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800">
                            <input
                              name="isActive"
                              type="checkbox"
                              defaultChecked={
                                plan.is_active
                              }
                              className="h-4 w-4"
                            />

                            Aktif tarife
                          </label>

                          <div className="min-w-0">
                            <label
                              htmlFor={`validFrom-${plan.id}`}
                              className="mb-2 block text-sm font-bold"
                            >
                              Başlangıç *
                            </label>

                            <input
                              id={`validFrom-${plan.id}`}
                              name="validFrom"
                              type="date"
                              required
                              defaultValue={
                                plan.valid_from
                              }
                              className="min-h-11 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                            />
                          </div>

                          <div className="min-w-0">
                            <label
                              htmlFor={`validUntil-${plan.id}`}
                              className="mb-2 block text-sm font-bold"
                            >
                              Bitiş *
                            </label>

                            <input
                              id={`validUntil-${plan.id}`}
                              name="validUntil"
                              type="date"
                              required
                              defaultValue={
                                plan.valid_until
                              }
                              className="min-h-11 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                            />
                          </div>

                          <div className="min-w-0 sm:col-span-2">
                            <label
                              htmlFor={`note-${plan.id}`}
                              className="mb-2 block text-sm font-bold"
                            >
                              Açıklama / Not
                            </label>

                            <textarea
                              id={`note-${plan.id}`}
                              name="note"
                              rows={3}
                              maxLength={1000}
                              defaultValue={
                                plan.note ?? ""
                              }
                              className="w-full resize-y rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                            />
                          </div>

                          <div className="flex justify-end sm:col-span-2">
                            <button
                              type="submit"
                              className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-blue-600 px-5 py-3 font-bold text-white transition hover:bg-blue-700 sm:w-auto"
                            >
                              Değişiklikleri Kaydet
                            </button>
                          </div>
                        </form>
                      </details>

                      <form
                        action={
                          setEducationFeePlanStatus
                        }
                        className="mt-3"
                      >
                        <input
                          type="hidden"
                          name="planId"
                          value={plan.id}
                        />

                        <input
                          type="hidden"
                          name="nextIsActive"
                          value={
                            plan.is_active
                              ? "false"
                              : "true"
                          }
                        />

                        <button
                          type="submit"
                          className={`inline-flex min-h-10 w-full items-center justify-center rounded-xl border px-4 py-2 text-sm font-bold transition ${
                            plan.is_active
                              ? "border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                              : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                          }`}
                        >
                          {plan.is_active
                            ? "Tarifeyi Pasife Al"
                            : "Bu Tarifeyi Aktif Et"}
                        </button>
                      </form>
                    </article>
                  );
                }
              )}
            </div>
          ) : (
            <EmptyState
              title="Henüz ücret tarifesi bulunmuyor"
              description="İlk eğitim dönemi ücret tarifesini yukarıdaki formdan oluştur."
            />
          )}
        </SectionCard>
      </div>
    </main>
  );
}