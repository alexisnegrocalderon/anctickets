import { describe, expect, it } from "vitest";
import { payButtonLabel, type PayButtonState } from "./pay-button";

const base: PayButtonState = { loading: false, isFree: false, anyOnSale: true, totalQty: 2, canProceed: true, totalAmount: 22224 };

describe("texto del botón de pago", () => {
  it("dice 'Ir a pagar' con el monto y NO nombra a Mercado Pago", () => {
    const label = payButtonLabel(base);
    expect(label).toBe("Ir a pagar · $22.224");
    expect(label).not.toMatch(/mercado/i);
  });

  it("el monto sale con puntos de miles chilenos", () => {
    expect(payButtonLabel({ ...base, totalAmount: 1234567 })).toBe("Ir a pagar · $1.234.567");
  });

  it("si es gratis: 'Reservar gratis'", () => {
    expect(payButtonLabel({ ...base, isFree: true, totalAmount: 0 })).toBe("Reservar gratis");
  });

  it("sin entradas elegidas: 'Elige tus entradas'", () => {
    expect(payButtonLabel({ ...base, totalQty: 0, totalAmount: 0 })).toBe("Elige tus entradas");
  });

  it("sin sesión y sin compra directa: pide iniciar sesión (como siempre)", () => {
    expect(payButtonLabel({ ...base, canProceed: false })).toBe("Inicia sesión para comprar");
    expect(payButtonLabel({ ...base, canProceed: false, isFree: true })).toBe("Inicia sesión para reservar gratis");
  });

  it("mientras abre el pago, no repite el monto ni nombra a Mercado Pago", () => {
    expect(payButtonLabel({ ...base, loading: true })).toBe("Abriendo el pago…");
    expect(payButtonLabel({ ...base, loading: true, isFree: true })).toBe("Reservando tus entradas…");
  });

  it("venta cerrada gana sobre todo lo demás", () => {
    expect(payButtonLabel({ ...base, anyOnSale: false })).toBe("Venta no disponible");
  });
});
