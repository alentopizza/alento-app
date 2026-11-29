"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HOME2_ROOT, HOME2_SECTIONS } from "@/lib/home2Preview";
import styles from "./home2.module.css";

export default function Home2Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const links = [{ href: HOME2_ROOT, label: "Inicio" }, ...HOME2_SECTIONS.map(({ slug, label }) => ({ href: HOME2_ROOT + "/" + slug, label }))];
  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <div>
            <strong>Alentó Pizza · Home 2</strong>
            <p className={styles.subtle}>Laboratorio visual privado · Solo ADMIN</p>
          </div>
          <Link className={styles.exit} href="/interno">Volver al sistema</Link>
        </div>
      </header>
      <main className={styles.content}>{children}</main>
      <nav className={styles.nav} aria-label="Navegación de Home 2">
        <div className={styles.navInner}>
          {links.map(({ href, label }) => (
            <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined}>
              {label}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
