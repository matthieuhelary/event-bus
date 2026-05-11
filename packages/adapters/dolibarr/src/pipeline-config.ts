export interface CarrierConfig {
  erpId: string;
  name: string;
  trackingUrl: string;
  deliveryMode: string;
  ediClass: string | null;
}

export interface StatusEntry {
  erp:         { id: number; label: string } | null;
  ecommerce?:  { id: number; label: string } | null;
  wms?:        { id: number; label: string } | null;
  carrierEdi?: { id: number | null; label: string } | null;
}

export interface PipelineConfig {
  carriers:     Record<string, CarrierConfig>;
  warehouses:   Record<string, { erpId: string }>;
  shops:        Record<string, { erpEntityId: number }>;
  salespersons: Record<string, { erpId: string; firstName: string; lastName: string }>;
  paymentTerms: Record<string, { erpId: string; erp: string }>;
  deliveryModes:Record<string, { erpId: string; label: string }>;
  vatRates:     Record<string, { standard: number }>;
  statuses: {
    order:    Record<string, StatusEntry>;
    shipment: Record<string, StatusEntry>;
    payment:  Record<string, StatusEntry>;
  };
}

export const pipelineConfig: PipelineConfig = {
  carriers: {
    colissimo:    { erpId: "1",  name: "La Poste Colissimo", trackingUrl: "https://www.laposte.fr/outils/suivre-vos-envois",       deliveryMode: "home_delivery", ediClass: null },
    chronopost:   { erpId: "2",  name: "Chronopost",         trackingUrl: "https://www.chronopost.fr/tracking-no-cms/suivi-page", deliveryMode: "home_delivery", ediClass: null },
    ups:          { erpId: "3",  name: "UPS",                trackingUrl: "https://www.ups.com/track",                            deliveryMode: "home_delivery", ediClass: null },
    dhl:          { erpId: "4",  name: "DHL Express",        trackingUrl: "https://www.dhl.com/tracking",                        deliveryMode: "home_delivery", ediClass: null },
    fedex:        { erpId: "5",  name: "FedEx",              trackingUrl: "https://www.fedex.com/tracking",                      deliveryMode: "home_delivery", ediClass: null },
    kuehne_nagel: { erpId: "25", name: "Kuehne Nagel",       trackingUrl: "",                                                     deliveryMode: "curbside",      ediClass: "ediKuehne" },
  },

  warehouses: {
    wh_main:      { erpId: "1" },
    wh_secondary: { erpId: "2" },
    tourcoing:    { erpId: "3" },
  },

  shops: {
    gosto_com:    { erpEntityId: 1 },
    gosto_gc:     { erpEntityId: 2 },
    vestimetal:   { erpEntityId: 3 },
    negostock_com:{ erpEntityId: 4 },
  },

  salespersons: {
    "contact@gosto.com": { erpId: "52", firstName: "Isabelle", lastName: "Motte" },
  },

  paymentTerms: {
    prepaid:      { erpId: "1", erp: "a_la_commande" },
    net_30:       { erpId: "2", erp: "30_jours" },
    end_of_month: { erpId: "3", erp: "fin_de_mois" },
  },

  deliveryModes: {
    home_delivery: { erpId: "0", label: "home_delivery" },
    curbside:      { erpId: "1", label: "curbside" },
  },

  vatRates: {
    FR: { standard: 20 },
  },

  statuses: {
    order: {
      draft:     { erp: { id: 0, label: "draft" } },
      validated: { erp: { id: 1, label: "validated" } },
      approved:  { erp: { id: 2, label: "approved" } },
      confirmed: { erp: { id: 3, label: "confirmed" } },
      cancelled: { erp: { id: 4, label: "cancelled" } },
      billed:    { erp: { id: 5, label: "billed" } },
    },
    shipment: {
      pending:    { erp: { id: 0, label: "pending" },    ecommerce: null, wms: null },
      validated:  { erp: { id: 1, label: "validated" },  ecommerce: null, wms: null },
      dispatched: {
        erp:        { id: 2, label: "dispatched" },
        ecommerce:  { id: 3, label: "shipped" },
        wms:        { id: 2, label: "picked_packed" },
        carrierEdi: { id: null, label: "DEP" },
      },
      delivered: {
        erp:        { id: 3, label: "delivered" },
        ecommerce:  { id: 4, label: "completed" },
        wms:        { id: 3, label: "delivered" },
        carrierEdi: { id: null, label: "LIV" },
      },
    },
    payment: {
      pending: { erp: { id: 0, label: "pending" }, ecommerce: { id: 1, label: "pending" }, wms: null },
      paid:    { erp: { id: 1, label: "paid" },    ecommerce: { id: 2, label: "complete" }, wms: null },
    },
  },
};
