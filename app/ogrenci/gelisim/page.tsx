import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { requireAnyRole } from "@/lib/auth";
import { getActivePortalRole } from "@/lib/active-portal-view";
import { requireStudentAccount } from "@/lib/student/access";
import { supabaseAdmin } from "@/lib/supabase/admin";

type Week = {id:string;week_number:number;status:string};
type Day = {quran_pages:number|null;book_pages:number|null;memorization_review:boolean|null};

export default async function StudentProgressPage() {
  const user = await requireAnyRole("student");
  if ((await getActivePortalRole(user)) !== "student") redirect("/dashboard");
  const { studentId } = await requireStudentAccount();
  const de = (await getLocale()) === "de";

  const { data: student, error: studentError } = await supabaseAdmin.from("students")
    .select("id,is_active").eq("id",studentId).maybeSingle();
  if (studentError || !student?.is_active) redirect("/yetkisiz");

  const { data: years, error: yearError } = await supabaseAdmin.from("academic_years")
    .select("id,label").eq("status","active")
    .order("association_start_date",{ascending:false}).limit(1);
  if (yearError) throw new Error("Aktif eğitim yılı okunamadı.");
  const year = years?.[0];
  let weeks:Week[]=[];
  let days:Day[]=[];
  if (year) {
    const result = await supabaseAdmin.from("learning_diary_weeks")
      .select("id,week_number,status").eq("student_id",studentId)
      .eq("academic_year_id",year.id).order("week_number",{ascending:true});
    if (result.error) throw new Error("Haftalık gelişim okunamadı.");
    weeks=(result.data??[]) as Week[];
    const ids=weeks.filter(w=>w.status==="teacher_reviewed").map(w=>w.id);
    if(ids.length){
      const detail=await supabaseAdmin.from("learning_diary_days")
        .select("quran_pages,book_pages,memorization_review").in("diary_week_id",ids);
      if(detail.error) throw new Error("Günlük ayrıntıları okunamadı.");
      days=(detail.data??[]) as Day[];
    }
  }
  const reviewed=weeks.filter(w=>w.status==="teacher_reviewed");
  const quran=days.reduce((n,d)=>n+(d.quran_pages??0),0);
  const books=days.reduce((n,d)=>n+(d.book_pages??0),0);
  const memorization=days.filter(d=>d.memorization_review===true).length;
  const byWeek=new Map(weeks.map(w=>[w.week_number,w]));
  const milestones=[
    {key:"first",achieved:reviewed.length>=1,tr:"İlk Adım",de:"Erster Schritt",infoTr:"İlk öğretmen değerlendirmesi",infoDe:"Erste Bewertung"},
    {key:"steady",achieved:reviewed.length>=5,tr:"İstikrarlı Adımlar",de:"Dranbleiben",infoTr:"5 değerlendirilmiş hafta",infoDe:"5 bewertete Wochen"},
    {key:"book",achieved:books>=100,tr:"Kitap Dostu",de:"Bücherfreund",infoTr:"100 kitap sayfası",infoDe:"100 Buchseiten"},
    {key:"reading",achieved:quran>=50,tr:"Okuma Gayreti",de:"Lesefleiß",infoTr:"50 Kur'an sayfası",infoDe:"50 Koranseiten"},
    {key:"memory",achieved:memorization>=10,tr:"Ezber Azmi",de:"Wiederholungsfleiß",infoTr:"10 ezber tekrar günü",infoDe:"10 Wiederholungstage"},
  ];
  return <main className="min-h-screen bg-slate-50 p-4 text-slate-900 sm:p-8"><div className="mx-auto max-w-5xl space-y-6">
    <Link href="/ogrenci" className="inline-flex min-h-11 items-center rounded-lg border bg-white px-4 py-2 font-semibold">← {de?"Mein Portal":"Öğrenci Portalım"}</Link>
    <header className="rounded-2xl bg-gradient-to-r from-slate-900 to-violet-900 p-6 text-white">
      <p className="text-sm text-violet-200">KUBIFO · {year?.label??"—"}</p>
      <h1 className="mt-2 text-3xl font-bold">{de?"Meine Lernentwicklung":"40 Haftalık Gelişimim"}</h1>
      <p className="mt-2 text-sm text-violet-100">{de?"Dein eigener Lernweg – ohne Rangliste.":"Kendi yolculuğun, başkalarıyla yarış değil."}</p>
    </header>
    {!year&&<p className="rounded-xl bg-white p-5">{de?"Kein aktives Schuljahr vorhanden.":"Aktif eğitim yılı bulunamadı."}</p>}
    <section className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label={de?"Lernübersicht":"Gelişim özeti"}>
      {[[`${reviewed.length}/40`,de?"Bewertete Wochen":"Değerlendirilen hafta"],[String(quran),de?"Koranseiten":"Kur'an sayfası"],[String(books),de?"Buchseiten":"Kitap sayfası"],[String(memorization),de?"Wiederholungstage":"Ezber tekrar günü"]].map(([value,label])=><div key={label} className="rounded-xl border bg-white p-4"><p className="text-2xl font-extrabold text-violet-900">{value}</p><p className="mt-1 text-sm text-slate-600">{label}</p></div>)}
    </section>
    <p className="text-sm text-slate-600">{de?"Nur von Lehrkräften abgeschlossene Wochen zählen in den Summen.":"Toplamlar yalnızca öğretmenin değerlendirmesini tamamladığı haftaları kapsar."}</p>
    <section className="rounded-2xl border bg-white p-5"><h2 className="text-xl font-bold">{de?"40 Wochen":"40 Haftalık Yolculuk"}</h2>
      <div role="list" className="mt-4 grid grid-cols-5 gap-2 sm:grid-cols-8">{Array.from({length:40},(_,i)=>i+1).map(n=>{
        const w=byWeek.get(n);const done=w?.status==="teacher_reviewed";
        const label=de?`Woche ${n}: ${done?"bewertet":w?"erfasst":"offen"}`:`${n}. hafta: ${done?"değerlendirildi":w?"kayıtlı":"henüz kayıt yok"}`;
        return <div key={n} role="listitem" aria-label={label} title={label} className={`flex min-h-11 items-center justify-center rounded-lg border text-sm font-bold ${done?"border-emerald-300 bg-emerald-50 text-emerald-900":w?"border-violet-200 bg-violet-50 text-violet-900":"border-slate-200 bg-slate-50 text-slate-500"}`}>{n}{done?" ✓":""}</div>;
      })}</div>
      <p className="mt-3 text-xs text-slate-600">{de?"✓ Bewertet · Violett: erfasst · Grau: offen":"✓ Değerlendirildi · Mor: Kayıtlı · Gri: Henüz kayıt yok"}</p>
    </section>
    <section className="rounded-2xl border bg-white p-5"><h2 className="text-xl font-bold">{de?"Meine Meilensteine":"Kişisel Teşvik Rozetlerim"}</h2>
      <p className="mt-2 text-sm text-slate-600">{de?"Persönliche Motivation, keine offiziellen Auszeichnungen.":"Kişisel teşvik göstergeleridir; resmî ödül veya başarı notu değildir."}</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">{milestones.map(m=><div key={m.key} className={`rounded-xl border p-4 ${m.achieved?"border-emerald-200 bg-emerald-50":"border-slate-200 bg-slate-50"}`}>
        <p className="font-bold">{m.achieved?"✦":"○"} {de?m.de:m.tr}</p><p className="mt-1 text-sm text-slate-600">{de?m.infoDe:m.infoTr}</p><p className="mt-2 text-xs">{m.achieved?(de?"Erreicht":"Kazanıldı"):(de?"Noch offen":"Henüz kazanılmadı")}</p>
      </div>)}</div>
    </section>
    <Link href="/ogrenci/gecmis" className="inline-flex min-h-11 items-center rounded-lg bg-violet-800 px-4 py-2 font-semibold text-white">{de?"Rückmeldungen ansehen":"Geri bildirimlerimi gör"}</Link>
  </div></main>;
}
