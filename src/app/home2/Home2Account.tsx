"use client";

import { useState } from "react";
import { UserRound, Phone, Gift } from "lucide-react";
import styles from "./home2.module.css";

export default function Home2Account() {
  const [shown, setShown] = useState(false);
  return <div className={styles.stack}>
    <section className={styles.panel}><span className={styles.eyebrow}><Gift size={18} /> Bienvenido a Alentó</span><UserRound size={46} aria-hidden="true" /><h1>Inicia sesión</h1><p className={styles.subtle}>Accede a tu cuenta y disfruta de una experiencia personalizada.</p><button className={styles.primary} type="button" onClick={() => setShown(true)}><Phone size={20} /> Continuar con mi celular</button>{shown && <p className={styles.notice} role="status">Vista previa del acceso. El envío de códigos y el inicio de sesión de clientes aún están deshabilitados en Home 2.</p>}</section>
    <section className={styles.panel}><h2>Tu perfil, en un solo lugar</h2><p>Pedidos · Direcciones · Preferencias</p><p className={styles.subtle}>Sin consultar datos personales reales durante las pruebas.</p></section>
  </div>;
}
