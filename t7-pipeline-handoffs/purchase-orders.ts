// Twelve purchase-order emails with messy numbers and dates, and the order each one means.
export interface Order {
  customer: string
  country: string
  sku: string
  quantity: number
  unit_price: number
  currency: string
  delivery_date: string
}

export interface PurchaseOrder {
  id: string
  email: string
  order: Order
}

export const CASES: PurchaseOrder[] = [
  {
    id: 'po1',
    order: {
      customer: 'Lisbon Bikes Lda',
      country: 'PT',
      sku: 'HX-220',
      quantity: 40,
      unit_price: 12.5,
      currency: 'EUR',
      delivery_date: '2027-04-09',
    },
    email:
      'Hi, Lisbon Bikes Lda (Portugal) here. We need forty units of HX-220 at €12,50 each, delivered by 9 April 2027. Thanks!',
  },
  {
    id: 'po2',
    order: {
      customer: 'Rhein Tools GmbH',
      country: 'DE',
      sku: 'DR-7',
      quantity: 250,
      unit_price: 3.2,
      currency: 'EUR',
      delivery_date: '2027-05-02',
    },
    email:
      'Bestellung / order: 250 pcs DR-7, unit price EUR 3.20. Delivery 02.05.2027 (day.month.year). Company: Rhein Tools GmbH, Germany.',
  },
  {
    id: 'po3',
    order: {
      customer: 'Atelier Monet SARL',
      country: 'FR',
      sku: 'PN-15',
      quantity: 12,
      unit_price: 89,
      currency: 'EUR',
      delivery_date: '2027-03-30',
    },
    email:
      'Bonjour, Atelier Monet SARL in Lyon, France would like a dozen PN-15 at 89 euros apiece. We need them on March 30th, 2027.',
  },
  {
    id: 'po4',
    order: {
      customer: 'Austin Print Co',
      country: 'US',
      sku: 'INK-BLK',
      quantity: 600,
      unit_price: 0.75,
      currency: 'USD',
      delivery_date: '2027-06-15',
    },
    email:
      'Austin Print Co (Texas, USA). PO for 600 INK-BLK cartridges, $0.75/unit. Ship to arrive June 15, 2027.',
  },
  {
    id: 'po5',
    order: {
      customer: 'Mercado Sol SA',
      country: 'ES',
      sku: 'BX-9',
      quantity: 75,
      unit_price: 14,
      currency: 'EUR',
      delivery_date: '2027-04-21',
    },
    email:
      'Mercado Sol SA from Valencia, Spain. Seventy-five boxes of BX-9 please; price agreed at 14 EUR per box. Delivery date: 2027-04-21.',
  },
  {
    id: 'po6',
    order: {
      customer: 'Casa Verde Ltda',
      country: 'BR',
      sku: 'GT-3',
      quantity: 30,
      unit_price: 210,
      currency: 'BRL',
      delivery_date: '2027-05-18',
    },
    email:
      'Olá! Casa Verde Ltda, São Paulo, Brazil. Order: 30x GT-3 at R$ 210,00 each. Deliver by 18/05/2027 (dd/mm/yyyy).',
  },
  {
    id: 'po7',
    order: {
      customer: 'Nordhafen AG',
      country: 'DE',
      sku: 'CL-40',
      quantity: 1200,
      unit_price: 0.18,
      currency: 'EUR',
      delivery_date: '2027-07-01',
    },
    email:
      'Nordhafen AG, Hamburg (DE). 1.200 Stück CL-40 (that is one thousand two hundred) at 0,18 € each. Delivery 1 July 2027.',
  },
  {
    id: 'po8',
    order: {
      customer: 'Porto Cafe Lda',
      country: 'PT',
      sku: 'CUP-S',
      quantity: 500,
      unit_price: 0.4,
      currency: 'EUR',
      delivery_date: '2027-03-12',
    },
    email:
      'Porto Cafe Lda (Portugal): 5 cases of CUP-S, 100 cups per case, 40 cents per cup. Needed 12 March 2027.',
  },
  {
    id: 'po9',
    order: {
      customer: 'Bay Labs Inc',
      country: 'US',
      sku: 'SEN-2',
      quantity: 8,
      unit_price: 1450,
      currency: 'USD',
      delivery_date: '2027-08-03',
    },
    email:
      'Bay Labs Inc, California. We confirm 8 SEN-2 sensors at USD 1,450.00 each, delivery 08/03/2027 (US format, month first).',
  },
  {
    id: 'po10',
    order: {
      customer: 'Le Petit Four SAS',
      country: 'FR',
      sku: 'OV-1',
      quantity: 2,
      unit_price: 3900,
      currency: 'EUR',
      delivery_date: '2027-09-14',
    },
    email:
      'Le Petit Four SAS (Paris). Two OV-1 ovens, 3 900 € each (French spacing), delivery Tuesday 14 September 2027.',
  },
  {
    id: 'po11',
    order: {
      customer: 'Andes Trading SL',
      country: 'ES',
      sku: 'RP-55',
      quantity: 64,
      unit_price: 22.75,
      currency: 'EUR',
      delivery_date: '2027-10-05',
    },
    email:
      'Andes Trading SL, Madrid. Please send 4 pallets of RP-55, 16 units per pallet, 22,75 euros per unit, for 5 Oct 2027.',
  },
  {
    id: 'po12',
    order: {
      customer: 'Rio Moveis Ltda',
      country: 'BR',
      sku: 'CH-8',
      quantity: 45,
      unit_price: 380,
      currency: 'BRL',
      delivery_date: '2027-11-22',
    },
    email:
      'Rio Moveis Ltda (Rio de Janeiro, Brasil). 45 cadeiras CH-8 a R$ 380 cada. Entrega 22 de novembro de 2027.',
  },
]
