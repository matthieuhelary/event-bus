import { describe, it, expect } from "vitest";
import { normalizeOrder, enrichWithExpedition, enrichWithSalesperson } from "../src/normalizers/order.normalizer";
import { NormalizedOrderSchema } from "@platform/schema";
import { pipelineConfig } from "../src/pipeline-config";

const minimalOrder = {
  id: 325347,
  ref: "COM107627",
  ref_ext: "SL.CB.260080",
  statut: "3",
  date_commande: 1778018400,
  entity: "4",
  user_author_id: "52",
  socid: "371726",
  total_ht: "1008.82000000",
  total_ttc: "1210.58000000",
  total_tva: "201.76000000",
  cond_reglement: "À la commande",
  mode_reglement_code: null,
  billed: "1",
  multicurrency_code: "EUR",
  note_public: "* DISPONIBLE EN STOCK",
  note_private: "",
  thirdparty: null,
  lines: [
    {
      id: "1768368", rowid: "1768368", product_type: "0", fk_product: "13989",
      product_ref: "103660", product_barcode: null, product_label: "Vestiaire 2 cases",
      qty: "1", subprice: "149.00000000", tva_tx: "20.000",
      total_ht: "149.00000000", total_ttc: "178.80000000",
      weight: "37.5", volume: null,
      array_options: { options_eco_contribution: "4.88", options_prod_id_presta: "145", options_price_centrale: "69.81000000" },
    },
    // Ecotax line (fk_product=0) — excluded from items
    {
      id: "1768369", rowid: "1768369", product_type: "0", fk_product: "0",
      product_ref: null, product_label: null,
      qty: "1", subprice: "26.82", tva_tx: "20.000",
      total_ht: "26.82", total_ttc: "32.18",
      weight: "0", volume: null, array_options: {},
    },
    // Service/shipping line — excluded from items
    {
      id: "1768374", rowid: "1768374", product_type: "1", fk_product: "2690",
      product_ref: "100250", product_label: "Livraison",
      qty: "1", subprice: "65.00", tva_tx: "20.000",
      total_ht: "65.00", total_ttc: "78.00",
      weight: "0", volume: null, array_options: {},
    },
    // Discount line (fk_product=null) — excluded from items
    {
      id: "1768375", rowid: "1768375", product_type: "0", fk_product: null,
      product_ref: null, product_label: null,
      qty: "1", subprice: "0", tva_tx: "20.000",
      total_ht: "0", total_ttc: "0",
      weight: "0", volume: null, array_options: {},
    },
  ],
  linkedObjectsIds: {
    facture:  { "949518": "299522" },
    shipping: { "949519": "335069" },
    propal:   { "949517": "480286" },
  },
};

const sampleExpedition = {
  id: 335069, ref: "EXCOM020129",
  fk_shipping_method: "25",
  fk_entrepot_prepa: "3",
  expe_statut: 2,
  tracking_number: "NEG065246",
  colisage: { palette: 2, colis: null, poids: 234 },
  date_demande_prepa: 1746518322,
  date_expedition: 1746610880,
  date_livraison_cmd: 0,
  adresse: {
    lastname: "Sicae De Precy", firstname: "Cindy", address: "28 RUE HAUTEFEUILLE",
    town: "PINEY", zip: "10220", dept: "10", pays_code: "FR",
    phone: "03 25 70 96 00", email: null,
  },
};

describe("normalizeOrder", () => {
  it("produces a schema-valid NormalizedOrder", () => {
    const order = normalizeOrder(minimalOrder, "4", pipelineConfig);
    const result = NormalizedOrderSchema.safeParse(order);
    if (!result.success) console.error(result.error.issues);
    expect(result.success).toBe(true);
  });

  it("maps top-level order identity fields", () => {
    const order = normalizeOrder(minimalOrder, "4", pipelineConfig);
    expect(order.externalId).toBe("COM107627");
    expect(order.status).toBe("confirmed");
    expect(order.shop).toBe("negostock_com");
  });

  it("converts date_commande Unix timestamp to ISO string", () => {
    const order = normalizeOrder(minimalOrder, "4", pipelineConfig);
    expect(order.orderDate).toMatch(/^2026-05-/);
  });

  it("sets salesperson fields to null initially", () => {
    const order = normalizeOrder(minimalOrder, "4", pipelineConfig);
    expect(order.salesperson.firstName).toBeNull();
    expect(order.salesperson.lastName).toBeNull();
    expect(order.salesperson.email).toBeNull();
  });

  it("maps financial fields including shipping from service line", () => {
    const order = normalizeOrder(minimalOrder, "4", pipelineConfig);
    expect(order.financial.subtotal.exclVat).toBe(1008.82);
    expect(order.financial.subtotal.inclVat).toBe(1210.58);
    expect(order.financial.shipping.exclVat).toBe(65);
    expect(order.financial.shipping.inclVat).toBe(78);
    expect(order.financial.tax).toBe(201.76);
    expect(order.financial.payment.status).toBe("paid");
    expect(order.financial.payment.terms).toBe("prepaid");
    expect(order.financial.payment.method).toBeNull();
  });

  it("sets payment.terms to null when cond_reglement is null", () => {
    const order = normalizeOrder({ ...minimalOrder, cond_reglement: null }, "4", pipelineConfig);
    expect(order.financial.payment.terms).toBeNull();
  });

  it("excludes ecotax, service, and discount lines from items", () => {
    const order = normalizeOrder(minimalOrder, "4", pipelineConfig);
    expect(order.shipments).toHaveLength(1);
    expect(order.shipments[0].items).toHaveLength(1);
    expect(order.shipments[0].items[0].sku).toBe("103660");
  });

  it("maps item fields without lineId or marketplace", () => {
    const order = normalizeOrder(minimalOrder, "4", pipelineConfig);
    const item = order.shipments[0].items[0];
    expect(item.externalId).toBe("13989");
    expect(item.barcode).toBeNull();
    expect(item.unitPrice.exclVat).toBe(149);
    expect(item.unitPrice.vatRate).toBe(20);
    expect(item.totalPrice.exclVat).toBe(149);
    expect(item.ecotax).toBe(4.88);
    expect((item as any).lineId).toBeUndefined();
    expect((item as any).marketplace).toBeUndefined();
  });

  it("sets components null for regular items with no children", () => {
    const order = normalizeOrder(minimalOrder, "4", pipelineConfig);
    expect(order.shipments[0].items[0].components).toBeNull();
  });

  it("expands kit children into components[], excluding service children", () => {
    const kitOrder = {
      ...minimalOrder,
      lines: [
        {
          id: "1768368", rowid: "1768368", product_type: "0", fk_product: "13989",
          product_ref: "103660", product_barcode: null, product_label: "Vestiaire monté",
          qty: "2", subprice: "149.00", tva_tx: "20.000",
          total_ht: "298.00", total_ttc: "357.60",
          weight: "37.5", volume: null,
          array_options: { options_eco_contribution: "4.88" },
          children: [
            // physical child — status 1
            {
              fk_product: "12919", ref: "102590", label: "Vestiaire semi-monobloc",
              barcode: "102590", qty: "1", weight: "37.5", volume: "0.13",
              status: "1", status_buy: "1", product: { ref: "102590" },
            },
            // service child — status 0, should be excluded
            {
              fk_product: "41126", ref: "128611", label: "Montage",
              barcode: null, qty: "1", weight: null, volume: null,
              status: "0", status_buy: "0", product: { ref: "128611" },
            },
          ],
        },
      ],
    };
    const order = normalizeOrder(kitOrder, "4", pipelineConfig);
    const item = order.shipments[0].items[0];
    expect(item.components).toHaveLength(1);
    const comp = item.components![0];
    expect(comp.sku).toBe("102590");
    expect(comp.externalId).toBe("12919");
    expect(comp.barcode).toBe("102590");
    expect(comp.quantity).toBe(2); // parent qty 2 × child qty 1
    expect(comp.weight).toBe(37.5);
    expect(comp.volume).toBe(0.13);
  });

  it("maps invoices and quotes from linkedObjectsIds", () => {
    const order = normalizeOrder(minimalOrder, "4", pipelineConfig);
    expect(order.invoices[0].erpId).toBe(299522);
    expect(order.quotes[0].erpId).toBe(480286);
  });

  it("uses erpShipmentIds array and erpQuoteIds array in metadata", () => {
    const order = normalizeOrder(minimalOrder, "4", pipelineConfig);
    expect(order.metadata.erpOrderId).toBe(325347);
    expect(order.metadata.erpShipmentIds).toEqual([335069]);
    expect(order.metadata.erpQuoteIds).toEqual([480286]);
    expect(order.metadata.version).toBe("3.0");
    expect(order.metadata.source).toBe("dolibarr");
    expect((order.metadata as any).entity).toBeUndefined();
  });

  it("produces empty arrays when no expedition or quote linked", () => {
    const order = normalizeOrder({ ...minimalOrder, linkedObjectsIds: {} }, "4", pipelineConfig);
    expect(order.shipments).toHaveLength(0);
    expect(order.metadata.erpShipmentIds).toEqual([]);
    expect(order.metadata.erpQuoteIds).toEqual([]);
  });

  it("throws when entity not in config shops", () => {
    expect(() => normalizeOrder({ ...minimalOrder, entity: "99" }, "99", pipelineConfig)).toThrow("Unknown shop erpEntityId");
  });

  it("normalizes French phone numbers to E.164", () => {
    const orderWithPhone = {
      ...minimalOrder,
      thirdparty: {
        id: "371726", name: "ACME", firstname: "", lastname: "",
        address: "", address2: "", town: "", zip: "", dept: "",
        country_code: "FR", phone: "03 25 70 96 00", email: "",
        tva_intra: "", siret: "",
      },
    };
    const order = normalizeOrder(orderWithPhone, "4", pipelineConfig);
    expect(order.customer.phone).toBe("+33325709600");
    expect(order.billingAddress.phone).toBe("+33325709600");
  });

  it("leaves already-international phone numbers unchanged", () => {
    const orderWithPhone = {
      ...minimalOrder,
      thirdparty: {
        id: "371726", name: "ACME", firstname: "", lastname: "",
        address: "", address2: "", town: "", zip: "", dept: "",
        country_code: "FR", phone: "+33325709600", email: "",
        tva_intra: "", siret: "",
      },
    };
    const order = normalizeOrder(orderWithPhone, "4", pipelineConfig);
    expect(order.customer.phone).toBe("+33325709600");
  });

  it("returns empty string for empty phone", () => {
    const order = normalizeOrder(minimalOrder, "4", pipelineConfig);
    expect(order.customer.phone).toBe("");
  });
});

describe("enrichWithSalesperson", () => {
  it("fills name and email from user response", () => {
    const order = normalizeOrder(minimalOrder, "4", pipelineConfig);
    const enriched = enrichWithSalesperson(order, {
      firstname: "Isabelle", lastname: "Motte", email: "contact@gosto.com",
    });
    expect(enriched.salesperson.firstName).toBe("Isabelle");
    expect(enriched.salesperson.lastName).toBe("Motte");
    expect(enriched.salesperson.email).toBe("contact@gosto.com");
  });

  it("sets null when user fields are empty strings", () => {
    const order = normalizeOrder(minimalOrder, "4", pipelineConfig);
    const enriched = enrichWithSalesperson(order, { firstname: "", lastname: "", email: "" });
    expect(enriched.salesperson.firstName).toBeNull();
  });
});

describe("enrichWithExpedition", () => {
  it("resolves carrier code and name from config, no ediClass in output", () => {
    const order = normalizeOrder(minimalOrder, "4", pipelineConfig);
    const enriched = enrichWithExpedition(order, sampleExpedition, pipelineConfig);
    const carrier = enriched.shipments[0].carrier;
    expect(carrier.code).toBe("kuehne_nagel");
    expect(carrier.name).toBe("Kuehne Nagel");
    expect((carrier as any).ediClass).toBeUndefined();
  });

  it("resolves warehouse name from config", () => {
    const order = normalizeOrder(minimalOrder, "4", pipelineConfig);
    const enriched = enrichWithExpedition(order, sampleExpedition, pipelineConfig);
    expect(enriched.shipments[0].warehouse.name).toBe("tourcoing");
    expect((enriched.shipments[0].warehouse as any).code).toBeUndefined();
  });

  it("resolves shipment status from config", () => {
    const order = normalizeOrder(minimalOrder, "4", pipelineConfig);
    const enriched = enrichWithExpedition(order, sampleExpedition, pipelineConfig);
    expect(enriched.shipments[0].status).toBe("dispatched");
  });

  it("throws on unknown carrier erpId", () => {
    const order = normalizeOrder(minimalOrder, "4", pipelineConfig);
    expect(() =>
      enrichWithExpedition(order, { ...sampleExpedition, fk_shipping_method: "999" }, pipelineConfig)
    ).toThrow('Unknown carrier erpId: "999"');
  });
});
