export interface CarrierConfig {
  erpId: string;
  name: string;
  trackingUrl: string;
  deliveryMode: string;
  ediClass: string | null;
}

export const carriers: Record<string, CarrierConfig> = {
  colissimo:    { erpId: "1",  name: "La Poste Colissimo", trackingUrl: "https://www.laposte.fr/outils/suivre-vos-envois",       deliveryMode: "home_delivery", ediClass: null },
  chronopost:   { erpId: "2",  name: "Chronopost",         trackingUrl: "https://www.chronopost.fr/tracking-no-cms/suivi-page", deliveryMode: "home_delivery", ediClass: null },
  ups:          { erpId: "3",  name: "UPS",                trackingUrl: "https://www.ups.com/track",                            deliveryMode: "home_delivery", ediClass: null },
  dhl:          { erpId: "4",  name: "DHL Express",        trackingUrl: "https://www.dhl.com/tracking",                        deliveryMode: "home_delivery", ediClass: null },
  fedex:        { erpId: "5",  name: "FedEx",              trackingUrl: "https://www.fedex.com/tracking",                      deliveryMode: "home_delivery", ediClass: null },
  ghestem:      { erpId: "23", name: "Ghestem",            trackingUrl: "",                                                     deliveryMode: "curbside",      ediClass: "ediGhestem" },
  kuehne_nagel: { erpId: "25", name: "Kuehne Nagel",       trackingUrl: "",                                                     deliveryMode: "curbside",      ediClass: "ediKuehne" },
};
