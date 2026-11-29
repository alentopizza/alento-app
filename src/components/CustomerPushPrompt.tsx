"use client";

import { usePathname } from "next/navigation";
import CustomerPushControl from "@/components/CustomerPushControl";

// Solo una invitación comercial explícita en el menú. Seguimiento, compra y perfil
// tienen su propio control contextual; no superponer permisos ni sincronizar Staff como cliente.
export default function CustomerPushPrompt() {
  const pathname = usePathname();
  if (pathname !== "/menu") return null;
  return <div className="fixed inset-x-3 bottom-20 z-[120] mx-auto max-w-[460px]"><CustomerPushControl mode="marketing" /></div>;
}
