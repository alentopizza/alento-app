import { notFound } from "next/navigation";
import { HOME2_SECTIONS, isHome2Section } from "@/lib/home2Preview";
import Home2Catalog from "../Home2Catalog";
import styles from "../home2.module.css";

export default async function Home2SectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!isHome2Section(section)) notFound();
  const title = HOME2_SECTIONS.find((entry) => entry.slug === section)?.label;
  if (section === "menu") return <Home2Catalog />;
  return (
    <section className={styles.panel}>
      <p className={styles.eyebrow}>Home 2 · Sección reservada</p>
      <h1>{title}</h1>
      <p>Esta sección se desarrollará cuando se apruebe su propuesta visual. Por ahora no utiliza datos privados de clientes ni operaciones de compra.</p>
    </section>
  );
}
