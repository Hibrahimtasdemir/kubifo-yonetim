import Link from "next/link";
import { getLocale } from "next-intl/server";
import type { AppUser } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import StatusPill from "@/components/ui/StatusPill";

type AppLocale = "tr" | "de";

type ClassRoom = {
  id: string;
  name: string;
  academic_year: string;
  meeting_day: string;
  start_time: string;
  end_time: string;
};

type EnrollmentRow = {
  class_id: string | null;
  student_id: string;
};

type StudentRow = {
  id: string;
};

type AttendanceRecord = {
  class_id: string;
  student_id: string;
  status: "present" | "absent" | "excused" | "late";
};

type TeacherAssignmentRow = {
  class_id: string;
};

type CurriculumAssignmentRow = {
  id: string;
  class_id: string;
  curriculum_program_id: string;
};

type CurriculumProgramRow = {
  id: string;
  title: string;
  total_weeks: number;
};

type CurriculumWeekRow = {
  id: string;
  curriculum_program_id: string;
  week_number: number;
  main_theme: string;
  itikat_content: string;
  siyer_content: string;
  ahlak_content: string;
  ibadet_content: string;
};

type CurriculumProgressRow = {
  class_curriculum_assignment_id: string;
  curriculum_week_id: string;
  is_completed: boolean;
};

type CurriculumScheduleRow = {
  class_curriculum_assignment_id: string;
  curriculum_week_id: string;
  planned_date: string | null;
  schedule_status: "planned" | "cancelled" | "unscheduled";
};

type CurriculumAssessmentRow = {
  student_id: string;
  class_curriculum_assignment_id: string;
  curriculum_week_id: string;
  subject_area: "itikat" | "siyer" | "ahlak" | "ibadet";
  status: "developing" | "achieved" | "review_needed";
};

type MemorizationProgressRow = {
  student_id: string;
  status: "learning" | "memorized";
};

type QuranReadingProfileRow = {
  student_id: string;
  quran_started_at: string | null;
  last_reading_date: string | null;
};

type StatCardTone =
  | "slate"
  | "brand"
  | "blue"
  | "emerald"
  | "red"
  | "amber"
  | "violet";

type SummaryCard = {
  title: string;
  value: string;
  description: string;
  tone: StatCardTone;
};

const copyByLocale = {
  tr: {
    eyebrow: "ÖĞRETMEN PANELİ",
    dashboardTitle: "Öğretmen Dashboard'u",
    description:
      "Sınıflarını, öğrencilerini, haftanın müfredatını ve yoklama durumunu tek ekrandan takip et.",
    attendanceAction: "Yoklamaya Git",
    classesAction: "Sınıflarım",
    stats: {
      classes: "GÖREVLİ SINIF",
      classesDescription: "Aktif öğretmen ataması bulunan sınıflar",
      students: "ÖĞRENCİLERİM",
      studentsDescription: "Görevli olduğun sınıflardaki aktif öğrenciler",
      completed: "TAMAMLANAN YOKLAMA",
      completedDescription: "Bu haftanın yoklaması tamamlanan sınıflar",
      attention: "DİKKAT GEREKTİREN",
      attentionDescription: "Gelmedi, izinli veya geç gelen öğrenciler",
    },
    quickEyebrow: "HIZLI ERİŞİM",
    quickTitle: "Ders günü işlemleri",
    quickDescription:
      "Sınıf, öğrenci ve yoklama işlemlerine doğrudan ulaş.",
    actions: {
      classes: "Sınıflarım",
      classesDescription: "Atandığın sınıfları ve öğrenci sayılarını gör.",
      students: "Öğrencilerim",
      studentsDescription: "Sadece kendi sınıflarındaki öğrencileri listele.",
      attendance: "Yoklama",
      attendanceDescription: "Bu haftanın yoklamasını al veya güncelle.",
    },
    weeklyFocus: {
      eyebrow: "BU HAFTA",
      title: "Ders günü öncelikleri",
      description:
        "Müfredat, öğrenci değerlendirmeleri, ezber/Kur’an takibi ve yoklamada sıradaki işleri sınıf bazında gör.",
      thisWeek: "Bu hafta",
      nextLesson: "Sıradaki ders",
      week: "Hafta",
      curriculum: "Müfredat",
      curriculumComplete: "Hafta tamamlandı",
      curriculumPending: "Hafta açık",
      noCurriculum: "Müfredat yok",
      assessment: "Öğrenci değerlendirmesi",
      assessmentComplete: "Tüm öğrenciler değerlendirildi",
      assessmentPending: "{count} öğrenci bekliyor",
      reviewNeeded: "{count} öğrenci tekrar gerektiriyor",
      memorization: "Ezber",
      memorizationLearning: "{count} öğrenci ezber çalışıyor",
      memorizationClear: "Aktif ezber çalışması yok",
      quran: "Kur’an",
      quranOverdue: "{count} öğrenci 30+ gündür kontrol edilmedi",
      quranClear: "Gecikmiş Kur’an kontrolü yok",
      attendance: "Yoklama",
      attendanceComplete: "Tamamlandı",
      attendancePending: "Bekliyor",
      noStudents: "Aktif öğrenci yok",
      ready: "Hazır",
      attention: "{count} takip",
      openWeek: "Haftayı Aç",
      assessStudents: "Öğrencileri Değerlendir",
      openQuran: "Ezber & Kur’an",
    },
    curriculumSection: {
      eyebrow: "BU HAFTANIN MÜFREDATI",
      title: "Sınıf bazında ders özeti",
      description:
        "Planlanan ders tarihini, haftanın konularını ve yıllık ilerlemeyi tek ekrandan takip et.",
      thisWeek: "Bu hafta",
      nextLesson: "Sıradaki ders",
      dateNotPlanned: "Ders tarihi henüz planlanmadı",
      noCurriculum: "Müfredat atanmadı",
      noCurriculumDescription:
        "Bu sınıfa henüz bir yıllık müfredat atanmamış. Atama yapıldığında haftalık özet burada görünecek.",
      finished: "Müfredat tamamlandı",
      finishedDescription:
        "Bu sınıfa atanmış yıllık müfredatın bütün haftaları tamamlandı.",
      week: "Hafta",
      progress: "İlerleme",
      attendanceComplete: "Yoklama tamamlandı",
      attendancePending: "Yoklama bekliyor",
      noStudents: "Aktif öğrenci yok",
      nextTopic: "Sonraki konu",
      openWeek: "Haftayı Aç",
      subjects: {
        itikat: "İtikat",
        siyer: "Siyer",
        ahlak: "Ahlak",
        ibadet: "İbadet",
      },
    },
    attendanceEyebrow: "BU HAFTANIN YOKLAMASI",
    attendanceTitle: "Sınıf bazında yoklama durumu",
    attendanceDescription:
      "Her sınıfın aktif öğrenci sayısı ile kaydedilen yoklama kayıtları karşılaştırılır.",
    noAssignmentTitle: "Henüz atanmış sınıf bulunmuyor",
    noAssignmentDescription:
      "Öğretmen hesabın aktif; ancak sana atanmış bir sınıf bulunmuyor. Yönetici sınıf atamasını tamamladığında burada görünecek.",
    profileMissingTitle: "Öğretmen profili bağlantısı eksik",
    profileMissingDescription:
      "Bu kullanıcı hesabı bir öğretmen kaydıyla eşleştirilmeden sınıf ve yoklama verileri gösterilemez.",
    databaseErrorTitle: "Öğretmen dashboard verileri alınamadı.",
    databaseErrorDescription:
      "Sayfayı yenile. Sorun devam ederse terminal veya Vercel loglarını kontrol et.",
    classDetail: "Sınıf Detayı",
    curriculum: "Yıllık Plan",
    takeAttendance: "Yoklama Al",
    studentCount: "Öğrenci",
    recordedCount: "Kayıt",
    complete: "Tamamlandı",
    pending: "Bekliyor",
    noStudents: "Öğrenci yok",
    present: "Geldi",
    absent: "Gelmedi",
    excused: "İzinli",
    late: "Geç",
  },
  de: {
    eyebrow: "LEHRKRAFT-DASHBOARD",
    dashboardTitle: "Lehrkraft-Dashboard",
    description:
      "Behalte deine Klassen, Schüler, den Wochenlehrplan und den Anwesenheitsstatus auf einer Seite im Blick.",
    attendanceAction: "Zur Anwesenheit",
    classesAction: "Meine Klassen",
    stats: {
      classes: "ZUGEWIESENE KLASSEN",
      classesDescription: "Klassen mit aktiver Lehrkraftzuweisung",
      students: "MEINE SCHÜLER",
      studentsDescription: "Aktive Schüler in deinen Klassen",
      completed: "ABGESCHLOSSENE ANWESENHEIT",
      completedDescription: "Klassen mit vollständiger Erfassung in dieser Woche",
      attention: "AUFMERKSAMKEIT NÖTIG",
      attentionDescription: "Fehlende, entschuldigte oder verspätete Schüler",
    },
    quickEyebrow: "SCHNELLZUGRIFF",
    quickTitle: "Vorgänge am Unterrichtstag",
    quickDescription:
      "Öffne Klassen, Schüler und Anwesenheit direkt.",
    actions: {
      classes: "Meine Klassen",
      classesDescription: "Zugewiesene Klassen und Schülerzahlen ansehen.",
      students: "Meine Schüler",
      studentsDescription: "Nur Schüler aus deinen Klassen anzeigen.",
      attendance: "Anwesenheit",
      attendanceDescription: "Anwesenheit dieser Woche erfassen oder aktualisieren.",
    },
    weeklyFocus: {
      eyebrow: "DIESE WOCHE",
      title: "Prioritäten für den Unterrichtstag",
      description:
        "Sieh je Klasse die nächsten Aufgaben zu Lehrplan, Schülerbewertungen, Auswendiglernen/Koran und Anwesenheit.",
      thisWeek: "Diese Woche",
      nextLesson: "Nächster Unterricht",
      week: "Woche",
      curriculum: "Lehrplan",
      curriculumComplete: "Woche abgeschlossen",
      curriculumPending: "Woche offen",
      noCurriculum: "Kein Lehrplan",
      assessment: "Schülerbewertungen",
      assessmentComplete: "Alle Schüler bewertet",
      assessmentPending: "{count} Schüler offen",
      reviewNeeded: "{count} Schüler brauchen Wiederholung",
      memorization: "Auswendiglernen",
      memorizationLearning: "{count} Schüler lernen aktuell",
      memorizationClear: "Keine aktive Lernaufgabe",
      quran: "Koran",
      quranOverdue: "{count} Schüler seit 30+ Tagen nicht geprüft",
      quranClear: "Keine überfällige Koran-Kontrolle",
      attendance: "Anwesenheit",
      attendanceComplete: "Abgeschlossen",
      attendancePending: "Offen",
      noStudents: "Keine aktiven Schüler",
      ready: "Bereit",
      attention: "{count} offen",
      openWeek: "Woche öffnen",
      assessStudents: "Schüler bewerten",
      openQuran: "Auswendiglernen & Koran",
    },
    curriculumSection: {
      eyebrow: "LEHRPLAN DIESER WOCHE",
      title: "Unterrichtsübersicht nach Klasse",
      description:
        "Behalte Unterrichtsdatum, Wochenthemen und Jahresfortschritt auf einer Seite im Blick.",
      thisWeek: "Diese Woche",
      nextLesson: "Nächster Unterricht",
      dateNotPlanned: "Unterrichtsdatum noch nicht geplant",
      noCurriculum: "Kein Lehrplan zugewiesen",
      noCurriculumDescription:
        "Dieser Klasse ist noch kein Jahreslehrplan zugewiesen. Nach der Zuweisung erscheint die Wochenübersicht hier.",
      finished: "Lehrplan abgeschlossen",
      finishedDescription:
        "Alle Wochen des dieser Klasse zugewiesenen Jahreslehrplans sind abgeschlossen.",
      week: "Woche",
      progress: "Fortschritt",
      attendanceComplete: "Anwesenheit abgeschlossen",
      attendancePending: "Anwesenheit offen",
      noStudents: "Keine aktiven Schüler",
      nextTopic: "Nächstes Thema",
      openWeek: "Woche öffnen",
      subjects: {
        itikat: "Glaubenslehre",
        siyer: "Sira",
        ahlak: "Ethik",
        ibadet: "Gottesdienst",
      },
    },
    attendanceEyebrow: "ANWESENHEIT DIESER WOCHE",
    attendanceTitle: "Anwesenheitsstatus nach Klasse",
    attendanceDescription:
      "Aktive Schüler und gespeicherte Anwesenheitseinträge werden je Klasse verglichen.",
    noAssignmentTitle: "Noch keine Klasse zugewiesen",
    noAssignmentDescription:
      "Dein Lehrkraftkonto ist aktiv, aber derzeit ist dir keine Klasse zugewiesen. Nach der Zuweisung erscheint sie hier.",
    profileMissingTitle: "Verknüpfung zum Lehrkraftprofil fehlt",
    profileMissingDescription:
      "Klassen- und Anwesenheitsdaten können erst angezeigt werden, wenn dieses Benutzerkonto mit einer Lehrkraft verknüpft ist.",
    databaseErrorTitle: "Die Dashboard-Daten der Lehrkraft konnten nicht geladen werden.",
    databaseErrorDescription:
      "Lade die Seite neu. Wenn das Problem bleibt, prüfe die Terminal- oder Vercel-Logs.",
    classDetail: "Klassendetails",
    curriculum: "Jahreslehrplan",
    takeAttendance: "Anwesenheit erfassen",
    studentCount: "Schüler",
    recordedCount: "Einträge",
    complete: "Abgeschlossen",
    pending: "Offen",
    noStudents: "Keine Schüler",
    present: "Anwesend",
    absent: "Fehlt",
    excused: "Entschuldigt",
    late: "Verspätet",
  },
} as const;

function getAppLocale(locale: string): AppLocale {
  return locale === "de" ? "de" : "tr";
}

function getTodayInBerlin() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  return `${year}-${month}-${day}`;
}

function getAttendanceReferenceDate(today: string) {
  const date = new Date(`${today}T12:00:00Z`);
  const dayOfWeek = date.getUTCDay();
  const dayDifference = dayOfWeek === 0 ? -1 : 6 - dayOfWeek;

  date.setUTCDate(date.getUTCDate() + dayDifference);

  return date.toISOString().slice(0, 10);
}

function getWeekRange(today: string) {
  const date = new Date(`${today}T12:00:00Z`);
  const dayOfWeek = date.getUTCDay();
  const daysSinceMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;

  const start = new Date(date);
  start.setUTCDate(date.getUTCDate() - daysSinceMonday);

  const end = new Date(start);
  end.setUTCDate(start.getUTCDate() + 6);

  return {
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
  };
}

function getDateDaysAgo(today: string, days: number) {
  const date = new Date(`${today}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}

function interpolateCount(template: string, count: number) {
  return template.replace("{count}", String(count));
}

function formatDate(value: string, locale: AppLocale) {
  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    dateStyle: "long",
  }).format(new Date(`${value}T12:00:00`));
}

function formatTime(value: string) {
  return value.slice(0, 5);
}

function QuickLink({
  href,
  title,
  description,
  tone,
}: {
  href: string;
  title: string;
  description: string;
  tone: "blue" | "violet" | "brand";
}) {
  const classes = {
    blue: "border-blue-200 bg-blue-50 text-blue-900 hover:bg-blue-100",
    violet:
      "border-violet-200 bg-violet-50 text-violet-900 hover:bg-violet-100",
    brand:
      "border-[#264253]/20 bg-[#edf4f7] text-[#264253] hover:bg-[#dfecef]",
  };

  return (
    <Link
      href={href}
      className={`group min-w-0 rounded-2xl border p-4 transition duration-200 hover:-translate-y-0.5 hover:shadow-md motion-reduce:transform-none motion-reduce:transition-none ${classes[tone]}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-black">{title}</p>
          <p className="mt-1 text-xs leading-5 opacity-80">{description}</p>
        </div>
        <span
          aria-hidden="true"
          className="shrink-0 font-black opacity-40 transition group-hover:translate-x-0.5 group-hover:opacity-100"
        >
          →
        </span>
      </div>
    </Link>
  );
}

function EmptyTeacherDashboard({
  locale,
  reason,
}: {
  locale: AppLocale;
  reason: "profile" | "assignment";
}) {
  const copy = copyByLocale[locale];

  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1440px]">
        <PageHeader
          className="mb-6"
          eyebrow={copy.eyebrow}
          title={copy.dashboardTitle}
          description={copy.description}
          actions={
            <Link
              href="/siniflar"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#1d3441]"
            >
              {copy.classesAction}
            </Link>
          }
        />

        <SectionCard>
          <EmptyState
            title={
              reason === "profile"
                ? copy.profileMissingTitle
                : copy.noAssignmentTitle
            }
            description={
              reason === "profile"
                ? copy.profileMissingDescription
                : copy.noAssignmentDescription
            }
          />
        </SectionCard>
      </div>
    </main>
  );
}

export default async function TeacherDashboard({
  currentUser,
}: {
  currentUser: AppUser;
}) {
  const locale = getAppLocale(await getLocale());
  const copy = copyByLocale[locale];

  if (!currentUser.teacherId) {
    return (
      <EmptyTeacherDashboard
        locale={locale}
        reason="profile"
      />
    );
  }

  const assignmentsResponse = await supabaseAdmin
    .from("class_teacher_assignments")
    .select("class_id")
    .eq("teacher_id", currentUser.teacherId)
    .eq("is_active", true);

  const assignments =
    (assignmentsResponse.data ?? []) as TeacherAssignmentRow[];
  const assignedClassIds = Array.from(
    new Set(assignments.map((assignment) => assignment.class_id))
  );

  if (assignedClassIds.length === 0) {
    return (
      <EmptyTeacherDashboard
        locale={locale}
        reason="assignment"
      />
    );
  }

  const today = getTodayInBerlin();
  const attendanceDate = getAttendanceReferenceDate(today);

  const weekRange = getWeekRange(today);

  const [
    classesResponse,
    enrollmentsResponse,
    attendanceResponse,
    curriculumAssignmentsResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("classes")
      .select(
        "id, name, academic_year, meeting_day, start_time, end_time"
      )
      .in("id", assignedClassIds)
      .eq("is_active", true)
      .order("name"),
    supabaseAdmin
      .from("enrollments")
      .select("class_id, student_id")
      .in("class_id", assignedClassIds)
      .eq("is_active", true),
    supabaseAdmin
      .from("attendance_records")
      .select("class_id, student_id, status")
      .in("class_id", assignedClassIds)
      .eq("attendance_date", attendanceDate),
    supabaseAdmin
      .from("class_curriculum_assignments")
      .select("id, class_id, curriculum_program_id")
      .in("class_id", assignedClassIds)
      .eq("is_active", true),
  ]);

  const curriculumAssignments =
    (curriculumAssignmentsResponse.data ?? []) as CurriculumAssignmentRow[];
  const curriculumAssignmentIds = curriculumAssignments.map(
    (assignment) => assignment.id
  );
  const curriculumProgramIds = Array.from(
    new Set(
      curriculumAssignments.map(
        (assignment) => assignment.curriculum_program_id
      )
    )
  );

  const [
    curriculumProgramsResponse,
    curriculumWeeksResponse,
    curriculumProgressResponse,
    curriculumScheduleResponse,
  ] = await Promise.all([
    curriculumProgramIds.length > 0
      ? supabaseAdmin
          .from("curriculum_programs")
          .select("id, title, total_weeks")
          .in("id", curriculumProgramIds)
      : Promise.resolve({
          data: [] as CurriculumProgramRow[],
          error: null,
        }),
    curriculumProgramIds.length > 0
      ? supabaseAdmin
          .from("curriculum_weeks")
          .select(
            "id, curriculum_program_id, week_number, main_theme, itikat_content, siyer_content, ahlak_content, ibadet_content"
          )
          .in("curriculum_program_id", curriculumProgramIds)
          .order("week_number")
      : Promise.resolve({
          data: [] as CurriculumWeekRow[],
          error: null,
        }),
    curriculumAssignmentIds.length > 0
      ? supabaseAdmin
          .from("class_curriculum_week_progress")
          .select(
            "class_curriculum_assignment_id, curriculum_week_id, is_completed"
          )
          .in(
            "class_curriculum_assignment_id",
            curriculumAssignmentIds
          )
      : Promise.resolve({
          data: [] as CurriculumProgressRow[],
          error: null,
        }),
    curriculumAssignmentIds.length > 0
      ? supabaseAdmin
          .from("class_curriculum_lesson_schedule")
          .select(
            "class_curriculum_assignment_id, curriculum_week_id, planned_date, schedule_status"
          )
          .in(
            "class_curriculum_assignment_id",
            curriculumAssignmentIds
          )
      : Promise.resolve({
          data: [] as CurriculumScheduleRow[],
          error: null,
        }),
  ]);

  const enrollments =
    (enrollmentsResponse.data ?? []) as EnrollmentRow[];
  const studentIds = Array.from(
    new Set(enrollments.map((enrollment) => enrollment.student_id))
  );

  const studentsResponse =
    studentIds.length > 0
      ? await supabaseAdmin
          .from("students")
          .select("id")
          .in("id", studentIds)
          .eq("is_active", true)
      : { data: [] as StudentRow[], error: null };

  const baseDatabaseError =
    assignmentsResponse.error ||
    classesResponse.error ||
    enrollmentsResponse.error ||
    attendanceResponse.error ||
    curriculumAssignmentsResponse.error ||
    curriculumProgramsResponse.error ||
    curriculumWeeksResponse.error ||
    curriculumProgressResponse.error ||
    curriculumScheduleResponse.error ||
    studentsResponse.error;

  const classes = (classesResponse.data ?? []) as ClassRoom[];
  const students = (studentsResponse.data ?? []) as StudentRow[];
  const attendanceRecords =
    (attendanceResponse.data ?? []) as AttendanceRecord[];
  const activeStudentIds = new Set(students.map((student) => student.id));
  const studentIdsByClassId = new Map<string, Set<string>>();

  enrollments.forEach((enrollment) => {
    if (!enrollment.class_id || !activeStudentIds.has(enrollment.student_id)) {
      return;
    }

    const currentIds =
      studentIdsByClassId.get(enrollment.class_id) ?? new Set<string>();
    currentIds.add(enrollment.student_id);
    studentIdsByClassId.set(enrollment.class_id, currentIds);
  });

  const validAttendanceRecords = attendanceRecords.filter(
    (record) =>
      activeStudentIds.has(record.student_id) &&
      assignedClassIds.includes(record.class_id)
  );

  const classAttendanceRows = classes.map((classRoom) => {
    const expectedStudentIds =
      studentIdsByClassId.get(classRoom.id) ?? new Set<string>();
    const classRecords = validAttendanceRecords.filter(
      (record) =>
        record.class_id === classRoom.id &&
        expectedStudentIds.has(record.student_id)
    );
    const recordedCount = new Set(
      classRecords.map((record) => record.student_id)
    ).size;
    const expectedCount = expectedStudentIds.size;

    return {
      classRoom,
      expectedCount,
      recordedCount,
      presentCount: classRecords.filter((record) => record.status === "present")
        .length,
      absentCount: classRecords.filter((record) => record.status === "absent")
        .length,
      excusedCount: classRecords.filter(
        (record) => record.status === "excused"
      ).length,
      lateCount: classRecords.filter((record) => record.status === "late")
        .length,
      isComplete: expectedCount > 0 && recordedCount >= expectedCount,
    };
  });

  const curriculumPrograms =
    (curriculumProgramsResponse.data ?? []) as CurriculumProgramRow[];
  const curriculumWeeks =
    (curriculumWeeksResponse.data ?? []) as CurriculumWeekRow[];
  const curriculumProgressRows =
    (curriculumProgressResponse.data ?? []) as CurriculumProgressRow[];
  const curriculumScheduleRows =
    (curriculumScheduleResponse.data ?? []) as CurriculumScheduleRow[];

  const curriculumAssignmentByClassId = new Map(
    curriculumAssignments.map((assignment) => [assignment.class_id, assignment])
  );
  const curriculumProgramById = new Map(
    curriculumPrograms.map((program) => [program.id, program])
  );
  const curriculumWeekById = new Map(
    curriculumWeeks.map((week) => [week.id, week])
  );
  const attendanceByClassId = new Map(
    classAttendanceRows.map((row) => [row.classRoom.id, row])
  );

  const curriculumRows = classes.map((classRoom) => {
    const assignment = curriculumAssignmentByClassId.get(classRoom.id);
    const attendanceRow = attendanceByClassId.get(classRoom.id);

    if (!assignment) {
      return {
        classRoom,
        assignment: null,
        program: null,
        focusWeek: null,
        nextWeek: null,
        lessonDate: null,
        isThisWeek: false,
        completedCount: 0,
        totalWeeks: 0,
        progressPercentage: 0,
        attendanceState:
          !attendanceRow || attendanceRow.expectedCount === 0
            ? "no-students"
            : attendanceRow.isComplete
              ? "complete"
              : "pending",
      } as const;
    }

    const program = curriculumProgramById.get(
      assignment.curriculum_program_id
    );
    const weeks = curriculumWeeks
      .filter(
        (week) =>
          week.curriculum_program_id === assignment.curriculum_program_id
      )
      .sort((first, second) => first.week_number - second.week_number);
    const progressByWeekId = new Map(
      curriculumProgressRows
        .filter(
          (progress) =>
            progress.class_curriculum_assignment_id === assignment.id
        )
        .map((progress) => [progress.curriculum_week_id, progress])
    );
    const plannedSchedules = curriculumScheduleRows
      .filter(
        (schedule) =>
          schedule.class_curriculum_assignment_id === assignment.id &&
          schedule.schedule_status === "planned" &&
          Boolean(schedule.planned_date)
      )
      .sort((first, second) =>
        (first.planned_date ?? "").localeCompare(second.planned_date ?? "")
      );
    const thisWeekSchedule = plannedSchedules.find(
      (schedule) =>
        Boolean(schedule.planned_date) &&
        schedule.planned_date! >= weekRange.start &&
        schedule.planned_date! <= weekRange.end
    );
    const nextScheduledLesson = plannedSchedules.find(
      (schedule) =>
        Boolean(schedule.planned_date) && schedule.planned_date! >= today
    );
    const focusSchedule = thisWeekSchedule ?? nextScheduledLesson ?? null;
    const firstIncompleteWeek = weeks.find(
      (week) => !progressByWeekId.get(week.id)?.is_completed
    );
    const focusWeek = focusSchedule
      ? curriculumWeekById.get(focusSchedule.curriculum_week_id) ?? null
      : firstIncompleteWeek ?? null;
    const nextWeek =
      focusWeek === null
        ? null
        : weeks.find(
            (week) =>
              week.week_number > focusWeek.week_number &&
              !progressByWeekId.get(week.id)?.is_completed
          ) ?? null;
    const completedCount = weeks.filter(
      (week) => progressByWeekId.get(week.id)?.is_completed
    ).length;
    const totalWeeks = program?.total_weeks ?? weeks.length;
    const progressPercentage =
      totalWeeks > 0
        ? Math.min(Math.round((completedCount / totalWeeks) * 100), 100)
        : 0;

    return {
      classRoom,
      assignment,
      program: program ?? null,
      focusWeek,
      nextWeek,
      lessonDate: focusSchedule?.planned_date ?? null,
      isThisWeek: Boolean(thisWeekSchedule),
      completedCount,
      totalWeeks,
      progressPercentage,
      attendanceState:
        !attendanceRow || attendanceRow.expectedCount === 0
          ? "no-students"
          : attendanceRow.isComplete
            ? "complete"
            : "pending",
    } as const;
  });

  const focusWeekIds = Array.from(
    new Set(
      curriculumRows
        .map((row) => row.focusWeek?.id)
        .filter((weekId): weekId is string => Boolean(weekId))
    )
  );
  const activeAssignedStudentIds = Array.from(activeStudentIds);

  const [
    curriculumAssessmentsResponse,
    memorizationProgressResponse,
    quranReadingProfilesResponse,
  ] = await Promise.all([
    curriculumAssignmentIds.length > 0 && focusWeekIds.length > 0
      ? supabaseAdmin
          .from("student_curriculum_assessments")
          .select(
            "student_id, class_curriculum_assignment_id, curriculum_week_id, subject_area, status"
          )
          .in("class_curriculum_assignment_id", curriculumAssignmentIds)
          .in("curriculum_week_id", focusWeekIds)
      : Promise.resolve({
          data: [] as CurriculumAssessmentRow[],
          error: null,
        }),
    activeAssignedStudentIds.length > 0
      ? supabaseAdmin
          .from("student_memorization_progress")
          .select("student_id, status")
          .in("student_id", activeAssignedStudentIds)
          .eq("status", "learning")
      : Promise.resolve({
          data: [] as MemorizationProgressRow[],
          error: null,
        }),
    activeAssignedStudentIds.length > 0
      ? supabaseAdmin
          .from("student_quran_reading_profiles")
          .select("student_id, quran_started_at, last_reading_date")
          .in("student_id", activeAssignedStudentIds)
      : Promise.resolve({
          data: [] as QuranReadingProfileRow[],
          error: null,
        }),
  ]);

  const curriculumAssessments =
    (curriculumAssessmentsResponse.data ?? []) as CurriculumAssessmentRow[];
  const memorizationProgressRows =
    (memorizationProgressResponse.data ?? []) as MemorizationProgressRow[];
  const quranReadingProfiles =
    (quranReadingProfilesResponse.data ?? []) as QuranReadingProfileRow[];
  const quranProfileByStudentId = new Map(
    quranReadingProfiles.map((profile) => [profile.student_id, profile])
  );
  const quranOverdueCutoff = getDateDaysAgo(today, 30);

  const weeklyPriorityRows = curriculumRows.map((row) => {
    const classStudentIds = studentIdsByClassId.get(row.classRoom.id) ?? new Set<string>();
    const classStudentIdList = Array.from(classStudentIds);
    const assessmentRows =
      row.assignment && row.focusWeek
        ? curriculumAssessments.filter(
            (assessment) =>
              assessment.class_curriculum_assignment_id === row.assignment!.id &&
              assessment.curriculum_week_id === row.focusWeek!.id &&
              classStudentIds.has(assessment.student_id)
          )
        : [];
    const assessedSubjectsByStudentId = new Map<string, Set<string>>();

    assessmentRows.forEach((assessment) => {
      const subjects =
        assessedSubjectsByStudentId.get(assessment.student_id) ?? new Set<string>();
      subjects.add(assessment.subject_area);
      assessedSubjectsByStudentId.set(assessment.student_id, subjects);
    });

    const pendingAssessmentStudentCount = row.focusWeek
      ? classStudentIdList.filter(
          (studentId) =>
            (assessedSubjectsByStudentId.get(studentId)?.size ?? 0) < 4
        ).length
      : 0;
    const reviewNeededStudentCount = new Set(
      assessmentRows
        .filter((assessment) => assessment.status === "review_needed")
        .map((assessment) => assessment.student_id)
    ).size;
    const memorizationLearningStudentCount = new Set(
      memorizationProgressRows
        .filter((progress) => classStudentIds.has(progress.student_id))
        .map((progress) => progress.student_id)
    ).size;
    const quranOverdueStudentCount = classStudentIdList.filter((studentId) => {
      const profile = quranProfileByStudentId.get(studentId);

      if (!profile?.quran_started_at) {
        return false;
      }

      return (
        !profile.last_reading_date ||
        profile.last_reading_date < quranOverdueCutoff
      );
    }).length;
    const attentionCount =
      (row.attendanceState === "pending" ? 1 : 0) +
      (pendingAssessmentStudentCount > 0 ? 1 : 0) +
      (reviewNeededStudentCount > 0 ? 1 : 0) +
      (quranOverdueStudentCount > 0 ? 1 : 0);

    return {
      ...row,
      studentCount: classStudentIds.size,
      pendingAssessmentStudentCount,
      reviewNeededStudentCount,
      memorizationLearningStudentCount,
      quranOverdueStudentCount,
      attentionCount,
    };
  });

  const databaseError =
    baseDatabaseError ||
    curriculumAssessmentsResponse.error ||
    memorizationProgressResponse.error ||
    quranReadingProfilesResponse.error;

  if (databaseError) {
    console.error("[Teacher dashboard database error]", {
      assignmentsError: assignmentsResponse.error,
      classesError: classesResponse.error,
      enrollmentsError: enrollmentsResponse.error,
      attendanceError: attendanceResponse.error,
      curriculumAssignmentsError: curriculumAssignmentsResponse.error,
      curriculumProgramsError: curriculumProgramsResponse.error,
      curriculumWeeksError: curriculumWeeksResponse.error,
      curriculumProgressError: curriculumProgressResponse.error,
      curriculumScheduleError: curriculumScheduleResponse.error,
      studentsError: studentsResponse.error,
      curriculumAssessmentsError: curriculumAssessmentsResponse.error,
      memorizationProgressError: memorizationProgressResponse.error,
      quranReadingProfilesError: quranReadingProfilesResponse.error,
    });
  }

  const totalStudentCount = new Set(
    Array.from(studentIdsByClassId.values()).flatMap((ids) => Array.from(ids))
  ).size;
  const completedClassCount = classAttendanceRows.filter(
    (row) => row.isComplete
  ).length;
  const attentionCount = validAttendanceRecords.filter(
    (record) => record.status !== "present"
  ).length;

  const summaryCards: SummaryCard[] = [
    {
      title: copy.stats.classes,
      value: classes.length.toString(),
      description: copy.stats.classesDescription,
      tone: "violet",
    },
    {
      title: copy.stats.students,
      value: totalStudentCount.toString(),
      description: copy.stats.studentsDescription,
      tone: "blue",
    },
    {
      title: copy.stats.completed,
      value: `${completedClassCount}/${classes.length}`,
      description: copy.stats.completedDescription,
      tone: completedClassCount === classes.length ? "emerald" : "amber",
    },
    {
      title: copy.stats.attention,
      value: attentionCount.toString(),
      description: copy.stats.attentionDescription,
      tone: attentionCount > 0 ? "red" : "emerald",
    },
  ];

  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1440px]">
        <PageHeader
          className="mb-6"
          eyebrow={copy.eyebrow}
          title={copy.dashboardTitle}
          description={copy.description}
          actions={
            <>
              <Link
                href={`/yoklama?date=${attendanceDate}`}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-violet-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-violet-700"
              >
                {copy.attendanceAction}
              </Link>
              <Link
                href="/siniflar"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#264253]/20 bg-[#edf4f7] px-5 py-3 text-sm font-bold text-[#264253] transition hover:bg-[#dfecef]"
              >
                {copy.classesAction}
              </Link>
            </>
          }
        />

        {databaseError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">{copy.databaseErrorTitle}</p>
            <p className="mt-1 text-sm leading-6">
              {copy.databaseErrorDescription}
            </p>
          </div>
        )}

        <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {summaryCards.map((card) => (
            <StatCard
              key={card.title}
              title={card.title}
              value={card.value}
              description={card.description}
              tone={card.tone}
              className="min-w-0 p-5"
            />
          ))}
        </section>

        <SectionCard
          className="mb-6"
          eyebrow={copy.quickEyebrow}
          title={copy.quickTitle}
          description={copy.quickDescription}
        >
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <QuickLink
              href="/siniflar"
              title={copy.actions.classes}
              description={copy.actions.classesDescription}
              tone="violet"
            />
            <QuickLink
              href="/ogrenciler"
              title={copy.actions.students}
              description={copy.actions.studentsDescription}
              tone="blue"
            />
            <QuickLink
              href={`/yoklama?date=${attendanceDate}`}
              title={copy.actions.attendance}
              description={copy.actions.attendanceDescription}
              tone="brand"
            />
          </div>
        </SectionCard>

        <SectionCard
          className="mb-6"
          eyebrow={copy.weeklyFocus.eyebrow}
          title={copy.weeklyFocus.title}
          description={copy.weeklyFocus.description}
        >
          <div className="grid gap-4 xl:grid-cols-2">
            {weeklyPriorityRows.map((row) => {
              const attendanceLabel =
                row.attendanceState === "complete"
                  ? copy.weeklyFocus.attendanceComplete
                  : row.attendanceState === "pending"
                    ? copy.weeklyFocus.attendancePending
                    : copy.weeklyFocus.noStudents;
              const attendanceTone =
                row.attendanceState === "complete"
                  ? "success"
                  : row.attendanceState === "pending"
                    ? "warning"
                    : "neutral";
              const focusLabel = row.isThisWeek
                ? copy.weeklyFocus.thisWeek
                : copy.weeklyFocus.nextLesson;

              return (
                <article
                  key={row.classRoom.id}
                  className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <p className="text-xs font-black tracking-[0.14em] text-violet-600">
                        {row.classRoom.academic_year}
                      </p>
                      <h3 className="mt-1 truncate text-lg font-black text-slate-950">
                        {row.classRoom.name}
                      </h3>
                      {row.focusWeek ? (
                        <p className="mt-1 text-sm font-semibold leading-6 text-slate-600">
                          {focusLabel} · {copy.weeklyFocus.week} {row.focusWeek.week_number} ·{" "}
                          {row.focusWeek.main_theme}
                        </p>
                      ) : (
                        <p className="mt-1 text-sm font-semibold text-slate-500">
                          {copy.weeklyFocus.noCurriculum}
                        </p>
                      )}
                    </div>

                    <StatusPill tone={row.attentionCount > 0 ? "warning" : "success"}>
                      {row.attentionCount > 0
                        ? interpolateCount(copy.weeklyFocus.attention, row.attentionCount)
                        : copy.weeklyFocus.ready}
                    </StatusPill>
                  </div>

                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <p className="text-xs font-black tracking-[0.08em] text-slate-500">
                        {copy.weeklyFocus.curriculum}
                      </p>
                      <p className="mt-1 text-sm font-black text-slate-900">
                        {row.focusWeek
                          ? `${copy.weeklyFocus.week} ${row.focusWeek.week_number} · ${row.completedCount}/${row.totalWeeks}`
                          : copy.weeklyFocus.noCurriculum}
                      </p>
                      {row.focusWeek && (
                        <p className="mt-1 text-xs font-semibold text-slate-500">
                          {copy.weeklyFocus.curriculumPending}
                        </p>
                      )}
                    </div>

                    <div className="rounded-xl border border-sky-100 bg-sky-50 p-3">
                      <p className="text-xs font-black tracking-[0.08em] text-sky-700">
                        {copy.weeklyFocus.assessment}
                      </p>
                      <p className="mt-1 text-sm font-black text-sky-950">
                        {!row.focusWeek
                          ? copy.weeklyFocus.noCurriculum
                          : row.pendingAssessmentStudentCount > 0
                            ? interpolateCount(
                                copy.weeklyFocus.assessmentPending,
                                row.pendingAssessmentStudentCount
                              )
                            : copy.weeklyFocus.assessmentComplete}
                      </p>
                      {row.reviewNeededStudentCount > 0 && (
                        <p className="mt-1 text-xs font-bold text-amber-700">
                          {interpolateCount(
                            copy.weeklyFocus.reviewNeeded,
                            row.reviewNeededStudentCount
                          )}
                        </p>
                      )}
                    </div>

                    <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-3">
                      <p className="text-xs font-black tracking-[0.08em] text-emerald-700">
                        {copy.weeklyFocus.memorization}
                      </p>
                      <p className="mt-1 text-sm font-black text-emerald-950">
                        {row.memorizationLearningStudentCount > 0
                          ? interpolateCount(
                              copy.weeklyFocus.memorizationLearning,
                              row.memorizationLearningStudentCount
                            )
                          : copy.weeklyFocus.memorizationClear}
                      </p>
                    </div>

                    <div className="rounded-xl border border-amber-100 bg-amber-50 p-3">
                      <p className="text-xs font-black tracking-[0.08em] text-amber-700">
                        {copy.weeklyFocus.quran}
                      </p>
                      <p className="mt-1 text-sm font-black text-amber-950">
                        {row.quranOverdueStudentCount > 0
                          ? interpolateCount(
                              copy.weeklyFocus.quranOverdue,
                              row.quranOverdueStudentCount
                            )
                          : copy.weeklyFocus.quranClear}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="text-xs font-black text-slate-500">
                      {copy.weeklyFocus.attendance}:
                    </span>
                    <StatusPill tone={attendanceTone}>{attendanceLabel}</StatusPill>
                    <span className="text-xs font-semibold text-slate-400">
                      {row.studentCount} {copy.studentCount.toLocaleLowerCase()}
                    </span>
                  </div>

                  <div className="mt-4 grid gap-2 border-t border-slate-100 pt-4 sm:grid-cols-3">
                    <Link
                      href={
                        row.focusWeek
                          ? `/siniflar/${row.classRoom.id}/mufredat?week=${row.focusWeek.week_number}`
                          : `/siniflar/${row.classRoom.id}/mufredat`
                      }
                      className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[#264253]/20 bg-[#edf4f7] px-3 text-center text-sm font-bold text-[#264253] transition hover:bg-[#dfecef]"
                    >
                      {copy.weeklyFocus.openWeek}
                    </Link>
                    {row.focusWeek ? (
                      <Link
                        href={`/siniflar/${row.classRoom.id}/mufredat/${row.focusWeek.id}/degerlendirmeler`}
                        className="inline-flex min-h-10 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 px-3 text-center text-sm font-bold text-sky-700 transition hover:bg-sky-100"
                      >
                        {copy.weeklyFocus.assessStudents}
                      </Link>
                    ) : (
                      <span className="hidden sm:block" />
                    )}
                    <Link
                      href={`/siniflar/${row.classRoom.id}/ezber-kuran`}
                      className="inline-flex min-h-10 items-center justify-center rounded-xl bg-emerald-600 px-3 text-center text-sm font-bold text-white transition hover:bg-emerald-700"
                    >
                      {copy.weeklyFocus.openQuran}
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </SectionCard>

        <SectionCard
          className="mb-6"
          eyebrow={copy.curriculumSection.eyebrow}
          title={copy.curriculumSection.title}
          description={copy.curriculumSection.description}
        >
          <div className="grid gap-4 xl:grid-cols-2">
            {curriculumRows.map((row) => {
              const attendanceLabel =
                row.attendanceState === "complete"
                  ? copy.curriculumSection.attendanceComplete
                  : row.attendanceState === "pending"
                    ? copy.curriculumSection.attendancePending
                    : copy.curriculumSection.noStudents;
              const attendanceTone =
                row.attendanceState === "complete"
                  ? "success"
                  : row.attendanceState === "pending"
                    ? "warning"
                    : "neutral";

              if (!row.assignment || !row.program) {
                return (
                  <article
                    key={row.classRoom.id}
                    className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-black tracking-[0.14em] text-violet-600">
                          {row.classRoom.academic_year}
                        </p>
                        <h3 className="mt-1 truncate text-lg font-black text-slate-950">
                          {row.classRoom.name}
                        </h3>
                        <p className="mt-1 text-sm text-slate-500">
                          {row.classRoom.meeting_day} ·{" "}
                          {formatTime(row.classRoom.start_time)}–
                          {formatTime(row.classRoom.end_time)}
                        </p>
                      </div>
                      <StatusPill tone="neutral">
                        {copy.curriculumSection.noCurriculum}
                      </StatusPill>
                    </div>

                    <p className="mt-4 text-sm leading-6 text-slate-600">
                      {copy.curriculumSection.noCurriculumDescription}
                    </p>

                    <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
                      <StatusPill tone={attendanceTone}>
                        {attendanceLabel}
                      </StatusPill>
                      <Link
                        href={`/siniflar/${row.classRoom.id}`}
                        className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
                      >
                        {copy.classDetail}
                      </Link>
                    </div>
                  </article>
                );
              }

              const isFinished = row.focusWeek === null;
              const lessonStatusLabel = isFinished
                ? copy.curriculumSection.finished
                : row.lessonDate
                  ? row.isThisWeek
                    ? copy.curriculumSection.thisWeek
                    : copy.curriculumSection.nextLesson
                  : copy.curriculumSection.dateNotPlanned;
              const lessonStatusTone = isFinished
                ? "success"
                : row.lessonDate
                  ? row.isThisWeek
                    ? "info"
                    : "neutral"
                  : "warning";

              return (
                <article
                  key={row.classRoom.id}
                  className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-black tracking-[0.14em] text-violet-600">
                        {row.classRoom.academic_year}
                      </p>
                      <h3 className="mt-1 truncate text-lg font-black text-slate-950">
                        {row.classRoom.name}
                      </h3>
                      <p className="mt-1 truncate text-sm font-semibold text-slate-500">
                        {row.program.title}
                      </p>
                    </div>
                    <StatusPill tone={lessonStatusTone}>
                      {lessonStatusLabel}
                    </StatusPill>
                  </div>

                  <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <p className="font-black text-slate-800">
                        {row.lessonDate
                          ? formatDate(row.lessonDate, locale)
                          : isFinished
                            ? copy.curriculumSection.finishedDescription
                            : copy.curriculumSection.dateNotPlanned}
                      </p>
                      <span className="font-black text-[#264253]">
                        {copy.curriculumSection.progress}:{" "}
                        {row.completedCount}/{row.totalWeeks}
                      </span>
                    </div>
                    <div
                      className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={row.totalWeeks}
                      aria-valuenow={row.completedCount}
                    >
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{ width: `${row.progressPercentage}%` }}
                      />
                    </div>
                  </div>

                  {row.focusWeek ? (
                    <>
                      <div className="mt-4">
                        <p className="text-xs font-black tracking-[0.12em] text-slate-500">
                          {copy.curriculumSection.week}{" "}
                          {row.focusWeek.week_number}
                        </p>
                        <h4 className="mt-1 text-base font-black leading-6 text-slate-950">
                          {row.focusWeek.main_theme}
                        </h4>
                      </div>

                      <div className="mt-4 grid gap-2 sm:grid-cols-2">
                        {[
                          {
                            label: copy.curriculumSection.subjects.itikat,
                            value: row.focusWeek.itikat_content,
                          },
                          {
                            label: copy.curriculumSection.subjects.siyer,
                            value: row.focusWeek.siyer_content,
                          },
                          {
                            label: copy.curriculumSection.subjects.ahlak,
                            value: row.focusWeek.ahlak_content,
                          },
                          {
                            label: copy.curriculumSection.subjects.ibadet,
                            value: row.focusWeek.ibadet_content,
                          },
                        ].map((subject) => (
                          <div
                            key={subject.label}
                            className="min-w-0 rounded-xl border border-slate-100 bg-slate-50 p-3"
                          >
                            <p className="text-xs font-black text-violet-700">
                              {subject.label}
                            </p>
                            <p className="mt-1 max-h-12 overflow-hidden text-sm leading-6 text-slate-700">
                              {subject.value}
                            </p>
                          </div>
                        ))}
                      </div>

                      {row.nextWeek && (
                        <div className="mt-3 rounded-xl border border-blue-100 bg-blue-50 px-3 py-2 text-sm text-blue-900">
                          <span className="font-black">
                            {copy.curriculumSection.nextTopic}:{" "}
                          </span>
                          {copy.curriculumSection.week}{" "}
                          {row.nextWeek.week_number} · {row.nextWeek.main_theme}
                        </div>
                      )}
                    </>
                  ) : (
                    <p className="mt-4 text-sm leading-6 text-emerald-800">
                      {copy.curriculumSection.finishedDescription}
                    </p>
                  )}

                  <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
                    <StatusPill tone={attendanceTone}>
                      {attendanceLabel}
                    </StatusPill>

                    <Link
                      href={
                        row.focusWeek
                          ? `/siniflar/${row.classRoom.id}/mufredat?week=${row.focusWeek.week_number}`
                          : `/siniflar/${row.classRoom.id}/mufredat`
                      }
                      className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[#264253] px-4 text-sm font-bold text-white transition hover:bg-[#1d3441]"
                    >
                      {copy.curriculumSection.openWeek}
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </SectionCard>

        <SectionCard
          eyebrow={copy.attendanceEyebrow}
          title={copy.attendanceTitle}
          description={`${copy.attendanceDescription} · ${formatDate(
            attendanceDate,
            locale
          )}`}
        >
          {classAttendanceRows.length > 0 ? (
            <div className="grid gap-4 lg:grid-cols-2">
              {classAttendanceRows.map((row) => {
                const hasStudents = row.expectedCount > 0;
                const statusLabel = !hasStudents
                  ? copy.noStudents
                  : row.isComplete
                    ? copy.complete
                    : copy.pending;
                const statusTone = !hasStudents
                  ? "neutral"
                  : row.isComplete
                    ? "success"
                    : "warning";

                return (
                  <article
                    key={row.classRoom.id}
                    className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-black tracking-[0.14em] text-violet-600">
                          {row.classRoom.academic_year}
                        </p>
                        <h3 className="mt-1 truncate text-lg font-black text-slate-950">
                          {row.classRoom.name}
                        </h3>
                        <p className="mt-1 text-sm text-slate-500">
                          {row.classRoom.meeting_day} · {formatTime(row.classRoom.start_time)}–
                          {formatTime(row.classRoom.end_time)}
                        </p>
                      </div>
                      <StatusPill tone={statusTone}>{statusLabel}</StatusPill>
                    </div>

                    <div className="mt-4 grid grid-cols-3 gap-2">
                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-xs text-slate-500">
                          {copy.studentCount}
                        </p>
                        <p className="mt-1 text-lg font-black">
                          {row.expectedCount}
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-xs text-slate-500">
                          {copy.recordedCount}
                        </p>
                        <p className="mt-1 text-lg font-black">
                          {row.recordedCount}
                        </p>
                      </div>
                      <div className="rounded-xl bg-red-50 p-3">
                        <p className="text-xs text-red-600">{copy.absent}</p>
                        <p className="mt-1 text-lg font-black text-red-700">
                          {row.absentCount}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold">
                      <span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-700">
                        {copy.present}: {row.presentCount}
                      </span>
                      <span className="rounded-full bg-amber-50 px-3 py-1 text-amber-700">
                        {copy.excused}: {row.excusedCount}
                      </span>
                      <span className="rounded-full bg-violet-50 px-3 py-1 text-violet-700">
                        {copy.late}: {row.lateCount}
                      </span>
                    </div>

                    <div className="mt-4 grid gap-2 sm:grid-cols-3">
                      <Link
                        href={`/siniflar/${row.classRoom.id}`}
                        className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-center text-sm font-bold text-slate-700 transition hover:bg-slate-50"
                      >
                        {copy.classDetail}
                      </Link>
                      <Link
                        href={`/siniflar/${row.classRoom.id}/mufredat`}
                        className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[#264253]/20 bg-[#edf4f7] px-3 text-center text-sm font-bold text-[#264253] transition hover:bg-[#dfecef]"
                      >
                        {copy.curriculum}
                      </Link>
                      <Link
                        href={`/siniflar/${row.classRoom.id}/yoklama?date=${attendanceDate}`}
                        className="inline-flex min-h-10 items-center justify-center rounded-xl bg-violet-600 px-3 text-center text-sm font-bold text-white transition hover:bg-violet-700"
                      >
                        {copy.takeAttendance}
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <EmptyState
              title={copy.noAssignmentTitle}
              description={copy.noAssignmentDescription}
            />
          )}
        </SectionCard>
      </div>
    </main>
  );
}