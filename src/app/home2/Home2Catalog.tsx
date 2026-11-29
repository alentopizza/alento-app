"use client";

import { useEffect, useMemo, useState, type ComponentProps } from "react";
import Link from "next/link";
import { Search, Gift, Pizza, ShoppingCart, X, ArrowRight, MapPin } from "lucide-react";
import PublicProductConfigurator from "@/components/PublicProductConfigurator";
import CustomPizzaConfigurator from "@/components/CustomPizzaConfigurator";
import { isTwoFlavorPizzaProduct } from "@/lib/pizzaConfiguration";
import { home2Money, useHome2Cart } from "./Home2CartContext";
import styles from "./home2.module.css";

type ConfiguratorProps = ComponentProps<typeof PublicProductConfigurator>;
type Product = ConfiguratorProps["product"];
type Category = { id: number; name: string; slug: string; imageUrl: string | null; products: Product[] };
type Catalog = ConfiguratorProps["catalog"] & { categories: Category[] };
type StoreStatus = { open: boolean; nextOpening?: { relativeLabel: string; timeLabel: string } | null };

function configurable(product: Product) {
  return product.type === "PIZZA_SINGLE" || isTwoFlavorPizzaProduct(product) || product.type === "PIZZA_CUSTOM" || product.type === "COMBO";
}

function priceLabel(product: Product) {
  // El importe de una pizza/combo depende de su configuración; no mostrar basePrice como precio final.
  return configurable(product) ? "Ver opciones" : product.basePrice == null ? "Consultar" : home2Money(product.basePrice);
}

function ProductPhoto({ product, alternate = false }: { product: Product; alternate?: boolean }) {
  const image = alternate ? product.imageUrl2 : product.imageUrl || product.imageUrl2;
  return image ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={image} alt={product.name} loading="lazy" />
  ) : <Pizza size={48} aria-hidden="true" />;
}

export default function Home2Catalog({ heroImage }: { heroImage?: string }) {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [status, setStatus] = useState<StoreStatus | null>(null);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [selected, setSelected] = useState<Product | null>(null);
  const [configuring, setConfiguring] = useState<Product | null>(null);
  const [alternate, setAlternate] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [feedback, setFeedback] = useState("");
  const { add } = useHome2Cart();

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/catalog", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error("catalog");
        const data = await response.json() as Catalog;
        if (!Array.isArray(data.categories)) throw new Error("catalog");
        if (!controller.signal.aborted) setCatalog(data);
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
    }
    async function refreshStatus() {
      try {
        const response = await fetch("/api/public-store-status", { cache: "no-store", signal: controller.signal });
        if (response.ok && !controller.signal.aborted) setStatus(await response.json() as StoreStatus);
      } catch {}
    }
    void load();
    void refreshStatus();
    const timer = window.setInterval(() => void refreshStatus(), 30000);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, []);

  const categories = useMemo(() => (catalog?.categories ?? [])
    .filter((entry) => entry.slug !== "ingredientes" && entry.slug !== "insumos")
    .map((entry) => ({ ...entry, products: entry.products.filter((product) => product.type !== "MODIFIER" && product.type !== "INTERNAL") }))
    .filter((entry) => entry.products.length > 0), [catalog]);
  const products = useMemo(() => [...new Map(categories.flatMap((entry) => entry.products).map((product) => [product.id, product] as const)).values()], [categories]);
  const featured = categories.find((entry) => entry.slug === "destacados")?.products ?? products.filter((product) => product.featured);
  const normalizedQuery = query.trim().toLocaleLowerCase("es");
  const visible = (category === "all" ? products : categories.find((entry) => entry.slug === category)?.products ?? [])
    .filter((product) => (product.name + " " + (product.description ?? "")).toLocaleLowerCase("es").includes(normalizedQuery));

  function showProduct(product: Product) {
    setSelected(product); setAlternate(false); setQuantity(1); setFeedback("");
  }

  function addSelected() {
    if (!selected) return;
    if (configurable(selected)) {
      setConfiguring(selected); setSelected(null); return;
    }
    if (selected.basePrice == null) return;
    add({ key: "standard-" + selected.id, productId: selected.id, name: selected.name, imageUrl: selected.imageUrl, unitPrice: selected.basePrice, quantity, configuration: { schemaVersion: 1, kind: "STANDARD", productId: selected.id, productName: selected.name } });
    setFeedback(selected.name); setSelected(null);
  }

  function card(product: Product) {
    return <button className={styles.product} key={product.id} onClick={() => showProduct(product)} type="button"><div className={styles.productImage}><ProductPhoto product={product} /></div><div className={styles.productInfo}><strong>{product.name}</strong><span>{priceLabel(product)}</span><span className={styles.addIcon} aria-hidden="true">+</span></div></button>;
  }

  return (
    <div className={styles.stack}>
      <div className={styles.menuIntro}><p className={styles.location}><MapPin size={16} /> Kennedy, Bogotá</p><h1>¿Qué se te antoja hoy?</h1><p className={styles.subtle}>Navidad sabe mejor en compañía.</p></div>
      {status?.open === false && <div className={styles.notice}>Local cerrado{status.nextOpening ? " · Abrimos " + status.nextOpening.relativeLabel.toLowerCase() + " a las " + status.nextOpening.timeLabel : ""}. Puedes explorar el menú.</div>}
      <label className={styles.search}><Search size={20} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Busca tu pizza favorita…" aria-label="Buscar productos" />{query && <button type="button" onClick={() => setQuery("")} aria-label="Limpiar búsqueda"><X size={18} /></button>}</label>
      {!normalizedQuery && category === "all" && (
        <section className={styles.promo}>
          {heroImage && <div className={styles.promoImage}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={heroImage} alt="Banner vigente de Alentó Pizza" /></div>}
          <div className={styles.promoCopy}><Gift size={26} /><span className={styles.eyebrow}>Especial de Navidad</span><h2>El mejor regalo es compartir.</h2><a href="#home2-products" className={styles.smallButton}>Explora el menú <ArrowRight size={17} /></a></div>
        </section>
      )}
      {error && <p className={styles.notice} role="alert">No fue posible cargar el catálogo. Recarga la página.</p>}
      {!error && catalog === null && <p role="status">Cargando catálogo…</p>}
      {catalog && <><section><h2 className={styles.sectionTitle}>Categorías</h2><div className={styles.categories}><button type="button" aria-pressed={category === "all"} onClick={() => setCategory("all")}>Todas</button>{categories.filter((entry) => entry.slug !== "destacados").map((entry) => <button type="button" key={entry.id} aria-pressed={category === entry.slug} onClick={() => setCategory(entry.slug)}>{entry.name}</button>)}</div></section>
      {category === "all" && !normalizedQuery && featured.length > 0 && <section><h2 className={styles.sectionTitle}>Destacados</h2><div className={styles.sectionGrid}>{featured.slice(0, 4).map(card)}</div></section>}
      <section id="home2-products"><h2 className={styles.sectionTitle}>{normalizedQuery ? "Resultados" : category === "all" ? "Nuestro menú" : categories.find((entry) => entry.slug === category)?.name}</h2>{!visible.length ? <p className={styles.subtle}>No encontramos productos.</p> : <div className={styles.sectionGrid}>{visible.map(card)}</div>}</section></>}
      {feedback && <div className={styles.feedback} role="status"><span>{feedback} agregado al carrito de prueba.</span><Link href="/home2/cart">Ver carrito</Link><button type="button" aria-label="Cerrar aviso" onClick={() => setFeedback("")}><X size={18} /></button></div>}
      {selected && <div className={styles.overlay} onClick={(event) => { if (event.target === event.currentTarget) setSelected(null); }}>
        <section className={styles.detail} role="dialog" aria-modal="true" aria-label={selected.name}>
          <div className={styles.detailPhoto}><ProductPhoto product={selected} alternate={alternate} /><button className={styles.close} type="button" onClick={() => setSelected(null)} aria-label="Cerrar detalle"><X /></button></div>
          <div className={styles.detailBody}>
            {selected.imageUrl && selected.imageUrl2 && <div className={styles.thumbnails}>{[false, true].map((value) => <button type="button" key={String(value)} aria-label={value ? "Segunda imagen" : "Primera imagen"} aria-pressed={alternate === value} onClick={() => setAlternate(value)}><ProductPhoto product={selected} alternate={value} /></button>)}</div>}
            <h2>{selected.name}</h2><p className={styles.subtle}>{selected.description}</p>
            <strong className={styles.detailPrice}>{priceLabel(selected)}</strong>
            {!configurable(selected) && selected.basePrice != null && <div className={styles.quantity}><button type="button" disabled={quantity <= 1} onClick={() => setQuantity((n) => n - 1)} aria-label="Disminuir cantidad">−</button><span>{quantity}</span><button type="button" onClick={() => setQuantity((n) => n + 1)} aria-label="Aumentar cantidad">+</button></div>}
            <button type="button" className={styles.primary} disabled={!configurable(selected) && selected.basePrice == null} onClick={addSelected}><ShoppingCart size={20} />{configurable(selected) ? "Personaliza tu pedido" : selected.basePrice == null ? "Consultar" : "Agregar · " + home2Money(selected.basePrice * quantity)}</button>
          </div>
        </section>
      </div>}
      {configuring && catalog && <div className={styles.configurator}>{configuring.type === "PIZZA_CUSTOM" ? <CustomPizzaConfigurator product={configuring} catalog={catalog} theme="dark" pricingMode="customer" onClose={() => setConfiguring(null)} onConfirm={(result) => { add({ key: "custom-" + crypto.randomUUID(), productId: configuring.id, name: configuring.name, imageUrl: configuring.imageUrl, detail: result.summary, unitPrice: result.estimatedUnitPrice, quantity: 1, configuration: result.configuration }); setFeedback(configuring.name); setConfiguring(null); }} /> : <PublicProductConfigurator product={configuring} catalog={catalog} onClose={() => setConfiguring(null)} onAdd={(item) => { add(item); setFeedback(item.name); setConfiguring(null); }} />}</div>}
    </div>
  );
}
