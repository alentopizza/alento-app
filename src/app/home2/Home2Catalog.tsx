"use client";

import { useEffect, useState } from "react";
import styles from "./home2.module.css";

type Product = { id: number; name: string; description: string | null; imageUrl: string | null; type: string };
type Category = { id: number; name: string; slug: string; products: Product[] };

export default function Home2Catalog() {
  const [categories, setCategories] = useState<Category[] | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/catalog", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error("catalog");
        const data = await response.json() as { categories?: Category[] };
        if (!Array.isArray(data.categories)) throw new Error("catalog");
        if (!controller.signal.aborted) setCategories(data.categories);
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
    }
    void load();
    return () => controller.abort();
  }, []);
  return (
    <div className={styles.stack}>
      <section className={styles.panel}>
        <p className={styles.eyebrow}>Home 2 · Solo lectura</p>
        <h1>Menú de referencia</h1>
        <p>Productos e imágenes del catálogo vigente. Las tarjetas son provisionales; no hay selección de productos, precios calculados ni compra de prueba todavía.</p>
      </section>
      {error && <p role="alert">No fue posible cargar el catálogo.</p>}
      {!error && categories === null && <p role="status">Cargando catálogo…</p>}
      {categories?.filter((category) => category.slug !== "ingredientes").map((category) => {
        const products = category.products.filter((product) => product.type !== "MODIFIER" && product.type !== "INTERNAL");
        if (!products.length) return null;
        return (
          <section key={category.id} className={styles.panel}>
            <h2>{category.name}</h2>
            <div className={styles.sectionGrid}>
              {products.map((product) => (
                <article key={product.id} className={styles.product}>
                  {product.imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img className={styles.productImage} src={product.imageUrl} alt={product.name} loading="lazy" />
                  )}
                  <strong>{product.name}</strong>
                  {product.description && <p className={styles.subtle}>{product.description}</p>}
                </article>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
