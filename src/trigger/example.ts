import { logger, schemaTask } from "@trigger.dev/sdk";
import { z } from "zod";

const DOLIBARR_BASE_URL = "https://dolibarr-negostock.itroom.fr/api/index.php";

const SHOP_MAP: Record<string, { id: string; name: string; warehouse: string }> = {
  "1":  { id: "shop_001", name: "Main Store",             warehouse: "WH_MAIN"    },
  "2":  { id: "shop_002", name: "Secondary Store",        warehouse: "WH_SEC"     },
  "3":  { id: "shop_003", name: "Online Store",           warehouse: "WH_ONLINE"  },
  "10": { id: "shop_010", name: "Primary Business Unit",  warehouse: "WH_PRIMARY" },
};

const CARRIER_MAP: Record<string, { code: string; name: string; trackingUrl: string }> = {
  "1": { code: "COLISSIMO",  name: "La Poste Colissimo", trackingUrl: "https://www.laposte.fr/outils/suivre-vos-envois"            },
  "2": { code: "CHRONOPOST", name: "Chronopost",         trackingUrl: "https://www.chronopost.fr/tracking-no-cms/suivi-page"      },
  "3": { code: "UPS",        name: "UPS",                trackingUrl: "https://www.ups.com/track"                                 },
  "4": { code: "DHL",        name: "DHL Express",        trackingUrl: "https://www.dhl.com/tracking"                             },
  "5": { code: "FEDEX",      name: "FedEx",              trackingUrl: "https://www.fedex.com/tracking"                           },
};

const WAREHOUSE_MAP: Record<string, { code: string; name: string; address: string }> = {
  "1": { code: "WH_MAIN",    name: "Main Warehouse",        address: "123 Main St, Paris"             },
  "2": { code: "WH_SEC",     name: "Secondary Warehouse",   address: "456 Rue de Lyon, Lyon"          },
  "3": { code: "WH_ONLINE",  name: "E-commerce Warehouse",  address: "789 Ave Commerce, Marseille"    },
};

function getShop(entityId: string) {
  return SHOP_MAP[entityId] ?? { id: "shop_default", name: "Default Shop", warehouse: "WH_DEFAULT" };
}

function getCarrier(carrierId: string) {
  return CARRIER_MAP[carrierId] ?? { code: "STANDARD", name: "Standard Delivery", trackingUrl: "" };
}

function getWarehouse(warehouseId: string) {
  return WAREHOUSE_MAP[warehouseId] ?? { code: "WH_DEFAULT", name: "Default Warehouse", address: "Default Address" };
}

function buildOrderItem(line: any) {
  const carrier  = getCarrier(line.fk_expedition_methode ?? "1");
  const warehouse = getWarehouse(line.fk_warehouse ?? "1");

  return {
    externalId:  line.fk_product?.toString() ?? line.id?.toString() ?? "",
    name:        line.product_label ?? line.label ?? line.description ?? "",
    description: line.desc ?? line.description ?? "",
    quantity:    parseInt(line.qty) || 1,
    price:       parseFloat(line.subprice) || parseFloat(line.price) || 0,
    totalPrice:  parseFloat(line.total_ht) || (parseFloat(line.qty) * parseFloat(line.subprice)) || 0,
    sku:         line.product_ref ?? "",
    barcode:     line.barcode ?? "",
    category:    line.category ?? "",
    product: {
      weight: parseFloat(line.weight || 0),
      dimensions: {
        length: parseFloat(line.length || 0),
        width:  parseFloat(line.width  || 0),
        height: parseFloat(line.height || 0),
      },
      stock:        parseInt(line.stock_reel) || 0,
      batch:        line.batch ?? "",
      serialNumber: line.serial ?? "",
    },
    shipment: {
      method:  carrier.code,
      carrier: {
        id:          line.fk_expedition_methode ?? "1",
        name:        carrier.name,
        code:        carrier.code,
        trackingUrl: carrier.trackingUrl,
      },
      warehouse: {
        id:      line.fk_warehouse ?? "1",
        code:    warehouse.code,
        name:    warehouse.name,
        address: warehouse.address,
      },
      weight: parseFloat(line.weight || 0),
      dimensions: {
        length: parseFloat(line.length || 0),
        width:  parseFloat(line.width  || 0),
        height: parseFloat(line.height || 0),
      },
      fragile: (line.desc ?? "").toLowerCase().includes("fragile"),
      status:  "pending",
    },
    taxes: [{
      rate:   parseFloat(line.tva_tx)    || 0,
      amount: parseFloat(line.total_tva) || 0,
      type:   "VAT",
    }],
    customFields: {
      dolibarrLineId:  line.id,
      specialPrice:    line.special_code || false,
      discountPercent: parseFloat(line.remise_percent) || 0,
    },
  };
}

function transformToStakini(orderData: any, entityId: string) {
  const shop       = getShop(entityId ?? orderData.entity?.toString() ?? "1");
  const thirdparty = orderData.thirdparty ?? {};

  const customer = {
    externalId:   orderData.socid?.toString() ?? thirdparty.id?.toString() ?? "",
    email:        thirdparty.email         ?? "",
    firstName:    thirdparty.firstname     ?? "",
    lastName:     thirdparty.lastname      ?? thirdparty.name ?? "",
    phone:        thirdparty.phone         ?? "",
    mobile:       thirdparty.phone_mobile  ?? "",
    company:      thirdparty.name          ?? "",
    vatNumber:    thirdparty.tva_intra     ?? "",
    customerCode: thirdparty.code_client   ?? "",
    website:      thirdparty.url           ?? "",
    siret:        thirdparty.siret         ?? "",
    ape:          thirdparty.ape           ?? "",
  };

  const billingAddress = {
    firstName:  customer.firstName,
    lastName:   customer.lastName,
    company:    customer.company,
    address1:   thirdparty.address  ?? "",
    address2:   thirdparty.address2 ?? "",
    city:       thirdparty.town     ?? "",
    state:      thirdparty.state    ?? "",
    postalCode: thirdparty.zip      ?? "",
    country:    thirdparty.country_code ?? thirdparty.country ?? "",
    phone:      customer.phone,
    email:      customer.email,
  };

  const physicalLines = (orderData.lines ?? []).filter(
    (line: any) => line.product_type === "0" || line.product_type === 0 ||
                   line.fk_product_type === "0" || line.fk_product_type === 0
  );
  const items = physicalLines.map(buildOrderItem);

  const subtotal       = parseFloat(orderData.total_ht)  || items.reduce((s: number, i: any) => s + i.totalPrice, 0);
  const taxAmount      = parseFloat(orderData.total_tva) || 0;
  const shippingCost   = parseFloat(orderData.total_port) || 0;
  const discountAmount = parseFloat(orderData.remise_absolue) || parseFloat(orderData.remise) || 0;
  const total          = parseFloat(orderData.total_ttc) || (subtotal + taxAmount + shippingCost - discountAmount);

  return {
    externalId: orderData.ref ?? orderData.id?.toString(),
    shop: { id: shop.id, name: shop.name, warehouse: shop.warehouse },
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
      currency:       orderData.multicurrency_code ?? "EUR",
      paymentMethod:  orderData.mode_reglement_label ?? orderData.mode_reglement ?? "",
      paymentTerms:   orderData.cond_reglement_label ?? orderData.cond_reglement ?? "",
      paymentStatus:  orderData.paye ? "paid" : "pending",
    },
    dates: {
      orderDate:   orderData.date_commande ?? orderData.date ?? orderData.datec,
      deliveryDate: orderData.date_livraison ?? null,
      createdAt:   orderData.datec,
      updatedAt:   orderData.tms ?? orderData.date_modification,
      validatedAt: orderData.date_valid ?? null,
    },
    status:   orderData.statut_label ?? orderData.statutlabel ?? "pending",
    tracking: {
      number: orderData.tracking_number ?? "",
      url:    orderData.tracking_url    ?? "",
      status: orderData.tracking_status ?? "",
    },
    notes: {
      public:   orderData.note_public   ?? "",
      private:  orderData.note_private  ?? orderData.note ?? "",
      delivery: orderData.note_livraison ?? "",
    },
    metadata: {
      dolibarrOrderId: orderData.id,
      entity:          orderData.entity ?? 1,
      source:          "dolibarr",
      originalStatus:  orderData.statut,
      version:         "2.0",
      processedAt:     new Date().toISOString(),
      totalItems:      items.length,
    },
  };
}

async function fetchExpedition(expeditionId: number) {
  const response = await fetch(
    `${DOLIBARR_BASE_URL}/trackingcolis/process_expe/${expeditionId}?withLines=0&withOrder=1`,
    { headers: { "dolapikey": process.env.DOLIBARR_API_KEY! } },
  );
  if (!response.ok) {
    throw new Error(`Dolibarr tracking API error: ${response.status} ${response.statusText}`);
  }
  return response.json();
}

function enrichWithExpedition(stakiniOrder: any, expedition: any) {
  const addr = expedition.adresse ?? {};
  const carrier = getCarrier(expedition.fk_shipping_method ?? "1");

  return {
    ...stakiniOrder,
    shippingAddress: {
      ...stakiniOrder.shippingAddress,
      firstName:  addr.firstname  ?? stakiniOrder.shippingAddress.firstName,
      lastName:   addr.lastname   ?? stakiniOrder.shippingAddress.lastName,
      address1:   addr.address    ?? stakiniOrder.shippingAddress.address1,
      city:       addr.town       ?? stakiniOrder.shippingAddress.city,
      postalCode: addr.zip        ?? stakiniOrder.shippingAddress.postalCode,
      country:    addr.pays_code  ?? stakiniOrder.shippingAddress.country,
      phone:      addr.phone      ?? stakiniOrder.shippingAddress.phone,
      email:      addr.email      ?? stakiniOrder.shippingAddress.email,
    },
    tracking: {
      number: expedition.tracking_number || stakiniOrder.tracking.number,
      url:    carrier.trackingUrl        || stakiniOrder.tracking.url,
      status: expedition.expe_statut     ?? stakiniOrder.tracking.status,
    },
    shipment: {
      ref:         expedition.ref,
      carrier:     expedition.transporteur,
      method:      carrier.code,
      weight:      parseFloat(expedition.poids) || 0,
      colisage:    expedition.colisage,
      expeditionDate: expedition.date_expedition,
      status:      expedition.fk_statut,
    },
    metadata: {
      ...stakiniOrder.metadata,
      expeditionId:  expedition.id,
      expeditionRef: expedition.ref,
    },
  };
}

export const fetchAndTransformOrderTask = schemaTask({
  id: "fetch-and-transform-order",
  schema: z.object({
    id:        z.number(),
    entity_id: z.number(),
  }),
  retry: {
    maxAttempts: 5,
    factor: 1.8,
    minTimeoutInMs: 1_000,
    maxTimeoutInMs: 30_000,
  },
  run: async (payload) => {
    const { id, entity_id } = payload;
    const entityStr = String(entity_id);

    logger.log("Fetching order from Dolibarr", { id, entity_id });

    const orderResponse = await fetch(`${DOLIBARR_BASE_URL}/orders/${id}`, {
      headers: {
        "Content-Type": "application/json",
        "dolapientity": entityStr,
        "dolapikey":    process.env.DOLIBARR_API_KEY!,
      },
    });

    if (!orderResponse.ok) {
      throw new Error(`Dolibarr API error: ${orderResponse.status} ${orderResponse.statusText}`);
    }

    const orderData = await orderResponse.json();
    logger.log("Order fetched", { ref: orderData.ref, status: orderData.statut });

    let stakiniOrder = transformToStakini(orderData, entityStr);
    logger.log("Order transformed", { externalId: stakiniOrder.externalId, items: stakiniOrder.metadata.totalItems });

    const shippingLinks = orderData.linkedObjectsIds?.shipping ?? {};
    const expedition_id = Number(Object.values(shippingLinks)[0]) || undefined;

    if (expedition_id) {
      logger.log("Fetching expedition", { expedition_id });
      const expedition = await fetchExpedition(expedition_id);
      stakiniOrder = enrichWithExpedition(stakiniOrder, expedition);
      logger.log("Expedition merged", { ref: expedition.ref, carrier: expedition.transporteur });
    }

    const webhookResponse = await fetch("https://webhook.site/a273e7da-f986-48e6-8bae-85db38e1d07b", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(stakiniOrder),
    });

    logger.log("Webhook posted", { status: webhookResponse.status });

    return stakiniOrder;
  },
});


