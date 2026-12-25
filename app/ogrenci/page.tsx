import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { requireAnyRole } from "@/lib/auth";
import { getActivePortalRole } from "@/lib/active-portal-view";
import { requireStudentAccount } from "@/lib/student/access";
import { diaryStatusLabel } from "@/lib/student/diary-week";
import { supabaseAdmin } from "@/lib/supabase/admin";

type WeekSummary = {
  id: string;
  week_number: number;
  status: string;
  book_title: string | null;
};
type DaySummary = {
  quran_pages: number | null;
  book_pages: number | null;
};

export default async function StudentPortalPage() {
  const user = await requireAnyRole("student");
  if ((await getActivePortalRole(user)) !== "student") redirect("/dashboard");
  const { studentId } = await requireStudentAccount();
  const tr = (await getLocale()) !== "de";

  const { data: student, error: studentError } = await supabaseAdmin
    .from("students")
    .select("id, first_name, last_name, is_active")
    .eq("id", studentId)
    .maybeSingle();
  if (studentError || !student || !student.is_active) redirect("/yetkisiz");

  const [enrollmentResult, yearResult] = await Promise.all([
    supabaseAdmin.from("enrollments")
      .select("class_id, classes(id, name, academic_year)")
      .eq("student_id", studentId).eq("is_active", true),
    supabaseAdmin.from("academic_years")
      .select("id, label").eq("status", "active")
      .order("association_start_date", { ascending: false }).limit(1),
  ]);

  const classNames = (enrollmentResult.data ?? []).flatMap((entry) => {
    const info = entry.classes;
    if (!info) return [];
    const cls = Array.isArray(info) ? info[0] : info;
    return cls?.name ? [cls.name] : [];
  });

  const year = yearResult.data?.[0];
  let weeks: WeekSummary[] = [];
  let days: DaySummary[] = [];
  let diaryError = Boolean(yearResult.error);

  if (year && !diaryError) {
    const result = await supabaseAdmin.from("learning_diary_weeks")
      .select("id, week_number, status, book_title")
      .eq("student_id", studentId)
      .eq("academic_year_id", year.id)
      .order("week_number", { ascending: false });
    if (result.error) {
      diaryError = true;
      console.error("[Öğrenci gelişim özeti alınamadı]", { code: result.error.code });
    } else {
      weeks = (result.data ?? []) as WeekSummary[];
      if (weeks.length > 0) {
        const dayResult = await supabaseAdmin.from("learning_diary_days")
          .select("quran_pages, book_pages")
          .in("diary_week_id", weeks.map((w) => w.id));
        if (dayResult.error) {
          diaryError = true;
          console.error("[Öğrenci günlük toplamları alınamadı]", { code: dayResult.error.code });
        } else {
          days = (dayResult.data ?? []) as DaySummary[];
        }
      }
    }
  }

  const totalPages = (key: keyof DaySummary) =>
    days.reduce((sum, day) => sum + (typeof day[key] === "number" ? day[key] : 0), 0);
  const latest = weeks[0];
  const correctionWeeks = weeks
    .filter((week) => week.status === "changes_requested")
    .sort((first, second) => first.week_number - second.week_number);
  const fullName = `${student.first_name} ${student.last_name}`.trim();

  return (
    <main className="min-h-screen bg-slate-50 p-4 text-slate-900 sm:p-8">
      <div className="mx-auto max-w-5xl space-y-7">
        <header className="rounded-3xl bg-gradient-to-r from-slate-900 to-violet-900 p-7 text-white sm:p-10">
          <p className="text-xs font-bold uppercase tracking-widest text-violet-200">KUBIFO · {tr ? "Öğrenci Portalı" : "Schülerportal"}</p>
          <h1 className="mt-3 text-3xl font-black sm:text-4xl">{tr ? "Merhaba" : "Hallo"}, {fullName}! 👋</h1>
          <p className="mt-3 text-slate-200">{tr ? "Öğrenme yolculuğuna hoş geldin." : "Willkommen auf deinem Lernweg."}</p>
        </header>

        {correctionWeeks.map((week) => (
          <section
            key={week.id}
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-amber-900"
          >
            <div>
              <h2 className="text-lg font-extrabold">
                {tr
                  ? `${week.week_number}. hafta için düzeltme istendi`
                  : `Korrektur für Woche ${week.week_number} angefordert`}
              </h2>
              <p className="mt-1 text-sm">
                {tr
                  ? "Velinin notunu oku, günlüğünü düzelt ve yeniden gönder."
                  : "Lies die Notiz deiner Eltern, korrigiere das Tagebuch und sende es erneut."}
              </p>
            </div>
            <Link
              href={`/ogrenci/gunlugum?week=${week.week_number}`}
              className="inline-flex min-h-11 items-center rounded-lg bg-violet-800 px-4 py-2 text-sm font-bold text-white hover:bg-violet-900"
            >
              {tr ? "Günlüğü düzelt" : "Tagebuch korrigieren"}
            </Link>
          </section>
        ))}

        <div className="grid gap-4 sm:grid-cols-2">
          <section className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-xl font-extrabold">{tr ? "Sınıfım" : "Meine Klasse"}</h2>
            <p className="mt-3 text-slate-600">
              {enrollmentResult.error
                ? (tr ? "Sınıf bilgisi şu anda alınamıyor." : "Klassendaten sind derzeit nicht verfügbar.")
                : classNames.length
                  ? classNames.join(", ")
                  : (tr ? "Henüz aktif sınıf kaydın yok." : "Noch keine aktive Klasse zugeordnet.")}
            </p>
            {year && <p className="mt-2 text-xs text-slate-500">{year.label}</p>}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-xl font-extrabold">{tr ? "Son Kaydım" : "Mein letzter Eintrag"}</h2>
            {diaryError ? (
              <p className="mt-3 text-slate-600">{tr ? "Günlük bilgileri geçici olarak alınamıyor." : "Tagebuchdaten sind derzeit nicht verfügbar."}</p>
            ) : latest ? (
              <>
                <p className="mt-3 text-lg font-bold text-violet-800">{tr ? `${latest.week_number}. hafta` : `Woche ${latest.week_number}`}</p>
                <p className="mt-2 text-sm text-slate-600">{tr ? "Durum" : "Status"}: {diaryStatusLabel(latest.status, tr ? "tr" : "de")}</p>
                {latest.book_title && <p className="mt-2 text-sm text-slate-600">{tr ? "Kitabım" : "Mein Buch"}: {latest.book_title}</p>}
              </>
            ) : (
              <p className="mt-3 text-slate-600">{tr ? "Henüz kaydedilmiş bir haftan yok." : "Noch keine Woche erfasst."}</p>
            )}
            <Link href="/ogrenci/gunlugum" className="mt-4 inline-flex rounded-lg bg-violet-800 px-4 py-2 text-sm font-bold text-white hover:bg-violet-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700">
              {tr ? "Günlüğe git" : "Zum Tagebuch"}
            </Link>
          </section>
          <section className="rounded-2xl border border-slate-200 bg-white p-6">
  <h2 className="text-xl font-extrabold">
    {tr ? "Öğrenme Günlüğüm" : "Mein Lerntagebuch"}
  </h2>

  <p className="mt-3 text-sm leading-6 text-slate-600">
    {tr
      ? "40 haftalık çalışmalarını kaydet, gelişimini takip et ve öğretmeninin geri bildirimlerini incele."
      : "Erfasse deine Lernwochen, verfolge deine Entwicklung und lies das Feedback deiner Lehrkraft."}
  </p>

  <div className="mt-5 grid gap-3 sm:grid-cols-2">
    <Link
      href="/ogrenci/gunlugum"
      className="flex min-h-12 items-center justify-center rounded-xl bg-violet-800 px-4 py-3 text-center text-sm font-bold text-white hover:bg-violet-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700"
    >
      {tr ? "Günlüğümü Aç" : "Tagebuch öffnen"}
    </Link>

    <Link
      href="/ogrenci/gelisim"
      className="flex min-h-12 items-center justify-center rounded-xl border border-violet-300 bg-violet-50 px-4 py-3 text-center text-sm font-bold text-violet-900 hover:bg-violet-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700"
    >
      {tr ? "40 Haftalık Gelişimim" : "Meine Lernentwicklung"}
    </Link>
  </div>

  <Link
    href="/ogrenci/gecmis"
    className="mt-3 flex min-h-12 flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-center hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700"
  >
    <span className="text-sm font-bold text-slate-900">
      {tr ? "Geçmiş ve Geri Bildirimler" : "Verlauf und Rückmeldungen"}
    </span>
    <span className="mt-1 text-xs text-slate-600">
      {tr ? "Önceki kayıtlar ve öğretmen değerlendirmeleri" : "Frühere Einträge und Lehrkraft-Rückmeldungen"}
    </span>
  </Link>
</section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-xl font-extrabold">{tr ? "Gelişimim" : "Meine Entwicklung"}</h2>
            {diaryError ? (
              <p className="mt-3 text-slate-600">{tr ? "Gelişim özeti şu anda alınamıyor." : "Lernübersicht ist derzeit nicht verfügbar."}</p>
            ) : (
              <>
                <p className="mt-2 text-sm text-slate-500">{tr ? "Kendi günlüğünde kaydettiğin çalışmalar" : "Deine im Tagebuch erfassten Aktivitäten"}</p>
                <div className="mt-4 grid grid-cols-3 gap-2" aria-label={tr ? "Kişisel günlük özeti" : "Persönliche Tagebuchübersicht"}>
                  <div className="rounded-xl bg-violet-50 p-3 text-center">
                    <p className="text-2xl font-extrabold text-violet-900">{weeks.length}<span className="text-xs font-normal">/40</span></p>
                    <p className="mt-1 text-xs text-slate-600">{tr ? "Kayıtlı hafta" : "Wochen"}</p>
                  </div>
                  <div className="rounded-xl bg-violet-50 p-3 text-center">
                    <p className="text-2xl font-extrabold text-violet-900">{totalPages("quran_pages")}</p>
                    <p className="mt-1 text-xs text-slate-600">{tr ? "Kur’an sayfası" : "Koranseiten"}</p>
                  </div>
                  <div className="rounded-xl bg-violet-50 p-3 text-center">
                    <p className="text-2xl font-extrabold text-violet-900">{totalPages("book_pages")}</p>
                    <p className="mt-1 text-xs text-slate-600">{tr ? "Kitap sayfası" : "Buchseiten"}</p>
                  </div>
                </div>
                <p className="mt-3 text-xs text-slate-500">{tr ? "Bu sayılar kendi girdiğin kayıtlardır; öğretmen tarafından doğrulanmış sonuçlar değildir." : "Diese Zahlen stammen aus deinen eigenen Einträgen; sie sind noch nicht von Lehrkräften bestätigt."}</p>
              </>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
