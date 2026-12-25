import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { requireAnyRole } from "@/lib/auth";
import { getActivePortalRole } from "@/lib/active-portal-view";
import { supabaseAdmin } from "@/lib/supabase/admin";
import DiaryTeacherReview from "@/components/teacher/DiaryTeacherReview";
import PageHeader from "@/components/ui/PageHeader";
import ToastNotification from "@/components/ui/ToastNotification";

type Week = {id:string;student_id:string;week_number:number;student_note:string|null;parent_note:string|null;book_title:string|null;status:string;teacher_note:string|null};
type Day = {diary_week_id:string;quran_pages:number|null;book_pages:number|null;memorization_review:boolean|null;memorization_name:string|null};

export default async function TeacherDiariesPage({
  searchParams,
}: {
  searchParams: Promise<{ classId?: string; success?: string }>;
}){
  const user=await requireAnyRole("teacher");
  if((await getActivePortalRole(user))!=="teacher")redirect("/dashboard");
  const locale=(await getLocale())==="de"?"de":"tr";
  const de=locale==="de";
  const {data:profile,error:profileError}=await supabaseAdmin.from("user_profiles").select("teacher_id,is_active").eq("id",user.id).maybeSingle();
  if(profileError||!profile?.is_active||!profile.teacher_id)redirect("/yetkisiz");
  const {data:teacher,error:teacherError}=await supabaseAdmin.from("teachers").select("id").eq("id",profile.teacher_id).eq("is_active",true).maybeSingle();
  if(teacherError||!teacher)redirect("/yetkisiz");
  const {data:assignments,error:aError}=await supabaseAdmin.from("class_teacher_assignments").select("class_id").eq("teacher_id",teacher.id).eq("is_active",true);
  if(aError)throw new Error("Öğretmen sınıfları yüklenemedi.");
  const assignedIds=[...new Set((assignments??[]).map(a=>a.class_id))];
  const { classId: requestedClassId, success } = await searchParams;

  if (
    requestedClassId !== undefined &&
    (typeof requestedClassId !== "string" ||
      !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(requestedClassId) ||
      !assignedIds.includes(requestedClassId))
  ) {
    notFound();
  }

  const scopedIds = requestedClassId
    ? [requestedClassId]
    : assignedIds;
  let weeks:Week[]=[];let names=new Map<string,string>();let days:Day[]=[];
  if(scopedIds.length){
    const {data:classes,error:cError}=await supabaseAdmin.from("classes").select("id").in("id",scopedIds).eq("is_active",true);
    const {data:years,error:yError}=await supabaseAdmin.from("academic_years").select("id,label").eq("status","active");
    if(cError||yError)throw new Error("Aktif dönem bilgisi alınamadı.");
    const activeClassIds=(classes??[]).map(c=>c.id);
    const yearIds=(years??[]).map(y=>y.id);
    if(activeClassIds.length&&yearIds.length){
      const {data:enrollments,error:eError}=await supabaseAdmin.from("enrollments").select("student_id").in("class_id",activeClassIds).eq("is_active",true);
      if(eError)throw new Error("Sınıf öğrenci kayıtları okunamadı.");
      const studentIds=[...new Set((enrollments??[]).map(e=>e.student_id))];
      if(studentIds.length){
        const {data:students,error:sError}=await supabaseAdmin.from("students").select("id,first_name,last_name").in("id",studentIds).eq("is_active",true);
        if(sError)throw new Error("Öğrenci bilgileri okunamadı.");
        const permittedIds=(students??[]).map(s=>s.id);
        names=new Map((students??[]).map(s=>[s.id,`${s.first_name} ${s.last_name}`]));
        if(permittedIds.length){
          const {data:w,error:wError}=await supabaseAdmin.from("learning_diary_weeks").select("id,student_id,week_number,student_note,parent_note,book_title,status,teacher_note").in("student_id",permittedIds).in("academic_year_id",yearIds).in("status",["parent_approved","teacher_reviewed"]).order("updated_at",{ascending:false}).limit(100);
          if(wError)throw new Error("Günlükler okunamadı.");
          // Değerlendirme bekleyenler önce gelir; sıralama kendi içinde korunur.
          weeks=((w??[]) as Week[]).sort((a,b)=>Number(a.status==="teacher_reviewed")-Number(b.status==="teacher_reviewed"));
          if(weeks.length){
            const {data:d,error:dError}=await supabaseAdmin.from("learning_diary_days").select("diary_week_id,quran_pages,book_pages,memorization_review,memorization_name").in("diary_week_id",weeks.map(w=>w.id));
            if(dError)throw new Error("Günlük ayrıntıları okunamadı.");
            days=(d??[]) as Day[];
          }
        }
      }
    }
  }
  return <main className="min-h-screen bg-transparent p-4 text-slate-900 sm:p-6 md:p-8"><div className="mx-auto max-w-[1320px] space-y-5">
    <PageHeader
      className="mb-5"
      eyebrow={de ? "LEHRKRÄFTEPORTAL" : "ÖĞRETMEN PORTALI"}
      title={de ? "Lerntagebücher prüfen" : "Öğrenme Günlükleri"}
      description={
        de
          ? "Freigegebene und bereits bewertete Lerntagebücher deiner Klassen"
          : "Sınıflarındaki bekleyen ve tamamlanan değerlendirmeler"
      }
      actions={
        <Link
          href="/dashboard"
          className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-2 text-sm font-black text-slate-700 shadow-sm transition hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/15"
        >
          ← {de ? "Dashboard" : "Öğretmen paneli"}
        </Link>
      }
    />
    {success === "diary-reviewed" && (
      <ToastNotification
        type="success"
        title={de ? "Bewertung wurde gespeichert." : "Değerlendirme kaydedildi."}
        description={
          de
            ? "Das Kind und die Eltern können deine Rückmeldung jetzt lesen."
            : "Öğrenci ve velisi değerlendirmeni artık görebilir."
        }
      />
    )}
    {requestedClassId && (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm">
        <span className="font-semibold text-blue-900">
          {de ? "Klassenfilter aktiv" : "Sınıf filtresi aktif"}
        </span>
        <Link
          href="/ogretmen/gunlukler"
          className="rounded-lg bg-white px-3 py-2 font-bold text-blue-800 underline focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {de ? "Alle meine Klassen" : "Tüm sınıflarım"}
        </Link>
      </div>
    )}
    {!weeks.length&&<p className="rounded-xl bg-white p-5">{de?"Keine Lerntagebücher vorhanden.":"Henüz değerlendirilecek veya tamamlanmış günlük yok."}</p>}
    {weeks.map(w=>{const records=days.filter(d=>d.diary_week_id===w.id);const q=records.reduce((s,d)=>s+(d.quran_pages??0),0);const b=records.reduce((s,d)=>s+(d.book_pages??0),0);const m=records.filter(d=>d.memorization_review===true).length;return <article key={w.id} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="text-xl font-bold">{names.get(w.student_id)??(de?"Schüler/in":"Öğrenci")} · {de?"Woche":"Hafta"} {w.week_number} <span className="ml-2 rounded-full bg-violet-100 px-3 py-1 text-sm text-violet-900">{w.status==="teacher_reviewed"?(de?"Bewertet":"Değerlendirildi"):(de?"Offen":"Bekliyor")}</span></h2>
      <p className="text-sm text-slate-600">{de?"Buch":"Kitap"}: {w.book_title||"—"}</p>
      <div className="grid gap-2 sm:grid-cols-3"><p className="rounded-lg bg-slate-100 p-3">{de?"Koranseiten":"Kur'an sayfası"}: <strong>{q}</strong></p><p className="rounded-lg bg-slate-100 p-3">{de?"Buchseiten":"Kitap sayfası"}: <strong>{b}</strong></p><p className="rounded-lg bg-slate-100 p-3">{de?"Wiederholungstage":"Ezber tekrar günü"}: <strong>{m}</strong></p></div>
      {w.student_note&&<p className="whitespace-pre-wrap text-sm"><strong>{de?"Schülernotiz":"Öğrenci notu"}:</strong> {w.student_note}</p>}
      {w.parent_note&&<p className="whitespace-pre-wrap text-sm"><strong>{de?"Elternnotiz":"Veli notu"}:</strong> {w.parent_note}</p>}
      {w.status==="parent_approved"?<DiaryTeacherReview weekId={w.id} locale={locale}/>:<p className="whitespace-pre-wrap rounded-lg bg-emerald-50 p-4"><strong>{de?"Meine Rückmeldung":"Öğretmen değerlendirmesi"}:</strong> {w.teacher_note||"—"}</p>}
    </article>})}
  </div></main>;
}
