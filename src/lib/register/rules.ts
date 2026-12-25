/** Las cuentas de la caja del navegador. Son las mismas de la app de la máquina: un pedido vale igual en las dos. */

export type RegisterPromo = { name: string; kind: string; value: number; days: number[]; from: number; to: number; products: string[] };
export type RegisterProduct = { id: string; name: string; categoryId: string; price: number; stock: number | null };
/** Lo que el servidor le entrega a un equipo para vender. */
export type Register = {
  business: { id: string; name: string; initials: string; accent: string };
  /** Las ventas son de práctica: no cuentan ni descuentan stock. */
  demo: boolean;
  point: string;
  event: string | null;
  categories: { id: string; name: string }[];
  products: RegisterProduct[];
  /** Minutos que se suman a la hora universal para tener la de Chile. */
  offset: number;
  promos: RegisterPromo[];
  cashiers: { name: string; manager: boolean }[];
};

export type Offer = { promo: string; listPrice: number; twoForOne: boolean };
export type Priced = { id: string; name: string; categoryId: string; price: number; offer: Offer | null };
/** El precio queda fijo desde que se agrega: el que vio el cliente es el que se cobra. */
export type CartLine = { product: Priced; quantity: number };
export type Payment = "CARD" | "CASH";
export type SaleLine = { productId: string; name: string; unitPrice: number; quantity: number; listPrice?: number; promo?: string };
export type Sale = {
  id: string; business: string; demo: boolean; number: number; cashier: string; createdAt: number;
  lines: SaleLine[]; tip: number; total: number; payment: Payment;
  /** Ya está en el servidor. */
  synced: boolean;
  /** Turno cerrado. */
  closed: boolean;
  voided: { by: string; at: number } | null;
};

const DAY = 1440;
const mod = (a: number, b: number) => ((a % b) + b) % b;

/** [local]: minutos desde 1970 en la hora del negocio. Si termina antes de empezar, sigue al otro día y cuenta como el día en que partió. */
export function isActive(promo: RegisterPromo, local: number): boolean {
  const minute = mod(Math.floor(local), DAY);
  const day = Math.floor(local / DAY);
  const starts = (d: number) => promo.days.includes(mod(d + 3, 7) + 1); // el 1 de enero de 1970 fue jueves
  return promo.from < promo.to
    ? starts(day) && minute >= promo.from && minute < promo.to
    : (starts(day) && minute >= promo.from) || (starts(day - 1) && minute < promo.to);
}

function apply(promo: RegisterPromo, { id, name, categoryId, price }: RegisterProduct): Priced | null {
  if (!promo.products.includes(id)) return null;
  const offer = { promo: promo.name, listPrice: price, twoForOne: promo.kind === "two_for_one" };
  if (offer.twoForOne) return { id, name, categoryId, price, offer };
  const next = promo.kind === "price" ? promo.value
    : promo.kind === "percent" ? Math.floor((price * (100 - promo.value) + 500) / 1000) * 10 // a la decena más cercana
    : price;
  return next < price ? { id, name, categoryId, price: next, offer } : null;
}

export const activePromos = (register: Register, now: number) => register.promos.filter((p) => isActive(p, now / 60_000 + register.offset));

/** El producto al precio de ahora. Con dos promociones a la vez gana la mejor para el cliente. */
export function priced(product: RegisterProduct, active: RegisterPromo[]): Priced {
  const perUnit = (p: Priced) => (p.offer?.twoForOne ? p.price / 2 : p.price);
  const offers = active.map((p) => apply(p, product)).filter((p) => p !== null).sort((a, b) => perUnit(a) - perUnit(b));
  const { id, name, categoryId, price } = product;
  return offers[0] ?? { id, name, categoryId, price, offer: null };
}

const two = (n: number) => String(n).padStart(2, "0");
export const describe = (active: RegisterPromo[]) =>
  [...new Set(active.map((p) => `${p.name} hasta las ${two(Math.floor(p.to / 60))}:${two(p.to % 60)}`))].join(", ");

/** Con 2x1, uno de cada dos. */
export const freeOf = (line: CartLine) => (line.product.offer?.twoForOne ? Math.floor(line.quantity / 2) : 0);
export const amountOf = (line: CartLine) => line.product.price * (line.quantity - freeOf(line));
export const subtotalOf = (cart: CartLine[]) => cart.reduce((n, l) => n + amountOf(l), 0);
export const countOf = (cart: CartLine[]) => cart.reduce((n, l) => n + l.quantity, 0);
export const quantityOf = (cart: CartLine[], id: string) => cart.find((l) => l.product.id === id)?.quantity ?? 0;
export const tipFor = (subtotal: number, percent: number) => Math.floor((subtotal * percent + 50) / 100);

export function addTo(cart: CartLine[], product: Priced): CartLine[] {
  return quantityOf(cart, product.id)
    ? cart.map((l) => (l.product.id === product.id ? { ...l, quantity: l.quantity + 1 } : l))
    : [...cart, { product, quantity: 1 }];
}
export const takeFrom = (cart: CartLine[], id: string) =>
  cart.map((l) => (l.product.id === id ? { ...l, quantity: l.quantity - 1 } : l)).filter((l) => l.quantity > 0);

/** Lo gratis va en su propia línea, a precio cero: así la suma siempre cuadra. */
export function toSaleLines(cart: CartLine[]): SaleLine[] {
  return cart.flatMap((line) => {
    const { product, quantity } = line;
    const free = freeOf(line);
    const offer = product.offer && (!product.offer.twoForOne || free > 0) ? { listPrice: product.offer.listPrice, promo: product.offer.promo } : {};
    const row = (unitPrice: number, n: number): SaleLine => ({ productId: product.id, name: product.name, unitPrice, quantity: n, ...offer });
    return free ? [row(product.price, quantity - free), row(0, free)] : [row(product.price, quantity)];
  });
}

/** Qué se entrega, sin importar cuánto costó cada uno. */
export function itemsOf(lines: SaleLine[]) {
  const items = new Map<string, { name: string; quantity: number }>();
  for (const l of lines) items.set(l.productId, { name: l.name, quantity: (items.get(l.productId)?.quantity ?? 0) + l.quantity });
  return [...items.values()];
}

/** Lo de práctica nunca se mezcla con lo real. */
export const isFrom = (register: Register, sale: Sale) => sale.business === register.business.id && sale.demo === register.demo;

/** Lo que queda de cada producto que se controla, descontando lo que el servidor todavía no sabe. */
export function stockLeft(register: Register, sales: Sale[]): Map<string, number> {
  const left = new Map(register.products.filter((p) => p.stock !== null).map((p) => [p.id, p.stock as number]));
  for (const sale of sales) {
    if (!isFrom(register, sale) || sale.voided || (register.demo ? sale.closed : sale.synced)) continue;
    for (const l of sale.lines) if (left.has(l.productId)) left.set(l.productId, left.get(l.productId)! - l.quantity);
  }
  return left;
}

/** Por qué no se puede cobrar el pedido, si otra caja vendió lo que quedaba. */
export function shortage(cart: CartLine[], left: Map<string, number>): string | null {
  const line = cart.find((l) => (left.get(l.product.id) ?? Infinity) < l.quantity);
  if (!line) return null;
  const n = Math.max(0, left.get(line.product.id)!);
  return n === 0 ? `Se agotó ${line.product.name}. Sácalo del pedido para cobrar.`
    : `Solo ${n === 1 ? "queda" : "quedan"} ${n} de ${line.product.name}. Ajusta el pedido para cobrar.`;
}

export function totalsOf(sales: Sale[]) {
  const sold = sales.filter((s) => !s.voided);
  const sum = (list: Sale[]) => list.reduce((n, s) => n + s.total, 0);
  return {
    count: sold.length, total: sum(sold), tips: sold.reduce((n, s) => n + s.tip, 0),
    card: sum(sold.filter((s) => s.payment === "CARD")), cash: sum(sold.filter((s) => s.payment === "CASH")),
    voided: sales.length - sold.length,
  };
}

/** Con cuánto suelen pagar: el siguiente múltiplo de cada billete. */
export function cashOptions(total: number): number[] {
  const options = [1_000, 5_000, 10_000, 20_000].map((bill) => Math.ceil(total / bill) * bill).filter((n) => n > total);
  return [...new Set(options)].sort((a, b) => a - b).slice(0, 3);
}
