import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { requirePermission } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { restoreTeacher } from "./actions";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import ToastNotification from "@/components/ui/ToastNotification";
import StatusPill from "@/components/ui/StatusPill";
import TeacherAccordionList, {
  InactiveTeacherAccordionList,
  type TeacherAccordionItem,
  type InactiveTeacherAccordionItem,
} from "@/components/people/TeacherAccordionList";

type Teacher = {
  id: string;
  display_name: string;
  phone: string | null;
  email: string | null;
  start_date: string | null;
  is_active: boolean;
  inactive_at: string | null;
  inactive_reason: string | null;
};

type ClassRoom = {
  id: string;
  name: string;
  meeting_day: string;
  start_time: string;
  end_time: string;
};

type Assignment = {
  class_id: string;
  teacher_id: string;
  assignment_role: "responsible_tdb" | "quran_teacher";
};

type Enrollment = {
  student_id: string;
  class_id: string | null;
};

type Student = {
  id: string;
};

type AssignedClass = {
  id: string;
  name: string;
  meeting_day: string;
  start_time: string;
  end_time: string;
  roles: string[];
  studentCount: number;
};

type TeachersPageProps = {
  searchParams: Promise<{
    success?: string;
    error?: string;
  }>;
};

type SummaryCard = {
  title: string;
  value: string;
  description: string;
  tone:
    | "slate"
    | "brand"
    | "blue"
    | "emerald"
    | "red"
    | "amber"
    | "violet";
};

type Locale = "tr" | "de";

function roleLabel(
  role: Assignment["assignment_role"],
  locale: Locale
) {
  if (locale === "de") {
    return role === "responsible_tdb"
      ? "Verantwortlich / Religiöse Grundbildung"
      : "Koranlehrkraft";
  }

  return role === "responsible_tdb"
    ? "Sorumlu / Temel Dini Bilgiler"
    : "Kur’an Öğretmeni";
}

function formatDate(
  dateValue: string | null,
  locale: Locale,
  unspecified: string
) {
  if (!dateValue) {
    return unspecified;
  }

  const date = new Date(`${dateValue}T12:00:00`);

  if (Number.isNaN(date.getTime())) {
    return unspecified;
  }

  return new Intl.DateTimeFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    {
      day: "2-digit",
      month: "long",
      year: "numeric",
    }
  ).format(date);
}

function getSuccessMessage(
  success: string | undefined,
  locale: Locale
) {
  const messages =
    locale === "de"
      ? {
          "teacher-created":
            "Lehrkraft wurde erfolgreich erstellt. Die Klassenzuweisung kann jetzt in der Klassendetailansicht vorgenommen werden.",
          "teacher-updated":
            "Die Angaben der Lehrkraft wurden erfolgreich aktualisiert.",
          "teacher-deactivated":
            "Die Lehrkraft wurde deaktiviert. Aktive Klassenzuweisungen und der Systemzugang wurden beendet.",
          "teacher-restored":
            "Die Lehrkraft wurde wieder aktiviert. Klassenzuweisung und Benutzerzugang müssen separat eingerichtet werden.",
          "teacher-deleted":
            "Die Lehrkraft wurde vollständig gelöscht.",
        }
      : {
          "teacher-created":
            "Öğretmen başarıyla oluşturuldu. Şimdi sınıf detayından görev ataması yapabilirsin.",
          "teacher-updated":
            "Öğretmen bilgileri başarıyla güncellendi.",
          "teacher-deactivated":
            "Öğretmen pasife alındı. Aktif sınıf görevleri ve sistem erişimi kapatıldı.",
          "teacher-restored":
            "Öğretmen yeniden aktif hâle getirildi. Sınıf görevi ve kullanıcı erişimi ayrıca tanımlanmalıdır.",
          "teacher-deleted":
            "Öğretmen tamamen silindi.",
        };

  return success
    ? messages[success as keyof typeof messages] ?? null
    : null;
}

export default async function TeachersPage({
  searchParams,
}: TeachersPageProps) {
  const [currentUser, localeValue, auditT] = await Promise.all([
    requirePermission("education.teachers.view"),
    getLocale(),
    getTranslations("FinalI18nAudit8.teachers"),
  ]);

  const locale: Locale =
    localeValue === "de" ? "de" : "tr";

  const canManageTeachers = hasPermission(
    currentUser.role,
    "education.teachers.manage"
  );

  const { success, error: formError } =
    await searchParams;

  const baseCopy =
    locale === "de"
      ? {
          title: "Lehrkräfteteam",
          descriptionManage:
            "Profildaten, Klassenzuweisungen, Schülerzahlen und Archivstatus der Lehrkräfte übersichtlich verwalten.",
          descriptionRead:
            "Lehrkräfteteam, Aufgabenbereiche und zugewiesene Klassen einsehen.",
          addTeacher: "+ Neue Lehrkraft",
          goClasses: "Zu den Klassen",
          readOnly: "Nur lesen",
          operationFailed:
            "Vorgang konnte nicht abgeschlossen werden.",
          databaseTitle:
            "Lehrkräftedaten konnten nicht geladen werden.",
          databaseDescription:
            "Bitte prüfe die Fehlermeldung im VS-Code-Terminal.",
          activeTeacher: "AKTIVE LEHRKRÄFTE",
          activeTeacherDescription:
            "Derzeit aktive Lehrkräfte im System",
          classAssignments: "KLASSENZUWEISUNGEN",
          classAssignmentsDescription:
            "Verantwortungs- und Koranlehrkraft-Aufgaben",
          assignedTeachers: "ZUGEWIESENE LEHRKRÄFTE",
          assignedTeachersDescription:
            "Lehrkräfte mit mindestens einer aktiven Klassenzuweisung",
          archivedTeachers: "ARCHIVIERTE LEHRKRÄFTE",
          archivedTeachersDescription:
            "Lehrkräfte mit erhaltenem Verlauf",
          unassignedTeachers: "OHNE ZUWEISUNG",
          unassignedTeachersDescription:
            "Lehrkräfte ohne aktive Klassenzuweisung",
          sectionEyebrow: "AUFGABENVERTEILUNG",
          sectionTitle: "Aktive Lehrkräfte",
          sectionDescription: (
            active: number,
            assigned: number
          ) =>
            `${assigned} von ${active} aktiven Lehrkräften haben mindestens eine Klassenzuweisung.`,
          emptyActiveTitle:
            "Keine aktive Lehrkraft vorhanden",
          emptyActiveDescription:
            "Im System gibt es derzeit keine aktive Lehrkraft.",
          archiveEyebrow: "LEHRKRÄFTEARCHIV",
          archiveTitle: "Inaktive Lehrkräfte",
          archiveDescription:
            "Frühere Aufgaben bleiben erhalten. Nach einer Reaktivierung müssen Klassenzuweisung und Benutzerzugang separat eingerichtet werden.",
          emptyArchiveTitle:
            "Keine archivierte Lehrkraft vorhanden",
          emptyArchiveDescription:
            "Es gibt derzeit keine deaktivierte Lehrkraft.",
          students: "Schüler",
          classes: "Klassen",
          noAssignment:
            "Noch keine Klassenzuweisung",
          contact: "KONTAKT",
          phone: "Telefon",
          email: "E-Mail",
          startDate: "Startdatum",
          unspecified: "Nicht angegeben",
          assignedClasses: "ZUGEWIESENE KLASSEN",
          noAssignedClasses:
            "Dieser Lehrkraft wurde noch keine Klasse zugewiesen.",
          edit: "Angaben bearbeiten",
          viewStudents: "Schüler anzeigen",
          deactivate: "Deaktivieren",
          deleteCheck: "Löschen / Prüfen",
          searchLabel: "Lehrkraft suchen",
          searchPlaceholder: "Name, Aufgabe oder Klasse suchen...",
          assignmentFilterLabel: "Zuweisungsstatus",
          allAssignments: "Alle Lehrkräfte",
          assignedOnly: "Mit Zuweisung",
          unassignedOnly: "Ohne Zuweisung",
          noFilterResults: "Keine Lehrkraft passt zu den gewählten Filtern.",
          clearFilters: "Filter zurücksetzen",
          inactive: "Inaktiv",
          inactiveDate: "Austrittsdatum",
          reason: "Grund",
          restore: "Reaktivieren",
        }
      : {
          title: "Öğretmen Ekibi",
          descriptionManage:
            "Öğretmenlerin profil bilgilerini, sınıf görevlerini, öğrenci sayılarını ve arşiv durumlarını tek ekrandan yönet.",
          descriptionRead:
            "Öğretmen ekibini, görev alanlarını ve sorumlu oldukları sınıfları görüntüle.",
          addTeacher: "+ Yeni Öğretmen Ekle",
          goClasses: "Sınıflara Git",
          readOnly: "Salt okunur",
          operationFailed:
            "İşlem tamamlanamadı.",
          databaseTitle:
            "Öğretmen verileri alınamadı.",
          databaseDescription:
            "VS Code terminalindeki hata mesajını kontrol et.",
          activeTeacher: "AKTİF ÖĞRETMEN",
          activeTeacherDescription:
            "Sistemde görevli öğretmenler",
          classAssignments: "SINIF ATAMASI",
          classAssignmentsDescription:
            "Sorumlu ve Kur’an öğretmeni görevleri",
          assignedTeachers: "GÖREVLİ ÖĞRETMEN",
          assignedTeachersDescription:
            "En az bir aktif sınıf görevi bulunanlar",
          archivedTeachers: "ARŞİVDEKİ ÖĞRETMEN",
          archivedTeachersDescription:
            "Geçmiş kaydı korunan öğretmenler",
          unassignedTeachers: "ATAMASIZ ÖĞRETMEN",
          unassignedTeachersDescription:
            "Henüz aktif sınıf görevi olmayanlar",
          sectionEyebrow: "GÖREV DAĞILIMI",
          sectionTitle: "Aktif Öğretmenler",
          sectionDescription: (
            active: number,
            assigned: number
          ) =>
            `Aktif ${active} öğretmenden ${assigned} tanesinde sınıf görevi bulunuyor.`,
          emptyActiveTitle:
            "Aktif öğretmen bulunamadı",
          emptyActiveDescription:
            "Sistemde aktif öğretmen kaydı bulunmuyor.",
          archiveEyebrow: "ÖĞRETMEN ARŞİVİ",
          archiveTitle: "Pasif Öğretmenler",
          archiveDescription:
            "Geçmiş görevleri korunur. Yeniden aktif hâle getirilen öğretmene sınıf görevi ve kullanıcı erişimi ayrıca tanımlanmalıdır.",
          emptyArchiveTitle:
            "Arşivlenmiş öğretmen bulunmuyor",
          emptyArchiveDescription:
            "Pasife alınmış öğretmen kaydı bulunmuyor.",
          students: "öğrenci",
          classes: "sınıf",
          noAssignment:
            "Henüz sınıf ataması yok",
          contact: "İLETİŞİM",
          phone: "Telefon",
          email: "E-posta",
          startDate: "Başlangıç",
          unspecified: "Belirtilmemiş",
          assignedClasses: "GÖREV YAPTIĞI SINIFLAR",
          noAssignedClasses:
            "Bu öğretmene henüz sınıf ataması yapılmadı.",
          edit: "Bilgileri Düzenle",
          viewStudents: "Öğrencilerini Gör",
          deactivate: "Pasife Al",
          deleteCheck: "Sil / Kontrol Et",
          searchLabel: "Öğretmen ara",
          searchPlaceholder: "Ad, görev veya sınıf ara...",
          assignmentFilterLabel: "Görev durumu",
          allAssignments: "Tüm öğretmenler",
          assignedOnly: "Görevli",
          unassignedOnly: "Atamasız",
          noFilterResults: "Seçili filtrelere uygun öğretmen bulunamadı.",
          clearFilters: "Filtreleri temizle",
          inactive: "Pasif",
          inactiveDate: "Ayrılma tarihi",
          reason: "Neden",
          restore: "Yeniden Aktifleştir",
        };
  const copy = {
    ...baseCopy,
    eyebrow: auditT("eyebrow"),
  };

  const [
    teachersResponse,
    classesResponse,
    assignmentsResponse,
    enrollmentsResponse,
    studentsResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("teachers")
      .select(
        "id, display_name, phone, email, start_date, is_active, inactive_at, inactive_reason"
      )
      .order("display_name"),

    supabaseAdmin
      .from("classes")
      .select(
        "id, name, meeting_day, start_time, end_time"
      )
      .eq("is_active", true)
      .order("name"),

    supabaseAdmin
      .from("class_teacher_assignments")
      .select(
        "class_id, teacher_id, assignment_role"
      )
      .eq("is_active", true),

    supabaseAdmin
      .from("enrollments")
      .select("student_id, class_id")
      .eq("is_active", true),

    supabaseAdmin
      .from("students")
      .select("id")
      .eq("is_active", true),
  ]);

  const databaseError =
    teachersResponse.error ||
    classesResponse.error ||
    assignmentsResponse.error ||
    enrollmentsResponse.error ||
    studentsResponse.error;

  if (databaseError) {
    console.error("[Öğretmenler sayfası hatası]", {
      teachersError: teachersResponse.error,
      classesError: classesResponse.error,
      assignmentsError:
        assignmentsResponse.error,
      enrollmentsError:
        enrollmentsResponse.error,
      studentsError: studentsResponse.error,
    });
  }

  const teachers =
    (teachersResponse.data ?? []) as Teacher[];
  const activeTeachers = teachers.filter(
    (teacher) => teacher.is_active
  );
  const inactiveTeachers = teachers.filter(
    (teacher) => !teacher.is_active
  );
  const classes =
    (classesResponse.data ?? []) as ClassRoom[];
  const assignments =
    (assignmentsResponse.data ?? []) as Assignment[];
  const enrollments =
    (enrollmentsResponse.data ?? []) as Enrollment[];
  const students =
    (studentsResponse.data ?? []) as Student[];

  const activeStudentIds = new Set(
    students.map((student) => student.id)
  );

  const classById = new Map(
    classes.map((classRoom) => [
      classRoom.id,
      classRoom,
    ])
  );

  const studentIdsByClassId =
    new Map<string, Set<string>>();

  enrollments.forEach((enrollment) => {
    if (
      !enrollment.class_id ||
      !activeStudentIds.has(
        enrollment.student_id
      )
    ) {
      return;
    }

    const currentStudentIds =
      studentIdsByClassId.get(
        enrollment.class_id
      ) ?? new Set<string>();

    currentStudentIds.add(
      enrollment.student_id
    );

    studentIdsByClassId.set(
      enrollment.class_id,
      currentStudentIds
    );
  });

  const assignmentsByTeacherId =
    new Map<string, Assignment[]>();

  assignments.forEach((assignment) => {
    const currentAssignments =
      assignmentsByTeacherId.get(
        assignment.teacher_id
      ) ?? [];

    currentAssignments.push(assignment);

    assignmentsByTeacherId.set(
      assignment.teacher_id,
      currentAssignments
    );
  });

  const teacherCards = activeTeachers.map(
    (teacher) => {
      const teacherAssignments =
        assignmentsByTeacherId.get(
          teacher.id
        ) ?? [];

      const uniqueClassIds = Array.from(
        new Set(
          teacherAssignments.map(
            (assignment) =>
              assignment.class_id
          )
        )
      );

      const assignedClasses:
        AssignedClass[] = [];

      uniqueClassIds.forEach((classId) => {
        const classRoom =
          classById.get(classId);

        if (!classRoom) {
          return;
        }

        const roles = teacherAssignments
          .filter(
            (assignment) =>
              assignment.class_id ===
              classId
          )
          .map((assignment) =>
            roleLabel(
              assignment.assignment_role,
              locale
            )
          );

        assignedClasses.push({
          ...classRoom,
          roles: Array.from(
            new Set(roles)
          ),
          studentCount:
            studentIdsByClassId.get(
              classId
            )?.size ?? 0,
        });
      });

      const studentIds =
        new Set<string>();

      uniqueClassIds.forEach(
        (classId) => {
          const classStudentIds =
            studentIdsByClassId.get(
              classId
            ) ?? new Set();

          classStudentIds.forEach(
            (studentId) =>
              studentIds.add(studentId)
          );
        }
      );

      return {
        ...teacher,
        roles: Array.from(
          new Set(
            teacherAssignments.map(
              (assignment) =>
                roleLabel(
                  assignment.assignment_role,
                  locale
                )
            )
          )
        ),
        assignedClasses,
        classCount:
          assignedClasses.length,
        studentCount: studentIds.size,
      };
    }
  );

  const assignedTeacherCount =
    teacherCards.filter(
      (teacher) =>
        teacher.classCount > 0
    ).length;

  const unassignedTeacherCount =
    teacherCards.filter(
      (teacher) =>
        teacher.classCount === 0
    ).length;

  const summaryCards: SummaryCard[] = [
    {
      title: copy.activeTeacher,
      value:
        activeTeachers.length.toString(),
      description:
        copy.activeTeacherDescription,
      tone: "brand",
    },
    {
      title: copy.classAssignments,
      value:
        assignments.length.toString(),
      description:
        copy.classAssignmentsDescription,
      tone: "violet",
    },
    {
      title: copy.assignedTeachers,
      value:
        assignedTeacherCount.toString(),
      description:
        copy.assignedTeachersDescription,
      tone: "emerald",
    },
    {
      title: canManageTeachers
        ? copy.archivedTeachers
        : copy.unassignedTeachers,
      value: canManageTeachers
        ? inactiveTeachers.length.toString()
        : unassignedTeacherCount.toString(),
      description: canManageTeachers
        ? copy.archivedTeachersDescription
        : copy.unassignedTeachersDescription,
      tone: canManageTeachers
        ? "slate"
        : "amber",
    },
  ];

  const successMessage =
    getSuccessMessage(
      success,
      locale
    );

  const activeAccordionItems:
    TeacherAccordionItem[] =
    teacherCards.map((teacher) => ({
      id: teacher.id,
      displayName:
        teacher.display_name,
      phone: teacher.phone,
      email: teacher.email,
      startDateLabel: formatDate(
        teacher.start_date,
        locale,
        copy.unspecified
      ),
      roles: teacher.roles,
      classCount: teacher.classCount,
      studentCount:
        teacher.studentCount,
      assignedClasses:
        teacher.assignedClasses.map(
          (classRoom) => ({
            id: classRoom.id,
            name: classRoom.name,
            roles: classRoom.roles,
            meetingDay:
              classRoom.meeting_day,
            startTime:
              classRoom.start_time.slice(
                0,
                5
              ),
            endTime:
              classRoom.end_time.slice(
                0,
                5
              ),
            studentCount:
              classRoom.studentCount,
          })
        ),
    }));

  const inactiveAccordionItems:
    InactiveTeacherAccordionItem[] =
    inactiveTeachers.map((teacher) => ({
      id: teacher.id,
      displayName:
        teacher.display_name,
      phone: teacher.phone,
      email: teacher.email,
      startDateLabel: formatDate(
        teacher.start_date,
        locale,
        copy.unspecified
      ),
      inactiveDateLabel: formatDate(
        teacher.inactive_at,
        locale,
        copy.unspecified
      ),
      inactiveReason:
        teacher.inactive_reason,
    }));

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
      <div className="mx-auto max-w-[1500px]">
        <PageHeader
          eyebrow={copy.eyebrow}
          title={copy.title}
          description={
            canManageTeachers
              ? copy.descriptionManage
              : copy.descriptionRead
          }
          actions={
            canManageTeachers ? (
              <div className="flex flex-wrap justify-end gap-2">
                <Link
                  href="/ogretmenler/yeni"
                  className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[#264253] px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#1f3644] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#264253]/30"
                >
                  {copy.addTeacher}
                </Link>

                <Link
                  href="/siniflar"
                  className="inline-flex min-h-12 items-center justify-center rounded-xl border border-[#264253]/20 bg-[#edf4f7] px-4 py-3 text-sm font-bold text-[#264253] transition hover:border-[#264253]/30 hover:bg-[#dfecef] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#264253]/20"
                >
                  {copy.goClasses}
                </Link>
              </div>
            ) : (
              <StatusPill tone="info">
                {copy.readOnly}
              </StatusPill>
            )
          }
        />

        {canManageTeachers &&
          successMessage && (
            <ToastNotification
              type="success"
              title={successMessage}
            />
          )}

        {canManageTeachers &&
          formError && (
            <ToastNotification
              type="error"
              title={
                copy.operationFailed
              }
              description={formError}
            />
          )}

        {databaseError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">
              {copy.databaseTitle}
            </p>
            <p className="mt-1 text-sm">
              {copy.databaseDescription}
            </p>
          </div>
        )}

        <section className="mb-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {summaryCards.map(
            (card) => (
              <StatCard
                key={card.title}
                title={card.title}
                value={card.value}
                description={
                  card.description
                }
                tone={card.tone}
              />
            )
          )}
        </section>

        <SectionCard
          eyebrow={
            copy.sectionEyebrow
          }
          title={copy.sectionTitle}
          description={copy.sectionDescription(
            activeTeachers.length,
            assignedTeacherCount
          )}
        >
          {activeAccordionItems.length >
          0 ? (
            <TeacherAccordionList
              teachers={
                activeAccordionItems
              }
              canManage={
                canManageTeachers
              }
              copy={{
                students:
                  copy.students,
                classes:
                  copy.classes,
                noAssignment:
                  copy.noAssignment,
                contact:
                  copy.contact,
                phone: copy.phone,
                email: copy.email,
                startDate:
                  copy.startDate,
                unspecified:
                  copy.unspecified,
                assignedClasses:
                  copy.assignedClasses,
                noAssignedClasses:
                  copy.noAssignedClasses,
                edit: copy.edit,
                viewStudents:
                  copy.viewStudents,
                deactivate:
                  copy.deactivate,
                deleteCheck:
                  copy.deleteCheck,
                searchLabel:
                  copy.searchLabel,
                searchPlaceholder:
                  copy.searchPlaceholder,
                assignmentFilterLabel:
                  copy.assignmentFilterLabel,
                allAssignments:
                  copy.allAssignments,
                assignedOnly:
                  copy.assignedOnly,
                unassignedOnly:
                  copy.unassignedOnly,
                noFilterResults:
                  copy.noFilterResults,
                clearFilters:
                  copy.clearFilters,
              }}
            />
          ) : (
            <EmptyState
              title={
                copy.emptyActiveTitle
              }
              description={
                copy.emptyActiveDescription
              }
            />
          )}
        </SectionCard>

        {canManageTeachers && (
          <SectionCard
            className="mt-8"
            eyebrow={
              copy.archiveEyebrow
            }
            title={copy.archiveTitle}
            description={
              copy.archiveDescription
            }
          >
            {inactiveAccordionItems.length >
            0 ? (
              <InactiveTeacherAccordionList
                teachers={
                  inactiveAccordionItems
                }
                restoreAction={
                  restoreTeacher
                }
                copy={{
                  inactive:
                    copy.inactive,
                  startDate:
                    copy.startDate,
                  inactiveDate:
                    copy.inactiveDate,
                  phone:
                    copy.phone,
                  email:
                    copy.email,
                  reason:
                    copy.reason,
                  unspecified:
                    copy.unspecified,
                  edit: copy.edit,
                  restore:
                    copy.restore,
                }}
              />
            ) : (
              <EmptyState
                title={
                  copy.emptyArchiveTitle
                }
                description={
                  copy.emptyArchiveDescription
                }
              />
            )}
          </SectionCard>
        )}
      </div>
    </main>
  );
}