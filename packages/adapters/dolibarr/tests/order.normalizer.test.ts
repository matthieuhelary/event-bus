import { describe, it, expect } from "vitest";
import { normalizeOrder, enrichWithExpedition } from "../src/normalizers/order.normalizer";
import { NormalizedOrderSchema } from "@platform/schema";

const minimalDolibarrOrder = {
  id: 123,
  ref: "CMD-2026-001",
  statut: "1",
  statut_label: "validated",
  socid: "42",
  entity: 1,
  total_ht: "100.00",
  total_tva: "20.00",
  total_ttc: "120.00",
  total_port: "5.00",
  remise_absolue: "0",
  remise: "0",
  multicurrency_code: "EUR",
  paye: false,
  date_commande: "2026-01-01",
  datec: "2026-01-01",
  tms: "2026-01-01",
  thirdparty: {
    id: "42",
    email: "client@example.com",
    firstname: "Jean",
    lastname: "Dupont",
    name: "Dupont SAS",
    address: "10 rue de la Paix",
    address2: "",
    town: "Paris",
    zip: "75001",
    country_code: "FR",
  },
  lines: [],
  linkedObjectsIds: {},
};

describe("normalizeOrder", () => {
  it("returns a valid NormalizedOrder for a minimal Dolibarr order", () => {
    const result = normalizeOrder(minimalDolibarrOrder, "1");
    const parsed = NormalizedOrderSchema.safeParse(result);
    expect(parsed.success).toBe(true);
    expect(result.externalId).toBe("CMD-2026-001");
    expect(result.customer.email).toBe("client@example.com");
    expect(result.shop.id).toBe("shop_001");
  });

  it("falls back to default shop for unknown entity", () => {
    const result = normalizeOrder(minimalDolibarrOrder, "99");
    expect(result.shop.id).toBe("shop_default");
  });

  it("filters out non-physical lines (services)", () => {
    const orderWithService = {
      ...minimalDolibarrOrder,
      lines: [
        { id: 1, product_type: "1", fk_product_type: "1", product_label: "Service", qty: "1", subprice: "10", total_ht: "10", tva_tx: "20", total_tva: "2" },
        { id: 2, product_type: "0", fk_product_type: "0", product_label: "Product", qty: "2", subprice: "50", total_ht: "100", tva_tx: "20", total_tva: "20" },
      ],
    };
    const result = normalizeOrder(orderWithService, "1");
    expect(result.items).toHaveLength(1);
    expect(result.items[0].name).toBe("Product");
  });
});

describe("enrichWithExpedition", () => {
  it("overwrites shipping address and tracking from expedition data", () => {
    const order = normalizeOrder(minimalDolibarrOrder, "1");
    const expedition = {
      id: "55",
      ref: "EXP-001",
      tracking_number: "1Z999AA1",
      fk_shipping_method: "2",
      poids: "1.5",
      expe_statut: "shipped",
      adresse: {
        firstname: "Marie",
        lastname: "Martin",
        address: "5 avenue Victor Hugo",
        town: "Lyon",
        zip: "69001",
        pays_code: "FR",
        phone: "0600000000",
        email: "marie@example.com",
      },
    };
    const enriched = enrichWithExpedition(order, expedition);
    expect(enriched.shippingAddress.firstName).toBe("Marie");
    expect(enriched.tracking.number).toBe("1Z999AA1");
    expect(enriched.tracking.status).toBe("shipped");
  });
});
