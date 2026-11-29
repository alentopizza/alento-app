import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { Star, Gift } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { CLUB_ALENTO_SETTING_KEY, normalizeClubAlentoSettings } from "@/lib/clubAlento";
import { normalizePublicHomeSettings, PUBLIC_HOME_SETTING_KEY } from "@/lib/publicHome";
import { isHome2Section } from "@/lib/home2Preview";
import Home2Catalog from "../Home2Catalog";
import Home2Cart from "../Home2Cart";
import Home2Account from "../Home2Account";
import styles from "../home2.module.css";

export default async function Home2SectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!isHome2Section(section)) notFound();
  if (section === "menu") {
    const saved = await prisma.appSetting.findUnique({ where: { key: PUBLIC_HOME_SETTING_KEY } });
    const { menuHero } = normalizePublicHomeSettings(saved?.value);
    return <Home2Catalog heroImage={menuHero.active ? menuHero.imageUrl : undefined} />;
  }
  if (section === "cart") return <Home2Cart />;
  if (section === "cuenta") return <Home2Account />;
  const saved = await prisma.appSetting.findUnique({ where: { key: CLUB_ALENTO_SETTING_KEY } });
  const club = normalizeClubAlentoSettings(saved?.value);
  if (!club.enabled) redirect("/home2/menu");
  return <div className={styles.stack}><section className={styles.panel}><span className={styles.eyebrow}><Star size={18} /> Club Alentó</span><Gift size={48} aria-hidden="true" /><h1>Cada compra cuenta.</h1><p>Acumula {club.earnRatePercent}% en puntos sobre productos elegibles sin descuento.</p><Link className={styles.primary} href="/home2/cuenta">Inicia sesión</Link><p className={styles.subtle}>Vista previa. No consulta ni modifica saldos de clientes.</p></section></div>;
}
