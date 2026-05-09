export const SHOP_MAP: Record<string, { id: string; name: string; warehouse: string }> = {
  "1":  { id: "shop_001", name: "Main Store",            warehouse: "WH_MAIN"    },
  "2":  { id: "shop_002", name: "Secondary Store",       warehouse: "WH_SEC"     },
  "3":  { id: "shop_003", name: "Online Store",          warehouse: "WH_ONLINE"  },
  "10": { id: "shop_010", name: "Primary Business Unit", warehouse: "WH_PRIMARY" },
};

export const CARRIER_MAP: Record<string, { code: string; name: string; trackingUrl: string }> = {
  "1": { code: "COLISSIMO",  name: "La Poste Colissimo", trackingUrl: "https://www.laposte.fr/outils/suivre-vos-envois"       },
  "2": { code: "CHRONOPOST", name: "Chronopost",         trackingUrl: "https://www.chronopost.fr/tracking-no-cms/suivi-page" },
  "3": { code: "UPS",        name: "UPS",                trackingUrl: "https://www.ups.com/track"                            },
  "4": { code: "DHL",        name: "DHL Express",        trackingUrl: "https://www.dhl.com/tracking"                        },
  "5": { code: "FEDEX",      name: "FedEx",              trackingUrl: "https://www.fedex.com/tracking"                      },
};

export const WAREHOUSE_MAP: Record<string, { code: string; name: string; address: string }> = {
  "1": { code: "WH_MAIN",   name: "Main Warehouse",       address: "123 Main St, Paris"          },
  "2": { code: "WH_SEC",    name: "Secondary Warehouse",  address: "456 Rue de Lyon, Lyon"       },
  "3": { code: "WH_ONLINE", name: "E-commerce Warehouse", address: "789 Ave Commerce, Marseille" },
};
