export interface SalespersonConfig {
  erpId: string;
  firstName: string;
  lastName: string;
}

export const salespersons: Record<string, SalespersonConfig> = {
  "contact@gosto.com": { erpId: "52", firstName: "Isabelle", lastName: "Motte" },
};
