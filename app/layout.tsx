import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import ThemeSwitch from "../components/ThemeSwitch";
import ChristmasThemeToggle from "../components/ChristmasThemeToggle";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Dustin Oliganga",
  description: "Dustin Oliganga portfolio website",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col overflow-x-hidden">
        <div className="fixed top-0 right-0 z-50 p-3 sm:p-4 md:p-5">
          <div className="flex flex-col items-end gap-3">
            <ThemeSwitch />
            <ChristmasThemeToggle />
          </div>
        </div>
        <div className="christmas-theme-overlay" aria-hidden="true" />
        <div className="w-full">{children}</div>
      </body>
    </html>
  );
}
