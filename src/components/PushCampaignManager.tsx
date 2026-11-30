"use client";

import { useEffect, useRef, useState } from "react";
import ActionConfirmModal from "@/components/ActionConfirmModal";
import StaffPushDeviceControl from "@/components/StaffPushDeviceControl";
import { canChangeCampaignArchive, defaultPushPath, isCustomerPushAudience, isPushCampaignAudience, normalizePushAction, PUSH_CAMPAIGN_AUDIENCES, pushCampaignStatus, type PushActionType, type PushAudience, type PushCampaignAudience } from "@/lib/pushCampaigns";
import { ArchiveRestore, Trash2, Bike, Info, Monitor, UserRoundCheck, UserRoundPlus, BellRing, CheckCircle2, ChevronLeft, ChevronRight, Eye, History, LayoutDashboard, RefreshCcw, Send, Smartphone, UploadCloud, Users, X } from "lucide-react";

type Campaign = {
  id: string; title: string; subtitle: string | null; body: string; imageUrl: string | null;
  audience: string; actionType: string; actionValue: string | null; status: string; createdByName: string;
  webTargetCount: number; webDeliveredCount: number; failedCount: number; openedCount: number; sentAt: string | null; createdAt: string;
  archivedAt: string | null; archivedByName: string | null;
};
type Device = {
  id: string; userAgent: string | null; lastSuccessAt: string | null; createdAt: string; updatedAt: string;
  staffOptIn: boolean; customerOptIn: boolean; marketingOptIn: boolean; marketingConsentAt: string | null; customerIdentitySource: string | null; staffDevice: boolean; _count: { orderSubscriptions: number };
  user: { id: number; name: string; roles: string[]; active: boolean } | null;
  customer: { id: number; name: string; phone: string | null } | null;
};
type Center = {
  summary: { campaigns: number; targeted: number; accepted: number; failed: number; opened: number; uniqueCount: number; linkedCustomers: number; mobileCount: number; desktopCount: number; customerAlertsCount: number };
  configured: boolean; counts: Record<PushAudience, number>; devices: Device[]; deviceCount: number;
  history: Campaign[]; historyCount: number; recent: Campaign[]; legacyCount: number;
};
type Tab = "summary" | "create" | "audiences" | "history";

const audienceOptions: { id: PushAudience; label: string }[] = [
  { id: "CUSTOMERS", label: "Todos los clientes" },
  { id: "CUSTOMERS_LINKED", label: "Clientes vinculados" },
  { id: "CUSTOMERS_UNLINKED", label: "Clientes sin vincular" },
  { id: "DRIVERS", label: "Domiciliarios" },
  { id: "KITCHEN", label: "Cocina" },
  { id: "POS", label: "POS / Caja" },
  { id: "ADMIN", label: "Administración" },
  { id: "ALL_STAFF", label: "Todo el equipo" },
];
const campaignAudienceOptions = PUSH_CAMPAIGN_AUDIENCES.map((id) => ({
  id,
  label: audienceOptions.find((option) => option.id === id)?.label ?? id,
}));
const campaignAudienceDetails = {
  CUSTOMERS: { Icon: Users, description: "Dispositivos de clientes que autorizaron promociones." },
  CUSTOMERS_LINKED: { Icon: UserRoundCheck, description: "Dispositivos asociados a un cliente registrado." },
  CUSTOMERS_UNLINKED: { Icon: UserRoundPlus, description: "Dispositivos con permiso comercial, sin cliente identificado." },
  DRIVERS: { Icon: Bike, description: "Dispositivos autorizados del equipo de reparto y despacho." },
} satisfies Record<PushCampaignAudience, { Icon: typeof Users; description: string }>;

const ALENTO_PUSH_ICON = "https://storage.googleapis.com/glide-prod.appspot.com/uploads-v2/ka91FhewP8WCQ2jD9VzF/pub/esHVvv9U23OXjH5ATQqA.png";
const tabs = [{ id: "summary", label: "Resumen", Icon: LayoutDashboard }, { id: "create", label: "Crear campaña", Icon: Send }, { id: "audiences", label: "Audiencias", Icon: Users }, { id: "history", label: "Historial", Icon: History }] as const;
const card = "alento-card min-w-0 rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5";
const input = "alento-input mt-1.5 min-h-11 w-full rounded-xl px-3 py-2 text-sm";
const secondary = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm font-bold text-neutral-800 hover:bg-neutral-50 disabled:opacity-40";
const primary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--brand-red)] px-4 py-2 text-sm font-bold text-white hover:brightness-95 disabled:opacity-40";

async function optimizePushImage(file: File) {
  if (!file.type.startsWith("image/")) return file;

  const bitmap = await createImageBitmap(file);
  const maxSide = 1600;
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    return file;
  }

  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/webp", 0.84),
  );

  if (!blob) return file;

  const baseName = file.name.replace(/\.[^.]+$/, "") || "push";
  return new File([blob], `${baseName}.webp`, {
    type: "image/webp",
    lastModified: Date.now(),
  });
}

async function readJsonResponse(response: Response) {
  const contentType = response.headers.get("content-type") || "";

  if (contentType.includes("application/json")) {
    return response.json();
  }

  const text = await response.text().catch(() => "");
  const preview = text.replace(/\s+/g, " ").slice(0, 180);

  throw new Error(
    response.status === 413
      ? "La imagen es demasiado pesada para el servidor. Prueba con otra imagen."
      : response.status >= 500
        ? "El servidor no pudo procesar la imagen. Intenta nuevamente."
        : preview.startsWith("<!DOCTYPE") || preview.startsWith("<html")
          ? "La imagen no pudo cargarse porque el servidor devolvió una página de error."
          : preview || "No fue posible cargar la imagen.",
  );
}

function moneylessDate(value: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("es-CO", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}


function deviceLabel(userAgent: string | null) {
  const ua = userAgent || "";
  const platform =
    /iPhone|iPad|iPod/i.test(ua)
      ? "iPhone/iPad"
      : /Android/i.test(ua)
        ? "Android"
        : /Windows/i.test(ua)
          ? "Windows"
          : /Macintosh|Mac OS X/i.test(ua)
            ? "Mac"
            : "Dispositivo";

  const browser =
    /Edg\//i.test(ua)
      ? "Edge"
      : /CriOS|Chrome\//i.test(ua)
        ? "Chrome"
        : /Firefox\//i.test(ua)
          ? "Firefox"
          : /Safari\//i.test(ua)
            ? "Safari"
            : "Navegador";

  return `${platform} · ${browser}`;
}


function audienceLabel(value: string) { return audienceOptions.find((item) => item.id === value)?.label ?? value; }

function sectionsFor(audience: PushAudience) {
  if (isCustomerPushAudience(audience)) return [{ value: "/", label: "Inicio" }, { value: "/menu", label: "Menú" }, { value: "/cart", label: "Carrito" }, { value: "/cuenta", label: "Mi cuenta" }];
  const options = [{ value: "/repartidor", label: "Repartidor" }, { value: "/cocina", label: "Cocina" }, { value: "/pedidos", label: "Pedidos" }, { value: "/interno", label: "Punto de venta" }, { value: "/caja", label: "Caja" }];
  if (audience === "DRIVERS") return options.filter((item) => item.value === "/repartidor");
  if (audience === "KITCHEN") return options.filter((item) => item.value === "/cocina");
  if (audience === "POS") return options.filter((item) => ["/interno", "/pedidos", "/caja"].includes(item.value));
  return options;
}

function Status({ campaign }: { campaign: Campaign }) {
  const status = pushCampaignStatus(campaign.status, campaign.webTargetCount, campaign.webDeliveredCount, campaign.failedCount);
  const labels: Record<string, string> = { SENT: "Enviada", PARTIAL: "Envío parcial", FAILED: "Fallida", DRAFT: "Borrador", SENDING: "Enviando", NO_RECIPIENTS: "Sin destinatarios" };
  return <span className={"inline-block rounded-full px-2 py-1 text-xs font-semibold " + (status === "SENT" ? "bg-emerald-50 text-emerald-700" : status === "PARTIAL" ? "bg-amber-100 text-amber-800" : status === "FAILED" ? "bg-red-50 text-red-700" : "bg-neutral-100 text-neutral-700")}>{labels[status] ?? status}</span>;
}

function Pager({ page, total, size, onChange }: { page: number; total: number; size: number; onChange: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / size));
  return <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-neutral-600">
    <span>{total ? Math.min(total, (page - 1) * size + 1) : 0}–{Math.min(total, page * size)} de {total}</span>
    <div className="flex items-center gap-2"><button type="button" className={secondary} disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Página anterior"><ChevronLeft size={17} /></button><span>{page} / {pages}</span><button type="button" className={secondary} disabled={page >= pages} onClick={() => onChange(page + 1)} aria-label="Página siguiente"><ChevronRight size={17} /></button></div>
  </div>;
}

function AudienceOverview({ data, onAudience, loading }: { data: Center | null; onAudience: (id: string) => void; loading: boolean }) {
  const summary = data?.summary;
  const commercial = data?.counts.CUSTOMERS;
  const number = (value: number | undefined) => value == null ? "—" : value.toLocaleString("es-CO");
  const breakdown = [
    { label: "Clientes identificados únicos", value: summary?.linkedCustomers, description: "Clientes distintos con permiso comercial.", Icon: UserRoundCheck },
    { label: "Móviles y tabletas", value: summary?.mobileCount, description: "Dispositivos móviles con permiso comercial.", Icon: Smartphone },
    { label: "Computadores", value: summary?.desktopCount, description: "Dispositivos de escritorio con permiso comercial.", Icon: Monitor },
    { label: "Sin permiso comercial", value: summary?.customerAlertsCount, description: "Suscripciones que no reciben promociones.", Icon: BellRing },
  ];
  return (
    <section className={card} aria-labelledby="campaign-audience-heading" aria-busy={loading}>
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-neutral-950 text-[#ffcc00]"><Users size={22} aria-hidden="true" /></span>
        <div className="min-w-0">
          <h2 id="campaign-audience-heading" className="alento-ui-title text-neutral-950">Audiencias de campañas</h2>
          <p className="alento-ui-body mt-1 text-neutral-600">Conoce a quién puedes enviar promociones o incentivos de reparto.</p>
        </div>
      </div>
      <div className="mt-4 overflow-hidden rounded-xl border border-neutral-200">
        <h3 className="alento-ui-control flex items-center gap-2 bg-red-50 px-3 py-2 text-neutral-900"><Send size={16} className="text-[var(--brand-red)]" aria-hidden="true" /> Audiencias disponibles para campañas</h3>
        <div className="divide-y divide-neutral-100">
          {campaignAudienceOptions.map(({ id, label }) => {
            const { Icon, description } = campaignAudienceDetails[id];
            return (
              <button key={id} type="button" disabled={loading || !data} onClick={() => onAudience(id)} className="flex w-full items-center gap-3 px-3 py-3 text-left hover:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--brand-red)] disabled:opacity-60">
                <span className={"flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[var(--brand-red)] " + (id === "DRIVERS" || id === "CUSTOMERS_LINKED" ? "bg-[#ffcc00]/20" : "bg-red-50")}><Icon size={20} aria-hidden="true" /></span>
                <span className="min-w-0 flex-1">
                  <span className="alento-ui-control block text-neutral-950">{label}</span>
                  <span className="alento-ui-body mt-0.5 block leading-snug text-neutral-600">{description}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="alento-ui-status block tabular-nums text-neutral-950">{number(data?.counts[id])}</span>
                  <span className="alento-ui-micro block text-neutral-600">dispositivos</span>
                </span>
                <ChevronRight size={17} className="shrink-0 text-[var(--brand-red)]" aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </div>
      {commercial === 0 && !loading && <p className="alento-ui-body mt-3 rounded-xl border border-[#ffcc00]/40 bg-[#ffcc00]/10 p-3 text-neutral-800">Aún no tienes dispositivos de clientes autorizados para promociones. Se incorporarán cuando acepten el permiso comercial.</p>}
      <div className="mt-4 overflow-hidden rounded-xl border border-neutral-200">
        <h3 className="alento-ui-control flex items-center gap-2 bg-neutral-950 px-3 py-2 text-white"><Info size={16} className="text-[#ffcc00]" aria-hidden="true" /> Cómo se compone la audiencia</h3>
        <div className="grid grid-cols-1 gap-2 p-2 sm:grid-cols-2">
          {breakdown.map(({ label, value, description, Icon }, index) => (
            <div key={label} className="min-w-0 rounded-lg border border-neutral-200 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className={"flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--brand-red)] " + (index % 2 ? "bg-[#ffcc00]/20" : "bg-red-50")}><Icon size={18} aria-hidden="true" /></span>
                <b className="alento-ui-status tabular-nums text-neutral-950">{number(value)}</b>
              </div>
              <p className="alento-ui-control mt-2 text-neutral-950">{label}</p>
              <p className="alento-ui-body mt-1 leading-snug text-neutral-600">{description}</p>
            </div>
          ))}
        </div>
      </div>
      <div className="alento-ui-body mt-3 flex items-start gap-2 rounded-xl bg-[#ffcc00]/15 p-3 leading-snug text-neutral-800">
        <Info size={18} className="mt-0.5 shrink-0 text-neutral-900" aria-hidden="true" />
        <div className="space-y-1">
          <p>El total de clientes incluye vinculados y sin vincular; no se suman nuevamente. Un cliente puede tener varios dispositivos.</p>
          <p>Las promociones requieren autorización expresa y excluyen dispositivos internos. El tipo de dispositivo se estima por navegador y algunos pueden quedar sin clasificar.</p>
        </div>
      </div>
    </section>
  );
}

function CampaignTable({ rows, onDetail, onArchive, busy = false }: { rows: Campaign[]; onDetail: (row: Campaign) => void; onArchive?: (row: Campaign) => void; busy?: boolean }) {
  return <div className="overflow-x-auto"><table className="w-full min-w-[660px] text-left text-sm">
    <thead className="bg-neutral-100 text-xs text-neutral-600"><tr>{["Campaña", "Audiencia", "Estado", "Objetivo", "Aceptados", "Fallos", "Aperturas", ...(onArchive ? ["Acciones"] : [])].map((label) => <th key={label} scope="col" className="px-3 py-3 font-bold">{label}</th>)}</tr></thead>
    <tbody>{rows.map((row) => <tr key={row.id} className="border-b border-neutral-100 last:border-0">
      <td className="px-3 py-3"><button type="button" onClick={() => onDetail(row)} className="text-left font-bold text-neutral-900 hover:underline">{row.title}</button><p className="mt-1 text-xs text-neutral-500">{moneylessDate(row.sentAt || row.createdAt)}</p></td>
      <td className="px-3 py-3">{audienceLabel(row.audience)}</td><td className="px-3 py-3"><Status campaign={row} />{row.archivedAt && <p className="alento-ui-label mt-1 text-neutral-600">Archivada</p>}</td><td className="px-3 py-3 tabular-nums">{row.webTargetCount}</td><td className="px-3 py-3 tabular-nums">{row.webDeliveredCount}</td><td className="px-3 py-3 tabular-nums">{row.failedCount}</td><td className="px-3 py-3 tabular-nums">{row.openedCount}{row.webDeliveredCount > 0 ? " · " + Math.round(100 * row.openedCount / row.webDeliveredCount) + "%" : ""}</td>
      {onArchive && <td className="px-3 py-3"><button type="button" disabled={busy || !canChangeCampaignArchive(row.status)} onClick={() => onArchive(row)} className={secondary + (row.archivedAt ? "" : " !text-red-700")} aria-label={(row.archivedAt ? "Restaurar " : "Retirar de métricas ") + row.title}>{row.archivedAt ? <ArchiveRestore size={16}/> : <Trash2 size={16}/>}<span className="whitespace-nowrap">{row.archivedAt ? "Restaurar" : "Retirar"}</span></button></td>}
    </tr>)}</tbody>
  </table>{!rows.length && <p className="py-8 text-center text-sm text-neutral-500">No hay campañas para mostrar.</p>}</div>;
}

export default function PushCampaignManager() {
  const [tab, setTab] = useState<Tab>("summary");
  const [data, setData] = useState<Center | null>(null);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [deviceAudience, setDeviceAudience] = useState("ALL");
  const [q, setQ] = useState("");
  const [platform, setPlatform] = useState("");
  const [browser, setBrowser] = useState("");
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const [historyAudience, setHistoryAudience] = useState("ALL");
  const [period, setPeriod] = useState("ALL");
  const [historyPage, setHistoryPage] = useState(1);
  const [archive, setArchive] = useState("ACTIVE");
  const [archiveTarget, setArchiveTarget] = useState<Campaign | null>(null);
  const [archiving, setArchiving] = useState(false);
  const archiveLock = useRef(false);
  const [detail, setDetail] = useState<Campaign | null>(null);
  const [step, setStep] = useState(1);
  const [audience, setAudience] = useState<PushCampaignAudience | "">("");
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [body, setBody] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [actionType, setActionType] = useState<PushActionType>("APP");
  const [actionValue, setActionValue] = useState("");
  const [confirmedCount, setConfirmedCount] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const inFlight = useRef(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const count = audience ? data?.counts[audience] ?? 0 : 0;
  const load = () => setRevision((n) => n + 1);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ view: "center", deviceAudience, q, platform, browser, page: String(page), size: String(size), historyAudience, period, archive, historyPage: String(historyPage) });
        const response = await fetch("/api/push-campaigns?" + params, { cache: "no-store", signal: controller.signal });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "No fue posible cargar el centro Push.");
        if (!controller.signal.aborted) setData(result as Center);
      } catch (err) {
        if (!controller.signal.aborted) { setData(null); setError(err instanceof Error ? err.message : "No fue posible cargar el centro Push."); }
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }, 180);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [deviceAudience, q, platform, browser, page, size, historyAudience, period, archive, historyPage, revision]);

  async function uploadImage(file: File) {
    setUploading(true);
    setError("");
    setNotice("");

    try {
      const optimizedFile = await optimizePushImage(file);

      if (optimizedFile.size > 4 * 1024 * 1024) {
        throw new Error(
          "La imagen sigue siendo demasiado pesada después de optimizarla. Prueba con otra imagen.",
        );
      }

      const form = new FormData();
      form.append("file", optimizedFile);
      const response = await fetch("/api/push-campaigns/image", {
        method: "POST",
        body: form,
      });
      const data = await readJsonResponse(response);

      if (!response.ok) {
        throw new Error(data.error || "No fue posible cargar la imagen.");
      }

      const nextUrl = String(data.url || "");
      if (!nextUrl) {
        throw new Error("El servidor no devolvió la imagen cargada.");
      }

      setImageUrl(nextUrl);
      setNotice("Imagen optimizada y lista para esta notificación.");
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "No fue posible cargar la imagen.",
      );
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }


  function chooseAudience(value: string) {
    if (!isPushCampaignAudience(value)) { setAudience(""); setActionValue(""); setConfirmedCount(null); return; }
    setAudience(value); setActionValue(actionType === "SECTION" ? sectionsFor(value)[0].value : defaultPushPath(value)); setConfirmedCount(null);
  }
  function openTab(value: Tab) { if (!inFlight.current) { setTab(value); setDetail(null); } }
  function openAudience(value: string) { setDeviceAudience(value); setQ(""); setPlatform(""); setBrowser(""); setPage(1); openTab("audiences"); }
  function advance() {
    setError("");
    if (!audience) return;
    if (step === 1 && (!data?.configured || !count || loading)) return;
    if (step === 2) {
      if (!title.trim() || !body.trim() || uploading) return;
      try { normalizePushAction({ audience, actionType, actionValue }); }
      catch (err) { setError(err instanceof Error ? err.message : "Destino inválido"); return; }
    }
    if (step === 3) { setConfirmedCount(count); }
    setStep((n) => Math.min(4, n + 1));
  }
  async function sendCampaign() {
    if (inFlight.current || !audience || !data?.configured || loading || !count || confirmedCount !== count || step !== 4) return;
    inFlight.current = true; setSending(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/push-campaigns", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title, subtitle, body, imageUrl: imageUrl || null, audience, channels: ["WEB"], actionType, actionValue, confirmedTargetCount: confirmedCount }) });
      const result = await response.json();
      if (!response.ok) {
        if (response.status === 409) { setConfirmedCount(null); setStep(1); load(); }
        throw new Error(result.error || "No fue posible enviar la campaña.");
      }
      const delivery = result.delivery;
      setNotice("Resultado: " + delivery.delivered + " de " + delivery.targeted + " aceptadas · " + delivery.failed + " fallos. La aceptación no confirma lectura.");
      setTitle(""); setSubtitle(""); setBody(""); setImageUrl(""); setAudience(""); setActionType("APP"); setActionValue(""); setConfirmedCount(null); setStep(1); setHistoryPage(1); setHistoryAudience("ALL"); setPeriod("ALL"); setArchive("ACTIVE"); setTab("history"); load();
    } catch (err) { setError(err instanceof Error ? err.message : "No fue posible enviar. Revisa el historial antes de repetir."); }
    finally { inFlight.current = false; setSending(false); }
  }
  async function confirmArchive() {
    if (!archiveTarget || archiveLock.current || inFlight.current) return;
    const target = archiveTarget;
    const archived = !target.archivedAt;
    archiveLock.current = true; setArchiving(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/push-campaigns/" + encodeURIComponent(target.id) + "/archive", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ archived }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "No fue posible actualizar la campaña.");
      setNotice(archived ? "Campaña retirada de las métricas. Puedes restaurarla desde Archivadas." : "Campaña restaurada. Sus resultados vuelven a las métricas.");
      setArchiveTarget(null); setDetail(null); setHistoryPage(1); setLoading(true); load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Revisa el historial antes de repetir la acción.");
      setArchiveTarget(null); load();
    } finally { archiveLock.current = false; setArchiving(false); }
  }
  const preview = <div className={card}><h2 className="mb-3 text-lg font-black">Vista previa</h2><div className="rounded-2xl bg-neutral-950 p-4 text-white">
    <div className="flex items-center gap-2">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={ALENTO_PUSH_ICON} alt="Alentó Pizza" className="h-9 w-9 rounded-lg object-contain" /><span className="text-xs text-white/70">Alentó Pizza · ahora</span></div>
    <p className="mt-3 break-words font-bold">{title || "Título de la notificación"}</p><p className="mt-1 break-words text-sm text-white/85">{[subtitle, body].filter(Boolean).join(" · ") || "Aquí aparecerá tu mensaje."}</p>
    {imageUrl && (/* eslint-disable-next-line @next/next/no-img-element */ <img src={imageUrl} alt="Imagen de campaña" className="mt-3 aspect-[2/1] w-full rounded-xl object-cover" />)}
    </div><p className="mt-3 text-xs text-neutral-500">El aspecto final depende del sistema operativo y navegador.</p></div>;
  const summary = data?.summary;
  return <div className="space-y-4">
    <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[linear-gradient(110deg,#111,#171717_58%,#641018)] p-4 text-white sm:p-5">
      <div className="flex min-w-0 items-center gap-3">
        <BellRing className="h-8 w-8 shrink-0 text-[#ffcc00]" />
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wider text-red-300">Centro de notificaciones</p>
          <h1 className="text-2xl font-black">Notificaciones PWA</h1>
          <p className="mt-1 text-sm text-white/80">Campañas para incentivar ventas y motivar a los domiciliarios.</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 sm:justify-end">
        <span role="status" className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/20 bg-black/20 px-3 text-sm font-semibold text-white">
          <span aria-hidden="true" className={"h-2.5 w-2.5 shrink-0 rounded-full " + (loading ? "bg-[#ffcc00] animate-pulse" : data?.configured ? "bg-emerald-400" : "bg-red-400")} />
          {loading ? "Actualizando…" : data ? data.configured ? "Web Push configurado" : "Web Push sin configurar" : "Datos no disponibles"}
        </span>
        <button type="button" onClick={load} disabled={loading || sending} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-white/40 bg-white/10 px-3 py-2 text-sm font-bold text-white hover:bg-white/20 disabled:opacity-50">
          <RefreshCcw size={15} className={loading ? "animate-spin" : ""} /> Actualizar
        </button>
        <button type="button" disabled={sending} onClick={() => openTab("create")} className={primary}><Send size={18} /> Nueva campaña</button>
      </div>
    </header>
    <nav aria-label="Centro Push" className="flex flex-wrap gap-1 rounded-2xl border border-neutral-200 bg-white p-1.5">{tabs.map(({ id, label, Icon }) => <button key={id} type="button" disabled={sending} aria-current={tab === id ? "page" : undefined} className={"flex min-h-10 items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold " + (tab === id ? "bg-[#ffcc00] text-neutral-950" : "text-neutral-600 hover:bg-neutral-100")} onClick={() => openTab(id)}><Icon size={17} />{label}</button>)}</nav>
    {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}
    {notice && <p role="status" className="rounded-xl border border-neutral-200 bg-white p-3 text-sm text-neutral-800">{notice}</p>}
    {data && data.legacyCount > 0 && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Hay {data.legacyCount} registros históricos pendientes de integración. El alcance se vuelve a verificar antes del envío.</p>}
    {tab === "summary" && <>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{[{label:"Campañas", value:summary?.campaigns, Icon:Send, accent:"text-red-600"}, {label:"Envíos aceptados", value:summary?.accepted, Icon:CheckCircle2, accent:"text-amber-600"}, {label:"Aperturas", value:summary?.opened, Icon:Eye, accent:"text-emerald-700"}, {label:"Suscripciones registradas", value:summary?.uniqueCount, Icon:Users, accent:"text-neutral-600"}].map(({label,value,Icon,accent}) => <div key={label} className={card}><Icon size={24} className={accent} /><p className="mt-2 text-sm font-bold text-neutral-600">{label}</p><b className="text-3xl tabular-nums">{value ?? "—"}</b></div>)}</div>
      <div className="grid items-start gap-4 2xl:grid-cols-[minmax(0,1.35fr)_minmax(440px,1fr)]"><section className={card}><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-black">Campañas recientes</h2><button type="button" className={secondary} onClick={() => openTab("history")}>Ver historial</button></div><CampaignTable rows={data?.recent ?? []} onDetail={setDetail} /><p className="mt-3 text-xs text-neutral-500">Aceptados no equivale a leídos. Aperturas registradas al tocar la notificación.</p></section><AudienceOverview data={data} loading={loading} onAudience={openAudience}/></div>
      <section className={card}><div className="flex items-center gap-3"><Smartphone size={23} /><div><h2 className="font-bold">Estado del canal Web Push</h2><p className="text-sm text-neutral-600">{data?.configured ? "Configuración disponible. Usa una prueba para verificar recepción." : "Configuración no confirmada."}</p></div></div></section>
    </>}
    {tab === "create" && <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(300px,0.8fr)]"><section className={card}><h2 className="text-xl font-black">Crear campaña</h2><div className="my-4 grid grid-cols-2 gap-2 sm:grid-cols-4">{["Audiencia","Contenido","Vista previa","Confirmar"].map((label,i) => <div key={label} className={"rounded-xl p-2 text-center text-xs font-bold " + (step === i+1 ? "bg-[#ffcc00] text-neutral-950" : "bg-neutral-100 text-neutral-600")}>{i+1}. {label}</div>)}</div>
      <fieldset disabled={sending} className="grid gap-4">
      {step === 1 && <><p className="text-sm text-neutral-600">Selecciona clientes para incentivar ventas o domiciliarios para comunicar incentivos. El alcance cuenta suscripciones, no personas.</p><div className="grid gap-2 sm:grid-cols-2">{campaignAudienceOptions.map(({id,label}) => <button key={id} type="button" aria-pressed={audience === id} onClick={() => chooseAudience(id)} className={"rounded-xl border p-3 text-left " + (audience === id ? "border-red-600 bg-red-50" : "border-neutral-200 bg-white")}><span className="alento-ui-control block text-neutral-950">{label}</span><span className="alento-ui-body mt-1 block text-neutral-600">{campaignAudienceDetails[id].description}</span><span className="alento-ui-status mt-2 block tabular-nums text-neutral-950">{data?.counts[id]?.toLocaleString("es-CO") ?? "—"} <span className="alento-ui-label text-neutral-600">dispositivos</span></span></button>)}</div></>}
      {step === 2 && <><label className="text-sm font-bold">Título · {title.length}/20<input value={title} maxLength={20} onChange={(e)=>setTitle(e.target.value)} className={input} placeholder="Escribe un título" /></label><label className="text-sm font-bold">Subtítulo · {subtitle.length}/30<input value={subtitle} maxLength={30} onChange={(e)=>setSubtitle(e.target.value)} className={input} placeholder="Opcional" /></label><label className="text-sm font-bold">Mensaje · {body.length}/240<textarea value={body} maxLength={240} onChange={(e)=>setBody(e.target.value)} className={input+" min-h-28"} placeholder="Escribe tu mensaje…" /></label><div><p className="text-sm font-bold">Imagen opcional</p><input type="file" ref={fileRef} accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e)=>{ const file=e.target.files?.[0]; if(file) void uploadImage(file); }} /><div className="mt-2 flex flex-wrap gap-2"><button type="button" className={secondary} disabled={uploading} onClick={()=>fileRef.current?.click()}><UploadCloud size={18}/>{uploading?"Cargando…":imageUrl?"Cambiar imagen":"Seleccionar imagen"}</button>{imageUrl && <button type="button" className={secondary} onClick={()=>setImageUrl("")}><X size={16}/>Quitar</button>}</div></div>
      <label className="text-sm font-bold">Al tocar, abrir<select className={input} value={actionType} onChange={(e)=>{ const type=e.target.value as PushActionType; setActionType(type); if(audience) setActionValue(type==="SECTION"?sectionsFor(audience)[0].value:type==="APP"?defaultPushPath(audience):""); }}><option value="APP">Aplicación</option><option value="SECTION">Sección</option><option value="WEB">Web</option><option value="NONE">Nada</option></select></label>
      {actionType==="SECTION" && audience && <label className="text-sm font-bold">Sección<select className={input} value={actionValue} onChange={(e)=>setActionValue(e.target.value)}>{sectionsFor(audience).map(({value,label})=><option key={value} value={value}>{label}</option>)}</select></label>}{actionType==="WEB" && <label className="text-sm font-bold">Dirección web<input className={input} value={actionValue} onChange={(e)=>setActionValue(e.target.value)} placeholder="https://…" /></label>}</>}
      {step===3 && <div className="rounded-xl bg-neutral-50 p-4 text-sm"><h3 className="mb-2 font-bold">Revisa antes de enviar</h3><p>Comprueba la vista previa y, si lo deseas, usa el control del dispositivo para verificar cómo llega el contenido de esta campaña. La prueba abre el centro Push, no el destino comercial, y no envía a la audiencia.</p></div>}
      {step===4 && <div className="rounded-xl border border-amber-300 bg-amber-50 p-4"><h3 className="font-black">Confirmación de envío real</h3><p className="mt-2 text-sm"><b>{audienceLabel(audience)}</b> · {count} suscripciones estimadas.</p><p className="mt-2 break-words text-sm">{title} — {body}</p><p className="mt-2 text-sm">Destino: {audience ? normalizePushAction({ audience, actionType, actionValue }) || "Sin destino" : "—"}</p><p className="mt-2 text-sm">No se puede retirar una notificación ya enviada.</p>{confirmedCount!==count && <p className="mt-2 font-bold text-red-700">La audiencia cambió. Regresa al paso anterior y confirma de nuevo.</p>}</div>}
      <div className="flex flex-wrap items-center justify-between gap-2"><button type="button" disabled={step===1||sending} className={secondary} onClick={()=>setStep(n=>n-1)}><ChevronLeft size={17}/>Anterior</button>{step<4?<button type="button" className={primary} disabled={loading||!data?.configured||!audience||count===0||(step===2&&(!title.trim()||!body.trim()||uploading))} onClick={advance}>Continuar <ChevronRight size={17}/></button>:<button type="button" className={primary} disabled={loading||sending||!data?.configured||confirmedCount!==count||count===0} onClick={()=>void sendCampaign()}><Send size={17}/>{sending?"Enviando…":"Confirmar y enviar"}</button>}</div></fieldset></section><aside className="space-y-3">{preview}{step>=3 && <StaffPushDeviceControl onChanged={load} preview={{title,subtitle,body,imageUrl}}/>}</aside></div>}
    {tab==="audiences" && <section className={card}><h2 className="text-xl font-black">Suscripciones registradas</h2><p className="mt-1 text-sm text-neutral-600">Una fila por suscripción Web Push. No son instalaciones confirmadas ni clientes únicos.</p><div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-5"><label className="text-xs font-bold">Audiencia<select className={input} value={deviceAudience} onChange={(e)=>{setDeviceAudience(e.target.value);setPage(1);}}><option value="ALL">Todas las suscripciones</option><option value="ORDER_ONLY">Sin permiso comercial</option>{audienceOptions.map(({id,label})=><option key={id} value={id}>{label}</option>)}</select></label><label className="text-xs font-bold">Nombre o teléfono<input className={input} value={q} onChange={(e)=>{setQ(e.target.value);setPage(1);}} placeholder="Buscar…"/></label><label className="text-xs font-bold">Plataforma<select className={input} value={platform} onChange={(e)=>{setPlatform(e.target.value);setPage(1);}}>{["","Android","iPhone","iPad","Windows","Macintosh"].map(v=><option key={v} value={v}>{v||"Todas"}</option>)}</select></label><label className="text-xs font-bold">Navegador (agente)<input className={input} value={browser} onChange={(e)=>{setBrowser(e.target.value);setPage(1);}} placeholder="Chrome, Safari…"/></label><label className="text-xs font-bold">Por página<select className={input} value={size} onChange={(e)=>{setSize(Number(e.target.value));setPage(1);}}>{[10,25,50].map(v=><option key={v}>{v}</option>)}</select></label></div>
      <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[690px] text-left text-sm"><thead className="bg-neutral-100 text-xs text-neutral-600"><tr>{["Identidad","Audiencia / permisos","Dispositivo","Registro","Último aceptado"].map(label=><th key={label} scope="col" className="p-3">{label}</th>)}</tr></thead><tbody>{data?.devices.map(d=><tr key={d.id} className="border-b border-neutral-100"><td className="p-3"><b>{d.customerOptIn?(d.customer?.name||"Cliente sin vincular"):(d.user?.name||"Colaborador")}</b>{d.customerOptIn&&d.customer?.phone&&<p className="text-xs text-neutral-500">{d.customer.phone}</p>}{d.staffOptIn&&d.user?.active&&d.customerOptIn&&<p className="text-xs text-neutral-500">{d.user.name}</p>}</td><td className="p-3">{d.customerOptIn&&<><p>{d.customerIdentitySource==="TRACKING"?"Vinculado por pedido":d.customerIdentitySource==="ACCOUNT"?"Cuenta verificada":d.customerIdentitySource==="LEGACY"?"Vinculación histórica":"Sin vincular"}</p><p className="text-xs text-neutral-600">{d.marketingOptIn&&!d.staffDevice&&!d.staffOptIn&&!d.user?"Promociones autorizadas":"Sin campañas comerciales"}</p>{d.marketingConsentAt&&<p className="text-xs text-neutral-500">Autorización: {moneylessDate(d.marketingConsentAt)}</p>}{d._count.orderSubscriptions>0&&<p className="text-xs text-neutral-500">{d._count.orderSubscriptions} pedido(s) vinculado(s)</p>}</>}{d.staffDevice&&<p className="text-xs font-semibold">Dispositivo interno</p>}{d.staffOptIn&&d.user?.active&&<p className="text-xs">{d.user.roles.join(", ")}</p>}</td><td className="p-3">{deviceLabel(d.userAgent)}</td><td className="p-3">{moneylessDate(d.createdAt)}</td><td className="p-3">{d.lastSuccessAt?moneylessDate(d.lastSuccessAt):"Sin confirmar"}</td></tr>)}</tbody></table>{!loading&&!data?.devices.length&&<p className="py-8 text-center text-sm text-neutral-500">No se encontraron suscripciones.</p>}</div><Pager page={page} total={data?.deviceCount??0} size={size} onChange={setPage}/><details className="mt-4 rounded-xl border border-neutral-200 p-3"><summary className="cursor-pointer text-sm font-bold">Diagnóstico del dispositivo actual</summary><div className="mt-3"><StaffPushDeviceControl onChanged={load}/></div></details></section>}
    {tab==="history" && <section className={card}><h2 className="text-xl font-black">Historial de campañas</h2><div className="my-4 grid gap-3 sm:grid-cols-3"><label className="text-sm font-bold">Audiencia<select className={input} value={historyAudience} onChange={(e)=>{setHistoryAudience(e.target.value);setHistoryPage(1);}}><option value="ALL">Todas</option>{audienceOptions.map(({id,label})=><option key={id} value={id}>{label}</option>)}</select></label><label className="text-sm font-bold">Periodo<select className={input} value={period} onChange={(e)=>{setPeriod(e.target.value);setHistoryPage(1);}}><option value="ALL">Todo el historial</option><option value="7">Últimos 7 días</option><option value="30">Últimos 30 días</option><option value="90">Últimos 90 días</option></select></label><label className="alento-ui-label">Estado de archivo<select className={input} value={archive} onChange={(e)=>{setArchive(e.target.value);setHistoryPage(1);setDetail(null);setLoading(true);}}><option value="ACTIVE">Activas</option><option value="ARCHIVED">Archivadas</option><option value="ALL">Todas</option></select></label></div><CampaignTable rows={data?.history??[]} onDetail={setDetail} onArchive={setArchiveTarget} busy={loading||sending||archiving}/><Pager page={historyPage} total={data?.historyCount??0} size={10} onChange={setHistoryPage}/><p className="mt-3 text-xs text-neutral-500">Aperturas registradas por suscripción, no personas. Los errores son resultados de envío, no confirmaciones de lectura.</p></section>}
    {detail && <section className={card} aria-label="Detalle de campaña"><div className="flex flex-wrap justify-between gap-3"><h2 className="text-xl font-black">{detail.title}</h2><button type="button" className={secondary} onClick={()=>setDetail(null)}><X size={17}/>Cerrar detalle</button></div><p className="mt-2"><Status campaign={detail}/></p>{detail.archivedAt && <p className="alento-ui-body mt-2 text-neutral-600">Archivada por {detail.archivedByName || "administración"} · {moneylessDate(detail.archivedAt)}. Excluida de métricas.</p>}<p className="mt-2 break-words text-sm">{[detail.subtitle,detail.body].filter(Boolean).join(" · ")}</p><p className="mt-2 break-words text-sm text-neutral-600">{audienceLabel(detail.audience)} · {detail.createdByName} · {moneylessDate(detail.sentAt||detail.createdAt)}</p><p className="mt-2 break-words text-sm">Destino: {detail.actionValue||"Sin destino"}</p><p className="mt-2 text-sm">Objetivo {detail.webTargetCount} · Aceptados {detail.webDeliveredCount} · Fallos {detail.failedCount} · Aperturas {detail.openedCount}</p><p className="mt-2 text-xs text-neutral-500">El historial anterior no contiene desglose individual de causas de fallo.</p></section>}
    {archiveTarget && <ActionConfirmModal
      variant={archiveTarget.archivedAt ? "warning" : "danger"}
      eyebrow="Historial de campañas"
      title={archiveTarget.archivedAt ? "¿Restaurar esta campaña?" : "¿Retirar esta campaña de las métricas?"}
      description={archiveTarget.archivedAt ? "Sus resultados volverán al resumen comercial. No se enviará otra notificación." : "Se excluirán sus resultados del resumen comercial. La campaña quedará archivada y podrás restaurarla."}
      detail={archiveTarget.title + " · " + archiveTarget.webDeliveredCount + " aceptados · " + archiveTarget.openedCount + " aperturas"}
      confirmLabel={archiveTarget.archivedAt ? "Restaurar campaña" : "Eliminar de las métricas"}
      cancelLabel="Cancelar"
      busy={archiving}
      onConfirm={() => void confirmArchive()}
      onClose={() => { if (!archiveLock.current) setArchiveTarget(null); }}
    />}
  </div>;
}
