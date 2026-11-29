"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Pizza, ShoppingCart, Star, UserRound, ArrowLeft, Gift, Snowflake } from "lucide-react";
import { HOME2_ROOT, HOME2_SECTIONS } from "@/lib/home2Preview";
import { Home2CartProvider, useHome2Cart } from "./Home2CartContext";
import styles from "./home2.module.css";

const icons = { menu: Pizza, cart: ShoppingCart, club: Star, cuenta: UserRound };

export function HolidayLights() {
  return <div className={styles.lights} aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} />)}</div>;
}

function Home2Navigation({ children, clubEnabled }: { children: React.ReactNode; clubEnabled: boolean }) {
  const pathname = usePathname();
  const { items } = useHome2Cart();
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  const welcome = pathname === HOME2_ROOT;
  const links = HOME2_SECTIONS.filter(({ slug }) => slug !== "club" || clubEnabled);
  return (
    <div className={styles.shell}>
      <div className={styles.labBar}>
        <span>Home 2 · Vista de prueba</span>
        <Link href="/interno">Volver al sistema</Link>
      </div>
      {!welcome && (
        <header className={styles.header}>
          <HolidayLights />
          <div className={styles.headerInner}>
            <Link href={HOME2_ROOT} className={styles.brand} aria-label="Inicio Home 2"><ArrowLeft size={19} /><span>Alentó <b>Pizza</b></span></Link>
            <div className={styles.festiveMark} aria-hidden="true"><Snowflake size={22} /><Gift size={23} /></div>
          </div>
        </header>
      )}
      <main className={welcome ? styles.welcomeMain : styles.content}>{children}</main>
      {!welcome && (
        <nav className={styles.nav} aria-label="Navegación de Home 2">
          {links.map(({ slug, label }) => {
            const href = HOME2_ROOT + "/" + slug;
            const Icon = icons[slug];
            const active = pathname === href || pathname.startsWith(href + "/");
            return <Link key={href} href={href} aria-current={active ? "page" : undefined}><span className={styles.navIcon}><Icon size={23} strokeWidth={1.8} />{slug === "cart" && count > 0 && <b className={styles.count}>{count}</b>}</span><span>{slug === "cuenta" ? "Perfil" : slug === "club" ? "Club" : label}</span></Link>;
          })}
        </nav>
      )}
    </div>
  );
}

export default function Home2Shell({ children, clubEnabled }: { children: React.ReactNode; clubEnabled: boolean }) {
  return <Home2CartProvider><Home2Navigation clubEnabled={clubEnabled}>{children}</Home2Navigation></Home2CartProvider>;
}
