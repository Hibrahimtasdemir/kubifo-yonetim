import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { requireAnyRole } from "@/lib/auth";
import { getActivePortalRole } from "@/lib/active-portal-view";
import { getGuardianStudentIds } from "@/lib/guardian/access";
import { supabaseAdmin } from "@/lib/supabase/admin";
import DiaryReviewButtons from "@/components/guardian/DiaryReviewButtons";
import ToastNotification from "@/components/ui/ToastNotification";
import { buttonClass } from "@/lib/ui/button-class";

const days = {tr:["Pazartesi","Salı","Çarşamba","Perşembe","Cuma","Cumartesi","Pazar"],de:["Montag","Dienstag","Mittwoch","Donnerstag","Freitag","Samstag","Sonntag"]};
const keys = ["prayer_fajr","prayer_dhuhr","prayer_asr","prayer_maghrib","prayer_isha"] as const;
const names = {tr:["Sabah","Öğle","İkindi","Akşam","Yatsı"],de:["Fadschr","Dhuhr","Asr","Maghrib","Ischa"]};
const activities: Record<string,string> = {elifba:"Elif-Ba",surah:"Sure"};
type DiaryWeek = {id:string;student_id:string;week_number:number;student_note:string|null;book_title:string|null;status:string;academic_year_id:string;parent_note:string|null;teacher_note:string|null};
type DiaryDay = {diary_week_id:string;day_of_week:number;quran_pages:number|null;book_pages:number|null;memorization_review:boolean|null;memorization_name:string|null;quran_activity:string|null;prayer_fajr:boolean|null;prayer_dhuhr:boolean|null;prayer_asr:boolean|null;prayer_maghrib:boolean|null;prayer_isha:boolean|null};
type StudentName = {id:string;first_name:string;last_name:string};
export default async function GuardianDiariesPage({searchParams}:{searchParams:Promise<{success?:string}>}){
 const user=await requireAnyRole("guardian");
 if((await getActivePortalRole(user))!=="guardian")redirect("/dashboard");
 const locale=(await getLocale())==="de"?"de":"tr"; const tr=locale==="tr";
 const {success}=await searchParams;
 const studentIds=await getGuardianStudentIds(user);
 let weeks:DiaryWeek[]=[];let namesById=new Map<string,string>();let rows:DiaryDay[]=[];
 if(studentIds.length){
  const [{data:w,error:we},{data:s,error:se}]=await Promise.all([
   supabaseAdmin.from("learning_diary_weeks").select("id,student_id,academic_year_id,week_number,student_note,book_title,status,parent_note,teacher_note").in("student_id",studentIds).in("status",["submitted","parent_approved","changes_requested","teacher_reviewed"]).order("updated_at",{ascending:false}).limit(100),
   supabaseAdmin.from("students").select("id,first_name,last_name").in("id",studentIds),
  ]);
  if(we||se)throw new Error("Veli günlüğü bilgileri okunamadı.");
  // Onay bekleyenler önce gelir; sıralama kendi içinde korunur.
  weeks=((w??[]) as DiaryWeek[]).sort((a,b)=>Number(b.status==="submitted")-Number(a.status==="submitted"));namesById=new Map(((s??[]) as StudentName[]).map(item=>[item.id,`${item.first_name} ${item.last_name}`]));
  if(weeks.length){const {data:d,error:de}=await supabaseAdmin.from("learning_diary_days").select("diary_week_id,day_of_week,quran_pages,book_pages,memorization_review,memorization_name,quran_activity,prayer_fajr,prayer_dhuhr,prayer_asr,prayer_maghrib,prayer_isha").in("diary_week_id",weeks.map(w=>w.id));if(de)throw new Error("Günlük ayrıntıları okunamadı.");rows=(d??[]) as DiaryDay[];}
 }
 return <main className="min-h-screen bg-slate-50 p-4 text-slate-900 sm:p-8"><div className="mx-auto max-w-5xl space-y-5">
 {success==="diary-approved"&&<ToastNotification type="success" title={tr?"Günlük onaylandı.":"Lerntagebuch wurde freigegeben."} description={tr?"Öğretmen artık değerlendirebilir.":"Die Lehrkraft kann es jetzt bewerten."}/>}
 {success==="diary-changes-requested"&&<ToastNotification type="success" title={tr?"Düzeltme istendi.":"Korrektur wurde angefordert."} description={tr?"Günlük, notunla birlikte öğrenciye geri gönderildi.":"Das Lerntagebuch wurde mit deiner Notiz zurückgegeben."}/>}
 <Link href="/veli/cocuklar" className={buttonClass({ variant: "secondary" })}>← {tr?"Çocuklarım":"Meine Kinder"}</Link>
 <header className="rounded-2xl bg-gradient-to-r from-slate-900 to-violet-900 p-6 text-white"><p className="text-sm text-violet-200">KUBIFO · {tr?"Veli portalı":"Elternportal"}</p><h1 className="mt-1 text-3xl font-bold">{tr?"Öğrenme Günlükleri ve Geçmiş":"Lerntagebücher und Verlauf"}</h1><p className="mt-2 text-sm text-violet-100">{tr?"Çocuğunun gönderdiği haftaları inceleyip onaylayabilir veya düzeltme isteyebilirsin.":"Prüfe die eingereichten Wochen und gib sie frei oder fordere eine Korrektur an."}</p></header>
 {!weeks.length&&<p className="rounded-2xl bg-white p-6 text-slate-600">{tr?"Henüz gönderilmiş günlük bulunmuyor.":"Noch keine eingereichten Lerntagebücher vorhanden."}</p>}
 {weeks.map(week=>{const entries=rows.filter(d=>d.diary_week_id===week.id).sort((a,b)=>a.day_of_week-b.day_of_week);return <article key={week.id} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
  <div><h2 className="text-xl font-bold">{namesById.get(week.student_id)??(tr?"Öğrenci":"Schüler/in")} · {tr?"Hafta":"Woche"} {week.week_number}</h2><p className="text-sm text-slate-600">{tr?"Kitap":"Buch"}: {week.book_title||"—"} · <strong>{({submitted:tr?"Kontrol bekliyor":"Zur Prüfung",parent_approved:tr?"Veli onayladı":"Von Eltern freigegeben",changes_requested:tr?"Düzeltme istendi":"Korrektur angefordert",teacher_reviewed:tr?"Öğretmen değerlendirdi":"Von Lehrkraft bewertet"} as Record<string,string>)[week.status]??week.status}</strong></p>{week.student_note&&<p className="mt-2 whitespace-pre-wrap text-sm">{tr?"Öğrenci notu":"Schülernotiz"}: {week.student_note}</p>}</div>
  <div className="overflow-x-auto"><table className="min-w-[600px] w-full text-sm"><thead><tr className="bg-slate-100"><th className="p-2 text-left">{tr?"Gün":"Tag"}</th><th className="p-2">{tr?"Kur'an":"Koran"}</th><th className="p-2">{tr?"Kitap":"Buch"}</th><th className="p-2">{tr?"Ezber":"Wiederholung"}</th>{names[locale].map(name=><th key={name} className="p-2">{name}</th>)}</tr></thead><tbody>{entries.map(day=><tr key={day.day_of_week} className="border-t border-slate-200 text-center"><th scope="row" className="p-2 text-left">{days[locale][day.day_of_week-1]??day.day_of_week}</th><td>{day.quran_pages??"—"} {day.quran_activity && day.quran_activity !== "quran" ? `(${activities[day.quran_activity]??day.quran_activity})` : ""}</td><td>{day.book_pages??"—"}</td><td>{day.memorization_review===true?`✓ ${day.memorization_name??""}`:"—"}</td>{keys.map(key=><td key={key}>{day[key]===true?"✓":"—"}</td>)}</tr>)}</tbody></table></div>
  <p className="text-xs text-slate-500">{tr?"Boş namaz kutuları yalnızca işaretlenmemiş anlamına gelir.":"Leere Gebetsfelder bedeuten nur nicht markiert."}</p>
  {week.parent_note&&<p className="whitespace-pre-wrap rounded-lg bg-amber-50 p-3"><strong>{tr?"Veli notu":"Elternnotiz"}:</strong> {week.parent_note}</p>}
  {week.status==="teacher_reviewed"&&<p className="whitespace-pre-wrap rounded-lg bg-emerald-50 p-3"><strong>{tr?"Öğretmen değerlendirmesi":"Lehrkraft-Rückmeldung"}:</strong> {week.teacher_note||"—"}</p>}
  {week.status==="submitted"&&<DiaryReviewButtons weekId={week.id} locale={locale}/>}
 </article>})}
 </div></main>;
}
