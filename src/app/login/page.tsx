"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, KeyRound, LockKeyhole, Mail, MessageCircle, ShieldCheck, Zap } from "lucide-react";
import { SEO_ICON } from "@/lib/seo";
import PublicMobileNav from "@/components/PublicMobileNav";
import {
  PUBLIC_CART_STORAGE_KEY,
  type PublicCartItem,
} from "@/lib/publicCart";

const FALLBACK_HOME_IMAGE =
  "https://storage.googleapis.com/glide-prod.appspot.com/uploads-v2/ka91FhewP8WCQ2jD9VzF/pub/CpQ55KIWphJs8CeomkY3.png";

type PublicHomeSettings = {
  landing?: {
    mobileImageUrl?: string;
    desktopImageUrl?: string;
  };
};

type StaffRole = "ADMIN" | "POS" | "KITCHEN" | "CASHIER" | "DRIVER" | "DISPATCH";
type Mode = "customer" | "staff";

function defaultRouteForRoles(roles: StaffRole[]) {
  if (roles.includes("ADMIN") || roles.includes("POS") || roles.includes("CASHIER")) return "/interno";
  if (roles.includes("KITCHEN")) return "/cocina";
  if (roles.includes("DRIVER") || roles.includes("DISPATCH")) return "/repartidor";
  return "/sin-acceso";
}

function canAccessRoute(pathname: string, roles: StaffRole[]) {
  if (roles.includes("ADMIN")) return pathname !== "/";
  if (pathname === "/interno" || pathname.startsWith("/interno/")) {
    return roles.includes("POS") || roles.includes("CASHIER");
  }
  if (pathname === "/cocina" || pathname.startsWith("/cocina/")) return roles.includes("KITCHEN");
  if (pathname === "/caja" || pathname.startsWith("/caja/")) return roles.includes("CASHIER");
  if (pathname === "/clientes" || pathname.startsWith("/clientes/")) return roles.includes("POS");
  if (pathname === "/pedidos" || pathname.startsWith("/pedidos/")) return roles.includes("POS") || roles.includes("CASHIER");
  if (pathname === "/repartidor") return roles.includes("DRIVER") || roles.includes("DISPATCH");
  return false;
}

export default function UnifiedLoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("customer");
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [countryCode, setCountryCode] = useState("+57");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [needsBootstrap, setNeedsBootstrap] = useState(false);
  const [home, setHome] = useState<PublicHomeSettings | null>(null);
  const [cart, setCart] = useState<PublicCartItem[]>([]);

  useEffect(() => {
    fetch("/api/auth/staff/bootstrap")
      .then((response) => response.json())
      .then((result) => setNeedsBootstrap(Boolean(result.needsBootstrap)))
      .catch(() => {});

    fetch("/api/public-home", { cache: "no-store" })
      .then((response) => response.json())
      .then((result) => setHome(result?.settings ?? null))
      .catch(() => {});

    try {
      const savedCart = window.localStorage.getItem(PUBLIC_CART_STORAGE_KEY);
      if (savedCart) {
        const parsed = JSON.parse(savedCart);
        if (Array.isArray(parsed)) setCart(parsed);
      }
    } catch {
      // El login no debe bloquearse si el carrito local está corrupto.
    }
  }, []);

  function switchMode(nextMode: Mode) {
    setMode(nextMode);
    setShowPassword(false);
    setError("");
    setBusy(false);
    if (nextMode === "customer") {
      setStep("phone");
      setCode("");
    }
  }

  async function requestCode(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/customer/request-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ countryCode, phone }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "No fue posible enviar el código.");
      setStep("code");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "No fue posible enviar el código.");
    } finally {
      setBusy(false);
    }
  }

  async function verifyCustomer(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/customer/verify-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ countryCode, phone, code }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Código inválido.");
      router.replace("/cuenta");
      router.refresh();
    } catch (verifyError) {
      setError(verifyError instanceof Error ? verifyError.message : "No fue posible validar el código.");
    } finally {
      setBusy(false);
    }
  }

  async function loginStaff(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/staff/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "No fue posible iniciar sesión.");

      const roles = (result.user?.roles ?? []) as StaffRole[];
      const requestedRoute = new URLSearchParams(window.location.search).get("next");
      const destination =
        requestedRoute && canAccessRoute(requestedRoute, roles)
          ? requestedRoute
          : defaultRouteForRoles(roles);

      router.replace(destination);
      router.refresh();
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : "No fue posible iniciar sesión.");
    } finally {
      setBusy(false);
    }
  }

  const cartCount = useMemo(
    () => cart.reduce((total, item) => total + item.quantity, 0),
    [cart],
  );

  const mobileBackground = home?.landing?.mobileImageUrl || FALLBACK_HOME_IMAGE;
  const desktopBackground =
    home?.landing?.desktopImageUrl ||
    home?.landing?.mobileImageUrl ||
    FALLBACK_HOME_IMAGE;

  return (
    <main className="relative isolate flex min-h-[100dvh] items-center justify-center overflow-hidden bg-black px-4 pt-[max(16px,env(safe-area-inset-top))] pb-[calc(96px+env(safe-area-inset-bottom,0px))] sm:px-6">
      <picture className="absolute inset-0">
        <source media="(min-width: 900px)" srcSet={desktopBackground} />
        <img
          src={mobileBackground}
          alt=""
          className="h-full w-full object-cover object-center"
          aria-hidden="true"
        />
      </picture>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-black/60 backdrop-blur-[2px]" />

      <div className="relative z-10 w-full max-w-[430px] overflow-hidden rounded-[26px] border border-white/15 bg-[#0d0d0e]/95 shadow-[0_32px_90px_rgba(0,0,0,.55)] backdrop-blur-xl">
        <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-transparent via-[#e21a22] to-transparent" />
        <header className="px-5 pb-1 pt-5 text-center sm:px-6 sm:pt-6">
          {/* Icono original de marca; no se utiliza una imagen del mockup. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={SEO_ICON} alt="Alentó Pizza" className="mx-auto h-[60px] w-[60px] object-contain" />
          <p className="alento-ui-label mt-3 uppercase tracking-[0.14em] text-[#ef3a40]">
            {mode === "customer" ? "Tu cuenta Alentó" : "Acceso colaboradores"}
          </p>
          <h1 className="mt-2 text-[clamp(24px,6vw,30px)] font-extrabold leading-tight tracking-[-0.035em] text-white">
            {mode === "customer" ? (
              step === "phone" ? (
                <>Ingresa solo con <span className="text-[#ffcc00]">tu WhatsApp</span></>
              ) : (
                <>Revisa tu <span className="text-[#ffcc00]">WhatsApp</span></>
              )
            ) : <>Bienvenido, <span className="underline decoration-[#ffcc00] decoration-[3px] underline-offset-[6px]">colaborador</span></>}
          </h1>
          {mode === "customer" && <MessageCircle aria-hidden="true" size={26} className="mx-auto mt-2 text-[#25D366]" />}
          <p className="alento-ui-body mx-auto mt-2 max-w-[340px] leading-relaxed text-white/90">
            {mode === "customer"
              ? step === "phone"
                ? "Te enviaremos un código por WhatsApp para ingresar o crear tu cuenta. No necesitas contraseña."
                : `Enviamos un código de 6 dígitos al número ${countryCode} ${phone}. Escríbelo aquí para ingresar.`
              : "Ingresa con tu correo y contraseña asignados."}
          </p>
        </header>

        {mode === "customer" ? (
          <form onSubmit={step === "phone" ? requestCode : verifyCustomer} className="p-5 sm:p-6">
            {step === "phone" ? (
              <div>
                <label htmlFor="customer-phone" className="alento-ui-label mb-2 block text-white/90">Tu número de WhatsApp</label>
                <div className="flex gap-2">
                <input
                  aria-label="Indicativo del país"
                  autoComplete="tel-country-code"
                  inputMode="tel"
                  value={countryCode}
                  onChange={(event) => setCountryCode(event.target.value)}
                  className="h-12 w-20 rounded-xl border border-white/10 bg-white/[0.06] px-3 text-center text-sm text-white outline-none transition focus:border-[#e21a22] focus:ring-2 focus:ring-[#e21a22]/20"
                />
                <input
                  id="customer-phone"
                  autoComplete="tel-national"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  inputMode="tel"
                  className="h-12 min-w-0 flex-1 rounded-xl border border-white/10 bg-white/[0.06] px-4 text-sm text-white outline-none transition placeholder:text-white/55 focus:border-[#e21a22] focus:ring-2 focus:ring-[#e21a22]/20"
                  placeholder="300 000 0000"
                />
                </div>
              </div>
            ) : (
              <input
                aria-label="Código de verificación de seis dígitos"
                autoComplete="one-time-code"
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                inputMode="numeric"
                maxLength={6}
                className="h-14 w-full rounded-xl border border-white/10 bg-white/[0.06] px-4 text-center text-[26px] font-semibold tracking-[0.28em] text-white outline-none transition placeholder:text-white/45 focus:border-[#e21a22] focus:ring-2 focus:ring-[#e21a22]/20"
                placeholder="000000"
              />
            )}

            {error && <p role="alert" className="alento-ui-body mt-3 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-red-200">{error}</p>}

            <button type="submit" disabled={busy} className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#ffcc00] px-3 py-3 text-[15px] font-bold leading-snug text-[#171717] transition hover:bg-[#ffe16a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-50">
              {step === "phone" && <MessageCircle aria-hidden="true" size={20} className="shrink-0" />}
              <span>{busy ? "Procesando..." : step === "phone" ? "Enviar código por WhatsApp" : "Validar e ingresar"}</span>
              {!busy && <ArrowRight aria-hidden="true" size={18} className="shrink-0" />}
            </button>

            {step === "code" && (
              <button
                type="button"
                onClick={() => {
                  setStep("phone");
                  setCode("");
                  setError("");
                }}
                disabled={busy}
                className="alento-ui-control mt-2 min-h-11 w-full text-white/85 underline underline-offset-4 transition hover:text-white disabled:opacity-50"
              >
                Cambiar número
              </button>
            )}

            {step === "phone" && (
              <>
                <div className="mt-4 grid grid-cols-3 divide-x divide-white/15 text-center text-white/90">
                  {[
                    { Icon: Zap, label: "Rápido" },
                    { Icon: ShieldCheck, label: "Seguro" },
                    { Icon: KeyRound, label: "Sin contraseñas" },
                  ].map(({ Icon, label }) => (
                    <div key={label} className="flex flex-col items-center gap-1 px-1">
                      <Icon aria-hidden="true" size={21} className="text-[#ffcc00]" />
                      <span className="alento-ui-label leading-tight">{label}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-4 border-t border-white/15 pt-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => switchMode("staff")}
                    className="alento-ui-control min-h-11 w-full rounded-xl border border-white/60 bg-white/[0.04] px-3 py-2 text-white transition hover:bg-white/[0.09] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-50"
                  >
                    Iniciar como colaborador
                  </button>
                </div>
              </>
            )}

          </form>
        ) : (
          <form onSubmit={loginStaff} className="p-5 sm:p-6">
            <label htmlFor="staff-email" className="alento-ui-body block text-white/90">Correo</label>
            <div className="relative mt-2">
              <Mail aria-hidden="true" size={20} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-white/60" />
              <input
                id="staff-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="h-12 w-full rounded-xl border border-white/25 bg-white/[0.07] pl-11 pr-3 text-[16px] text-white outline-none transition placeholder:text-white/50 focus:border-[#e21a22] focus:ring-2 focus:ring-[#e21a22]/20"
                placeholder="colaborador@alento.com"
              />
            </div>

            <label htmlFor="staff-password" className="alento-ui-body mt-4 block text-white/90">Contraseña</label>
            <div className="relative mt-2">
              <LockKeyhole aria-hidden="true" size={20} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-white/60" />
              <input
                id="staff-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="h-12 w-full rounded-xl border border-white/25 bg-white/[0.07] pl-11 pr-12 text-[16px] text-white outline-none transition placeholder:text-white/50 focus:border-[#e21a22] focus:ring-2 focus:ring-[#e21a22]/20"
                placeholder="••••••••"
              />
              <button
                type="button"
                aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                aria-controls="staff-password"
                onClick={() => setShowPassword((visible) => !visible)}
                className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-white/65 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#ffcc00]"
              >
                {showPassword ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
              </button>
            </div>

            {error && <p role="alert" className="alento-ui-body mt-3 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-red-200">{error}</p>}

            <button
              type="submit"
              disabled={busy}
              className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-[var(--brand-red)] bg-[#ffcc00] px-3 py-3 text-[15px] font-bold leading-snug text-[#171717] transition hover:bg-[#ffe16a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-50"
            >
              <span>{busy ? "Ingresando..." : "Ingresar como colaborador"}</span>
              {!busy && <ArrowRight size={18} aria-hidden="true" className="shrink-0" />}
            </button>

            {needsBootstrap && (
              <button
                type="button"
                onClick={() => router.push("/setup/admin")}
                className="mt-3 w-full rounded-xl border border-white/12 bg-white/[0.05] px-4 py-3 text-[11px] font-semibold text-white/65 transition hover:bg-white/[0.08] hover:text-white"
              >
                Configurar primer administrador
              </button>
            )}

            <button
              type="button"
              onClick={() => switchMode("customer")}
              disabled={busy}
              className="alento-ui-control mt-3 min-h-11 w-full rounded-full border border-white/75 bg-white/[0.05] px-3 py-2 text-white transition hover:bg-white/[0.08] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-50"
            >
              Volver al acceso de clientes
            </button>

          </form>
        )}
      </div>

      <PublicMobileNav active="profile" cartCount={cartCount} />
    </main>
  );
}
