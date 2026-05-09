import { describe, it, expect } from "vitest";
import { NormalizedOrderSchema } from "../src/orders";

describe("NormalizedOrderSchema", () => {
  it("parses a valid order", () => {
    const input = {
      externalId: "CMD-001",
      shop: { id: "shop_001", name: "Main Store", warehouse: "WH_MAIN" },
      customer: {
        externalId: "42",
        email: "client@example.com",
        firstName: "Jean",
        lastName: "Dupont",
        phone: "",
        mobile: "",
        company: "",
        vatNumber: "",
        customerCode: "",
        website: "",
        siret: "",
        ape: "",
      },
      billingAddress: {
        firstName: "Jean",
        lastName: "Dupont",
        company: "",
        address1: "10 rue de la Paix",
        address2: "",
        city: "Paris",
        state: "",
        postalCode: "75001",
        country: "FR",
        phone: "",
        email: "client@example.com",
      },
      shippingAddress: {
        firstName: "Jean",
        lastName: "Dupont",
        company: "",
        address1: "10 rue de la Paix",
        address2: "",
        city: "Paris",
        state: "",
        postalCode: "75001",
        country: "FR",
        phone: "",
        email: "client@example.com",
      },
      items: [],
      financial: {
        subtotal: 100,
        taxAmount: 20,
        shippingCost: 5,
        discountAmount: 0,
        total: 125,
        currency: "EUR",
        paymentMethod: "",
        paymentTerms: "",
        paymentStatus: "pending",
      },
      dates: {
        orderDate: "2026-01-01",
        deliveryDate: null,
        createdAt: "2026-01-01",
        updatedAt: "2026-01-01",
        validatedAt: null,
      },
      status: "pending",
      tracking: { number: "", url: "", status: "" },
      notes: { public: "", private: "", delivery: "" },
      metadata: {
        dolibarrOrderId: 1,
        entity: 1,
        source: "dolibarr",
        originalStatus: "1",
        version: "2.0",
        processedAt: "2026-01-01T00:00:00.000Z",
        totalItems: 0,
      },
    };

    const result = NormalizedOrderSchema.safeParse(input);
    expect(result.success).toBe(true);
  });

  it("rejects an order missing externalId", () => {
    const result = NormalizedOrderSchema.safeParse({ status: "pending" });
    expect(result.success).toBe(false);
  });
});
