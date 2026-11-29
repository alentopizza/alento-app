import type { Metadata } from "next";
import Home2Shell from "./Home2Shell";
import { prisma } from "@/lib/prisma";
import { CLUB_ALENTO_SETTING_KEY, normalizeClubAlentoSettings } from "@/lib/clubAlento";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Home 2 · Laboratorio visual",
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
};

export default async function Home2Layout({ children }: { children: React.ReactNode }) {
  // Vista pública experimental: solo configuración pública, sin sesión ni datos privados.
  const saved = await prisma.appSetting.findUnique({ where: { key: CLUB_ALENTO_SETTING_KEY } });
  const club = normalizeClubAlentoSettings(saved?.value);
  return <Home2Shell clubEnabled={club.enabled}>{children}</Home2Shell>;
}
