import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import StatusPill from "@/components/ui/StatusPill";

type Donor = {
  id: string;
  donor_type: "person" | "organization";
  display_name: string;
  contact_person_name: string | null;
  phone: string | null;
  email: string | null;
  city: string | null;
  is_active: boolean;
};

type Payment = {
  id: string;
  receipt_number: string;
  payment_type: string;
  payment_method: string;
  amount: number | string;
  payment_date: string;
  for_month: string | null;
  status: "posted" | "cancelled";
  cancelled_at: string | null;
  cancellation_reason: string | null;
  note: string | null;
};

type DonorDetailPageProps = {
  params: Promise<{
    id: string;
  }>;
};

function toNumber(
  value: number | string | null | undefined
) {
  const numberValue = Number(value ?? 0);

  return Number.isFinite(numberValue)
    ? numberValue
    : 0;
}

function toCents(
  value: number | string | null | undefined
) {
  return Math.round(toNumber(value) * 100);
}

function fromCents(value: number) {
  return value / 100;
}

function formatEuro(
  amount: number | string
) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(fromCents(toCents(amount)));
}

function formatDate(
  value: string | null
) {
  if (!value) {
    return "—";
  }

  const date = new Date(
    `${value.slice(0, 10)}T12:00:00`
  );

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("tr-TR", {
    dateStyle: "medium",
  }).format(date);
}

function donorTypeLabel(
  type: Donor["donor_type"]
) {
  return type === "organization"
    ? "Kurum"
    : "Kişi";
}

function paymentMethodLabel(
  paymentMethod: string
) {
  const labels: Record<string, string> = {
    cash: "Elden",
    manual_bank: "Manuel Banka",
  };

  return (
    labels[paymentMethod] ??
    paymentMethod
  );
}

function getCurrentYearInBerlin() {
  return Number(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Berlin",
      year: "numeric",
    }).format(new Date())
  );
}

export default async function DonorDetailPage({
  params,
}: DonorDetailPageProps) {
  const currentUser = await requireAnyRole(
    "admin",
    "finance"
  );

  const isAdmin = currentUser.role === "admin";

  const { id } = await params;

  const [
    donorResponse,
    paymentsResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("donors")
      .select(
        "id, donor_type, display_name, contact_person_name, phone, email, city, is_active"
      )
      .eq("id", id)
      .is("deleted_at", null)
      .maybeSingle(),

    supabaseAdmin
      .from("payments")
      .select(
        "id, receipt_number, payment_type, payment_method, amount, payment_date, for_month, status, cancelled_at, cancellation_reason, note"
      )
      .eq("donor_id", id)
      .eq("payment_type", "donation")
      .order("payment_date", {
        ascending: false,
      })
      .order("receipt_number", {
        ascending: false,
      }),
  ]);

  if (
    donorResponse.error ||
    !donorResponse.data
  ) {
    notFound();
  }

  if (paymentsResponse.error) {
    console.error(
      "[Bağışçı ödeme geçmişi alınamadı]",
      paymentsResponse.error
    );
  }

  const donor =
    donorResponse.data as Donor;

  const payments =
    (paymentsResponse.data ??
      []) as Payment[];

  const postedPayments =
    payments.filter(
      (payment) =>
        payment.status === "posted"
    );

  const cancelledPayments =
    payments.filter(
      (payment) =>
        payment.status === "cancelled"
    );

  const currentYear =
    getCurrentYearInBerlin();

  const currentYearPayments =
    postedPayments.filter(
      (payment) =>
        payment.payment_date.slice(
          0,
          4
        ) === String(currentYear)
    );

  const totalDonation =
    fromCents(
      postedPayments.reduce(
        (total, payment) =>
          total +
          toCents(payment.amount),
        0
      )
    );

  const currentYearDonation =
    fromCents(
      currentYearPayments.reduce(
        (total, payment) =>
          total +
          toCents(payment.amount),
        0
      )
    );

  const averageDonation =
    postedPayments.length > 0
      ? fromCents(
          Math.round(
            toCents(totalDonation) /
              postedPayments.length
          )
        )
      : 0;

  const lastPayment =
    postedPayments[0] ?? null;

  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
      <div className="mx-auto max-w-7xl">
        <PageHeader
          eyebrow="BAĞIŞÇI DETAYI"
          title={
            <div className="flex flex-wrap items-center gap-3">
              <span className="min-w-0 break-words">
                {donor.display_name}
              </span>

              <StatusPill
                tone={
                  donor.is_active
                    ? "success"
                    : "neutral"
                }
              >
                {donor.is_active
                  ? "Aktif"
                  : "Pasif"}
              </StatusPill>
            </div>
          }
          description={
            <>
              Bağışçı iletişim bilgileri,
              bağış performansı ve makbuz
              geçmişi tek ekranda yönetilir.
              <span className="mt-1 block font-semibold text-slate-700">
                Bağışçı türü:{" "}
                {donorTypeLabel(
                  donor.donor_type
                )}
              </span>
            </>
          }
          actions={
            <>
              <Link
                href="/bagiscilar"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-center text-sm font-bold text-slate-700 transition hover:bg-slate-50"
              >
                Bağışçılara Dön
              </Link>

              {donor.is_active && (
                <Link
                  href="/odemeler/yeni"
                  className="inline-flex min-h-11 items-center justify-center rounded-xl bg-emerald-600 px-5 py-3 text-center text-sm font-bold text-white transition hover:bg-emerald-700"
                >
                  + Bağış Kaydet
                </Link>
              )}

            </>
          }
        />

        {paymentsResponse.error && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-950"
          >
            <p className="font-black">
              Bağış geçmişi tam olarak
              görüntülenemedi.
            </p>

            <p className="mt-2 text-sm leading-6">
              Bağışçı bilgileri açıldı ancak
              ödeme sorgusunda hata oluştu.
              Terminal mesajını kontrol et.
            </p>
          </div>
        )}

        {!donor.is_active && (
          <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-950">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="font-black">
                  Bu bağışçı pasif durumda.
                </p>

                <p className="mt-2 text-sm leading-6">
                  Yeni bağış kaydı
                  oluşturulmadan önce bağışçı
                  durumu kontrol edilmelidir.
                  Mevcut bağış ve makbuz
                  geçmişi korunur.
                </p>
              </div>

              <StatusPill tone="warning">
                Pasif Bağışçı
              </StatusPill>
            </div>
          </div>
        )}

        <section className="mb-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="BAĞIŞÇI TÜRÜ"
            value={donorTypeLabel(
              donor.donor_type
            )}
            description={
              donor.donor_type ===
              "organization"
                ? "Kurum veya kuruluş bağışçısı"
                : "Bireysel bağışçı"
            }
            tone="violet"
          />

          <StatCard
            title="TOPLAM BAĞIŞ"
            value={formatEuro(
              totalDonation
            )}
            description={`${postedPayments.length} geçerli bağış kaydı`}
            tone="emerald"
          />

          <StatCard
            title={`${currentYear} BAĞIŞI`}
            value={formatEuro(
              currentYearDonation
            )}
            description={`${currentYearPayments.length} geçerli kayıt`}
            tone="blue"
          />

          <StatCard
            title="SON BAĞIŞ"
            value={
              lastPayment
                ? formatDate(
                    lastPayment.payment_date
                  )
                : "—"
            }
            description={
              lastPayment
                ? `${formatEuro(
                    lastPayment.amount
                  )} · ${lastPayment.receipt_number}`
                : "Henüz geçerli bağış bulunmuyor"
            }
            tone="slate"
          />
        </section>

        <section className="mb-8 grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
          <SectionCard
            eyebrow="BAĞIŞÇI BİLGİLERİ"
            title="İletişim ve profil bilgileri"
            description="Bağışçının temel iletişim ve irtibat bilgileri."
          >
            <dl className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:col-span-2">
                <dt className="text-xs font-black tracking-wider text-slate-500">
                  BAĞIŞÇI / KURUM ADI
                </dt>

                <dd className="mt-2 break-words text-lg font-black text-slate-950">
                  {donor.display_name}
                </dd>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <dt className="text-xs font-black tracking-wider text-slate-500">
                  BAĞIŞÇI TÜRÜ
                </dt>

                <dd className="mt-2 font-bold text-slate-900">
                  {donorTypeLabel(
                    donor.donor_type
                  )}
                </dd>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <dt className="text-xs font-black tracking-wider text-slate-500">
                  İRTİBAT KİŞİSİ
                </dt>

                <dd className="mt-2 break-words font-bold text-slate-900">
                  {donor.contact_person_name ??
                    "—"}
                </dd>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <dt className="text-xs font-black tracking-wider text-slate-500">
                  TELEFON
                </dt>

                <dd className="mt-2 break-words font-bold text-slate-900">
                  {donor.phone ? (
                    <a
                      href={`tel:${donor.phone}`}
                      className="text-blue-700 hover:underline"
                    >
                      {donor.phone}
                    </a>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <dt className="text-xs font-black tracking-wider text-slate-500">
                  E-POSTA
                </dt>

                <dd className="mt-2 break-all font-bold text-slate-900">
                  {donor.email ? (
                    <a
                      href={`mailto:${donor.email}`}
                      className="text-blue-700 hover:underline"
                    >
                      {donor.email}
                    </a>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:col-span-2">
                <dt className="text-xs font-black tracking-wider text-slate-500">
                  ŞEHİR
                </dt>

                <dd className="mt-2 break-words font-bold text-slate-900">
                  {donor.city ?? "—"}
                </dd>
              </div>
            </dl>
          </SectionCard>

          <SectionCard
            eyebrow="BAĞIŞ ÖZETİ"
            title="Bağış performansı"
            description="İptal edilmiş kayıtlar finansal toplamlara dahil edilmez."
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 p-5">
                <p className="text-xs font-black tracking-wider text-slate-500">
                  ORTALAMA BAĞIŞ
                </p>

                <p className="mt-3 text-2xl font-black text-violet-800">
                  {formatEuro(
                    averageDonation
                  )}
                </p>

                <p className="mt-2 text-sm text-slate-500">
                  Geçerli bağış kayıtlarının
                  ortalaması
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 p-5">
                <p className="text-xs font-black tracking-wider text-slate-500">
                  TÜM KAYITLAR
                </p>

                <p className="mt-3 text-2xl font-black text-blue-800">
                  {payments.length}
                </p>

                <p className="mt-2 text-sm text-slate-500">
                  {postedPayments.length} geçerli
                  {cancelledPayments.length >
                    0 &&
                    ` · ${cancelledPayments.length} iptal`}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 p-5 sm:col-span-2">
                <p className="text-xs font-black tracking-wider text-slate-500">
                  SON GEÇERLİ BAĞIŞ
                </p>

                {lastPayment ? (
                  <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <p className="text-2xl font-black text-emerald-800">
                        {formatEuro(
                          lastPayment.amount
                        )}
                      </p>

                      <p className="mt-2 text-sm text-slate-500">
                        {formatDate(
                          lastPayment.payment_date
                        )}{" "}
                        ·{" "}
                        {paymentMethodLabel(
                          lastPayment.payment_method
                        )}
                      </p>
                    </div>

                    <Link
                      href={`/odemeler/${lastPayment.id}`}
                      className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-bold text-blue-700 transition hover:bg-blue-100 sm:w-auto"
                    >
                      Makbuzu Aç
                    </Link>
                  </div>
                ) : (
                  <p className="mt-3 text-sm leading-6 text-slate-500">
                    Bu bağışçıya ait geçerli
                    bağış kaydı bulunmuyor.
                  </p>
                )}
              </div>
            </div>

            <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-950">
              <p className="font-black">
                Bağış toplamı güvenli
                hesaplanıyor
              </p>

              <p className="mt-2 text-sm leading-6">
                Yalnızca bağışçıya bağlı,
                ödeme türü “Bağış” olan ve
                iptal edilmemiş kayıtlar
                toplam bağış tutarına dahil
                edilir.
              </p>
            </div>
          </SectionCard>
        </section>

        <SectionCard
          eyebrow="BAĞIŞ GEÇMİŞİ"
          title="Bağış ve makbuz kayıtları"
          description="Bu bağışçıya bağlı geçerli ve iptal edilmiş bağış kayıtları."
          actions={
            <div className="rounded-2xl bg-emerald-50 px-4 py-3 text-center">
              <p className="text-xs font-black tracking-widest text-emerald-700">
                TOPLAM
              </p>

              <p className="mt-1 text-2xl font-black text-emerald-900">
                {formatEuro(
                  totalDonation
                )}
              </p>
            </div>
          }
        >
          {payments.length > 0 ? (
            <div className="grid gap-4">
              {payments.map(
                (payment) => (
                  <article
                    key={payment.id}
                    className={`rounded-2xl border p-5 ${
                      payment.status ===
                      "cancelled"
                        ? "border-red-200 bg-red-50/50"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-3">
                          <Link
                            href={`/odemeler/${payment.id}`}
                            className="break-all font-mono text-sm font-black text-blue-700 hover:underline"
                          >
                            {payment.receipt_number}
                          </Link>

                          <StatusPill
                            tone={
                              payment.status ===
                              "posted"
                                ? "success"
                                : "danger"
                            }
                          >
                            {payment.status ===
                            "posted"
                              ? "Kaydedildi"
                              : "İptal edildi"}
                          </StatusPill>
                        </div>

                        {payment.note && (
                          <p className="mt-2 max-w-2xl whitespace-pre-wrap text-sm leading-6 text-slate-500">
                            {payment.note}
                          </p>
                        )}
                      </div>

                      <p
                        className={`shrink-0 text-2xl font-black ${
                          payment.status ===
                          "posted"
                            ? "text-emerald-700"
                            : "text-red-700 line-through"
                        }`}
                      >
                        {formatEuro(
                          payment.amount
                        )}
                      </p>
                    </div>

                    <dl className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      <div className="rounded-xl bg-slate-50 p-3">
                        <dt className="text-xs font-black tracking-wider text-slate-500">
                          BAĞIŞ TARİHİ
                        </dt>

                        <dd className="mt-2 font-bold text-slate-900">
                          {formatDate(
                            payment.payment_date
                          )}
                        </dd>
                      </div>

                      <div className="rounded-xl bg-slate-50 p-3">
                        <dt className="text-xs font-black tracking-wider text-slate-500">
                          ÖDEME YÖNTEMİ
                        </dt>

                        <dd className="mt-2 font-bold text-slate-900">
                          {paymentMethodLabel(
                            payment.payment_method
                          )}
                        </dd>
                      </div>

                      <div className="rounded-xl bg-slate-50 p-3">
                        <dt className="text-xs font-black tracking-wider text-slate-500">
                          DURUM
                        </dt>

                        <dd className="mt-2 font-bold text-slate-900">
                          {payment.status ===
                          "posted"
                            ? "Geçerli bağış"
                            : "İptal edilmiş bağış"}
                        </dd>
                      </div>
                    </dl>

                    {payment.status ===
                      "cancelled" && (
                      <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-red-900">
                        <p className="text-xs font-black tracking-wider">
                          İPTAL BİLGİSİ
                        </p>

                        <p className="mt-2 text-sm leading-6">
                          {payment.cancellation_reason ??
                            "İptal sebebi belirtilmemiş."}
                        </p>

                        {payment.cancelled_at && (
                          <p className="mt-2 text-xs text-red-700">
                            İptal tarihi:{" "}
                            {formatDate(
                              payment.cancelled_at
                            )}
                          </p>
                        )}
                      </div>
                    )}

                    <div className="mt-5 flex justify-end border-t border-slate-200 pt-4">
                      <Link
                        href={`/odemeler/${payment.id}`}
                        className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-bold text-blue-700 transition hover:bg-blue-100 sm:w-auto"
                      >
                        Makbuzu Aç
                      </Link>
                    </div>
                  </article>
                )
              )}
            </div>
          ) : (
            <EmptyState
              title="Henüz bağış kaydı bulunmuyor"
              description="Bu bağışçıya ait ilk bağış kaydı oluşturulduğunda burada görüntülenecektir."
              action={
                donor.is_active ? (
                  <Link
                    href="/odemeler/yeni"
                    className="inline-flex min-h-11 items-center justify-center rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-emerald-700"
                  >
                    İlk Bağışı Kaydet
                  </Link>
                ) : undefined
              }
            />
          )}
        </SectionCard>

        {isAdmin && (
          <SectionCard
            className="mt-8 border-red-200 bg-red-50/40"
            eyebrow="KRİTİK İŞLEMLER"
            title="Bağışçı kaydı üzerinde dikkat gerektiren işlemler"
            description="Kalıcı silme öncesinde bağlı bağış ve makbuz geçmişi kontrol edilir."
            actions={
              <Link
                href={`/bagiscilar/${donor.id}/sil`}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-red-200 bg-white px-5 py-3 text-center text-sm font-bold text-red-700 transition hover:bg-red-100"
              >
                Silme Kontrolüne Git
              </Link>
            }
          >
            <p className="text-sm leading-6 text-red-800">
              Bu alan yalnızca yönetici hesabında görünür. Bağışçı kaydı
              silinmeden önce geçmiş bağışlar, makbuzlar ve kişisel veri etkileri
              ayrı onay ekranında gösterilir.
            </p>
          </SectionCard>
        )}
      </div>
    </main>
  );
}