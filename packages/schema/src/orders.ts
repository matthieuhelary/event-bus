import { z } from "zod";

const AddressSchema = z.object({
  firstName: z.string(),
  lastName: z.string(),
  company: z.string(),
  address1: z.string(),
  address2: z.string(),
  city: z.string(),
  state: z.string(),
  postalCode: z.string(),
  country: z.string(),
  phone: z.string(),
  email: z.string(),
});

const CustomerSchema = z.object({
  externalId: z.string(),
  email: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  phone: z.string(),
  mobile: z.string(),
  company: z.string(),
  vatNumber: z.string(),
  customerCode: z.string(),
  website: z.string(),
  siret: z.string(),
  ape: z.string(),
});

const OrderItemSchema = z.object({
  externalId: z.string(),
  name: z.string(),
  description: z.string(),
  quantity: z.number(),
  price: z.number(),
  totalPrice: z.number(),
  sku: z.string(),
  barcode: z.string(),
  category: z.string(),
  product: z.object({
    weight: z.number(),
    dimensions: z.object({
      length: z.number(),
      width: z.number(),
      height: z.number(),
    }),
    stock: z.number(),
    batch: z.string(),
    serialNumber: z.string(),
  }),
  shipment: z.object({
    method: z.string(),
    carrier: z.object({
      id: z.string(),
      name: z.string(),
      code: z.string(),
      trackingUrl: z.string(),
    }),
    warehouse: z.object({
      id: z.string(),
      code: z.string(),
      name: z.string(),
      address: z.string(),
    }),
    weight: z.number(),
    dimensions: z.object({
      length: z.number(),
      width: z.number(),
      height: z.number(),
    }),
    fragile: z.boolean(),
    status: z.string(),
  }),
  taxes: z.array(z.object({
    rate: z.number(),
    amount: z.number(),
    type: z.string(),
  })),
  customFields: z.record(z.unknown()),
});

const SalespersonSchema = z.object({
  externalId: z.string(),
  firstName:  z.string().nullable(),
  lastName:   z.string().nullable(),
  email:      z.string().nullable(),
});

export const NormalizedOrderSchema = z.object({
  externalId: z.string(),
  salesperson: SalespersonSchema,
  shop: z.object({
    id: z.string(),
    name: z.string(),
    warehouse: z.string(),
  }),
  customer: CustomerSchema,
  billingAddress: AddressSchema,
  shippingAddress: AddressSchema,
  items: z.array(OrderItemSchema),
  financial: z.object({
    subtotal: z.number(),
    taxAmount: z.number(),
    shippingCost: z.number(),
    discountAmount: z.number(),
    total: z.number(),
    currency: z.string(),
    paymentMethod: z.string(),
    paymentTerms: z.string(),
    paymentStatus: z.string(),
  }),
  dates: z.object({
    orderDate: z.string().nullable(),
    deliveryDate: z.string().nullable(),
    createdAt: z.string().nullable(),
    updatedAt: z.string().nullable(),
    validatedAt: z.string().nullable(),
  }),
  status: z.string(),
  tracking: z.object({
    number: z.string(),
    url: z.string(),
    status: z.string(),
  }),
  notes: z.object({
    public: z.string(),
    private: z.string(),
    delivery: z.string(),
  }),
  metadata: z.object({
    dolibarrOrderId: z.number(),
    entity: z.number(),
    source: z.string(),
    originalStatus: z.union([z.string(), z.number(), z.null()]),
    version: z.string(),
    processedAt: z.string(),
    totalItems: z.number(),
    expeditionId: z.unknown().optional(),
    expeditionRef: z.unknown().optional(),
  }),
});

export type NormalizedOrder = z.infer<typeof NormalizedOrderSchema>;
