/** Lo que viaja entre el servidor de la caja, el panel y la máquina. */

export type PosRole = "owner" | "manager" | "viewer";
export type Category = { id: string; name: string };
export type Product = { id: string; name: string; categoryId: string; price: number; stock: number | null };
export type Cashier = { id: string; name: string; manager: boolean };
export type PromoKind = "two_for_one" | "percent" | "price";
export type Promo = { id: string; name: string; kind: PromoKind; value: number; days: number[]; from: string; to: string; products: string[]; active: boolean };
export type Point = { id: string; name: string; eventId: string | null; event: string | null };
export type Device = { id: string; name: string; pointId: string; lastSeen: string; version: string | null; demo: boolean };

export type PosData = {
  email: string;
  role: PosRole;
  businesses: { id: string; name: string; current: boolean }[];
  canCreate: boolean;
  people: { email: string; role: PosRole; you: boolean }[];
  business: { id: string; name: string; initials: string; accent: string; checkVouchers: boolean };
  events: { id: string; name: string }[];
  categories: Category[];
  products: Product[];
  cashiers: Cashier[];
  promos: Promo[];
  points: Point[];
  devices: Device[];
  /** Boletas electrónicas. Null si nunca se conectaron, o si quien mira no es dueño. */
  receipts: { mode: "none" | "cash" | "all"; company: string | null; rut: string | null; missing: number; problem: string | null } | null;
  /** Se puede leer una lista con la cámara. */
  scanMenu: boolean;
};

/** Un producto leído de una foto. Con [id] ya está en la carta, a [was]. Sin [price], no se leyó y hay que escribirlo. */
export type ScannedItem = { id: string | null; name: string; category: string; price: number | null; was: number | null };

type Total = { name: string; count: number; total: number; tips: number };
export type PosSale = {
  id: string; number: number; point: string; cashier: string; subtotal: number; tip: number; soldAt: string; last4: string | null;
  pickedAt: string | null; voidedAt: string | null; voidedBy: string | null; refundedAt: string | null; lines: { name: string; quantity: number }[];
};
export type PosReport = {
  count: number; subtotal: number; tips: number;
  /** Lo que se cobró en efectivo, con propinas. */
  cash: number;
  hours: { hour: number; count: number; total: number }[];
  products: { name: string; quantity: number; total: number }[];
  points: Total[];
  cashiers: Total[];
  low: { name: string; stock: number }[];
  voided: { count: number; total: number };
  refunds: { id: string; number: number; point: string; total: number; payment: "CARD" | "CASH"; reference: string | null; last4: string | null; folio: number | null; soldAt: string; voidedAt: string; voidedBy: string }[];
  promos: { name: string; quantity: number; discount: number }[];
  picked: number;
  repeated: { number: number; point: string; firstAt: string; firstPlace: string; secondAt: string; secondPlace: string }[];
  last: PosSale[];
  day: string; days: number; today: string; hasDemo: boolean;
};
