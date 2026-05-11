import { z } from "zod";

const SalespersonSchema = z.object({
  externalId: z.string(),
  firstName: z.string().nullable(),
  lastName: z.string().nullable(),
  email: z.string().nullable(),
});

const CustomerSchema = z.object({
  externalId: z.string(),
  company: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  email: z.string().nullable(),
  phone: z.string(),
  vatNumber: z.string(),
  companyNumber: z.string(),
  customerCode: z.string(),
});

const AddressSchema = z.object({
  company: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  line1: z.string(),
  line2: z.string().nullable(),
  city: z.string(),
  postalCode: z.string(),
  department: z.string().nullable(),
  countryCode: z.string(),
  phone: z.string(),
  email: z.string().nullable(),
});

const AmountSchema = z.object({
  exclVat: z.number(),
  inclVat: z.number(),
});

const ShipmentItemSchema = z.object({
  externalId: z.string(),
  lineId: z.string(),
  sku: z.string(),
  barcode: z.string().nullable(),
  name: z.string(),
  quantity: z.number(),
  unitPrice: z.object({
    exclVat: z.number(),
    inclVat: z.number(),
    vatRate: z.number(),
  }),
  totalPrice: AmountSchema,
  ecotax: z.number(),
  weight: z.number(),
  volume: z.number().nullable(),
  marketplace: z.object({
    productId: z.string(),
    centralPrice: z.number(),
  }).nullable(),
});

const ShipmentSchema = z.object({
  externalId: z.string(),
  erpId: z.number(),
  status: z.string(),
  carrier: z.object({
    id: z.string(),
    name: z.string(),
    code: z.string(),
    ediClass: z.string().nullable(),
  }),
  warehouse: z.object({
    erpId: z.string(),
    externalId: z.string().nullable(),
    name: z.string().nullable(),
  }),
  deliveryMethod: z.object({
    mode: z.string(),
    label: z.string().nullable(),
    timeWindow: z.string().nullable(),
    price: AmountSchema,
    estimatedWindow: z.object({
      minDays: z.number().nullable(),
      maxDays: z.number().nullable(),
    }),
  }),
  tracking: z.object({
    number: z.string().nullable(),
    url: z.string().nullable(),
    status: z.string().nullable(),
  }),
  packaging: z.object({
    pallets: z.number().nullable(),
    packages: z.number().nullable(),
    weightKg: z.number().nullable(),
  }),
  dates: z.object({
    requestedAt: z.string().nullable(),
    preparedAt: z.string().nullable(),
    dispatchedAt: z.string().nullable(),
    customerWishedDate: z.string().nullable(),
    deliveryPromise: z.object({
      min: z.string().nullable(),
      max: z.string().nullable(),
    }),
  }),
  shippingAddress: AddressSchema,
  items: z.array(ShipmentItemSchema),
});

export const NormalizedOrderSchema = z.object({
  externalId: z.string(),
  marketplaceRef: z.string().nullable(),
  status: z.string(),
  orderDate: z.string(),
  shop: z.string(),
  salesperson: SalespersonSchema,
  customer: CustomerSchema,
  billingAddress: AddressSchema,
  financial: z.object({
    currency: z.string(),
    subtotal: AmountSchema,
    shipping: AmountSchema,
    ecotax: z.number(),
    discount: z.number(),
    tax: z.number(),
    total: AmountSchema,
    payment: z.object({
      terms: z.string().nullable(),
      method: z.string().nullable(),
      status: z.string(),
    }),
  }),
  notes: z.object({
    public: z.string().nullable(),
    private: z.string().nullable(),
    delivery: z.string().nullable(),
  }),
  shipments: z.array(ShipmentSchema),
  invoices: z.array(z.object({
    erpId: z.number(),
    ref: z.string(),
  })),
  quotes: z.array(z.object({
    erpId: z.number(),
    ref: z.string(),
  })),
  metadata: z.object({
    erpOrderId: z.number(),
    erpShipmentId: z.number().nullable(),
    erpQuoteId: z.number().nullable(),
    entity: z.number(),
    source: z.string(),
    version: z.string(),
    processedAt: z.string(),
  }),
});

export type NormalizedOrder = z.infer<typeof NormalizedOrderSchema>;
