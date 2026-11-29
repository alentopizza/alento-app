import { describe, expect, it } from "vitest";
import { defaultPushPath, isPushAudience, pushAudienceWhere, pushCampaignStatus } from "./pushCampaigns";

describe("audiencias Push", () => {
  it("separa clientes identificados de anónimos sin excluir suscripciones dobles", () => {
    expect(pushAudienceWhere("CUSTOMERS")).toEqual({ customerOptIn: true });
    expect(pushAudienceWhere("CUSTOMERS_LINKED")).toEqual({ customerOptIn: true, customerId: { not: null } });
    expect(pushAudienceWhere("CUSTOMERS_UNLINKED")).toEqual({ customerOptIn: true, customerId: null });
    expect(isPushAudience("CUSTOMERS_LINKED")).toBe(true);
    expect(defaultPushPath("CUSTOMERS_UNLINKED")).toBe("/");
  });
  it("mantiene roles activos y opt-in de staff", () => {
    expect(pushAudienceWhere("DRIVERS")).toEqual({ staffOptIn: true, user: { active: true, roles: { hasSome: ["DRIVER", "DISPATCH"] } } });
    expect(isPushAudience("UNKNOWN")).toBe(false);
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
