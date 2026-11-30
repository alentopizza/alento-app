import { isMarketingSegment } from "./customerCommercialSegment";

export function parseWhatsAppMarketingDraft(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Borrador inválido.");
  const raw = value as Record<string, unknown>;
  const field = (key: string, max: number) => {
    const v = typeof raw[key] === "string" ? raw[key].trim() : "";
    if (v.length > max) throw new Error("Campo demasiado largo: " + key);
    return v;
  };
  const name = field("name", 128);
  const title = field("title", 100);
  const body = field("body", 1024);
  const language = field("language", 10);
  const headerType = field("headerType", 10);
  const footer = field("footer", 60);
  const buttonLabel = field("buttonLabel", 25);
  const buttonUrl = field("buttonUrl", 512);
  const segment = raw.segment;
  if (!/^[a-z0-9_]+$/.test(name) || !title || !body || !isMarketingSegment(segment)) throw new Error("Completa nombre técnico, título, mensaje y segmento.");
  if (!["es", "es_CO"].includes(language) || !["NONE", "IMAGE"].includes(headerType)) throw new Error("Idioma o encabezado no admitido en el editor inicial.");
  const variables = Array.from(body.matchAll(/\{\{([^{}]*)\}\}/g), match => match[1]);
  if (variables.some(v => v !== "1") || /[{}]/.test(body.replaceAll("{{1}}", ""))) throw new Error("Por ahora solo se admite {{1}} para el nombre del cliente.");
  if (Boolean(buttonLabel) !== Boolean(buttonUrl)) throw new Error("Completa texto y URL del botón o deja ambos vacíos.");
  if (buttonUrl) {
    let url: URL;
    try { url = new URL(buttonUrl); } catch { throw new Error("URL inválida."); }
    if (url.protocol !== "https:" || !["alentopizza.com", "www.alentopizza.com"].includes(url.hostname) || url.username || url.password || url.port || /[{}]/.test(buttonUrl)) throw new Error("Usa una URL HTTPS fija de alentopizza.com.");
  }
  return { name, title, body, segment, language, headerType, footer, buttonLabel, buttonUrl };
}
