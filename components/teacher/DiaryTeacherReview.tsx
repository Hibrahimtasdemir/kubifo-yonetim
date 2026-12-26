"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { reviewDiaryAsTeacher } from "@/app/ogretmen/gunlukler/actions";
import { buttonClass } from "@/lib/ui/button-class";

export default function DiaryTeacherReview({weekId,locale}:{weekId:string;locale:"tr"|"de"}) {
  const [note,setNote]=useState("");
  const [message,setMessage]=useState("");
  const [pending,startTransition]=useTransition();
  const router=useRouter();
  const de=locale==="de";
  return <div className="space-y-3 rounded-xl border border-violet-200 bg-violet-50 p-4">
    <label htmlFor={`review-${weekId}`} className="block text-sm font-bold text-slate-900">{de?"Pädagogische Rückmeldung":"Pedagojik değerlendirme"}</label>
    <textarea id={`review-${weekId}`} maxLength={4000} value={note} onChange={e=>setNote(e.target.value)} rows={3} className="w-full rounded-lg border border-slate-300 bg-white p-3 text-slate-900" placeholder={de?"Ermutigende Rückmeldung zum Lernfortschritt …":"Öğrencinin gelişimini destekleyen kısa bir not …"}/>
    <button type="button" disabled={pending||!note.trim()} onClick={()=>startTransition(async()=>{const result=await reviewDiaryAsTeacher(weekId,note);
      if(!result.ok){setMessage(result.message);return;}
      // Form kapandığı için sonuç sayfadaki toast ile gösterilir; sınıf filtresi korunur.
      const params=new URLSearchParams(window.location.search);
      params.set("success","diary-reviewed");
      router.replace(`/ogretmen/gunlukler?${params}`,{scroll:false});
      router.refresh();
    })} className={buttonClass({ variant: "primary" })}>{pending?(de?"Speichern …":"Kaydediliyor …"):(de?"Bewertung abschließen":"Değerlendirmeyi tamamla")}</button>
    {message&&<p role="alert" className="text-sm font-semibold text-red-800">{message}</p>}
  </div>;
}
