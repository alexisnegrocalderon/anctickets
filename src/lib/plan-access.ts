import { isAdminUser } from "@/lib/admin-core";

/**
 * Quién puede usar lo de los planes pagados. Todos parten en Gratis: por ahora solo entra el equipo de TIDO
 * (ADMIN_EMAILS). Cuando los planes se puedan contratar, aquí se suma quien tenga uno al día.
 * A quien un dueño con plan invita a su caja no le hace falta plan propio (ver findAccess en lib/pos/panel.ts).
 */
export const hasPaidPlan = (user: Parameters<typeof isAdminUser>[0]): boolean => isAdminUser(user);

export const LOCKED_IDS = ["caja", "maquinas", "guardarropia", "cocina"] as const;
export type LockedId = (typeof LOCKED_IDS)[number];
export const isLockedId = (value: string): value is LockedId => (LOCKED_IDS as readonly string[]).includes(value);

/** Lo que se ve con candado. `interest` es la clave de "Avísame" (tabla feature_interest). */
export const LOCKED: Record<LockedId, { label: string; plan: "caja" | "full"; interest: "caja" | "smart"; title: string; text: string; points: string[] }> = {
  caja: {
    label: "Caja", plan: "caja", interest: "caja",
    title: "Vende la barra desde tu celular",
    text: "Tu carta, tu stock y tus ventas en el mismo panel de las entradas.",
    points: ["Productos, precios y happy hour", "El mismo stock en todas las cajas", "Turnos con PIN y cierre de caja"],
  },
  maquinas: {
    label: "Máquinas", plan: "full", interest: "smart",
    title: "Conecta tus máquinas de pago",
    text: "El monto llega solo a la máquina. Al aprobarse el pago, sale el voucher para la barra.",
    points: ["Sin digitar montos", "Voucher impreso para retirar", "Equipos sin límite"],
  },
  guardarropia: {
    label: "Guardarropía", plan: "full", interest: "smart",
    title: "Guardarropía sin papelitos perdidos",
    text: "Cada prenda con su ticket, y sabes al instante qué falta por entregar.",
    points: ["Ticket para cada prenda", "Entregas al día", "Lo vendido, junto a tu evento"],
  },
  cocina: {
    label: "Cocina", plan: "full", interest: "smart",
    title: "Los pedidos llegan solos a la cocina",
    text: "Lo que se vende en caja aparece en la pantalla de cocina, en orden.",
    points: ["Pedidos en orden de llegada", "Aviso cuando está listo", "Tiempos de espera a la vista"],
  },
};
