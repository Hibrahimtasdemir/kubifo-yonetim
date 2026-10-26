import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import {
  getLocale,
  getMessages,
  getTranslations,
} from "next-intl/server";
import "./globals.css";
import "./ui-foundation.css";
import "./final-route-foundation.css";
import AppNavigation from "@/components/AppNavigation";
import { getCurrentAppUser } from "@/lib/auth";
import { isEmailCommunicationModuleEnabled } from "@/lib/communication/feature";
import { getNotificationUnreadCount } from "@/lib/notifications/announcementNotifications";
import PushOptInBanner from "@/components/PushOptInBanner";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Metadata");

  return {
    title: t("title"),
    description: t("description"),
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [currentUser, locale, messages] = await Promise.all([
    getCurrentAppUser(),
    getLocale(),
    getMessages(),
  ]);

  const emailCommunicationModuleEnabled =
    isEmailCommunicationModuleEnabled();

  const skipLinkLabel =
    locale === "de" ? "Zum Hauptinhalt springen" : "Ana içeriğe geç";

  const navigationUser =
    currentUser &&
    currentUser.isActive &&
    currentUser.role !== "pending"
      ? {
          id: currentUser.id,
          fullName: currentUser.fullName,
          email: currentUser.email,
          role: currentUser.role,
          roles: currentUser.roles,
        }
      : null;

  const notificationUnreadCount =
    currentUser &&
    currentUser.isActive &&
    currentUser.role !== "pending"
      ? await getNotificationUnreadCount(currentUser)
      : 0;

  return (
    <html
      lang={locale}
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body
        className={`${geistSans.variable} ${geistMono.variable} min-h-screen antialiased`}
      >
        <a
  className="no-print fixed left-4 top-4 z-[100] -translate-y-24 rounded-xl bg-[#264253] px-4 py-3 text-sm font-black text-white no-underline shadow-xl transition-transform focus:translate-y-0"
  href="#kubifo-main-content"
>
          {skipLinkLabel}
        </a>
        <NextIntlClientProvider
          locale={locale}
          messages={messages}
          timeZone="Europe/Berlin"
        >
          <AppNavigation
            user={navigationUser}
            emailCommunicationModuleEnabled={emailCommunicationModuleEnabled}
            notificationUnreadCount={notificationUnreadCount}
          />
          <div
            id="kubifo-main-content"
            className="kubifo-app-content"
            tabIndex={-1}
          >
            {currentUser &&
              currentUser.isActive &&
              (currentUser.role === "teacher" ||
                currentUser.role === "guardian") && <PushOptInBanner />}
            {children}
          </div>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
