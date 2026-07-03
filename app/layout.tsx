import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import AppNavigation from "@/components/AppNavigation";
import { getCurrentAppUser, roleLabel } from "@/lib/auth";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Kubifo Yönetim",
  description: "Kubifo dernek yönetim sistemi",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const currentUser = await getCurrentAppUser();

  const navigationUser =
    currentUser &&
    currentUser.isActive &&
    currentUser.role !== "pending"
      ? {
          fullName: currentUser.fullName,
          email: currentUser.email,
          role: currentUser.role,
          roleLabel: roleLabel(currentUser.role),
        }
      : null;

  return (
    <html
      lang="tr"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <AppNavigation user={navigationUser} />
        {children}
      </body>
    </html>
  );
}