export interface DeliveryModeConfig {
  erpId: string;
  label: string;
}

export const deliveryModes: Record<string, DeliveryModeConfig> = {
  home_delivery: { erpId: "0", label: "home_delivery" },
  curbside:      { erpId: "1", label: "curbside" },
};
