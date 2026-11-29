import { describe, expect, it } from "vitest";
import { defaultPushPath, isPushAudience, isPushCampaignAudience, PUSH_CAMPAIGN_AUDIENCES, pushAudienceWhere, pushCampaignStatus } from "./pushCampaigns";

describe("audiencias Push", () => {
  it("exige consentimiento comercial y excluye dispositivos internos", () => {
    const commercial = { customerOptIn: true, marketingOptIn: true, staffOptIn: false, staffDevice: false, userId: null };
    expect(pushAudienceWhere("CUSTOMERS")).toEqual(commercial);
    expect(pushAudienceWhere("CUSTOMERS_LINKED")).toEqual({ ...commercial, customerId: { not: null } });
    expect(pushAudienceWhere("CUSTOMERS_UNLINKED")).toEqual({ ...commercial, customerId: null });
    expect(isPushAudience("CUSTOMERS_LINKED")).toBe(true);
    expect(defaultPushPath("CUSTOMERS_UNLINKED")).toBe("/");
  });
  it("mantiene roles activos y opt-in de staff", () => {
    expect(pushAudienceWhere("DRIVERS")).toEqual({ staffOptIn: true, user: { active: true, roles: { hasSome: ["DRIVER", "DISPATCH"] } } });
    expect(isPushAudience("UNKNOWN")).toBe(false);
  });
  it("limita nuevas campañas a clientes y domiciliarios sin perder lectura histórica", () => {
    expect(PUSH_CAMPAIGN_AUDIENCES).toEqual(["CUSTOMERS", "CUSTOMERS_LINKED", "CUSTOMERS_UNLINKED", "DRIVERS"]);
    for (const audience of PUSH_CAMPAIGN_AUDIENCES) expect(isPushCampaignAudience(audience)).toBe(true);
    for (const audience of ["KITCHEN", "POS", "ADMIN", "ALL_STAFF"]) {
      expect(isPushAudience(audience)).toBe(true);
      expect(isPushCampaignAudience(audience)).toBe(false);
    }
    for (const invalid of ["", "UNKNOWN", null, undefined, ["CUSTOMERS"]]) expect(isPushCampaignAudience(invalid)).toBe(false);
  });
  it("distingue resultados parciales y estados históricos", () => {
    expect(pushCampaignStatus("SENT", 10, 8, 2)).toBe("PARTIAL");
    expect(pushCampaignStatus("SENT", 10, 10, 0)).toBe("SENT");
    expect(pushCampaignStatus("FAILED", 0, 0, 0)).toBe("NO_RECIPIENTS");
    expect(pushCampaignStatus("FAILED", 5, 0, 5)).toBe("FAILED");
    expect(pushCampaignStatus("SENDING", 0, 0, 0)).toBe("SENDING");
    expect(pushCampaignStatus("DRAFT", 0, 0, 0)).toBe("DRAFT");
  });
});
