import { describe, it, expect } from "vitest";
import { NormalizedOrderSchema } from "../src/orders";

const minimalOrder = {
  externalId: "COM107627",
  status: "confirmed",
  orderDate: "2026-04-01T12:00:00.000Z",
  shop: "negostock_com",
  salesperson: { firstName: null, lastName: null, email: null },
  customer: {
    externalId: "371726", company: "SICAE", firstName: "Cindy", lastName: "Bernhard",
    email: null, phone: "", vatNumber: "", companyNumber: "",
  },
  billingAddress: {
    company: "SICAE", firstName: "Cindy", lastName: "Bernhard",
    line1: "28 RUE HAUTEFEUILLE", line2: null,
    city: "PINEY", postalCode: "10220", department: "10", countryCode: "FR",
    phone: "", email: null,
  },
  financial: {
    currency: "EUR",
    subtotal: { exclVat: 1008.82, inclVat: 1210.58 },
    shipping: { exclVat: 65.00, inclVat: 78.00 },
    ecotax: 26.82,
    discount: 0,
    tax: 201.76,
    total: { exclVat: 1008.82, inclVat: 1210.58 },
    payment: { terms: "a_la_commande", method: null, status: "paid" },
  },
  notes: { public: "* DISPONIBLE EN STOCK", private: null, delivery: null },
  shipments: [
    {
      externalId: "EXCOM020129",
      erpId: 335069,
      status: "dispatched",
      carrier: { name: "Kuehne Nagel", code: "kuehne_nagel" },
      warehouse: { name: "wh_ecommerce" },
      deliveryMethod: {
        mode: "curbside", label: null, timeWindow: null,
        price: { exclVat: 65.00, inclVat: 78.00 },
      },
      tracking: { number: "NEG065246", url: null, status: null },
      packaging: { pallets: 2, packages: null, weightKg: 234 },
      dates: {
        expectedDispatchDate: { min: "2026-04-01T13:18:42.000Z", max: null },
        actualDispatchDate: "2026-04-03T17:04:40.000Z",
        expectedDeliveryDate: { min: null, max: null },
        actualDeliveryDate: null,
      },
      shippingAddress: {
        company: "SICAE", firstName: "Cindy", lastName: "",
        line1: "28 RUE HAUTEFEUILLE", line2: null,
        city: "PINEY", postalCode: "10220", department: "10", countryCode: "FR",
        phone: "", email: null,
      },
      items: [
        {
          externalId: "13989", sku: "103660", barcode: null,
          name: "Vestiaire 2 cases",
          quantity: 1,
          unitPrice:  { exclVat: 149.00, inclVat: 178.80, vatRate: 20 },
          totalPrice: { exclVat: 149.00, inclVat: 178.80 },
          ecotax: 4.88, weight: 37.5, volume: null, components: null,
        },
      ],
    },
  ],
  invoices: [{ erpId: 299522, ref: "NEG065246" }],
  quotes:   [{ erpId: 480286, ref: "" }],
  metadata: {
    erpOrderId: 325347,
    erpShipmentIds: [335069],
    erpQuoteIds: [480286],
    source: "dolibarr", version: "3.0",
    processedAt: "2026-05-11T10:00:00.000Z",
  },
};

describe("NormalizedOrderSchema shape", () => {
  it("does not include carrier.ediClass in shipment carrier", () => {
    const shape = NormalizedOrderSchema.shape.shipments.element.shape.carrier.shape;
    expect("ediClass" in shape).toBe(false);
  });

  it("has warehouse.name not warehouse.code", () => {
    const shape = NormalizedOrderSchema.shape.shipments.element.shape.warehouse.shape;
    expect("name" in shape).toBe(true);
    expect("code" in shape).toBe(false);
  });

  it("does not include salesperson.externalId", () => {
    const shape = NormalizedOrderSchema.shape.salesperson.shape;
    expect("externalId" in shape).toBe(false);
  });
});

describe("NormalizedOrderSchema v3", () => {
  it("accepts a fully valid order", () => {
    const result = NormalizedOrderSchema.safeParse(minimalOrder);
    if (!result.success) console.error(result.error.issues);
    expect(result.success).toBe(true);
  });

  it("accepts empty shipments array", () => {
    expect(NormalizedOrderSchema.safeParse({ ...minimalOrder, shipments: [] }).success).toBe(true);
  });

  it("accepts empty erpShipmentIds and erpQuoteIds", () => {
    const m = { ...minimalOrder, metadata: { ...minimalOrder.metadata, erpShipmentIds: [], erpQuoteIds: [] } };
    expect(NormalizedOrderSchema.safeParse(m).success).toBe(true);
  });

  it("accepts multiple erpShipmentIds", () => {
    const m = { ...minimalOrder, metadata: { ...minimalOrder.metadata, erpShipmentIds: [335069, 335070] } };
    expect(NormalizedOrderSchema.safeParse(m).success).toBe(true);
  });

  it("accepts enriched salesperson", () => {
    const o = { ...minimalOrder, salesperson: { firstName: "Isabelle", lastName: "Motte", email: "contact@gosto.com" } };
    expect(NormalizedOrderSchema.safeParse(o).success).toBe(true);
  });

  it("rejects an order missing required externalId", () => {
    const { externalId: _, ...withoutId } = minimalOrder;
    expect(NormalizedOrderSchema.safeParse(withoutId).success).toBe(false);
  });
});
