import { describe, expect, it } from "vitest";
import { canReopenCashSession } from "@/lib/cashSessionPermissions";

describe("permisos para reabrir caja", () => {
  it("permite reabrir únicamente a administradores", () => {
    expect(canReopenCashSession(["ADMIN"])).toBe(true);
    expect(canReopenCashSession(["ADMIN", "CASHIER"])).toBe(true);
  });

  it("no permite reabrir a cajeros ni a otros roles", () => {
    expect(canReopenCashSession(["CASHIER"])).toBe(false);
    expect(canReopenCashSession(["KITCHEN"])).toBe(false);
    expect(canReopenCashSession([])).toBe(false);
  });
});
