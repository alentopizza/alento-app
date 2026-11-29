import { describe, expect, it } from "vitest";
import { HOME2_SECTIONS, isHome2Path, isHome2Section } from "./home2Preview";

describe("rutas Home 2", () => {
  it("reconoce únicamente el espacio de laboratorio", () => {
    for (const path of ["/home2", "/home2/menu", "/home2/cart", "/home2/cuenta"]) {
      expect(isHome2Path(path)).toBe(true);
    }
    for (const path of ["/", "/menu", "/cart", "/club", "/cuenta", "/home20", "/home2-otro"]) {
      expect(isHome2Path(path)).toBe(false);
    }
  });

  it("solo admite secciones previstas, sin checkout real", () => {
    for (const section of HOME2_SECTIONS) expect(isHome2Section(section.slug)).toBe(true);
    expect(isHome2Section("checkout")).toBe(false);
    expect(isHome2Section("pedidos")).toBe(false);
  });
});
