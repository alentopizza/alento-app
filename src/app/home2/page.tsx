import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { normalizePublicHomeSettings, PUBLIC_HOME_SETTING_KEY } from "@/lib/publicHome";
import { HOME2_SECTIONS } from "@/lib/home2Preview";
import styles from "./home2.module.css";

export default async function Home2Page() {
  const saved = await prisma.appSetting.findUnique({ where: { key: PUBLIC_HOME_SETTING_KEY } });
  const { landing } = normalizePublicHomeSettings(saved?.value);
  const mobile = landing.mobileImageUrl || landing.desktopImageUrl;
  const desktop = landing.desktopImageUrl || mobile;
  return (
    <div className={styles.stack}>
      <section className={styles.panel}>
        <p className={styles.eyebrow}>Base de trabajo · Diseño pendiente</p>
        <h1>Home 2</h1>
        <p>Espacio privado para preparar la nueva experiencia de clientes. Home 1 permanece como la versión oficial.</p>
        <p className={styles.subtle}>No se crean pedidos, no se cobran pagos y no se modifica el carrito oficial.</p>
      </section>
      {mobile && (
        <section className={styles.panel}>
          <h2>Imagen de referencia actual</h2>
          <picture>
            <source media="(min-width: 900px)" srcSet={desktop} />
            {/* Imagen configurada por la administración; se conserva el origen existente. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className={styles.banner} src={mobile} alt="Imagen vigente de Alentó Pizza" />
          </picture>
        </section>
      )}
      <section className={styles.panel}>
        <h2>Secciones del laboratorio</h2>
        <div className={styles.sectionGrid}>
          {HOME2_SECTIONS.map(({ slug, label }) => (
            <Link key={slug} className={styles.tile} href={"/home2/" + slug}>
              <strong>{label}</strong>
              <span>{slug === "menu" ? "Catálogo real · solo lectura" : "Pendiente de diseño"}</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
