export interface WarehouseConfig {
  erpId: string;
}

export const warehouses: Record<string, WarehouseConfig> = {
  wh_main:      { erpId: "1" },
  wh_secondary: { erpId: "2" },
  tourcoing:    { erpId: "3" },
};
