import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getStaffSession } from "@/lib/auth";
import Home2Shell from "./Home2Shell";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Home 2 · Laboratorio visual",
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
};

export default async function Home2Layout({ children }: { children: React.ReactNode }) {
  const staff = await getStaffSession();
  if (!staff) redirect("/login?next=%2Fhome2");
  if (!staff.roles.includes("ADMIN")) redirect("/sin-acceso");
  return <Home2Shell>{children}</Home2Shell>;
}
