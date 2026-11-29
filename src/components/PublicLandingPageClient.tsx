"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SEO_ICON } from "@/lib/seo";

const FALLBACK_INTRO_IMAGE =
  "https://storage.googleapis.com/glide-prod.appspot.com/uploads-v2/ka91FhewP8WCQ2jD9VzF/pub/CpQ55KIWphJs8CeomkY3.png";

type PublicHomeSettings = {
  landing?: {
    mobileImageUrl?: string;
    desktopImageUrl?: string;
  };
};

type PublicStoreStatus = {
  open: boolean;
  currentDay: string;
  currentDayLabel: string;
  closesAt: string | null;
  nextOpening: {
    day: string;
    dayLabel: string;
    relativeLabel: string;
    time: string;
    timeLabel: string;
  } | null;
  address: string;
  whatsapp: string;
  whatsappHref: string;
  hours: Array<{
    day: string;
    dayLabel: string;
    enabled: boolean;
    open: string;
    close: string;
    rangeLabel: string;
  }>;
};

export default function PublicLandingPageClient() {
  const [home, setHome] = useState<PublicHomeSettings | null>(null);
  const [homeLoaded, setHomeLoaded] = useState(false);
  const [storeStatus, setStoreStatus] = useState<PublicStoreStatus | null>(null);
  const [storeStatusLoaded, setStoreStatusLoaded] = useState(false);
  const [storeInfoOpen, setStoreInfoOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadLanding() {
      try {
        const [homeResponse, statusResponse] = await Promise.all([
          fetch("/api/public-home", { cache: "no-store" }),
          fetch("/api/public-store-status", { cache: "no-store" }),
        ]);

        const [homeData, statusData] = await Promise.all([
          homeResponse.json(),
          statusResponse.json(),
        ]);

        if (cancelled) return;
        if (homeResponse.ok) setHome(homeData?.settings ?? null);
        if (statusResponse.ok) {
          setStoreStatus(statusData as PublicStoreStatus);
        }
      } finally {
        if (!cancelled) {
          setHomeLoaded(true);
          setStoreStatusLoaded(true);
        }
      }
    }

    async function refreshStoreStatus() {
      try {
        const response = await fetch("/api/public-store-status", {
          cache: "no-store",
        });
        const data = await response.json();
        if (!cancelled && response.ok) {
          setStoreStatus(data as PublicStoreStatus);
          setStoreStatusLoaded(true);
        }
      } catch {
        // Conserva el último estado conocido si falla una actualización puntual.
      }
    }

    void loadLanding();
    const timer = window.setInterval(() => {
      void refreshStoreStatus();
    }, 30000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  const mobileImage = home?.landing?.mobileImageUrl || FALLBACK_INTRO_IMAGE;
  const desktopImage =
    home?.landing?.desktopImageUrl ||
    home?.landing?.mobileImageUrl ||
    FALLBACK_INTRO_IMAGE;

  return (
    <main className="relative isolate min-h-[100dvh] w-full bg-black text-white">
      <div className="relative flex min-h-[100dvh] flex-col">
        {homeLoaded ? (
          <picture>
            <source media="(min-width: 900px)" srcSet={desktopImage} />
            <img
              src={mobileImage}
              alt="Alentó Pizza"
              className="pointer-events-none absolute inset-0 -z-10 h-full w-full object-cover object-center"
              draggable={false}
            />
          </picture>
        ) : (
          <div className="absolute inset-0 -z-10 bg-black" aria-hidden="true" />
        )}

        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-[1] bg-[linear-gradient(180deg,transparent_24%,rgba(0,0,0,.12)_42%,rgba(0,0,0,.86)_76%,#090909_100%)]" />

        {storeStatusLoaded && storeStatus && !storeStatus.open && (
          <div className="relative z-10 px-4 pt-[max(16px,env(safe-area-inset-top))] sm:px-6">
            <section className="mx-auto w-full max-w-[620px] overflow-hidden rounded-[24px] border border-red-200 bg-white text-neutral-950 shadow-[0_22px_70px_rgba(0,0,0,.32)]">
              <div className="h-1.5 w-full bg-[#e21a22]" />
              <div className="p-5 sm:p-6">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#e21a22] shadow-[0_0_0_5px_rgba(226,26,34,.10)]" />
                      <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[#d71920]">
                        Local cerrado
                      </p>
                    </div>
                    <h2 className="mt-2 text-[21px] font-black leading-tight tracking-[-0.035em] sm:text-[25px]">
                      En este momento no estamos recibiendo pedidos.
                    </h2>
                    <p className="mt-2 text-[11px] font-semibold leading-5 text-neutral-500 sm:text-[12px]">
                      {storeStatus.nextOpening
                        ? `Abrimos ${storeStatus.nextOpening.relativeLabel.toLowerCase()} a las ${storeStatus.nextOpening.timeLabel}.`
                        : "Consulta nuestros horarios de servicio."}
                    </p>
                  </div>

                  <span className="shrink-0 rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-[9px] font-black uppercase tracking-[0.1em] text-red-700">
                    Cerrado
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setStoreInfoOpen(true)}
                  className="mt-4 flex h-11 w-full items-center justify-between rounded-[14px] bg-neutral-950 px-4 text-left text-white transition hover:bg-neutral-800"
                >
                  <span>
                    <b className="block text-[10px] font-black uppercase tracking-[0.1em]">
                      Más información
                    </b>
                    <span className="mt-0.5 block text-[9px] text-white/45">
                      Horarios, WhatsApp y ubicación
                    </span>
                  </span>
                  <span className="text-lg text-white/70">→</span>
                </button>
              </div>
            </section>
          </div>
        )}

        {storeInfoOpen && storeStatus && (
          <div
            className="fixed inset-0 z-[180] flex items-end justify-center bg-black/72 p-0 backdrop-blur-[5px] sm:items-center sm:p-5"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                setStoreInfoOpen(false);
              }
            }}
          >
            <section className="max-h-[92dvh] w-full overflow-y-auto rounded-t-[28px] border border-white/10 bg-[#f6f3ee] text-neutral-950 shadow-[0_30px_100px_rgba(0,0,0,.45)] sm:max-w-[620px] sm:rounded-[28px]">
              <header className="bg-[radial-gradient(circle_at_90%_0%,rgba(226,26,34,.22),transparent_30%),linear-gradient(135deg,#0b0b0c,#171315)] px-5 py-5 text-white sm:px-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[9px] font-black uppercase tracking-[0.17em] text-[#ff565c]">
                      Alentó Pizza
                    </p>
                    <h2 className="mt-1 text-[24px] font-black tracking-[-0.035em]">
                      Horarios y contacto
                    </h2>
                    <p className="mt-1 text-[10px] leading-4 text-white/42">
                      Consulta cuándo atendemos y cómo encontrarnos.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStoreInfoOpen(false)}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-xl text-white/65"
                    aria-label="Cerrar información"
                  >
                    ×
                  </button>
                </div>
              </header>

              <div className="space-y-4 p-4 sm:p-5">
                <section className="rounded-[20px] border border-neutral-200 bg-white p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[9px] font-black uppercase tracking-[0.12em] text-neutral-400">
                        Horario de servicio
                      </p>
                      <h3 className="mt-1 text-[16px] font-black">
                        Lunes a domingo
                      </h3>
                    </div>
                    <span className="rounded-full border border-red-100 bg-red-50 px-3 py-1.5 text-[9px] font-black uppercase text-red-700">
                      Hoy {storeStatus.open ? "abierto" : "cerrado"}
                    </span>
                  </div>

                  <div className="mt-4 overflow-hidden rounded-[16px] border border-neutral-200">
                    {storeStatus.hours.map((schedule, index) => (
                      <div
                        key={schedule.day}
                        className={
                          "flex items-center justify-between gap-4 px-4 py-3 " +
                          (index > 0 ? "border-t border-neutral-100 " : "") +
                          (schedule.day === storeStatus.currentDay
                            ? "bg-red-50/65"
                            : "bg-white")
                        }
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className={
                              "h-2 w-2 rounded-full " +
                              (schedule.enabled ? "bg-emerald-500" : "bg-neutral-300")
                            }
                          />
                          <b className="text-[11px] text-neutral-900">
                            {schedule.dayLabel}
                          </b>
                        </div>
                        <span
                          className={
                            "text-[10px] font-bold " +
                            (schedule.enabled ? "text-neutral-600" : "text-neutral-400")
                          }
                        >
                          {schedule.rangeLabel}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="grid gap-3 sm:grid-cols-2">
                  <a
                    href={storeStatus.whatsappHref}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-[20px] border border-emerald-100 bg-emerald-50 p-4 transition hover:-translate-y-0.5"
                  >
                    <p className="text-[9px] font-black uppercase tracking-[0.12em] text-emerald-600">
                      WhatsApp
                    </p>
                    <b className="mt-2 block text-[17px] font-black text-emerald-800">
                      {storeStatus.whatsapp}
                    </b>
                    <span className="mt-1 block text-[9px] font-semibold text-emerald-700/55">
                      Escríbenos directamente
                    </span>
                  </a>

                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(storeStatus.address)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-[20px] border border-sky-100 bg-sky-50 p-4 transition hover:-translate-y-0.5"
                  >
                    <p className="text-[9px] font-black uppercase tracking-[0.12em] text-sky-600">
                      Ubicación
                    </p>
                    <b className="mt-2 block text-[12px] font-black leading-5 text-sky-900">
                      {storeStatus.address}
                    </b>
                    <span className="mt-1 block text-[9px] font-semibold text-sky-700/55">
                      Abrir en el mapa
                    </span>
                  </a>
                </section>
              </div>
            </section>
          </div>
        )}

        <section aria-labelledby="landing-welcome-title" className="relative mx-auto mt-auto flex w-full max-w-[620px] flex-col items-center gap-3 px-6 pb-[max(24px,env(safe-area-inset-bottom))] pt-[max(32px,18dvh)] text-center sm:gap-4 sm:px-8 sm:pb-[max(32px,env(safe-area-inset-bottom))]">
          {/* Logo oficial, sin modificar su archivo ni proporciones. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={SEO_ICON} alt="Alentó Pizza" className="h-[64px] w-[64px] object-contain sm:h-[76px] sm:w-[76px]" />
          <h1 id="landing-welcome-title" className="text-[clamp(28px,6vw,44px)] font-extrabold leading-[1.08] tracking-[-0.04em] text-white">
            Sabor que te <span className="text-[#ffd34e]">hace volver.</span>
          </h1>
          <p className="max-w-[460px] text-[15px] leading-relaxed text-white/90 sm:text-[17px]">
            Comparte momentos especiales alrededor de una pizza recién horneada.
          </p>
          <Link href="/menu" className="mt-1 flex min-h-[54px] w-full max-w-[520px] items-center justify-center gap-3 rounded-full bg-[#ffd34e] px-6 py-3 text-[17px] font-extrabold text-[#171717] shadow-[0_10px_32px_rgba(0,0,0,.30)] transition hover:bg-[#ffe17b] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white active:scale-[.98] motion-reduce:transition-none">
            Pide ahora <ArrowRight size={22} aria-hidden="true" />
          </Link>
          <p className="text-[14px] leading-relaxed text-white/90 sm:text-[15px]">
            ¿Ya tienes cuenta?{" "}
            <Link href="/cuenta" prefetch={false} className="inline-block py-2 font-bold text-[#ffd34e] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
              Inicia sesión
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}
