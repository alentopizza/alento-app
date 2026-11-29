"use client";

import { useEffect, useState } from "react";
import { BellRing, CheckCircle2 } from "lucide-react";
import { disableCustomerPushScope, enableWebPush, loadCustomerPushPreferences, loadWebPushState, type CustomerPushPreferences, type WebPushCapability } from "@/lib/webPushClient";

const endpoint = "/api/push?scope=customer";
const empty: CustomerPushPreferences = { active: false, accountActive: false, orderActive: false, marketingOptIn: false, internalDevice: false };

export default function CustomerPushControl({ mode = "profile", trackingToken }: { mode?: "profile" | "tracking" | "marketing"; trackingToken?: string }) {
  const [state, setState] = useState<WebPushCapability>("loading");
  const [publicKey, setPublicKey] = useState("");
  const [preferences, setPreferences] = useState(empty);
  const [marketing, setMarketing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [message, setMessage] = useState("");
  const tracking = mode === "tracking";
  const campaign = mode === "marketing";
  const active = tracking ? preferences.orderActive : campaign ? preferences.marketingOptIn : preferences.accountActive;

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const result = await loadWebPushState(endpoint);
        const prefs = result.state === "on" ? await loadCustomerPushPreferences(trackingToken) : empty;
        if (cancelled) return;
        setState(result.state); setPublicKey(result.publicKey);
        setPreferences({ ...prefs, internalDevice: prefs.internalDevice || Boolean("staffSession" in result && result.staffSession) });
        setMarketing(prefs.marketingOptIn);
      } catch (error) {
        if (!cancelled) { setState("unconfigured"); setMessage(error instanceof Error ? error.message : "No fue posible consultar las notificaciones."); }
      }
    }
    try { if (campaign && sessionStorage.getItem("alento-push-marketing-dismissed") === "1") setDismissed(true); } catch {}
    void load();
    return () => { cancelled = true; };
  }, [trackingToken, campaign]);

  function dismiss() {
    if (campaign) { try { sessionStorage.setItem("alento-push-marketing-dismissed", "1"); } catch {} }
    setDismissed(true);
  }

  async function activate() {
    if (busy || !publicKey) return;
    setBusy(true); setMessage("");
    try {
      // La casilla refleja la preferencia guardada; solo una acción explícita la modifica.
      const consent = campaign ? { marketingOptIn: true } : tracking ? { trackingToken, marketingOptIn: marketing } : { marketingOptIn: marketing };
      const result = await enableWebPush(endpoint, publicKey, consent);
      if (result.enabled) {
        const next = await loadCustomerPushPreferences(trackingToken);
        setPreferences(next); setMarketing(next.marketingOptIn); setState("on");
        setMessage(tracking ? "Avisos de este pedido activados." : "Preferencias guardadas.");
      } else {
        setState(result.denied ? "denied" : "off"); setMessage("No se activaron las notificaciones.");
      }
    } catch (error) { setMessage(error instanceof Error ? error.message : "No fue posible activar las notificaciones."); }
    finally { setBusy(false); }
  }

  async function deactivate() {
    if (busy) return;
    setBusy(true); setMessage("");
    try { await disableCustomerPushScope(); setPreferences({ ...empty, internalDevice: preferences.internalDevice }); setMarketing(false); setState("off"); setMessage("Avisos de cliente desactivados en este navegador."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "No fue posible desactivar los avisos."); }
    finally { setBusy(false); }
  }

  if (dismissed || (campaign && (state === "loading" || state === "unsupported" || state === "unconfigured" || state === "denied" || active || preferences.internalDevice))) return null;
  const available = state === "off" || state === "on";
  return (
    <section className="rounded-2xl border border-[#ffcc00]/40 bg-[#171717] p-4 text-white" aria-label="Preferencias de notificaciones">
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#ffcc00] text-[#171717]">{active ? <CheckCircle2 size={24}/> : <BellRing size={24}/>}</span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[16px] font-extrabold leading-tight">{tracking ? active ? "Avisos de tu pedido activados" : "Te avisamos cómo va tu pedido" : campaign ? "No te pierdas nuestras promociones" : "Tus notificaciones"}</h2>
          <p className="mt-1 text-sm leading-relaxed text-white/85">{tracking ? "Recibe avisos de preparación, salida y entrega cuando corresponda, incluso si cierras esta página." : campaign ? "Recibe promociones y novedades de Alentó. Tú decides si activarlas." : "Activa avisos de tus pedidos y elige si también quieres recibir promociones."}</p>
        </div>
      </div>
      {state === "loading" && <p role="status" className="mt-3 text-sm text-white/80">Comprobando disponibilidad…</p>}
      {state === "unsupported" && <p className="mt-3 text-sm text-[#ffcc00]">Este navegador no admite notificaciones Push. En iPhone o iPad compatibles, agrega Alentó a la pantalla de inicio y ábrelo desde allí.</p>}
      {state === "denied" && <p className="mt-3 text-sm text-[#ffcc00]">El permiso está bloqueado. Puedes habilitarlo en los ajustes del navegador.</p>}
      {state === "unconfigured" && <p className="mt-3 text-sm text-white/80">Notificaciones temporalmente no disponibles.</p>}
      {message && <p role="status" className="mt-3 text-sm text-white">{message}</p>}
      {available && <>
        {!campaign && !preferences.internalDevice && (
          <label className="mt-3 flex items-start gap-2 text-sm leading-snug text-white/90">
            <input type="checkbox" checked={marketing} disabled={busy} onChange={(event) => setMarketing(event.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[#ffcc00]" />
            También quiero recibir promociones y novedades de Alentó.
          </label>
        )}
        
        {preferences.internalDevice && !campaign && <p className="mt-2 text-sm text-white/70">Dispositivo interno: no participa en campañas comerciales.</p>}
        {(!active || (!campaign && marketing !== preferences.marketingOptIn)) && <button type="button" disabled={busy || !publicKey} onClick={() => void activate()} className="mt-3 min-h-11 w-full rounded-xl bg-[#e21a22] px-3 py-2 text-sm font-bold text-white disabled:opacity-50">{busy ? "Guardando…" : active ? "Guardar preferencias" : tracking ? "Activar avisos del pedido" : campaign ? "Activar promociones" : "Activar avisos de mis pedidos"}</button>}
        {!tracking && !campaign && preferences.active && <button type="button" disabled={busy} onClick={() => void deactivate()} className="mt-3 min-h-11 w-full rounded-xl border border-white/30 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">Desactivar avisos de cliente</button>}
      </>}
      {(tracking || campaign) && !active && <button type="button" disabled={busy} onClick={dismiss} className="mt-1 min-h-11 w-full text-sm font-semibold text-white/80 underline underline-offset-4">Ahora no</button>}
    </section>
  );
}
