import { describe, expect, it } from "vitest";
import { cashReopenBlockReason } from "./cashReopenPolicy";

const today = "2026-11-28";
const closed = { businessDate: today, status: "CLOSED", closedAt: new Date("2026-11-28T18:00:00Z") };
const input = { session: closed, today, isAdmin: true, hasOpenSession: false, hasLaterSession: false };

describe("reapertura de caja", () => {
  it("permite al administrador reabrir la sesión cerrada del día", () => {
    expect(cashReopenBlockReason(input)).toBeNull();
  });
  it.each(["2026-11-27", "2026-11-29"])("rechaza la fecha %s", (businessDate) => {
    expect(cashReopenBlockReason({ ...input, session: { ...closed, businessDate } })).not.toBeNull();
  });
  it("rechaza a usuarios sin rol ADMIN", () => {
    expect(cashReopenBlockReason({ ...input, isAdmin: false })).not.toBeNull();
  });
  it("rechaza si existe otra sesión abierta o posterior", () => {
    expect(cashReopenBlockReason({ ...input, hasOpenSession: true })).not.toBeNull();
    expect(cashReopenBlockReason({ ...input, hasLaterSession: true })).not.toBeNull();
  });
  it("rechaza una sesión inexistente, abierta o sin cierre válido", () => {
    expect(cashReopenBlockReason({ ...input, session: null })).not.toBeNull();
    expect(cashReopenBlockReason({ ...input, session: { ...closed, status: "OPEN" } })).not.toBeNull();
    expect(cashReopenBlockReason({ ...input, session: { ...closed, closedAt: null } })).not.toBeNull();
  });
});
