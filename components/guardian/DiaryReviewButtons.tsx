"use client";
import { useState,useTransition } from "react";
import { useRouter } from "next/navigation";
import { reviewChildDiary } from "@/app/veli/gunlukler/actions";
export default function DiaryReviewButtons({weekId,locale}:{weekId:string;locale:"tr"|"de"}) {
 const [note,setNote]=useState(""); const [notice,setNotice]=useState(""); const [pending,startTransition]=useTransition(); const router=useRouter(); const tr=locale==="tr";
 function submit(decision:"approve"|"request_changes") {setNotice("");startTransition(async()=>{try{const result=await reviewChildDiary(weekId,decision,note);if(!result.ok){setNotice(result.message);return;}
  // Onaydan sonra bu düğmeler kaybolur; sonuç sayfadaki toast ile gösterilir.
  router.replace(`/veli/gunlukler?success=${decision==="approve"?"diary-approved":"diary-changes-requested"}`,{scroll:false});router.refresh();}catch{setNotice(tr?"İşlem sırasında hata oluştu.":"Fehler beim Speichern.");}});}
 return <div data-week-id={weekId} className="mt-4 space-y-3">
  <label className="block text-sm font-semibold">{tr?"Veli notu (düzeltme istenirken zorunlu)":"Elternnotiz (für Korrekturen erforderlich)"}<textarea value={note} maxLength={4000} onChange={e=>setNote(e.target.value)} rows={2} className="mt-1 block w-full rounded-lg border border-slate-300 p-2 font-normal" /></label>
  <div className="flex flex-wrap gap-2"><button type="button" disabled={pending} onClick={()=>submit("approve")} className="rounded-lg bg-emerald-700 px-4 py-2 font-semibold text-white disabled:opacity-50">{tr?"Kontrol ettim, onayla":"Geprüft und freigeben"}</button><button type="button" disabled={pending || !note.trim()} onClick={()=>submit("request_changes")} className="rounded-lg border border-amber-600 px-4 py-2 font-semibold text-amber-900 disabled:opacity-50">{tr?"Düzeltme iste":"Korrektur anfordern"}</button></div>
  {notice && <p role="status" aria-live="polite" className="text-sm">{notice}</p>}
 </div>;
}
