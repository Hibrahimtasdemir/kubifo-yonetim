"use client";

import { useState, useTransition } from "react";
import { submitDiaryForGuardian } from "@/app/ogrenci/gunlugum/submit-action";
import { saveDiaryDraft, type DiaryDay } from "@/app/ogrenci/gunlugum/actions";

export type DiaryInitialWeek = { weekNumber: number; status: string; studentNote: string; bookTitle: string; days: DiaryDay[] };
type Props = { academicYearId: string; initialWeeks: DiaryInitialWeek[]; locale: "tr" | "de" };
const dayNames = { tr: ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"], de: ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"] };
const prayers = ["prayer_fajr", "prayer_dhuhr", "prayer_asr", "prayer_maghrib", "prayer_isha"] as const;
const prayerNames = { tr: ["Sabah", "Öğle", "İkindi", "Akşam", "Yatsı"], de: ["Fadschr", "Dhuhr", "Asr", "Maghrib", "Ischa"] };
function blankDays(): DiaryDay[] {
  return Array.from({ length: 7 }, (_, index) => ({ day_of_week: index + 1, quran_pages: null, quran_activity: null, memorization_name: null, book_pages: null, memorization_review: null, prayer_fajr: null, prayer_dhuhr: null, prayer_asr: null, prayer_maghrib: null, prayer_isha: null }));
}
function getDays(saved?: DiaryInitialWeek) {
  return blankDays().map((d) => ({ ...d, ...(saved?.days.find((other) => other.day_of_week === d.day_of_week) ?? {}) }));
}
export default function LearningDiaryForm({ academicYearId, initialWeeks, locale }: Props) {
  const tr = locale === "tr";
  const [week, setWeek] = useState(1);
  const [weeks, setWeeks] = useState(initialWeeks);
  const [days, setDays] = useState<DiaryDay[]>(getDays(initialWeeks.find((w) => w.weekNumber === 1)));
  const [bookTitle, setBookTitle] = useState(initialWeeks.find((w) => w.weekNumber === 1)?.bookTitle ?? "");
  const [note, setNote] = useState(initialWeeks.find((w) => w.weekNumber === 1)?.studentNote ?? "");
  const [notice, setNotice] = useState("");
  const [dirty, setDirty] = useState(false);
  const [pending, startTransition] = useTransition();
  const saved = weeks.find((w) => w.weekNumber === week);
  const editable = !saved || saved.status === "draft" || saved.status === "changes_requested";
  function chooseWeek(value: number) {
    const target = weeks.find((w) => w.weekNumber === value);
    setWeek(value); setDays(getDays(target)); setNote(target?.studentNote ?? ""); setBookTitle(target?.bookTitle ?? ""); setNotice(""); setDirty(false);
  }
  function updateDay(index: number, changes: Partial<DiaryDay>) {
    setDirty(true);
    setDays((previous) => previous.map((d, i) => i === index ? { ...d, ...changes } : d));
  }
  function save() {
    if (!editable || pending) return;
    setNotice("");
    const input = { academicYearId, weekNumber: week, studentNote: note, bookTitle, days };
    startTransition(async () => {
      try {
        const result = await saveDiaryDraft(input);
        setNotice(tr ? result.message : result.ok ? "Entwurf gespeichert." : "Der Entwurf konnte nicht gespeichert werden.");
        if (result.ok) setDirty(false);
        if (result.ok) setWeeks((current) => [...current.filter((w) => w.weekNumber !== week), { weekNumber: week, status: saved?.status ?? "draft", studentNote: note, bookTitle, days }]);
      } catch {
        setNotice(tr ? "Kayıt sırasında hata oluştu." : "Fehler beim Speichern.");
      }
    });
  }
  function submitToGuardian() {
    if (pending || dirty || !saved || !editable) return;
    setNotice("");
    startTransition(async () => {
      try {
        const result = await submitDiaryForGuardian(academicYearId, week);
        setNotice(tr ? result.message : result.ok ? "An die Eltern zur Prüfung gesendet." : "Senden fehlgeschlagen. Bitte prüfe die Verknüpfung.");
        if (result.ok) setWeeks((current) => current.map((entry) => entry.weekNumber === week ? {...entry,status:"submitted"} : entry));
      } catch {setNotice(tr ? "Gönderim sırasında hata oluştu." : "Fehler beim Senden.");}
    });
  }
  return (
    <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="font-semibold" htmlFor="diary-week">{tr ? "Hafta" : "Woche"}</label>
        <select id="diary-week" value={week} onChange={(e) => chooseWeek(Number(e.target.value))} className="rounded-lg border border-slate-300 px-4 py-2">
          {Array.from({ length: 40 }, (_, i) => <option key={i} value={i + 1}>{tr ? "Hafta" : "Woche"} {i + 1}</option>)}
        </select>
      </div>
      <p className="text-sm text-slate-600">{saved ? `${tr ? "Durum" : "Status"}: ${saved.status}` : tr ? "Henüz kayıt yok." : "Noch kein Eintrag."}</p>
      {!editable && <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{tr ? "Bu hafta gönderilmiş veya değerlendirilmiş; artık düzenlenemez." : "Diese Woche kann nicht mehr bearbeitet werden."}</p>}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
        <label className="flex flex-col gap-2 text-sm font-semibold">
          {tr ? "Bu hafta okuduğum kitap (isteğe bağlı)" : "Mein Buch dieser Woche (optional)"}
          <input type="text" maxLength={300} value={bookTitle} disabled={!editable || pending}
            onChange={(event) => { setBookTitle(event.target.value); setDirty(true); }}
            placeholder={tr ? "Örn. Güzel Ahlak" : "z. B. Gutes Benehmen"}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal" />
        </label>
        <p className="mt-2 text-xs text-slate-500">{tr ? "Kitap adını her gün yazmana gerek yok. Öğretmen kitap atamasıyla otomatik bağlantı daha sonra eklenecek." : "Du musst den Buchtitel nicht täglich eingeben. Die automatische Buchzuordnung folgt später."}</p>
      </div>
      <div className="space-y-4">
        {days.map((day, index) => (
          <fieldset key={day.day_of_week} disabled={!editable || pending} className="rounded-xl border border-slate-200 p-4">
            <legend className="px-2 font-bold">{dayNames[locale][index]}</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {(["quran_pages", "book_pages"] as const).map((field) => (
                <label key={field} className="flex flex-col gap-1 text-sm font-medium">
                  {field === "quran_pages" ? (tr ? "Kur'an sayfası" : "Koran-Seiten") : (tr ? "Kitap sayfası" : "Buchseiten")}
                  <input type="number" min={0} max={1000} step={1} value={day[field] ?? ""} onChange={(e) => updateDay(index, { [field]: e.target.value === "" ? null : Number(e.target.value) })} className="rounded-lg border border-slate-300 px-3 py-2" />
                </label>
              ))}
            </div>
            <label className="mt-3 flex flex-col gap-1 text-sm font-medium">
              {tr ? "Kur'an çalışmam (isteğe bağlı)" : "Meine Koranübung (optional)"}
              <select value={day.quran_activity ?? ""} disabled={!editable || pending}
                onChange={(event) => updateDay(index, { quran_activity: (event.target.value || null) as DiaryDay["quran_activity"] })}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2">
                <option value="">{tr ? "Seçmedim" : "Nicht angegeben"}</option>
                <option value="elifba">Elif-Ba</option>
                <option value="quran">{tr ? "Kur'an okudum" : "Koran gelesen"}</option>
                <option value="surah">{tr ? "Sure çalıştım" : "Sure geübt"}</option>
              </select>
            </label>
            <label className="mt-3 flex items-center gap-3 rounded-lg bg-slate-50 px-3 py-3 text-sm font-medium">
              <input
                type="checkbox"
                checked={day.memorization_review === true}
                disabled={!editable || pending}
                onChange={(event) => updateDay(index, { memorization_review: event.target.checked ? true : null, ...(event.target.checked ? {} : { memorization_name: null }) })}
                className="h-5 w-5 accent-violet-800"
              />
              {tr ? "Ezber tekrarı yaptım" : "Wiederholung gemacht"}
            </label>
            {day.memorization_review === true && (
              <label className="mt-2 flex flex-col gap-1 text-sm font-medium">
                {tr ? "Hangi sure veya dua? (isteğe bağlı)" : "Welche Sure oder Dua? (optional)"}
                <input type="text" maxLength={120} value={day.memorization_name ?? ""}
                  disabled={!editable || pending}
                  onChange={(event) => updateDay(index, { memorization_name: event.target.value || null })}
                  placeholder={tr ? "Örn. İhlâs, Fâtiha, Sübhaneke" : "z. B. Al-Ichlas"}
                  className="rounded-lg border border-slate-300 px-3 py-2" />
              </label>
            )}
          </fieldset>
        ))}
      </div>
      <section aria-labelledby="prayer-matrix-heading" className="space-y-3 rounded-xl border border-slate-200 p-3 sm:p-4">
        <h3 id="prayer-matrix-heading" className="text-lg font-bold">
          {tr ? "Haftalık namaz takibim" : "Mein wöchentliches Gebetsprotokoll"}
        </h3>
        <p className="text-sm text-slate-600">
          {tr ? "Kıldığın namazları işaretle. Boş kutu, namaz kılınmadığı anlamına gelmez." : "Markiere deine verrichteten Gebete. Ein leeres Kästchen bedeutet nicht, dass du nicht gebetet hast."}
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] border-separate border-spacing-1 text-sm">
            <thead>
              <tr>
                <th scope="col" className="p-2 text-left">{tr ? "Vakit" : "Gebet"}</th>
                {dayNames[locale].map((dayName) => (
                  <th scope="col" key={dayName} className="p-2 text-center">{dayName.slice(0, 3)}</th>
                ))}
                <th scope="col" className="p-2 text-center">{tr ? "Toplam" : "Summe"}</th>
              </tr>
            </thead>
            <tbody>
              {prayers.map((prayer, prayerIndex) => {
                const count = days.filter((day) => day[prayer] === true).length;
                return (
                  <tr key={prayer}>
                    <th scope="row" className="whitespace-nowrap rounded-lg bg-slate-50 p-2 text-left font-semibold">
                      {prayerNames[locale][prayerIndex]}
                    </th>
                    {days.map((day, dayIndex) => (
                      <td key={day.day_of_week} className="rounded-lg bg-slate-50 p-2 text-center">
                        <input
                          type="checkbox"
                          aria-label={`${dayNames[locale][dayIndex]} — ${prayerNames[locale][prayerIndex]}`}
                          checked={day[prayer] === true}
                          disabled={!editable || pending}
                          onChange={(event) => updateDay(dayIndex, { [prayer]: event.target.checked ? true : null })}
                          className="h-5 w-5 cursor-pointer accent-violet-800 disabled:cursor-not-allowed"
                        />
                      </td>
                    ))}
                    <td className="whitespace-nowrap p-2 text-center font-semibold tabular-nums">{count}/7</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-sm font-semibold" aria-live="polite">
          {tr ? "Toplam işaretlenen namaz" : "Insgesamt markierte Gebete"}: {days.reduce((sum, day) => sum + prayers.filter((prayer) => day[prayer] === true).length, 0)}/35
        </p>
      </section>
      <label className="flex flex-col gap-2 font-semibold">
        {tr ? "Notlarım" : "Meine Notizen"}
        <textarea maxLength={4000} rows={4} disabled={!editable || pending} value={note} onChange={(e) => { setNote(e.target.value); setDirty(true); }} className="rounded-xl border border-slate-300 p-3 font-normal" />
      </label>
      <button type="button" onClick={save} disabled={!editable || pending} className="rounded-xl bg-violet-800 px-6 py-3 font-semibold text-white disabled:opacity-50">
        {pending ? (tr ? "Kaydediliyor…" : "Speichern…") : (tr ? "Taslak kaydet" : "Entwurf speichern")}
      </button>
      {editable && saved && <button type="button" onClick={submitToGuardian} disabled={pending || dirty} className="ml-0 rounded-xl border border-violet-700 px-6 py-3 font-semibold text-violet-900 disabled:opacity-50 sm:ml-3">
        {tr ? "Veliye gönder" : "An Eltern senden"}
      </button>}
      {dirty && <p className="mt-2 text-sm text-amber-800" role="status">{tr ? "Değişiklikleri göndermeden önce taslak olarak kaydet." : "Bitte Änderungen zuerst speichern."}</p>}
      {notice && <p role="status" aria-live="polite" className="text-sm font-medium">{notice}</p>}
      <p className="text-xs text-slate-500">{tr ? "Veli onayı sonrası öğretmen değerlendirmesi açılacak." : "Die Lehrkraftbewertung folgt auf die Elternfreigabe."}</p>
    </div>
  );
}
