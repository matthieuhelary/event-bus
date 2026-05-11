import type { NormalizedOrder } from "@platform/schema";
import { SHOP_MAP, CARRIER_MAP, WAREHOUSE_MAP } from "../config";

function getShop(entityId: string) {
  return SHOP_MAP[entityId] ?? { id: "shop_default", name: "Default Shop", warehouse: "WH_DEFAULT" };
}

function getCarrier(carrierId: string) {
  return CARRIER_MAP[carrierId] ?? { code: "STANDARD", name: "Standard Delivery", trackingUrl: "" };
}

function getWarehouse(warehouseId: string) {
  return WAREHOUSE_MAP[warehouseId] ?? { code: "WH_DEFAULT", name: "Default Warehouse", address: "Default Address" };
}

function buildItem(line: Record<string, unknown>) {
  const carrier  = getCarrier(String(line.fk_expedition_methode ?? "1"));
  const warehouse = getWarehouse(String(line.fk_warehouse ?? "1"));

  return {
    externalId:  String(line.fk_product ?? line.id ?? ""),
    name:        String(line.product_label ?? line.label ?? line.description ?? ""),
    description: String(line.desc ?? line.description ?? ""),
    quantity:    parseInt(String(line.qty)) || 1,
    price:       parseFloat(String(line.subprice)) || parseFloat(String(line.price)) || 0,
    totalPrice:  parseFloat(String(line.total_ht)) || 0,
    sku:         String(line.product_ref ?? ""),
    barcode:     String(line.barcode ?? ""),
    category:    String(line.category ?? ""),
    product: {
      weight: parseFloat(String(line.weight ?? 0)),
      dimensions: {
        length: parseFloat(String(line.length ?? 0)),
        width:  parseFloat(String(line.width  ?? 0)),
        height: parseFloat(String(line.height ?? 0)),
      },
      stock:        parseInt(String(line.stock_reel ?? 0)) || 0,
      batch:        String(line.batch ?? ""),
      serialNumber: String(line.serial ?? ""),
    },
    shipment: {
      method: carrier.code,
      carrier: {
        id:          String(line.fk_expedition_methode ?? "1"),
        name:        carrier.name,
        code:        carrier.code,
        trackingUrl: carrier.trackingUrl,
      },
      warehouse: {
        id:      String(line.fk_warehouse ?? "1"),
        code:    warehouse.code,
        name:    warehouse.name,
        address: warehouse.address,
      },
      weight: parseFloat(String(line.weight ?? 0)),
      dimensions: {
        length: parseFloat(String(line.length ?? 0)),
        width:  parseFloat(String(line.width  ?? 0)),
        height: parseFloat(String(line.height ?? 0)),
      },
      fragile: String(line.desc ?? "").toLowerCase().includes("fragile"),
      status:  "pending",
    },
    taxes: [{
      rate:   parseFloat(String(line.tva_tx))    || 0,
      amount: parseFloat(String(line.total_tva)) || 0,
      type:   "VAT",
    }],
    customFields: {
      dolibarrLineId:  line.id,
      specialPrice:    line.special_code || false,
      discountPercent: parseFloat(String(line.remise_percent ?? 0)) || 0,
    },
  };
}

export function normalizeOrder(raw: Record<string, unknown>, entityId: string): NormalizedOrder {
  const shop       = getShop(entityId ?? String((raw.entity as number | undefined) ?? "1"));
  const thirdparty = (raw.thirdparty ?? {}) as Record<string, unknown>;

  const customer = {
    externalId:   String(raw.socid ?? thirdparty.id ?? ""),
    email:        String(thirdparty.email        ?? ""),
    firstName:    String(thirdparty.firstname    ?? ""),
    lastName:     String(thirdparty.lastname     ?? thirdparty.name ?? ""),
    phone:        String(thirdparty.phone        ?? ""),
    mobile:       String(thirdparty.phone_mobile ?? ""),
    company:      String(thirdparty.name         ?? ""),
    vatNumber:    String(thirdparty.tva_intra    ?? ""),
    customerCode: String(thirdparty.code_client  ?? ""),
    website:      String(thirdparty.url          ?? ""),
    siret:        String(thirdparty.siret        ?? ""),
    ape:          String(thirdparty.ape          ?? ""),
  };

  const billingAddress = {
    firstName:  customer.firstName,
    lastName:   customer.lastName,
    company:    customer.company,
    address1:   String(thirdparty.address  ?? ""),
    address2:   String(thirdparty.address2 ?? ""),
    city:       String(thirdparty.town     ?? ""),
    state:      String(thirdparty.state    ?? ""),
    postalCode: String(thirdparty.zip      ?? ""),
    country:    String(thirdparty.country_code ?? thirdparty.country ?? ""),
    phone:      customer.phone,
    email:      customer.email,
  };

  const physicalLines = ((raw.lines ?? []) as Record<string, unknown>[]).filter(
    (line) =>
      line.product_type === "0" || line.product_type === 0 ||
      line.fk_product_type === "0" || line.fk_product_type === 0,
  );
  const items = physicalLines.map(buildItem);

  const subtotal       = parseFloat(String(raw.total_ht))         || items.reduce((s, i) => s + i.totalPrice, 0);
  const taxAmount      = parseFloat(String(raw.total_tva))        || 0;
  const shippingCost   = parseFloat(String(raw.total_port))       || 0;
  const discountAmount = parseFloat(String(raw.remise_absolue))   || parseFloat(String(raw.remise)) || 0;
  const total          = parseFloat(String(raw.total_ttc))        || (subtotal + taxAmount + shippingCost - discountAmount);

  return {
    externalId: String(raw.ref ?? raw.id ?? ""),
    shop: { id: shop.id, name: shop.name, warehouse: shop.warehouse },
    salesperson: {
      externalId: String(raw.user_author_id ?? ""),
      firstName:  null,
      lastName:   null,
      email:      null,
    },
    customer,
    billingAddress,
    shippingAddress: { ...billingAddress },
    items,
    financial: {
      subtotal,
      taxAmount,
      shippingCost,
      discountAmount,
      total,
      currency:      String(raw.multicurrency_code ?? "EUR"),
      paymentMethod: String(raw.mode_reglement_label ?? raw.mode_reglement ?? ""),
      paymentTerms:  String(raw.cond_reglement_label ?? raw.cond_reglement ?? ""),
      paymentStatus: raw.paye ? "paid" : "pending",
    },
    dates: {
      orderDate:    String(raw.date_commande ?? raw.date ?? raw.datec ?? ""),
      deliveryDate: raw.date_livraison ? String(raw.date_livraison) : null,
      createdAt:    String(raw.datec ?? ""),
      updatedAt:    String(raw.tms ?? raw.date_modification ?? ""),
      validatedAt:  raw.date_valid ? String(raw.date_valid) : null,
    },
    status:   String(raw.statut_label ?? raw.statutlabel ?? "pending"),
    tracking: {
      number: String(raw.tracking_number ?? ""),
      url:    String(raw.tracking_url    ?? ""),
      status: String(raw.tracking_status ?? ""),
    },
    notes: {
      public:   String(raw.note_public    ?? ""),
      private:  String(raw.note_private   ?? raw.note ?? ""),
      delivery: String(raw.note_livraison ?? ""),
    },
    metadata: {
      dolibarrOrderId: Number(raw.id),
      entity:          Number(raw.entity ?? 1),
      source:          "dolibarr",
      originalStatus:  raw.statut,
      version:         "2.0",
      processedAt:     new Date().toISOString(),
      totalItems:      items.length,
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
  const addr    = (expedition.adresse ?? {}) as Record<string, unknown>;
  const carrier = CARRIER_MAP[String(expedition.fk_shipping_method ?? "1")] ??
                  { code: "STANDARD", name: "Standard Delivery", trackingUrl: "" };

  return {
    ...order,
    shippingAddress: {
      ...order.shippingAddress,
      firstName:  String(addr.firstname  ?? order.shippingAddress.firstName),
      lastName:   String(addr.lastname   ?? order.shippingAddress.lastName),
      address1:   String(addr.address    ?? order.shippingAddress.address1),
      city:       String(addr.town       ?? order.shippingAddress.city),
      postalCode: String(addr.zip        ?? order.shippingAddress.postalCode),
      country:    String(addr.pays_code  ?? order.shippingAddress.country),
      phone:      String(addr.phone      ?? order.shippingAddress.phone),
      email:      String(addr.email      ?? order.shippingAddress.email),
    },
    tracking: {
      number: String(expedition.tracking_number ?? order.tracking.number),
      url:    carrier.trackingUrl               || order.tracking.url,
      status: String(expedition.expe_statut     ?? order.tracking.status),
    },
    metadata: {
      ...order.metadata,
      expeditionId:  expedition.id,
      expeditionRef: expedition.ref,
    },
  };
}
