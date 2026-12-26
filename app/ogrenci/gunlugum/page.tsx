import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { requireAnyRole } from "@/lib/auth";
import { getActivePortalRole } from "@/lib/active-portal-view";
import { requireStudentAccount } from "@/lib/student/access";
import { DIARY_WEEK_COUNT } from "@/lib/student/diary-week";
import { supabaseAdmin } from "@/lib/supabase/admin";
import LearningDiaryForm, { type DiaryInitialWeek } from "@/components/student/LearningDiaryForm";
import { buttonClass } from "@/lib/ui/button-class";

type WeekRow = { id: string; week_number: number; status: string; student_note: string | null; parent_note: string | null; book_title: string | null };
type DayRow = DiaryInitialWeek["days"][number] & { diary_week_id: string };

export default async function LearningDiaryPage({
  searchParams,
}: {
  searchParams: Promise<{ week?: string }>;
}) {
  const user = await requireAnyRole("student");
  if ((await getActivePortalRole(user)) !== "student") redirect("/dashboard");
  const { studentId } = await requireStudentAccount();
  const locale = (await getLocale()) === "de" ? "de" : "tr";
  const { data: years, error: yearError } = await supabaseAdmin
    .from("academic_years")
    .select("id, label")
    .eq("status", "active")
    .order("association_start_date", { ascending: false })
    .limit(1);
  if (yearError) throw new Error("Aktif eğitim yılı sorgulanamadı.");
  const year = years?.[0];
  if (!year) {
    return <main className="mx-auto max-w-4xl p-6"><Link href="/ogrenci" className="underline">← {locale === "tr" ? "Portalım" : "Mein Portal"}</Link><p className="mt-6">{locale === "tr" ? "Aktif eğitim yılı bulunamadı. Günlüğün henüz açılamıyor." : "Kein aktives Schuljahr vorhanden."}</p></main>;
  }
  const { data: weeks, error: weekError } = await supabaseAdmin
    .from("learning_diary_weeks")
    .select("id, week_number, status, student_note, parent_note, book_title")
    .eq("student_id", studentId)
    .eq("academic_year_id", year.id);
  if (weekError) throw new Error("Öğrenme günlüğü haftaları okunamadı.");
  const weekRows = (weeks ?? []) as WeekRow[];
  const ids = weekRows.map((w) => w.id);
  let dayRows: DayRow[] = [];
  if (ids.length) {
    const { data, error } = await supabaseAdmin
      .from("learning_diary_days")
      .select("diary_week_id, day_of_week, quran_pages, book_pages, quran_activity, memorization_name, memorization_review, prayer_fajr, prayer_dhuhr, prayer_asr, prayer_maghrib, prayer_isha")
      .in("diary_week_id", ids);
    if (error) throw new Error("Günlük takip kayıtları okunamadı.");
    dayRows = (data ?? []) as DayRow[];
  }
  const initial: DiaryInitialWeek[] = weekRows.map((w) => ({
    weekNumber: w.week_number,
    status: w.status,
    studentNote: w.student_note ?? "",
    bookTitle: w.book_title ?? "",
    parentNote: w.parent_note ?? "",
    days: dayRows.filter((d) => d.diary_week_id === w.id).map((d) => ({
      day_of_week: d.day_of_week, quran_pages: d.quran_pages, book_pages: d.book_pages,
      quran_activity: d.quran_activity, memorization_name: d.memorization_name,
      memorization_review: d.memorization_review, prayer_fajr: d.prayer_fajr,
      prayer_dhuhr: d.prayer_dhuhr, prayer_asr: d.prayer_asr,
      prayer_maghrib: d.prayer_maghrib, prayer_isha: d.prayer_isha,
    })),
  }));
  const { week } = await searchParams;
  const parsedWeek = Number(week);
  const requestedWeek =
    Number.isInteger(parsedWeek) &&
    parsedWeek >= 1 &&
    parsedWeek <= DIARY_WEEK_COUNT
      ? parsedWeek
      : null;

  return (
    <main className="min-h-screen bg-slate-50 p-4 text-slate-900 sm:p-8">
      <div className="mx-auto max-w-5xl space-y-5">
        <Link href="/ogrenci" className={buttonClass({ variant: "secondary" })}>← {locale === "tr" ? "Öğrenci Portalı" : "Schülerportal"}</Link>
        <header className="rounded-2xl bg-gradient-to-r from-slate-900 to-violet-900 p-6 text-white">
          <p className="text-sm text-violet-200">KUBIFO · {year.label}</p>
          <h1 className="mt-1 text-3xl font-bold">{locale === "tr" ? "Öğrenme Günlüğüm" : "Mein Lerntagebuch"}</h1>
          <p className="mt-2 text-sm text-slate-200">{locale === "tr" ? "40 hafta boyunca kendi çalışmalarını kaydet." : "Trage deine Aktivitäten für 40 Wochen ein."}</p>
        </header>
        <LearningDiaryForm academicYearId={year.id} initialWeeks={initial} requestedWeek={requestedWeek} locale={locale} />
      </div>
    </main>
  );
}
