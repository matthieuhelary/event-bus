import { describe, it, expect } from "vitest";
import { NormalizedOrderSchema } from "../src/orders";

// Build a minimal valid NormalizedOrder to use as base in tests
const minimalOrder = {
  externalId: "CMD-001",
  shop: { id: "shop_001", name: "Main Store", warehouse: "WH_MAIN" },
  customer: {
    externalId: "42", email: "client@example.com", firstName: "Jean", lastName: "Dupont",
    phone: "", mobile: "", company: "Dupont SAS", vatNumber: "", customerCode: "",
    website: "", siret: "", ape: "",
  },
  billingAddress: {
    firstName: "Jean", lastName: "Dupont", company: "Dupont SAS",
    address1: "10 rue de la Paix", address2: "", city: "Paris", state: "",
    postalCode: "75001", country: "FR", phone: "", email: "",
  },
  shippingAddress: {
    firstName: "Jean", lastName: "Dupont", company: "Dupont SAS",
    address1: "10 rue de la Paix", address2: "", city: "Paris", state: "",
    postalCode: "75001", country: "FR", phone: "", email: "",
  },
  items: [],
  financial: {
    subtotal: 100, taxAmount: 20, shippingCost: 5, discountAmount: 0, total: 125,
    currency: "EUR", paymentMethod: "", paymentTerms: "", paymentStatus: "pending",
  },
  dates: { orderDate: "2026-01-01", deliveryDate: null, createdAt: "2026-01-01", updatedAt: "2026-01-01", validatedAt: null },
  status: "pending",
  tracking: { number: "", url: "", status: "" },
  notes: { public: "", private: "", delivery: "" },
  metadata: { dolibarrOrderId: 123, entity: 1, source: "dolibarr", originalStatus: "1", version: "2.0", processedAt: "2026-01-01T00:00:00Z", totalItems: 0 },
  salesperson: { externalId: "", firstName: null, lastName: null, email: null },
};

describe("NormalizedOrderSchema — salesperson", () => {
  it("accepts a fully enriched salesperson", () => {
    const order = {
      ...minimalOrder,
      salesperson: { externalId: "52", firstName: "Isabelle", lastName: "Motte", email: "contact@gosto.com" },
    };
    const result = NormalizedOrderSchema.safeParse(order);
    expect(result.success).toBe(true);
  });

  it("accepts salesperson with null name/email fields (pre-enrichment)", () => {
    const order = {
      ...minimalOrder,
      salesperson: { externalId: "52", firstName: null, lastName: null, email: null },
    };
    const result = NormalizedOrderSchema.safeParse(order);
    expect(result.success).toBe(true);
  });
});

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
      salesperson: { externalId: "52", firstName: null, lastName: null, email: null },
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

  it("parses an order with a full item", () => {
    const item = {
      externalId: "prod-1",
      name: "Widget",
      description: "A widget",
      quantity: 2,
      price: 50,
      totalPrice: 100,
      sku: "WGT-001",
      barcode: "",
      category: "",
      product: {
        weight: 0.5,
        dimensions: { length: 10, width: 5, height: 3 },
        stock: 10,
        batch: "",
        serialNumber: "",
      },
      shipment: {
        method: "COLISSIMO",
        carrier: { id: "1", name: "La Poste", code: "COLISSIMO", trackingUrl: "https://laposte.fr" },
        warehouse: { id: "1", code: "WH_MAIN", name: "Main Warehouse", address: "Paris" },
        weight: 0.5,
        dimensions: { length: 10, width: 5, height: 3 },
        fragile: false,
        status: "pending",
      },
      taxes: [{ rate: 20, amount: 20, type: "VAT" }],
      customFields: { dolibarrLineId: 99, specialPrice: false, discountPercent: 0 },
    };

    // Use the valid order from the first test and add the item
    const input = {
      externalId: "CMD-001",
      shop: { id: "shop_001", name: "Main Store", warehouse: "WH_MAIN" },
      customer: {
        externalId: "42", email: "client@example.com", firstName: "Jean", lastName: "Dupont",
        phone: "", mobile: "", company: "", vatNumber: "", customerCode: "", website: "", siret: "", ape: "",
      },
      billingAddress: {
        firstName: "Jean", lastName: "Dupont", company: "", address1: "10 rue de la Paix",
        address2: "", city: "Paris", state: "", postalCode: "75001", country: "FR", phone: "", email: "client@example.com",
      },
      shippingAddress: {
        firstName: "Jean", lastName: "Dupont", company: "", address1: "10 rue de la Paix",
        address2: "", city: "Paris", state: "", postalCode: "75001", country: "FR", phone: "", email: "client@example.com",
      },
      items: [item],
      salesperson: { externalId: "52", firstName: null, lastName: null, email: null },
      financial: { subtotal: 100, taxAmount: 20, shippingCost: 5, discountAmount: 0, total: 125, currency: "EUR", paymentMethod: "", paymentTerms: "", paymentStatus: "pending" },
      dates: { orderDate: "2026-01-01", deliveryDate: null, createdAt: "2026-01-01", updatedAt: "2026-01-01", validatedAt: null },
      status: "pending",
      tracking: { number: "", url: "", status: "" },
      notes: { public: "", private: "", delivery: "" },
      metadata: { dolibarrOrderId: 1, entity: 1, source: "dolibarr", originalStatus: 1, version: "2.0", processedAt: "2026-01-01T00:00:00.000Z", totalItems: 1 },
    };

    const result = NormalizedOrderSchema.safeParse(input);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.items).toHaveLength(1);
      expect(result.data.items[0].sku).toBe("WGT-001");
    }
  });
});
