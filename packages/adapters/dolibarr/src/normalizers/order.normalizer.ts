import type { NormalizedOrder } from "@platform/schema";
import { SHOP_MAP, CARRIER_MAP } from "../config";

const STATUS_MAP: Record<string, string> = {
  "0": "draft",
  "1": "validated",
  "2": "approved",
  "3": "confirmed",
  "4": "cancelled",
  "5": "billed",
};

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

function toSnakeCase(s: string): string | null {
  if (!s) return null;
  return s
    .normalize("NFD")
    .replace(/\p{Mn}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function buildItem(line: Record<string, unknown>) {
  const opts        = (line.array_options ?? {}) as Record<string, unknown>;
  const subprice    = parseFloat(String(line.subprice ?? 0)) || 0;
  const vatRate     = parseFloat(String(line.tva_tx   ?? 0)) || 0;
  const prodId      = String(opts.options_prod_id_presta ?? "");
  const centralPrice = parseFloat(String(opts.options_price_centrale ?? 0)) || 0;

  return {
    externalId: String(line.fk_product ?? ""),
    lineId:     String(line.rowid ?? line.id ?? ""),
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
    ecotax:  parseFloat(String(opts.options_eco_contribution ?? 0)) || 0,
    weight:  parseFloat(String(line.weight ?? 0)) || 0,
    volume:  line.volume != null ? parseFloat(String(line.volume)) || null : null,
    marketplace: prodId ? { productId: prodId, centralPrice } : null,
  };
}

export function normalizeOrder(raw: Record<string, unknown>, entityId: string): NormalizedOrder {
  const shop       = SHOP_MAP[entityId] ?? "unknown";
  const thirdparty = (raw.thirdparty ?? {}) as Record<string, unknown>;
  const allLines   = ((raw.lines ?? []) as Record<string, unknown>[]);

  const physicalLines = allLines.filter(
    (l) =>
      (l.product_type === "0" || l.product_type === 0) &&
      l.fk_product !== null && l.fk_product !== undefined &&
      l.fk_product !== "0" && l.fk_product !== 0,
  );

  const serviceLine  = allLines.find((l) => l.product_type === "1" || l.product_type === 1);
  const shipExclVat  = parseFloat(String(serviceLine?.total_ht  ?? 0)) || 0;
  const shipInclVat  = parseFloat(String(serviceLine?.total_ttc ?? 0)) || 0;

  const discountTotal = allLines
    .filter((l) => l.fk_product === null || l.fk_product === undefined)
    .reduce((s, l) => s + Math.abs(parseFloat(String(l.total_ht ?? 0))), 0);

  const links         = (raw.linkedObjectsIds ?? {}) as Record<string, Record<string, unknown>>;
  const shippingLinks = links.shipping ?? {};
  const factureLinks  = links.facture  ?? {};
  const propalLinks   = links.propal   ?? {};

  const expeditionId = Number(Object.values(shippingLinks)[0]) || 0;

  const billingAddress = Object.keys(thirdparty).length > 0 ? {
    company:    String(thirdparty.name           ?? ""),
    firstName:  String(thirdparty.firstname      ?? ""),
    lastName:   String(thirdparty.lastname       ?? ""),
    line1:      String(thirdparty.address        ?? ""),
    line2:      nullIfEmpty(String(thirdparty.address2  ?? "")),
    city:       String(thirdparty.town           ?? ""),
    postalCode: String(thirdparty.zip            ?? ""),
    department: nullIfEmpty(String(thirdparty.dept ?? "")),
    countryCode: String(thirdparty.country_code  ?? ""),
    phone:      String(thirdparty.phone          ?? ""),
    email:      nullIfEmpty(String(thirdparty.email ?? "")),
  } : { ...EMPTY_ADDRESS };

  return {
    externalId: String(raw.ref ?? raw.id ?? ""),
    status:     STATUS_MAP[String(raw.statut)] ?? String(raw.statut ?? ""),
    orderDate:      toIso(raw.date_commande ?? raw.datec),
    shop,
    salesperson: {
      externalId: String(raw.user_author_id ?? ""),
      firstName:  null,
      lastName:   null,
      email:      null,
    },
    customer: {
      externalId:    String(raw.socid ?? thirdparty.id ?? ""),
      company:       String(thirdparty.name        ?? ""),
      firstName:     String(thirdparty.firstname   ?? ""),
      lastName:      String(thirdparty.lastname    ?? ""),
      email:         nullIfEmpty(String(thirdparty.email ?? "")),
      phone:         String(thirdparty.phone       ?? ""),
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
        terms:  toSnakeCase(String(raw.cond_reglement ?? "")),
        method: nullIfEmpty(String(raw.mode_reglement_code ?? "")),
        status: (raw.billed === "1" || raw.billed === 1) ? "paid" : "pending",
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
      carrier:    { id: "", name: "", code: "", ediClass: null },
      warehouse:  { erpId: "", externalId: null, name: null },
      deliveryMethod: {
        mode: "home_delivery", label: null, timeWindow: null,
        price: { exclVat: shipExclVat, inclVat: shipInclVat },
        estimatedWindow: { minDays: null, maxDays: null },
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
      erpOrderId:    Number(raw.id),
      erpShipmentId: expeditionId || null,
      erpQuoteId:    Number(Object.values(propalLinks)[0]) || null,
      entity:        Number(raw.entity ?? 1),
      source:        "dolibarr",
      version:       "3.0",
      processedAt:   new Date().toISOString(),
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
      externalId: order.salesperson.externalId,
      firstName:  String(user.firstname ?? "") || null,
      lastName:   String(user.lastname  ?? "") || null,
      email:      String(user.email     ?? "") || null,
    },
  };
}

export function enrichWithExpedition(
  order: NormalizedOrder,
  expedition: Record<string, unknown>,
): NormalizedOrder {
  const addr      = (expedition.adresse ?? {}) as Record<string, unknown>;
  const carrierId = String(expedition.fk_shipping_method ?? "");
  const carrier   = CARRIER_MAP[carrierId] ?? {
    code: "", name: String(expedition.transporteur ?? ""),
    trackingUrl: "", deliveryMode: "home_delivery", ediClass: null,
  };

  const colisage  = (expedition.colisage ?? {}) as Record<string, unknown>;
  const expStatut = Number(expedition.expe_statut);
  const expStatus = expStatut === 2 ? "dispatched" : expStatut === 1 ? "validated" : "pending";

  const shippingAddress = {
    company:    String(addr.lastname   ?? ""),
    firstName:  String(addr.firstname  ?? ""),
    lastName:   "",
    line1:      String(addr.address    ?? ""),
    line2:      null as null,
    city:       String(addr.town       ?? ""),
    postalCode: String(addr.zip        ?? ""),
    department: nullIfEmpty(String(addr.dept ?? "")),
    countryCode: String(addr.pays_code ?? ""),
    phone:      String(addr.phone      ?? ""),
    email:      nullIfEmpty(String(addr.email ?? "")),
  };

  const updatedShipment = {
    externalId: String(expedition.ref ?? ""),
    erpId:      Number(expedition.id),
    status:     expStatus,
    carrier: {
      id:       carrierId,
      name:     carrier.name,
      code:     carrier.code,
      ediClass: carrier.ediClass ?? nullIfEmpty(String(expedition.edi_class ?? "")),
    },
    warehouse: {
      erpId:      String(expedition.fk_entrepot_prepa ?? ""),
      externalId: null as null,
      name:       null as null,
    },
    deliveryMethod: {
      mode:       carrier.deliveryMode,
      label:      null as null,
      timeWindow: null as null,
      price:      order.shipments[0]?.deliveryMethod.price ?? { exclVat: 0, inclVat: 0 },
      estimatedWindow: { minDays: null as null, maxDays: null as null },
    },
    tracking: {
      number: nullIfEmpty(String(expedition.tracking_number ?? "")),
      url:    nullIfEmpty(carrier.trackingUrl),
      status: null as null,
    },
    packaging: {
      pallets:  Number(colisage.palette)  || null,
      packages: nullIfEmpty(String(colisage.colis ?? "")) ? Number(colisage.colis) : null,
      weightKg: Number(colisage.poids)    || null,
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
      erpShipmentId: Number(expedition.id) || order.metadata.erpShipmentId,
    },
  };
}
