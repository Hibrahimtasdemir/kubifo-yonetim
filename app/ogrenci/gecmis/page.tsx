import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { requireAnyRole } from "@/lib/auth";
import { getActivePortalRole } from "@/lib/active-portal-view";
import { requireStudentAccount } from "@/lib/student/access";
import { supabaseAdmin } from "@/lib/supabase/admin";

type Week = { id: string; week_number: number; status: string; book_title: string | null; student_note: string | null; parent_note: string | null; teacher_note: string | null; teacher_reviewed_at: string | null; academic_year_id: string };
const labels: Record<string, [string, string]> = {
  draft: ["Taslak", "Entwurf"], submitted: ["Veli kontrolünde", "Bei den Eltern"],
  changes_requested: ["Düzeltme istendi", "Korrektur angefordert"],
  parent_approved: ["Öğretmen kontrolünde", "Bei der Lehrkraft"],
  teacher_reviewed: ["Değerlendirildi", "Bewertet"],
};
export default async function StudentDiaryHistoryPage() {
  const user = await requireAnyRole("student");
  if ((await getActivePortalRole(user)) !== "student") redirect("/dashboard");
  const { studentId } = await requireStudentAccount();
  const de = (await getLocale()) === "de";
  const { data: student, error: studentError } = await supabaseAdmin.from("students").select("id").eq("id", studentId).eq("is_active", true).maybeSingle();
  if (studentError || !student) redirect("/yetkisiz");
  const { data, error } = await supabaseAdmin.from("learning_diary_weeks")
    .select("id,week_number,status,book_title,student_note,parent_note,teacher_note,teacher_reviewed_at,academic_year_id")
    .eq("student_id", studentId).order("updated_at", { ascending: false }).limit(200);
  if (error) throw new Error("Günlük geçmişi okunamadı.");
  const weeks = (data ?? []) as Week[];
  const yearIds = [...new Set(weeks.map((w) => w.academic_year_id))];
  const years = new Map<string, string>();
  if (yearIds.length) {
    const result = await supabaseAdmin.from("academic_years").select("id,label").in("id", yearIds);
    if (result.error) throw new Error("Dönem bilgileri okunamadı.");
    for (const y of result.data ?? []) years.set(y.id, y.label);
  }
  return <main className="min-h-screen bg-slate-50 p-4 text-slate-900 sm:p-8"><div className="mx-auto max-w-4xl space-y-5">
    <Link href="/ogrenci" className="inline-flex min-h-11 items-center rounded-lg border bg-white px-4">← {de ? "Mein Portal" : "Öğrenci Portalı"}</Link>
    <header className="rounded-2xl bg-gradient-to-r from-slate-900 to-violet-900 p-6 text-white"><p className="text-sm text-violet-200">KUBIFO</p><h1 className="text-3xl font-bold">{de ? "Mein Tagebuchverlauf" : "Günlük Geçmişim"}</h1><p className="mt-2 text-violet-100">{de ? "Deine Wochen, Statusmeldungen und Rückmeldungen." : "Haftaların, durumları ve öğretmen geri bildirimleri."}</p></header>
    {!weeks.length && <p className="rounded-xl bg-white p-5">{de ? "Noch kein Tagebuch vorhanden." : "Henüz günlük kaydın bulunmuyor."}</p>}
    {weeks.map((w) => <article key={w.id} className="space-y-3 rounded-xl border bg-white p-5"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold">{de ? "Woche" : "Hafta"} {w.week_number} · {years.get(w.academic_year_id) ?? "—"}</h2><span className="rounded-full bg-violet-100 px-3 py-1 text-sm font-semibold text-violet-900">{labels[w.status]?.[de ? 1 : 0] ?? w.status}</span></div>
      {w.book_title && <p>{de ? "Buch" : "Kitap"}: {w.book_title}</p>}
      {w.student_note && <p className="whitespace-pre-wrap text-sm"><strong>{de ? "Meine Notiz" : "Notum"}:</strong> {w.student_note}</p>}
      {w.parent_note && <p className="whitespace-pre-wrap rounded-lg bg-amber-50 p-3 text-sm"><strong>{de ? "Rückmeldung der Eltern" : "Veli notu"}:</strong> {w.parent_note}</p>}
      {w.status === "teacher_reviewed" && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4"><h3 className="font-bold text-emerald-900">{de ? "Rückmeldung der Lehrkraft" : "Öğretmenimin değerlendirmesi"}</h3><p className="mt-2 whitespace-pre-wrap text-emerald-950">{w.teacher_note || (de ? "Keine schriftliche Rückmeldung." : "Yazılı değerlendirme yok.")}</p>{w.teacher_reviewed_at && <p className="mt-2 text-xs text-emerald-800">{new Intl.DateTimeFormat(de ? "de-DE" : "tr-TR", { dateStyle: "medium" }).format(new Date(w.teacher_reviewed_at))}</p>}</div>}
      {w.status === "changes_requested" && <Link href="/ogrenci/gunlugum" className="inline-flex min-h-11 items-center rounded-lg bg-violet-800 px-4 py-2 font-semibold text-white">{de ? "Tagebuch korrigieren" : "Günlüğü düzelt"}</Link>}
    </article>)}
  </div></main>;
}
