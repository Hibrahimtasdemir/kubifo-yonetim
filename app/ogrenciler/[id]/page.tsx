import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { restoreStudent } from "./pasife-al/actions";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import StatusPill from "@/components/ui/StatusPill";
import ToastNotification from "@/components/ui/ToastNotification";

type Student = {
  id: string;
  first_name: string;
  last_name: string;
  birth_date: string | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
  inactive_at: string | null;
  inactive_reason: string | null;
};

type Enrollment = {
  monthly_fee: number | string;
  start_date: string;
  end_date: string | null;
  is_active: boolean;
  courses: {
    name: string;
  } | null;
};

type GuardianLink = {
  relationship: string;
  is_primary: boolean;
  guardians: {
    first_name: string;
    last_name: string;
    phone: string;
    email: string | null;
  } | null;
};

type PaymentStatus = "posted" | "cancelled";

type Payment = {
  id: string;
  payment_type: string;
  payment_method: string;
  amount: number | string;
  payment_date: string;
  for_month: string | null;
  note: string | null;
  receipt_number: string;
  status: PaymentStatus;
  cancelled_at: string | null;
  cancellation_reason: string | null;
};

type StudentDetailPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    success?: string;
  }>;
};

type DetailCardTone =
  | "slate"
  | "brand"
  | "blue"
  | "emerald"
  | "red"
  | "amber"
  | "violet";

function toNumber(
  value: number | string | null | undefined
) {
  const numberValue = Number(value ?? 0);

  return Number.isFinite(numberValue)
    ? numberValue
    : 0;
}

function formatEuro(
  amount: number | string
) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(toNumber(amount));
}

function formatDate(
  dateValue: string | null
) {
  if (!dateValue) {
    return "Belirtilmemiş";
  }

  const datePart = dateValue.slice(0, 10);

  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(
    new Date(`${datePart}T12:00:00`)
  );
}

function formatMonth(
  dateValue: string | null
) {
  if (!dateValue) {
    return "—";
  }

  const [year, month] =
    dateValue.split("-");

  return new Intl.DateTimeFormat("tr-TR", {
    month: "long",
    year: "numeric",
  }).format(
    new Date(
      Number(year),
      Number(month) - 1,
      1
    )
  );
}

function getCurrentMonthStartInBerlin() {
  const parts = new Intl.DateTimeFormat(
    "en-CA",
    {
      timeZone: "Europe/Berlin",
      year: "numeric",
      month: "2-digit",
    }
  ).formatToParts(new Date());

  const year = parts.find(
    (part) => part.type === "year"
  )?.value;

  const month = parts.find(
    (part) => part.type === "month"
  )?.value;

  return `${year}-${month}-01`;
}

function paymentTypeLabel(
  paymentType: string
) {
  const labels: Record<string, string> = {
    course_fee: "Eğitim Aidatı",
    membership_fee: "Üyelik Aidatı",
    donation: "Spende / Bağış",
    other: "Diğer Gelir",
  };

  return labels[paymentType] ?? paymentType;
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

function paymentTypeTone(
  paymentType: string
) {
  const tones = {
    course_fee: "info",
    membership_fee: "violet",
    donation: "success",
    other: "neutral",
  } as const;

  return (
    tones[
      paymentType as keyof typeof tones
    ] ?? "neutral"
  );
}

function paymentMethodTone(
  paymentMethod: string
) {
  return paymentMethod === "cash"
    ? ("warning" as const)
    : ("info" as const);
}

function paymentStatusLabel(
  status: PaymentStatus
) {
  return status === "posted"
    ? "Geçerli"
    : "İptal edildi";
}

function paymentStatusTone(
  status: PaymentStatus
) {
  return status === "posted"
    ? ("success" as const)
    : ("danger" as const);
}

function relationshipLabel(
  relationship: string
) {
  const labels: Record<string, string> = {
    mother: "Anne",
    father: "Baba",
    parent: "Veli",
    guardian: "Yasal Vasi",
    other: "Diğer",
  };

  return (
    labels[relationship] ??
    relationship
  );
}

function getStudentSuccessMessage(
  success?: string
) {
  const messages: Record<
    string,
    {
      title: string;
      description?: string;
    }
  > = {
    "student-created": {
      title:
        "Öğrenci kaydı başarıyla oluşturuldu.",
      description:
        "Öğrenci, veli, eğitim ve sınıf bilgileri başarıyla kaydedildi.",
    },
    "student-updated": {
      title:
        "Öğrenci bilgileri başarıyla güncellendi.",
      description:
        "Öğrenci, veli, sınıf ve aidat bilgileri güncel profile yansıtıldı.",
    },
    "class-course-updated": {
      title:
        "Sınıf ve eğitim kaydı güncellendi.",
      description:
        "Aktif sınıf, program ve aidat bilgileri öğrenci profiline yansıtıldı.",
    },
    "student-deactivated": {
      title:
        "Öğrenci pasife alındı.",
      description:
        "Geçmiş kayıtları korunarak aktif öğrenci listesinden çıkarıldı.",
    },
    "student-archived": {
      title:
        "Öğrenci arşive alındı.",
      description:
        "Öğrencinin geçmiş kayıtları korunmaya devam ediyor.",
    },
    "student-restored": {
      title:
        "Öğrenci yeniden aktifleştirildi.",
      description:
        "Öğrenci yeniden aktif kayıt listesine alındı.",
    },
    "payment-created": {
      title:
        "Ödeme başarıyla kaydedildi.",
      description:
        "Ödeme öğrenci hesabına işlendi ve makbuz oluşturuldu.",
    },
    "payment-cancelled": {
      title:
        "Ödeme başarıyla iptal edildi.",
      description:
        "Kayıt silinmeden iptal edildi ve finans toplamlarından çıkarıldı.",
    },
  };

  return success
    ? messages[success] ?? null
    : null;
}

export default async function StudentDetailPage({
  params,
  searchParams,
}: StudentDetailPageProps) {
  const currentUser =
    await requireAnyRole(
      "admin",
      "finance"
    );

  const isAdmin =
    currentUser.role === "admin";

  const { id } = await params;
  const { success } = await searchParams;

  const successMessage =
    getStudentSuccessMessage(success);

  const [
    studentResponse,
    enrollmentResponse,
    guardianResponse,
    paymentsResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select(
        "id, first_name, last_name, birth_date, notes, is_active, inactive_at, inactive_reason, created_at"
      )
      .eq("id", id)
      .maybeSingle(),

    supabaseAdmin
      .from("enrollments")
      .select(
        "monthly_fee, start_date, end_date, is_active, courses(name)"
      )
      .eq("student_id", id)
      .eq("is_active", true)
      .order("start_date", {
        ascending: false,
      })
      .limit(1)
      .maybeSingle(),

    supabaseAdmin
      .from("student_guardians")
      .select(
        "relationship, is_primary, guardians(first_name, last_name, phone, email)"
      )
      .eq("student_id", id)
      .eq("is_primary", true)
      .maybeSingle(),

    supabaseAdmin
      .from("payments")
      .select(
        "id, payment_type, payment_method, amount, payment_date, for_month, note, receipt_number, status, cancelled_at, cancellation_reason"
      )
      .eq("student_id", id)
      .order("payment_date", {
        ascending: false,
      })
      .order("created_at", {
        ascending: false,
      }),
  ]);

  if (studentResponse.error) {
    console.error(
      "[Öğrenci detayı alınamadı]",
      studentResponse.error
    );
  }

  if (
    studentResponse.error ||
    !studentResponse.data
  ) {
    notFound();
  }

  if (enrollmentResponse.error) {
    console.error(
      "[Öğrenci aktif eğitim kaydı alınamadı]",
      enrollmentResponse.error
    );
  }

  if (guardianResponse.error) {
    console.error(
      "[Öğrenci veli bilgisi alınamadı]",
      guardianResponse.error
    );
  }

  if (paymentsResponse.error) {
    console.error(
      "[Öğrenci ödemeleri alınamadı]",
      paymentsResponse.error
    );
  }

  const relatedDataError =
    enrollmentResponse.error ||
    guardianResponse.error ||
    paymentsResponse.error;

  const student =
    studentResponse.data as Student;

  const enrollment =
    enrollmentResponse.data as unknown as
      | Enrollment
      | null;

  const guardianLink =
    guardianResponse.data as unknown as
      | GuardianLink
      | null;

  const guardian =
    guardianLink?.guardians;

  const payments =
    (paymentsResponse.data ??
      []) as Payment[];

  const currentMonth =
    getCurrentMonthStartInBerlin();

  const monthlyFee = enrollment
    ? toNumber(enrollment.monthly_fee)
    : 0;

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

  const paidAmountForCurrentMonth =
    postedPayments
      .filter(
        (payment) =>
          payment.payment_type ===
            "course_fee" &&
          payment.for_month === currentMonth
      )
      .reduce(
        (total, payment) =>
          total +
          toNumber(payment.amount),
        0
      );

  const totalPaidAmount =
    postedPayments.reduce(
      (total, payment) =>
        total + toNumber(payment.amount),
      0
    );

  const outstandingAmount = Math.max(
    monthlyFee -
      paidAmountForCurrentMonth,
    0
  );

  const feeStatus = !enrollment
    ? "Eğitim kaydı yok"
    : paidAmountForCurrentMonth >=
        monthlyFee
      ? "Ödendi"
      : paidAmountForCurrentMonth > 0
        ? "Kısmi ödeme"
        : "Açık";

  const feeStatusTone =
    feeStatus === "Ödendi"
      ? ("success" as const)
      : feeStatus === "Kısmi ödeme"
        ? ("warning" as const)
        : feeStatus === "Açık"
          ? ("danger" as const)
          : ("neutral" as const);

  const studentFullName =
    `${student.first_name} ${student.last_name}`.trim();

  const canCreatePayment =
    student.is_active;

  const currentMonthAidatCards: {
    title: string;
    value: string;
    description: string;
    tone: DetailCardTone;
  }[] = [
    {
      title: "AYLIK AİDAT",
      value: enrollment
        ? formatEuro(monthlyFee)
        : "—",
      description: enrollment
        ? "Aktif eğitim kaydındaki aylık aidat"
        : "Aktif eğitim kaydı yok",
      tone: "brand",
    },
    {
      title: "BU AY ÖDENEN",
      value: formatEuro(
        paidAmountForCurrentMonth
      ),
      description: `${formatMonth(
        currentMonth
      )} dönemindeki geçerli ödemeler`,
      tone: "emerald",
    },
    {
      title: "AÇIK TUTAR",
      value: enrollment
        ? formatEuro(outstandingAmount)
        : "—",
      description: enrollment
        ? "Bu ay için kalan aidat tutarı"
        : "Aidat hesaplanamadı",
      tone:
        outstandingAmount > 0
          ? "red"
          : "emerald",
    },
  ];

  const studentInfoCards: {
    title: string;
    value: string;
    description: string;
    tone: DetailCardTone;
  }[] = [
    {
      title: "ÖĞRENCİ DURUMU",
      value: student.is_active
        ? "Aktif"
        : "Pasif",
      description: student.is_active
        ? "Aktif öğrenci listesinde"
        : "Geçmiş kayıtları korunuyor",
      tone: student.is_active
        ? "emerald"
        : "slate",
    },
    {
      title: "EĞİTİM DURUMU",
      value: enrollment
        ? "Aktif kayıt var"
        : "Kayıt yok",
      description:
        enrollment?.courses?.name ??
        "Aktif eğitim kaydı bulunamadı",
      tone: enrollment
        ? "blue"
        : "amber",
    },
    {
      title: "GEÇERLİ TAHSİLAT",
      value: formatEuro(
        totalPaidAmount
      ),
      description: `${postedPayments.length} geçerli, ${cancelledPayments.length} iptal ödeme`,
      tone: "violet",
    },
  ];

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
      <div className="mx-auto max-w-[1400px]">
        <PageHeader
          eyebrow="ÖĞRENCİ PROFİLİ"
          title={studentFullName}
          description="Öğrenci, veli, eğitim, aidat ve ödeme geçmişini tek profilden yönet."
          actions={
            <div className="flex flex-wrap justify-end gap-2">
              <Link
                href={`/ogrenciler/${student.id}/kayit-formu`}
                className="inline-flex h-11 items-center justify-center rounded-xl border border-violet-200 bg-violet-50 px-4 text-sm font-bold text-violet-700 transition hover:bg-violet-100"
              >
                Kayıt Formu
              </Link>

              {canCreatePayment && (
                <Link
                  href={`/ogrenciler/${student.id}/odemeler/yeni`}
                  className="inline-flex h-11 items-center justify-center rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white transition hover:bg-emerald-700"
                >
                  + Ödeme Kaydet
                </Link>
              )}

              {isAdmin && (
                <Link
                  href={`/ogrenciler/${student.id}/duzenle`}
                  className="inline-flex h-11 items-center justify-center rounded-xl bg-blue-600 px-4 text-sm font-bold text-white transition hover:bg-blue-700"
                >
                  Düzenle
                </Link>
              )}

              {isAdmin && (
                <details className="relative">
                  <summary className="inline-flex h-11 cursor-pointer list-none items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 transition hover:bg-slate-50">
                    Diğer İşlemler
                  </summary>

                  <div className="absolute right-0 z-20 mt-2 w-64 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
                    {student.is_active && (
                      <>
                        <Link
                          href={`/ogrenciler/${student.id}/sinif-kurs`}
                          className="block rounded-xl px-4 py-3 text-sm font-bold text-sky-700 transition hover:bg-sky-50"
                        >
                          Sınıf / Eğitim Yönet
                        </Link>

                        <Link
                          href={`/ogrenciler/${student.id}/pasife-al`}
                          className="mt-1 block rounded-xl px-4 py-3 text-sm font-bold text-amber-700 transition hover:bg-amber-50"
                        >
                          Pasife Al
                        </Link>
                      </>
                    )}

                    {!student.is_active && (
                      <form
                        action={restoreStudent}
                      >
                        <input
                          type="hidden"
                          name="studentId"
                          value={student.id}
                        />

                        <button
                          type="submit"
                          className="w-full rounded-xl px-4 py-3 text-left text-sm font-bold text-emerald-700 transition hover:bg-emerald-50"
                        >
                          Yeniden Aktifleştir
                        </button>
                      </form>
                    )}

                    <Link
                      href={`/ogrenciler/${student.id}/sil`}
                      className="mt-1 block rounded-xl px-4 py-3 text-sm font-bold text-red-700 transition hover:bg-red-50"
                    >
                      Sil / Kontrol Et
                    </Link>
                  </div>
                </details>
              )}
            </div>
          }
        />

        {successMessage && (
          <ToastNotification
            key={success}
            type="success"
            title={successMessage.title}
            description={
              successMessage.description
            }
          />
        )}

        {relatedDataError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900"
          >
            <p className="font-bold">
              Bazı profil bilgileri
              görüntülenemedi.
            </p>
            <p className="mt-1 text-sm">
              Eğitim, veli veya ödeme
              bilgilerinden biri alınırken hata
              oluştu. Terminal mesajını kontrol
              et.
            </p>
          </div>
        )}

        <section className="mb-8 grid gap-5 md:grid-cols-3">
          {studentInfoCards.map(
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

        {!student.is_active && (
          <section className="mb-8 rounded-3xl border border-amber-200 bg-amber-50 p-6 text-amber-950 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-sm font-black tracking-widest text-amber-700">
                  PASİF ÖĞRENCİ
                </p>

                <p className="mt-2 text-xl font-black">
                  Bu öğrenci aktif kayıt
                  listesinden çıkarılmıştır.
                </p>

                <p className="mt-2 text-sm leading-6 text-amber-800">
                  Geçmiş eğitim, aidat ve ödeme
                  kayıtları korunmaya devam eder.
                </p>
              </div>

              <StatusPill tone="warning">
                Arşivlenmiş profil
              </StatusPill>
            </div>

            <div className="mt-5 grid gap-3 md:grid-cols-2">
              <div className="rounded-2xl bg-white/70 p-4">
                <p className="text-sm text-amber-700">
                  Ayrılma tarihi
                </p>
                <p className="mt-1 font-bold">
                  {formatDate(
                    student.inactive_at
                  )}
                </p>
              </div>

              <div className="rounded-2xl bg-white/70 p-4">
                <p className="text-sm text-amber-700">
                  Neden
                </p>
                <p className="mt-1 font-bold">
                  {student.inactive_reason ||
                    "Belirtilmemiş"}
                </p>
              </div>
            </div>
          </section>
        )}

        <SectionCard
          className="mb-8"
          eyebrow="BU AYKİ AİDAT DURUMU"
          title={`${formatMonth(
            currentMonth
          )} Aidatı`}
          description="Öğrencinin güncel eğitim aidatı ve bu ay için kaydedilmiş geçerli ödeme durumu."
          actions={
            <StatusPill
              tone={feeStatusTone}
              className="px-4 py-2 text-sm"
            >
              {feeStatus}
            </StatusPill>
          }
        >
          {enrollment ? (
            <div className="grid gap-5 sm:grid-cols-3">
              {currentMonthAidatCards.map(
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
            </div>
          ) : (
            <EmptyState
              title="Aktif eğitim kaydı yok"
              description="Bu öğrenci için aktif eğitim kaydı olmadığı için aidat durumu hesaplanamıyor."
              action={
                isAdmin ? (
                  <Link
                    href={`/ogrenciler/${student.id}/sinif-kurs`}
                    className="inline-flex rounded-xl bg-blue-600 px-5 py-3 font-bold text-white transition hover:bg-blue-700"
                  >
                    Eğitim Kaydı Oluştur
                  </Link>
                ) : null
              }
            />
          )}
        </SectionCard>

        <div className="grid gap-6 lg:grid-cols-2">
          <SectionCard
            eyebrow="ÖĞRENCİ BİLGİLERİ"
            title="Temel Bilgiler"
          >
            <dl className="divide-y divide-slate-100">
              <div className="pb-4">
                <dt className="text-sm text-slate-500">
                  Ad Soyad
                </dt>
                <dd className="mt-1 font-bold text-slate-900">
                  {studentFullName}
                </dd>
              </div>

              <div className="py-4">
                <dt className="text-sm text-slate-500">
                  Doğum Tarihi
                </dt>
                <dd className="mt-1 font-bold text-slate-900">
                  {formatDate(
                    student.birth_date
                  )}
                </dd>
              </div>

              <div className="pt-4">
                <dt className="text-sm text-slate-500">
                  Kayıt Tarihi
                </dt>
                <dd className="mt-1 font-bold text-slate-900">
                  {formatDate(
                    student.created_at
                  )}
                </dd>
              </div>
            </dl>
          </SectionCard>

          <SectionCard
            eyebrow="VELİ BİLGİLERİ"
            title="Birincil Veli"
          >
            {guardian ? (
              <dl className="divide-y divide-slate-100">
                <div className="pb-4">
                  <dt className="text-sm text-slate-500">
                    Veli Adı Soyadı
                  </dt>
                  <dd className="mt-1 font-bold text-slate-900">
                    {guardian.first_name}{" "}
                    {guardian.last_name}
                  </dd>
                  <div className="mt-2">
                    <StatusPill tone="neutral">
                      {relationshipLabel(
                        guardianLink.relationship
                      )}
                    </StatusPill>
                  </div>
                </div>

                <div className="py-4">
                  <dt className="text-sm text-slate-500">
                    Telefon
                  </dt>
                  <dd className="mt-1">
                    <a
                      href={`tel:${guardian.phone}`}
                      className="font-bold text-blue-700 hover:underline"
                    >
                      {guardian.phone}
                    </a>
                  </dd>
                </div>

                <div className="pt-4">
                  <dt className="text-sm text-slate-500">
                    E-posta
                  </dt>
                  <dd className="mt-1">
                    {guardian.email ? (
                      <a
                        href={`mailto:${guardian.email}`}
                        className="break-all font-bold text-blue-700 hover:underline"
                      >
                        {guardian.email}
                      </a>
                    ) : (
                      <span className="font-bold text-slate-700">
                        Belirtilmemiş
                      </span>
                    )}
                  </dd>
                </div>
              </dl>
            ) : (
              <EmptyState
                title="Veli bilgisi bulunamadı"
                description="Bu öğrenci için birincil veli bilgisi kaydedilmemiş."
                action={
                  isAdmin ? (
                    <Link
                      href={`/ogrenciler/${student.id}/duzenle`}
                      className="inline-flex rounded-xl bg-blue-600 px-5 py-3 font-bold text-white transition hover:bg-blue-700"
                    >
                      Veli Bilgisi Ekle
                    </Link>
                  ) : null
                }
              />
            )}
          </SectionCard>

          <SectionCard
            eyebrow="EĞİTİM VE AİDAT"
            title="Aktif Eğitim Bilgisi"
          >
            {enrollment ? (
              <dl className="divide-y divide-slate-100">
                <div className="pb-4">
                  <dt className="text-sm text-slate-500">
                    Program
                  </dt>
                  <dd className="mt-1 font-bold text-slate-900">
                    {enrollment.courses?.name ??
                      "Program bilgisi yok"}
                  </dd>
                </div>

                <div className="py-4">
                  <dt className="text-sm text-slate-500">
                    Aylık Eğitim Aidatı
                  </dt>
                  <dd className="mt-1 font-bold text-slate-900">
                    {formatEuro(
                      enrollment.monthly_fee
                    )}
                  </dd>
                </div>

                <div className="pt-4">
                  <dt className="text-sm text-slate-500">
                    Başlangıç Tarihi
                  </dt>
                  <dd className="mt-1 font-bold text-slate-900">
                    {formatDate(
                      enrollment.start_date
                    )}
                  </dd>
                </div>
              </dl>
            ) : (
              <EmptyState
                title="Aktif eğitim kaydı yok"
                description="Bu öğrenci için aktif sınıf ve eğitim kaydı bulunamadı."
                action={
                  isAdmin ? (
                    <Link
                      href={`/ogrenciler/${student.id}/sinif-kurs`}
                      className="inline-flex rounded-xl bg-blue-600 px-5 py-3 font-bold text-white transition hover:bg-blue-700"
                    >
                      Sınıf / Eğitim Yönet
                    </Link>
                  ) : null
                }
              />
            )}
          </SectionCard>

          <SectionCard
            eyebrow="NOTLAR"
            title="Ek Bilgiler"
          >
            {student.notes ? (
              <p className="whitespace-pre-wrap leading-7 text-slate-700">
                {student.notes}
              </p>
            ) : (
              <EmptyState
                title="Ek not bulunmuyor"
                description="Bu öğrenci profiline henüz ek bir not kaydedilmemiş."
              />
            )}
          </SectionCard>
        </div>

        <SectionCard
          className="mt-8"
          eyebrow="ÖDEME GEÇMİŞİ"
          title="Kayıtlı Ödemeler"
          description="Öğrenciye ait geçerli ve iptal edilmiş tüm ödeme hareketleri."
          actions={
            canCreatePayment ? (
              <Link
                href={`/ogrenciler/${student.id}/odemeler/yeni`}
                className="inline-flex h-11 items-center justify-center rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white transition hover:bg-emerald-700"
              >
                + Yeni Ödeme
              </Link>
            ) : (
              <StatusPill tone="neutral">
                Pasif öğrenciye ödeme eklenemez
              </StatusPill>
            )
          }
        >
          {payments.length > 0 ? (
            <>
              <div className="grid gap-4 lg:hidden">
                {payments.map(
                  (payment) => (
                    <article
                      key={payment.id}
                      className="rounded-2xl border border-slate-200 bg-white p-5"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <Link
                            href={`/odemeler/${payment.id}`}
                            className="break-all font-mono text-sm font-bold text-blue-700 hover:underline"
                          >
                            {
                              payment.receipt_number
                            }
                          </Link>

                          <p
                            className={`mt-3 text-2xl font-black ${
                              payment.status ===
                              "posted"
                                ? "text-emerald-700"
                                : "text-slate-500 line-through"
                            }`}
                          >
                            {formatEuro(
                              payment.amount
                            )}
                          </p>
                        </div>

                        <StatusPill
                          tone={paymentStatusTone(
                            payment.status
                          )}
                        >
                          {paymentStatusLabel(
                            payment.status
                          )}
                        </StatusPill>
                      </div>

                      <div className="mt-4 flex flex-wrap gap-2">
                        <StatusPill
                          tone={paymentTypeTone(
                            payment.payment_type
                          )}
                        >
                          {paymentTypeLabel(
                            payment.payment_type
                          )}
                        </StatusPill>

                        <StatusPill
                          tone={paymentMethodTone(
                            payment.payment_method
                          )}
                        >
                          {paymentMethodLabel(
                            payment.payment_method
                          )}
                        </StatusPill>
                      </div>

                      <dl className="mt-5 grid grid-cols-2 gap-4 rounded-xl bg-slate-50 p-4">
                        <div>
                          <dt className="text-xs text-slate-500">
                            Ödeme tarihi
                          </dt>
                          <dd className="mt-1 text-sm font-bold text-slate-800">
                            {formatDate(
                              payment.payment_date
                            )}
                          </dd>
                        </div>

                        <div>
                          <dt className="text-xs text-slate-500">
                            Aidat ayı
                          </dt>
                          <dd className="mt-1 text-sm font-bold text-slate-800">
                            {formatMonth(
                              payment.for_month
                            )}
                          </dd>
                        </div>
                      </dl>

                      {payment.note && (
                        <p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm leading-6 text-slate-600">
                          {payment.note}
                        </p>
                      )}

                      {payment.status ===
                        "cancelled" &&
                        payment.cancellation_reason && (
                          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3">
                            <p className="text-xs font-black text-red-700">
                              İPTAL GEREKÇESİ
                            </p>
                            <p className="mt-1 text-sm leading-6 text-red-800">
                              {
                                payment.cancellation_reason
                              }
                            </p>
                          </div>
                        )}

                      <div className="mt-5 flex flex-wrap justify-end gap-3">
                        <Link
                          href={`/odemeler/${payment.id}`}
                          className="text-sm font-bold text-blue-700 hover:underline"
                        >
                          Makbuzu Aç
                        </Link>

                        {payment.status ===
                          "posted" && (
                          <Link
                            href={`/odemeler/${payment.id}/iptal`}
                            className="text-sm font-bold text-red-700 hover:underline"
                          >
                            İptal Et
                          </Link>
                        )}
                      </div>
                    </article>
                  )
                )}
              </div>

              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full min-w-[1050px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-slate-200 text-sm text-slate-500">
                      <th className="px-4 py-3 font-bold">
                        Tarih
                      </th>
                      <th className="px-4 py-3 font-bold">
                        Tür
                      </th>
                      <th className="px-4 py-3 font-bold">
                        Yöntem
                      </th>
                      <th className="px-4 py-3 font-bold">
                        Aidat Ayı
                      </th>
                      <th className="px-4 py-3 text-right font-bold">
                        Tutar
                      </th>
                      <th className="px-4 py-3 font-bold">
                        Makbuz No
                      </th>
                      <th className="px-4 py-3 font-bold">
                        Durum
                      </th>
                      <th className="px-4 py-3 text-right font-bold">
                        İşlem
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {payments.map(
                      (payment) => (
                        <tr
                          key={payment.id}
                          className="border-b border-slate-100 transition hover:bg-slate-50 last:border-0"
                        >
                          <td className="px-4 py-4 text-slate-600">
                            {formatDate(
                              payment.payment_date
                            )}
                          </td>

                          <td className="px-4 py-4">
                            <StatusPill
                              tone={paymentTypeTone(
                                payment.payment_type
                              )}
                            >
                              {paymentTypeLabel(
                                payment.payment_type
                              )}
                            </StatusPill>
                          </td>

                          <td className="px-4 py-4">
                            <StatusPill
                              tone={paymentMethodTone(
                                payment.payment_method
                              )}
                            >
                              {paymentMethodLabel(
                                payment.payment_method
                              )}
                            </StatusPill>
                          </td>

                          <td className="px-4 py-4 text-slate-600">
                            {formatMonth(
                              payment.for_month
                            )}
                          </td>

                          <td
                            className={`px-4 py-4 text-right text-lg font-black ${
                              payment.status ===
                              "posted"
                                ? "text-emerald-700"
                                : "text-slate-500 line-through"
                            }`}
                          >
                            {formatEuro(
                              payment.amount
                            )}
                          </td>

                          <td className="px-4 py-4">
                            <Link
                              href={`/odemeler/${payment.id}`}
                              className="font-mono text-sm font-bold text-blue-700 hover:underline"
                            >
                              {
                                payment.receipt_number
                              }
                            </Link>
                          </td>

                          <td className="px-4 py-4">
                            <StatusPill
                              tone={paymentStatusTone(
                                payment.status
                              )}
                            >
                              {paymentStatusLabel(
                                payment.status
                              )}
                            </StatusPill>

                            {payment.status ===
                              "cancelled" &&
                              payment.cancellation_reason && (
                                <p className="mt-2 max-w-56 text-xs leading-5 text-red-600">
                                  {
                                    payment.cancellation_reason
                                  }
                                </p>
                              )}
                          </td>

                          <td className="px-4 py-4 text-right">
                            <div className="flex flex-col items-end gap-2">
                              <Link
                                href={`/odemeler/${payment.id}`}
                                className="text-sm font-bold text-blue-700 hover:underline"
                              >
                                Makbuzu Aç
                              </Link>

                              {payment.status ===
                                "posted" && (
                                <Link
                                  href={`/odemeler/${payment.id}/iptal`}
                                  className="text-sm font-bold text-red-700 hover:underline"
                                >
                                  İptal Et
                                </Link>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    )}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <EmptyState
              title="Ödeme kaydı bulunamadı"
              description="Bu öğrenci için henüz ödeme kaydı bulunmuyor."
              action={
                canCreatePayment ? (
                  <Link
                    href={`/ogrenciler/${student.id}/odemeler/yeni`}
                    className="inline-flex rounded-xl bg-emerald-600 px-5 py-3 font-bold text-white transition hover:bg-emerald-700"
                  >
                    + Yeni Ödeme
                  </Link>
                ) : null
              }
            />
          )}
        </SectionCard>

        <div className="mt-8 flex justify-end">
          <Link
            href="/ogrenciler"
            className="inline-flex h-11 items-center justify-center rounded-xl bg-slate-800 px-5 text-sm font-bold text-white transition hover:bg-slate-900"
          >
            Öğrenci Listesine Dön
          </Link>
        </div>
      </div>
    </main>
  );
}