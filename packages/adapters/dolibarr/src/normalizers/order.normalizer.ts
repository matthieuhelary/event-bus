import type { NormalizedOrder } from "@platform/schema";
import type { PipelineConfig } from "../pipeline-config";

// ---------------------------------------------------------------------------
// Lookup helpers — all throw on miss, never return null/unknown
// ---------------------------------------------------------------------------

function lookupCarrier(config: PipelineConfig, erpId: string) {
  const entry = Object.entries(config.carriers).find(([, v]) => v.erpId === erpId);
  if (!entry) throw new Error(`Unknown carrier erpId: "${erpId}"`);
  const [code, data] = entry;
  return { code, ...data };
}

function lookupWarehouse(config: PipelineConfig, erpId: string) {
  const entry = Object.entries(config.warehouses).find(([, v]) => v.erpId === erpId);
  if (!entry) throw new Error(`Unknown warehouse erpId: "${erpId}"`);
  return { name: entry[0] };
}

function lookupShop(config: PipelineConfig, erpEntityId: number) {
  const entry = Object.entries(config.shops).find(([, v]) => v.erpEntityId === erpEntityId);
  if (!entry) throw new Error(`Unknown shop erpEntityId: ${erpEntityId}`);
  return entry[0];
}

function lookupPaymentTerms(config: PipelineConfig, rawErpValue: string): string | null {
  if (!rawErpValue) return null;
  const snaked = toSnakeCase(rawErpValue);
  if (!snaked) return null;
  const entry = Object.entries(config.paymentTerms).find(([, v]) => v.erp === snaked);
  if (!entry) throw new Error(`Unknown payment term ERP value: "${rawErpValue}" (normalized: "${snaked}")`);
  return entry[0];
}

function lookupOrderStatus(config: PipelineConfig, erpStatut: string) {
  const id = parseInt(erpStatut, 10);
  const entry = Object.entries(config.statuses.order).find(([, v]) => v.erp?.id === id);
  if (!entry) throw new Error(`Unknown order statut: "${erpStatut}"`);
  return entry[0];
}

function lookupShipmentStatus(config: PipelineConfig, expeStatut: number) {
  const entry = Object.entries(config.statuses.shipment).find(([, v]) => v.erp?.id === expeStatut);
  if (!entry) throw new Error(`Unknown shipment expe_statut: ${expeStatut}`);
  return entry[0];
}

function lookupPaymentStatus(config: PipelineConfig, billed: unknown) {
  const id = (billed === "1" || billed === 1) ? 1 : 0;
  const entry = Object.entries(config.statuses.payment).find(([, v]) => v.erp?.id === id);
  if (!entry) throw new Error(`Unknown payment billed value: ${billed}`);
  return entry[0];
}

// ---------------------------------------------------------------------------
// Utility helpers
// ---------------------------------------------------------------------------

const EMPTY_ADDRESS = {
  company: "", firstName: "", lastName: "",
  line1: "", line2: null as null,
  city: "", postalCode: "", department: null as null, countryCode: "",
  phone: "", email: null as null,
};

function toIso(ts: unknown): string {
  const n = Number(ts);
  if (!n) return "";
  return new Date(n * 1000).toISOString();
}

function nullIfEmpty(s: string): string | null {
  return s || null;
}

const COUNTRY_DIAL: Record<string, string> = {
  FR: "33", BE: "32", CH: "41", LU: "352", DE: "49",
  GB: "44", ES: "34", IT: "39", NL: "31", PT: "351",
};

function toE164(raw: unknown, countryCode = "FR"): string {
  const s = String(raw ?? "").replace(/[\s.\-()]/g, "");
  if (!s) return "";
  if (/^\+/.test(s)) return s;                       // already international
  const dial = COUNTRY_DIAL[countryCode.toUpperCase()] ?? "33";
  if (s.startsWith("00")) return `+${s.slice(2)}`;   // 0033... → +33...
  if (s.startsWith("0"))  return `+${dial}${s.slice(1)}`;
  return `+${dial}${s}`;
}

function toSnakeCase(s: string): string | null {
  if (!s) return null;
  return s
    .normalize("NFD")
    .replace(/\p{Mn}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function buildComponents(line: Record<string, unknown>) {
  const children  = (line.children ?? []) as Record<string, unknown>[];
  const parentQty = parseInt(String(line.qty)) || 1;

  const physical = children.filter((c) => c.status === "1" || c.status_buy === "1");
  if (physical.length === 0) return null;

  return physical.map((c) => {
    const product  = (c.product ?? {}) as Record<string, unknown>;
    const childQty = parseInt(String(c.qty)) || 1;
    return {
      externalId: String(c.fk_product ?? ""),
      sku:        String(product.ref ?? c.ref ?? ""),
      barcode:    c.barcode ? String(c.barcode) : null,
      name:       String(c.label ?? ""),
      quantity:   parentQty * childQty,
      weight:     parseFloat(String(c.weight ?? 0)) || 0,
      volume:     c.volume != null ? parseFloat(String(c.volume)) || null : null,
    };
  });
}

function buildItem(line: Record<string, unknown>) {
  const opts     = (line.array_options ?? {}) as Record<string, unknown>;
  const subprice = parseFloat(String(line.subprice ?? 0)) || 0;
  const vatRate  = parseFloat(String(line.tva_tx   ?? 0)) || 0;

  return {
    externalId: String(line.fk_product ?? ""),
    sku:        String(line.product_ref ?? ""),
    barcode:    line.product_barcode != null ? String(line.product_barcode) || null : null,
    name:       String(line.product_label ?? line.label ?? ""),
    quantity:   parseInt(String(line.qty)) || 1,
    unitPrice: {
      exclVat: subprice,
      inclVat: Math.round(subprice * (1 + vatRate / 100) * 100) / 100,
      vatRate,
    },
    totalPrice: {
      exclVat: parseFloat(String(line.total_ht  ?? 0)) || 0,
      inclVat: parseFloat(String(line.total_ttc ?? 0)) || 0,
    },
    ecotax:     parseFloat(String(opts.options_eco_contribution ?? 0)) || 0,
    weight:     parseFloat(String(line.weight ?? 0)) || 0,
    volume:     line.volume != null ? parseFloat(String(line.volume)) || null : null,
    components: buildComponents(line),
  };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export function normalizeOrder(
  raw: Record<string, unknown>,
  entityId: string,
  config: PipelineConfig,
): NormalizedOrder {
  const shop       = lookupShop(config, parseInt(entityId, 10));
  const thirdparty = (raw.thirdparty ?? {}) as Record<string, unknown>;
  const allLines   = ((raw.lines ?? []) as Record<string, unknown>[]);

  const physicalLines = allLines.filter(
    (l) =>
      (l.product_type === "0" || l.product_type === 0) &&
      l.fk_product !== null && l.fk_product !== undefined &&
      l.fk_product !== "0" && l.fk_product !== 0,
  );

  const serviceLine = allLines.find((l) => l.product_type === "1" || l.product_type === 1);
  const shipExclVat = parseFloat(String(serviceLine?.total_ht  ?? 0)) || 0;
  const shipInclVat = parseFloat(String(serviceLine?.total_ttc ?? 0)) || 0;

  const discountTotal = allLines
    .filter((l) => l.fk_product === null || l.fk_product === undefined)
    .reduce((s, l) => s + Math.abs(parseFloat(String(l.total_ht ?? 0))), 0);

  const links         = (raw.linkedObjectsIds ?? {}) as Record<string, Record<string, unknown>>;
  const shippingLinks = links.shipping ?? {};
  const factureLinks  = links.facture  ?? {};
  const propalLinks   = links.propal   ?? {};

  const expeditionId = Number(Object.values(shippingLinks)[0]) || 0;

  const billingAddress = Object.keys(thirdparty).length > 0 ? {
    company:     String(thirdparty.name          ?? ""),
    firstName:   String(thirdparty.firstname     ?? ""),
    lastName:    String(thirdparty.lastname      ?? ""),
    line1:       String(thirdparty.address       ?? ""),
    line2:       nullIfEmpty(String(thirdparty.address2 ?? "")),
    city:        String(thirdparty.town          ?? ""),
    postalCode:  String(thirdparty.zip           ?? ""),
    department:  nullIfEmpty(String(thirdparty.dept ?? "")),
    countryCode: String(thirdparty.country_code  ?? ""),
    phone:       toE164(thirdparty.phone, String(thirdparty.country_code ?? "FR")),
    email:       nullIfEmpty(String(thirdparty.email ?? "")),
  } : { ...EMPTY_ADDRESS };

  return {
    externalId: String(raw.ref ?? raw.id ?? ""),
    status:     lookupOrderStatus(config, String(raw.statut ?? "")),
    orderDate:  toIso(raw.date_commande ?? raw.datec),
    shop,
    salesperson: {
      firstName: null,
      lastName:  null,
      email:     null,
    },
    customer: {
      externalId:    String(raw.socid ?? thirdparty.id ?? ""),
      company:       String(thirdparty.name        ?? ""),
      firstName:     String(thirdparty.firstname   ?? ""),
      lastName:      String(thirdparty.lastname    ?? ""),
      email:         nullIfEmpty(String(thirdparty.email ?? "")),
      phone:         toE164(thirdparty.phone, String(thirdparty.country_code ?? "FR")),
      vatNumber:     String(thirdparty.tva_intra   ?? ""),
      companyNumber: String(thirdparty.siret       ?? ""),
    },
    billingAddress,
    financial: {
      currency: String(raw.multicurrency_code ?? "EUR"),
      subtotal: {
        exclVat: parseFloat(String(raw.total_ht  ?? 0)) || 0,
        inclVat: parseFloat(String(raw.total_ttc ?? 0)) || 0,
      },
      shipping: { exclVat: shipExclVat, inclVat: shipInclVat },
      ecotax:   0,
      discount: discountTotal,
      tax:      parseFloat(String(raw.total_tva ?? 0)) || 0,
      total: {
        exclVat: parseFloat(String(raw.total_ht  ?? 0)) || 0,
        inclVat: parseFloat(String(raw.total_ttc ?? 0)) || 0,
      },
      payment: {
        terms:  lookupPaymentTerms(config, raw.cond_reglement != null ? String(raw.cond_reglement) : ""),
        method: nullIfEmpty(String(raw.mode_reglement_code ?? "")),
        status: lookupPaymentStatus(config, raw.billed),
      },
    },
    notes: {
      public:   nullIfEmpty(String(raw.note_public    ?? "")),
      private:  nullIfEmpty(String(raw.note_private   ?? "")),
      delivery: nullIfEmpty(String(raw.note_livraison ?? "")),
    },
    shipments: expeditionId ? [{
      externalId: "",
      erpId:      expeditionId,
      status:     "pending",
      carrier:    { name: "", code: "" },
      warehouse:  { name: "" },
      deliveryMethod: {
        mode: "home_delivery", label: null, timeWindow: null,
        price: { exclVat: shipExclVat, inclVat: shipInclVat },
      },
      tracking:  { number: null, url: null, status: null },
      packaging: { pallets: null, packages: null, weightKg: null },
      dates: {
        expectedDispatchDate: { min: null, max: null },
        actualDispatchDate:   null,
        expectedDeliveryDate: { min: null, max: null },
        actualDeliveryDate:   null,
      },
      shippingAddress: { ...EMPTY_ADDRESS },
      items: physicalLines.map(buildItem),
    }] : [],
    invoices: Object.values(factureLinks).map((id) => ({ erpId: Number(id), ref: "" })),
    quotes:   Object.values(propalLinks).map((id)  => ({ erpId: Number(id), ref: "" })),
    metadata: {
      erpOrderId:     Number(raw.id),
      erpShipmentIds: expeditionId ? [expeditionId] : [],
      erpQuoteIds:    Object.values(propalLinks).map(Number).filter(Boolean),
      source:         "dolibarr",
      version:        "3.0",
      processedAt:    new Date().toISOString(),
    },
  };
}

export function enrichWithSalesperson(
  order: NormalizedOrder,
  user: Record<string, unknown>,
): NormalizedOrder {
  return {
    ...order,
    salesperson: {
      firstName: String(user.firstname ?? "") || null,
      lastName:  String(user.lastname  ?? "") || null,
      email:     String(user.email     ?? "") || null,
    },
  };
}

export function enrichWithExpedition(
  order: NormalizedOrder,
  expedition: Record<string, unknown>,
  config: PipelineConfig,
): NormalizedOrder {
  const addr      = (expedition.adresse ?? {}) as Record<string, unknown>;
  const carrierId = String(expedition.fk_shipping_method ?? "");
  const carrier   = lookupCarrier(config, carrierId);

  const warehouseId = String(expedition.fk_entrepot_prepa ?? "");
  const colisage    = (expedition.colisage ?? {}) as Record<string, unknown>;
  const expStatut   = Number(expedition.expe_statut);
  const expStatus   = lookupShipmentStatus(config, expStatut);

  const shippingAddress = {
    company:     String(addr.lastname   ?? ""),
    firstName:   String(addr.firstname  ?? ""),
    lastName:    "",
    line1:       String(addr.address    ?? ""),
    line2:       null as null,
    city:        String(addr.town       ?? ""),
    postalCode:  String(addr.zip        ?? ""),
    department:  nullIfEmpty(String(addr.dept ?? "")),
    countryCode: String(addr.pays_code  ?? ""),
    phone:       toE164(addr.phone, String(addr.pays_code ?? "FR")),
    email:       nullIfEmpty(String(addr.email ?? "")),
  };

  const updatedShipment = {
    externalId: String(expedition.ref ?? ""),
    erpId:      Number(expedition.id),
    status:     expStatus,
    carrier: {
      name: carrier.name,
      code: carrier.code,
    },
    warehouse: lookupWarehouse(config, warehouseId),
    deliveryMethod: {
      mode:       carrier.deliveryMode,
      label:      null as null,
      timeWindow: null as null,
      price:      order.shipments[0]?.deliveryMethod.price ?? { exclVat: 0, inclVat: 0 },
    },
    tracking: {
      number: nullIfEmpty(String(expedition.tracking_number ?? "")),
      url:    nullIfEmpty(carrier.trackingUrl),
      status: null as null,
    },
    packaging: {
      pallets:  Number(colisage.palette) || null,
      packages: nullIfEmpty(String(colisage.colis ?? "")) ? Number(colisage.colis) : null,
      weightKg: Number(colisage.poids)   || null,
    },
    dates: {
      expectedDispatchDate: { min: nullIfEmpty(toIso(expedition.date_demande_prepa)), max: null as null },
      actualDispatchDate:   nullIfEmpty(toIso(expedition.date_expedition)),
      expectedDeliveryDate: { min: nullIfEmpty(toIso(expedition.date_livraison_cmd)), max: null as null },
      actualDeliveryDate:   null as null,
    },
    shippingAddress,
    items: order.shipments[0]?.items ?? [],
  };

  return {
    ...order,
    billingAddress: order.billingAddress.line1 ? order.billingAddress : shippingAddress,
    shipments: [updatedShipment],
    metadata: {
      ...order.metadata,
      erpShipmentIds: [Number(expedition.id)],
    },
  };
}
