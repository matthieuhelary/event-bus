# Normalized Order Schema Design

**Status:** Approved  
**Reference example:** `docs/examples-endpoint/normalized-order.jsonc`

## Goal

Define the canonical internal format for a normalized order in the event-bus platform. This format is the payload posted to Stakini (and future destinations), produced by the Dolibarr adapter pipeline.

## Key Design Decisions

### 1. Shipment-centric structure
Each shipment is self-contained: it carries its own address, items, carrier, delivery method, colisage, and dates. Orders can have multiple shipments (one per Dolibarr expedition).

Items live **inside shipments**, not duplicated at the order level. This matches the Stakini read format and reflects the real logistics model.

### 2. Financial precision (Option B — nested price objects)
All monetary values use `{ exclVat, inclVat }` objects, inspired by ManoMano. VAT rate is explicit on each item's `unitPrice`. This makes downstream VAT handling unambiguous.

### 3. Delivery method elevated from service line
Dolibarr encodes delivery as a `product_type=1` order line. The normalizer extracts it into a first-class `deliveryMethod` block with a `mode` enum:

| Mode | Label |
|------|-------|
| `CURBSIDE` | Au pied du camion / bâtiment |
| `HOME_DELIVERY` | Livraison à domicile |
| `THRESHOLD` | Livraison au seuil |
| `ROOM_OF_CHOICE` | Livraison pièce de choix (montée) |
| `RELAY_POINT` | Point relais |
| `POST_ORDER_SCHEDULED` | Livraison sur RDV post-commande |

### 4. Dolibarr line filtering
From raw Dolibarr lines, only physical items are passed through:

| Line type | Condition | Treatment |
|-----------|-----------|-----------|
| Physical product | `product_type=0` AND `fk_product≠0` | → `shipment.items[]` |
| Delivery service | `product_type=1` | → `shipment.deliveryMethod` |
| Eco-recycling fee | `fk_product=0`, desc="valdelia" | → folded into `financial.ecotax` |
| Discount line | `fk_product=null`, desc="Remise" | → folded into `financial.discount` |

### 5. Invoice data kept separate
The Dolibarr invoice (`/factures/{id}`) contains payment date, due date, bank account, credit notes. These belong in a future `NormalizedInvoice` schema, not embedded here.

The normalized order holds only cross-reference IDs:
- `metadata.dolibarrInvoiceId` — for lookup when needed
- `financial.payment.status/terms/method` — summary from the order itself

### 6. Billing address fallback
Dolibarr's order endpoint returns `thirdparty: null`. Until a separate `GET /thirdparties/{socid}` call is made, the billing address falls back to `expedition.adresse` (shipping contact).

Production improvement: enrich with thirdparty data to get VAT number, customer code, and correct billing address.

### 7. Colisage block (freight-specific)
`palettes`, `colis`, `weightKg` from `expedition.colisage` — not present in Stakini or ManoMano but essential for pallet-delivery B2B freight context.

## Data Sources per Field

| Block | Source |
|-------|--------|
| Order identity, financial, notes | `GET /orders/{id}` |
| Shipping address, carrier, tracking, colisage, dates | `GET /trackingcolis/process_expe/{id}` |
| Billing address, customer VAT/code | `GET /thirdparties/{socid}` *(not yet implemented)* |
| Invoice cross-reference | `linkedObjectsIds.facture` in order response |
