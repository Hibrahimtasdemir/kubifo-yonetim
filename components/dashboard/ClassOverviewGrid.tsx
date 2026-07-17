import Link from "next/link";
import EmptyState from "@/components/ui/EmptyState";
import SectionCard from "@/components/ui/SectionCard";
import StatusPill from "@/components/ui/StatusPill";

export type DashboardClassOverview = {
  id: string;
  name: string;
  academicYear: string;
  meetingDay: string;
  startTime: string;
  endTime: string;
  room: string | null;
  studentCount: number;
  responsibleTeachers: string[];
  quranTeachers: string[];
  expectedAmount: number;
  outstandingAmount: number;
  completedCount: number;
  partialCount: number;
  unpaidCount: number;
};

type ClassOverviewGridProps = {
  classes: DashboardClassOverview[];
  monthLabel: string;
};

function formatEuro(amount: number) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(amount);
}

function TeacherNames({
  names,
}: {
  names: string[];
}) {
  if (names.length === 0) {
    return (
      <div className="mt-2">
        <StatusPill tone="warning">
          Atanmamış
        </StatusPill>
      </div>
    );
  }

  return (
    <p className="mt-1 font-semibold text-slate-800">
      {names.join(", ")}
    </p>
  );
}

export default function ClassOverviewGrid({
  classes,
  monthLabel,
}: ClassOverviewGridProps) {
  return (
  <section id="siniflar">
    <SectionCard
      className="mb-8"
      eyebrow="SINIFLAR"
      title="Sınıfa Göre Genel Bakış"
      description="Öğrenci, öğretmen ve eğitim aidatı durumunu sınıf bazında incele."
    >
      {classes.length > 0 ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {classes.map((classRoom) => (
            <article
              key={classRoom.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 transition duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md motion-reduce:transform-none motion-reduce:transition-none"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-xs font-black tracking-[0.16em] text-violet-600">
                    {classRoom.academicYear}
                  </p>

                  <h3 className="mt-2 truncate text-xl font-black text-slate-900">
                    {classRoom.name}
                  </h3>
                </div>

                <StatusPill
                  tone="info"
                  className="shrink-0 text-sm"
                >
                  {classRoom.studentCount} öğrenci
                </StatusPill>
              </div>

              <div className="mt-5 grid gap-4 text-sm">
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Ders zamanı
                  </p>

                  <p className="mt-2 font-semibold text-slate-800">
                    {classRoom.meetingDay}{" "}
                    {classRoom.startTime}–
                    {classRoom.endTime}
                  </p>

                  {classRoom.room && (
                    <p className="mt-1 text-xs text-slate-500">
                      Derslik: {classRoom.room}
                    </p>
                  )}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Sorumlu / TDB
                    </p>

                    <TeacherNames
                      names={
                        classRoom.responsibleTeachers
                      }
                    />
                  </div>

                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Kur’an öğretmeni
                    </p>

                    <TeacherNames
                      names={classRoom.quranTeachers}
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-black tracking-[0.14em] text-slate-500">
                    {monthLabel.toUpperCase()} AİDAT DURUMU
                  </p>

                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-xs text-slate-500">
                        Beklenen
                      </p>

                      <p className="mt-1 font-black text-slate-900">
                        {formatEuro(
                          classRoom.expectedAmount
                        )}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-500">
                        Açık
                      </p>

                      <p
                        className={`mt-1 font-black ${
                          classRoom.outstandingAmount > 0
                            ? "text-red-700"
                            : "text-emerald-700"
                        }`}
                      >
                        {formatEuro(
                          classRoom.outstandingAmount
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <StatusPill tone="success">
                      Ödendi:{" "}
                      {classRoom.completedCount}
                    </StatusPill>

                    <StatusPill tone="warning">
                      Kısmi:{" "}
                      {classRoom.partialCount}
                    </StatusPill>

                    <StatusPill tone="danger">
                      Açık: {classRoom.unpaidCount}
                    </StatusPill>
                  </div>
                </div>
              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <Link
                  href={`/siniflar/${classRoom.id}`}
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-violet-200 bg-violet-50 px-4 text-center text-sm font-bold text-violet-700 transition hover:bg-violet-100"
                >
                  Sınıf Detayı
                </Link>

                <Link
                  href={`/ogrenciler?classId=${classRoom.id}`}
                  className="inline-flex h-11 items-center justify-center rounded-xl bg-blue-600 px-4 text-center text-sm font-bold text-white transition hover:bg-blue-700"
                >
                  Öğrencileri Gör
                </Link>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          title="Aktif sınıf bulunamadı"
          description="Aktif sınıflar oluşturulduğunda öğrenci ve aidat özetleri burada gösterilir."
          action={
            <Link
              href="/siniflar"
              className="inline-flex rounded-xl bg-violet-600 px-5 py-3 font-bold text-white transition hover:bg-violet-700"
            >
              Sınıflara Git
            </Link>
          }
        />
      )}
       </SectionCard>
  </section>
  );
}