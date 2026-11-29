// Rutas de laboratorio; nunca son las URLs canónicas del cliente.
export const HOME2_ROOT = "/home2";

export const HOME2_SECTIONS = [
  { slug: "menu", label: "Menú" },
  { slug: "cart", label: "Carrito" },
  { slug: "club", label: "Club Alento" },
  { slug: "cuenta", label: "Mi cuenta" },
] as const;

export type Home2Section = (typeof HOME2_SECTIONS)[number]["slug"];

export function isHome2Path(pathname: string) {
  return pathname === HOME2_ROOT || pathname.startsWith(HOME2_ROOT + "/");
}

export function isHome2Section(slug: string): slug is Home2Section {
  return HOME2_SECTIONS.some((section) => section.slug === slug);
}
