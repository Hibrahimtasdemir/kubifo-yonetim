from pathlib import Path

ROOT = Path.cwd()

def replace_once(text: str, old: str, new: str, label: str) -> str:
    if new in text:
        return text
    if old not in text:
        raise SystemExit(f"{label} marker not found")
    return text.replace(old, new, 1)

# 1) Navigation
path = ROOT / "components/AppNavigation.tsx"
text = path.read_text(encoding="utf-8")
marker = '''  if (can("education.resources.view")) {
    educationItems.push({
      href: "/kaynaklar",
      label:
        locale === "de"
          ? "Materialbibliothek"
          : "Kaynak Kütüphanesi",
      description:
        locale === "de"
          ? "Eigene und gemeinsame Unterrichtsmaterialien"
          : "Kişisel ve ortak ders materyalleri",
    });
  }

  if (
    can("education.attendance.manageAll") ||'''
replacement = '''  if (can("education.resources.view")) {
    educationItems.push({
      href: "/kaynaklar",
      label:
        locale === "de"
          ? "Materialbibliothek"
          : "Kaynak Kütüphanesi",
      description:
        locale === "de"
          ? "Eigene und gemeinsame Unterrichtsmaterialien"
          : "Kişisel ve ortak ders materyalleri",
    });
  }

  if (
    can("education.campaigns.viewAll") ||
    can("education.campaigns.viewAssigned") ||
    can("education.campaigns.viewOwnFamily")
  ) {
    educationItems.push({
      href: "/kampanyalar",
      label:
        locale === "de"
          ? "Kampagnen"
          : "Kampanyalar",
      description:
        locale === "de"
          ? "Aktive Schüler- und Familienkampagnen verfolgen"
          : "Öğrenci ve aile kampanyalarını takip et",
    });
  }

  if (
    can("education.attendance.manageAll") ||'''
text = replace_once(text, marker, replacement, "navigation campaign")
path.write_text(text, encoding="utf-8")

# 2) Teacher Dashboard
path = ROOT / "components/dashboard/TeacherDashboard.tsx"
text = path.read_text(encoding="utf-8")
text = replace_once(
    text,
    'import TeacherClassWorkspace from "@/components/dashboard/teacher/TeacherClassWorkspace";',
    'import TeacherClassWorkspace from "@/components/dashboard/teacher/TeacherClassWorkspace";\nimport CampaignDashboardPanel from "@/components/dashboard/CampaignDashboardPanel";',
    "teacher import",
)
text = replace_once(text, '    family: "Aile Katılımı",', '    family: "Aile Katılımı",\n    campaigns: "Kampanyalar",', "teacher tr copy")
text = replace_once(text, '    family: "Familienzentrum",', '    family: "Familienzentrum",\n    campaigns: "Kampagnen",', "teacher de copy")
teacher_panel_marker = '''            <TeacherAnnouncementsPanel
              locale={locale}
              unreadCount={dashboardData.announcementSummary.unreadCount}
              items={dashboardData.announcementSummary.items}
              hasError={dashboardData.announcementSummary.error}
            />

            <section className="rounded-2xl bg-[#264253] p-4 text-white">'''
teacher_panel_replacement = '''            <TeacherAnnouncementsPanel
              locale={locale}
              unreadCount={dashboardData.announcementSummary.unreadCount}
              items={dashboardData.announcementSummary.items}
              hasError={dashboardData.announcementSummary.error}
            />

            <CampaignDashboardPanel
              currentUser={currentUser}
              locale={locale}
            />

            <section className="rounded-2xl bg-[#264253] p-4 text-white">'''
text = replace_once(text, teacher_panel_marker, teacher_panel_replacement, "teacher campaign panel")
teacher_quick_marker = '                <Link href="/aile-katilimi" className="inline-flex min-h-11 items-center rounded-xl bg-white px-4 text-sm font-black text-[#264253] transition hover:bg-slate-50">{copy.family}</Link>'
teacher_quick_replacement = teacher_quick_marker + '\n                <Link href="/kampanyalar" className="inline-flex min-h-11 items-center rounded-xl bg-white px-4 text-sm font-black text-[#264253] transition hover:bg-slate-50">{copy.campaigns}</Link>'
text = replace_once(text, teacher_quick_marker, teacher_quick_replacement, "teacher quick campaign")
path.write_text(text, encoding="utf-8")

# 3) Parent Dashboard
path = ROOT / "components/dashboard/ParentDashboard.tsx"
text = path.read_text(encoding="utf-8")
text = replace_once(
    text,
    'import ParentAnnouncementsPanel from "@/components/dashboard/parent/ParentAnnouncementsPanel";',
    'import ParentAnnouncementsPanel from "@/components/dashboard/parent/ParentAnnouncementsPanel";\nimport CampaignDashboardPanel from "@/components/dashboard/CampaignDashboardPanel";',
    "parent import",
)
text = replace_once(text, '    quickFamily: "Aile Katılım Merkezi",\n    quickChildren: "Çocuklarım",', '    quickFamily: "Aile Katılım Merkezi",\n    quickCampaigns: "Kampanyalar",\n    quickChildren: "Çocuklarım",', "parent tr copy")
text = replace_once(text, '    quickFamily: "Familienzentrum",\n    quickChildren: "Meine Kinder",', '    quickFamily: "Familienzentrum",\n    quickCampaigns: "Kampagnen",\n    quickChildren: "Meine Kinder",', "parent de copy")
parent_panel_marker = '''          <aside className="min-w-0 space-y-4">
            <ParentAnnouncementsPanel
              locale={locale}
              summary={announcementSummary}
            />'''
parent_panel_replacement = '''          <aside className="min-w-0 space-y-4">
            <ParentAnnouncementsPanel
              locale={locale}
              summary={announcementSummary}
            />

            <CampaignDashboardPanel
              currentUser={currentUser}
              locale={locale}
            />'''
text = replace_once(text, parent_panel_marker, parent_panel_replacement, "parent campaign panel")
parent_quick_marker = '''                <Link
                  href="/aile-katilimi"
                  className="inline-flex min-h-11 items-center rounded-xl bg-white px-4 text-sm font-black text-[#264253] transition hover:bg-slate-50"
                >
                  {t.quickFamily}
                </Link>'''
parent_quick_replacement = parent_quick_marker + '''
                <Link
                  href="/kampanyalar"
                  className="inline-flex min-h-11 items-center rounded-xl bg-white px-4 text-sm font-black text-[#264253] transition hover:bg-slate-50"
                >
                  {t.quickCampaigns}
                </Link>'''
text = replace_once(text, parent_quick_marker, parent_quick_replacement, "parent quick campaign")
path.write_text(text, encoding="utf-8")

print("Campaign navigation + teacher/parent dashboard integration applied.")