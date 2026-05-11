export interface StatusEntry {
  erp:         { id: number; label: string } | null;
  ecommerce?:  { id: number; label: string } | null;
  wms?:        { id: number; label: string } | null;
  carrierEdi?: { id: number | null; label: string } | null;
}

export interface StatusesConfig {
  order:    Record<string, StatusEntry>;
  shipment: Record<string, StatusEntry>;
  payment:  Record<string, StatusEntry>;
}

export const statuses: StatusesConfig = {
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
};
