export interface ShopConfig {
  erpEntityId: number;
}

export const shops: Record<string, ShopConfig> = {
  gosto_com:     { erpEntityId: 1 },
  gosto_gc:      { erpEntityId: 2 },
  vestimetal:    { erpEntityId: 3 },
  negostock_com: { erpEntityId: 4 },
};
