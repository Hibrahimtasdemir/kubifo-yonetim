import DirectionHoverLink from "@/components/ui/DirectionHoverLink";
import { KubifoGlobe } from "@/components/ui/KubifoGlobe";
import {
  requireActiveAppUser,
  roleLabel,
  type AppUserRole,
} from "@/lib/auth";

type WelcomeCard = {
  href: string;
  eyebrow: string;
  title: string;
  description: string;
  buttonLabel: string;
  style: string;
};

function getWelcomeCards(role: AppUserRole): WelcomeCard[] {
  if (role === "admin") {
    return [
      {
        href: "/dashboard",
        eyebrow: "RAPORLAMA",
        title: "Dashboard",
        description:
          "Öğrenci, aidat, ödeme ve sınıf özetlerini detaylı olarak incele.",
        buttonLabel: "Dashboard’u Aç",
        style: "border-blue-200 bg-blue-50 text-blue-800",
      },
      {
        href: "/ogrenciler",
        eyebrow: "KAYIT YÖNETİMİ",
        title: "Öğrenciler",
        description:
          "Öğrenci, veli, kurs ve sınıf kayıtlarını görüntüle veya yönet.",
        buttonLabel: "Öğrencilere Git",
        style: "border-violet-200 bg-violet-50 text-violet-800",
      },
      {
        href: "/odemeler",
        eyebrow: "FİNANS",
        title: "Ödemeler",
        description:
          "Aidat, üyelik, bağış ve diğer tahsilatları takip et.",
        buttonLabel: "Ödemeleri Aç",
        style: "border-emerald-200 bg-emerald-50 text-emerald-800",
      },
      {
        href: "/siniflar",
        eyebrow: "EĞİTİM YÖNETİMİ",
        title: "Sınıflar",
        description:
          "Sınıfları, öğretmen dağılımını ve öğrenci durumlarını incele.",
        buttonLabel: "Sınıflara Git",
        style: "border-amber-200 bg-amber-50 text-amber-800",
      },
      {
        href: "/yoklama",
        eyebrow: "GÜNLÜK TAKİP",
        title: "Genel Yoklama",
        description:
          "Tüm sınıflardaki devamsızlıkları ve yoklama durumlarını gör.",
        buttonLabel: "Yoklama Havuzunu Aç",
        style: "border-rose-200 bg-rose-50 text-rose-800",
      },
    ];
  }

  if (role === "finance") {
    return [
      {
        href: "/dashboard",
        eyebrow: "RAPORLAMA",
        title: "Dashboard",
        description:
          "Öğrenci, sınıf ve aylık tahsilat özetlerini detaylı olarak incele.",
        buttonLabel: "Dashboard’u Aç",
        style: "border-blue-200 bg-blue-50 text-blue-800",
      },
      {
        href: "/ogrenciler",
        eyebrow: "KAYIT TAKİBİ",
        title: "Öğrenciler",
        description:
          "Öğrenci kayıtlarını, veli bilgilerini ve aidat durumlarını incele.",
        buttonLabel: "Öğrencilere Git",
        style: "border-violet-200 bg-violet-50 text-violet-800",
      },
      {
        href: "/odemeler",
        eyebrow: "FİNANS",
        title: "Ödemeler",
        description:
          "Aidat, üyelik ve bağış ödemelerini kaydet veya takip et.",
        buttonLabel: "Ödemeleri Aç",
        style: "border-emerald-200 bg-emerald-50 text-emerald-800",
      },
      {
        href: "/siniflar",
        eyebrow: "SINIFLAR",
        title: "Sınıflar",
        description:
          "Sınıflardaki öğrenci ve aidat durumlarını sınıf bazında incele.",
        buttonLabel: "Sınıflara Git",
        style: "border-amber-200 bg-amber-50 text-amber-800",
      },
    ];
  }

  if (role === "guardian") {
    return [
      {
        href: "/dashboard",
        eyebrow: "VELİ PORTALI",
        title: "Veli Dashboard'u",
        description:
          "Çocuklarının sınıf bilgilerini ve KUBIFO duyurularını tek yerden takip et.",
        buttonLabel: "Veli Portalını Aç",
        style: "border-violet-200 bg-violet-50 text-violet-800",
      },
      {
        href: "/duyurular",
        eyebrow: "İLETİŞİM",
        title: "Duyurular",
        description:
          "KUBIFO ve çocuğunun sınıfıyla ilgili yayınlanan duyuruları takip et.",
        buttonLabel: "Duyuruları Aç",
        style: "border-sky-200 bg-sky-50 text-sky-800",
      },
    ];
  }

  return [
    {
      href: "/siniflar",
      eyebrow: "EĞİTİM",
      title: "Sınıflarım",
      description:
        "Sana atanmış sınıfları görüntüle, öğrenci listesini kontrol et ve yoklama al.",
      buttonLabel: "Sınıflarıma Git",
      style: "border-violet-200 bg-violet-50 text-violet-800",
    },
  ];
}

function getGreetingName(fullName: string, email: string) {
  return fullName.trim() || email.split("@")[0] || "Kubifo Kullanıcısı";
}

export default async function WelcomePage() {
  const currentUser = await requireActiveAppUser();

  const welcomeName = getGreetingName(
    currentUser.fullName,
    currentUser.email
  );

  const cards = getWelcomeCards(currentUser.role);

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-7xl">
       <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#14283a] via-[#1d3148] to-[#3d1376] p-8 text-white shadow-sm md:p-12">
  <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,_rgba(255,255,255,0.14),_transparent_38%)]" />

  <div
    aria-hidden="true"
    className="pointer-events-none absolute -left-24 bottom-[-8rem] h-80 w-80 rounded-full bg-[#D9695D]/10 blur-3xl"
  />

  <div className="relative z-10 grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_430px]">
    <div className="max-w-3xl">
      <div className="inline-flex items-center gap-2 rounded-full border border-violet-200/20 bg-white/10 px-4 py-2 text-xs font-black tracking-[0.16em] text-violet-100">
        <span className="h-2 w-2 rounded-full bg-emerald-300" />

        KUBIFO İÇ YÖNETİM ALANI
      </div>

      <h1 className="mt-6 text-4xl font-black tracking-tight md:text-5xl">
        Hoş geldin, {welcomeName}{" "}
        <span className="inline-block" aria-hidden="true">
          👋
        </span>
      </h1>

      <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-300">
        Kubifo dernek yönetim alanına başarıyla giriş yaptın.
        Başlamak istediğin bölümü aşağıdan seçebilirsin.
      </p>

      <div className="mt-8 flex flex-wrap gap-3">
        <div className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur-sm">
          <p className="text-xs font-bold tracking-widest text-slate-300">
            KULLANICI ROLÜ
          </p>

          <p className="mt-1 font-bold text-white">
            {roleLabel(currentUser.role)}
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur-sm">
          <p className="text-xs font-bold tracking-widest text-slate-300">
            SİSTEM DURUMU
          </p>

          <p className="mt-1 font-bold text-emerald-300">
            Güvenli erişim aktif
          </p>
        </div>
      </div>
    </div>

    <div className="hidden lg:block">
      <KubifoGlobe />
    </div>
  </div>
</section>

        <section className="mt-8">
          <div className="mb-6">
            <p className="text-sm font-bold tracking-widest text-violet-600">
              HIZLI ERİŞİM
            </p>

            <h2 className="mt-2 text-3xl font-bold">
              Nereden devam etmek istersin?
            </h2>

            <p className="mt-2 text-slate-500">
              Bu karşılama ekranında hassas finans veya öğrenci özeti
              gösterilmez. Detaylı bilgilere ilgili ekranlardan ulaşırsın.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {cards.map((card) => (
             <article
  key={card.href}
  className={`rounded-3xl border p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-md motion-reduce:transform-none motion-reduce:transition-none ${card.style}`}
>
                <p className="text-xs font-black tracking-[0.16em] opacity-70">
                  {card.eyebrow}
                </p>

                <h3 className="mt-3 text-2xl font-black">{card.title}</h3>

                <p className="mt-3 min-h-14 leading-7 opacity-80">
                  {card.description}
                </p>

                <DirectionHoverLink href={card.href}>
  {card.buttonLabel}
</DirectionHoverLink>
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}