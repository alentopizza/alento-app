import Link from "next/link";
import { ArrowRight, Gift, Snowflake } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { normalizePublicHomeSettings, PUBLIC_HOME_SETTING_KEY } from "@/lib/publicHome";
import { SEO_ICON } from "@/lib/seo";
import { HolidayLights } from "./Home2Shell";
import styles from "./home2.module.css";

const FALLBACK_INTRO_IMAGE = "https://storage.googleapis.com/glide-prod.appspot.com/uploads-v2/ka91FhewP8WCQ2jD9VzF/pub/CpQ55KIWphJs8CeomkY3.png";

export default async function Home2Page() {
  const saved = await prisma.appSetting.findUnique({ where: { key: PUBLIC_HOME_SETTING_KEY } });
  const { landing } = normalizePublicHomeSettings(saved?.value);
  const mobile = landing.mobileImageUrl || FALLBACK_INTRO_IMAGE;
  const desktop = landing.desktopImageUrl || landing.mobileImageUrl || FALLBACK_INTRO_IMAGE;
  return (
    <section className={styles.welcome}>
      <HolidayLights />
      <div className={styles.welcomeArt}>
        <picture>
          <source media="(min-width: 900px)" srcSet={desktop} />
          {/* Se utiliza la imagen original configurada; no se altera el archivo. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={mobile} alt="Imagen de bienvenida de Alentó Pizza" />
        </picture>
      </div>
      <div className={styles.welcomeCopy}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={SEO_ICON} className={styles.logo} alt="Alentó Pizza" />
        <span className={styles.eyebrow}><Gift size={16} /> Navidad en Alentó</span>
        <h1>Sabor que te <em>hace volver.</em></h1>
        <p>Comparte momentos especiales alrededor de una pizza recién horneada.</p>
        <Link className={styles.primary} href="/home2/menu">Pide ahora <ArrowRight size={22} /></Link>
        <p className={styles.login}>¿Ya tienes cuenta? <Link href="/home2/cuenta">Inicia sesión</Link></p>
        <Snowflake className={styles.flake} size={34} aria-hidden="true" />
      </div>
    </section>
  );
}
