// SHOP_MAP: Dolibarr entity ID → shop enum string
export const SHOP_MAP: Record<string, string> = {
  "1": "gosto_com",
  "2": "gosto_gc",
  "3": "vestimetal",
  "4": "negostock_com",
};

// WAREHOUSE_MAP: Dolibarr warehouse ID → warehouse enum string
export const WAREHOUSE_MAP: Record<string, string> = {
  "1": "wh_main",
  "2": "wh_secondary",
  "3": "wh_ecommerce",
};

export const CARRIER_MAP: Record<string, {
  code: string;
  name: string;
  trackingUrl: string;
  deliveryMode: string;
  ediClass: string | null;
}> = {
  "1":  { code: "colissimo",    name: "La Poste Colissimo", trackingUrl: "https://www.laposte.fr/outils/suivre-vos-envois",       deliveryMode: "home_delivery", ediClass: null        },
  "2":  { code: "chronopost",   name: "Chronopost",         trackingUrl: "https://www.chronopost.fr/tracking-no-cms/suivi-page", deliveryMode: "home_delivery", ediClass: null        },
  "3":  { code: "ups",          name: "UPS",                trackingUrl: "https://www.ups.com/track",                            deliveryMode: "home_delivery", ediClass: null        },
  "4":  { code: "dhl",          name: "DHL Express",        trackingUrl: "https://www.dhl.com/tracking",                        deliveryMode: "home_delivery", ediClass: null        },
  "5":  { code: "fedex",        name: "FedEx",              trackingUrl: "https://www.fedex.com/tracking",                      deliveryMode: "home_delivery", ediClass: null        },
  "25": { code: "kuehne_nagel", name: "Kuehne Nagel",       trackingUrl: "",                                                     deliveryMode: "curbside",      ediClass: "ediKuehne" },
};
