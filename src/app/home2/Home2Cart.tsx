"use client";

import Link from "next/link";
import { Gift, ShoppingCart, Trash2 } from "lucide-react";
import { home2Money, useHome2Cart } from "./Home2CartContext";
import styles from "./home2.module.css";

export default function Home2Cart() {
  const { items, change, clear } = useHome2Cart();
  const total = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  return <div className={styles.stack}>
    <section className={styles.panel}><span className={styles.eyebrow}><Gift size={17} /> Tu pedido de prueba</span><h1>Carrito</h1><p className={styles.subtle}>No se envían pedidos ni se realizan cobros. Este carrito es temporal y separado del oficial.</p></section>
    {items.length === 0 ? <section className={styles.panel}><ShoppingCart size={34} /><h2>Tu carrito está vacío</h2><Link className={styles.primary} href="/home2/menu">Explorar menú</Link></section> : <>
      {items.map((item) => <article className={styles.cartLine} key={item.key}>{item.imageUrl && <div className={styles.cartPhoto}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={item.imageUrl} alt={item.name} /></div>}<div className={styles.cartDescription}><strong>{item.name}</strong><p>{item.detail}</p><b>{home2Money(item.unitPrice * item.quantity)}</b><div className={styles.quantity}><button aria-label={"Disminuir " + item.name} type="button" onClick={() => change(item.key, -1)}>−</button><span>{item.quantity}</span><button aria-label={"Aumentar " + item.name} type="button" onClick={() => change(item.key, 1)}>+</button></div></div></article>)}
      <section className={styles.panel}><h2>Subtotal estimado</h2><strong className={styles.detailPrice}>{home2Money(total)}</strong><p className={styles.subtle}>No incluye domicilio ni descuentos. El checkout real permanece deshabilitado.</p><button type="button" className={styles.secondary} onClick={clear}><Trash2 size={18} /> Vaciar carrito de prueba</button><Link className={styles.primary} href="/home2/menu">Seguir explorando</Link></section>
    </>}
  </div>;
}
