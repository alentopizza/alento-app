"use client";

import { createContext, useContext, useState } from "react";
import type { PublicCartItem } from "@/lib/publicCart";

type CartContextValue = {
  items: PublicCartItem[];
  add: (item: PublicCartItem) => void;
  change: (key: string, delta: number) => void;
  clear: () => void;
};
const CartContext = createContext<CartContextValue | null>(null);

// Solo memoria del layout experimental. No toca localStorage, eventos ni APIs de Home 1.
export function Home2CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<PublicCartItem[]>([]);
  function add(item: PublicCartItem) {
    setItems((current) => current.some((entry) => entry.key === item.key)
      ? current.map((entry) => entry.key === item.key ? { ...entry, quantity: entry.quantity + item.quantity } : entry)
      : [...current, item]);
  }
  function change(key: string, delta: number) {
    setItems((current) => current.map((entry) => entry.key === key ? { ...entry, quantity: entry.quantity + delta } : entry).filter((entry) => entry.quantity > 0));
  }
  return <CartContext.Provider value={{ items, add, change, clear: () => setItems([]) }}>{children}</CartContext.Provider>;
}

export function useHome2Cart() {
  const cart = useContext(CartContext);
  if (!cart) throw new Error("Home 2 requiere su carrito de prueba.");
  return cart;
}

export function home2Money(value: number) {
  return new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(value);
}
