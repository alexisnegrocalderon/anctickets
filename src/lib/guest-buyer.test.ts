import { describe, expect, it } from "vitest";
import {
  cleanPersonName,
  cleanRut,
  formatRut,
  isValidRut,
  normalizePassport,
  normalizePhone,
  rutCheckDigit,
  validateGuestBuyer,
} from "./guest-buyer";

describe("RUT", () => {
  it("calcula el dígito verificador (módulo 11)", () => {
    expect(rutCheckDigit("12345678")).toBe("5");
    expect(rutCheckDigit("11111111")).toBe("1");
    expect(rutCheckDigit("22222222")).toBe("2");
    expect(rutCheckDigit("76086428")).toBe("5");
    expect(rutCheckDigit("14000000")).toBe("0"); // resto 11 -> "0"
    expect(rutCheckDigit("10000013")).toBe("K"); // 10 -> "K"
  });

  it("valida RUT reales con y sin formato, y la K en mayúscula o minúscula", () => {
    expect(isValidRut("12.345.678-5")).toBe(true);
    expect(isValidRut("123456785")).toBe(true);
    expect(isValidRut("11.111.111-1")).toBe(true);
    expect(isValidRut("10.000.013-k")).toBe(true);
    expect(isValidRut("14.000.000-0")).toBe(true);
    expect(isValidRut("9.999.999-3")).toBe(true);
    expect(isValidRut("76.086.428-5")).toBe(true);
  });

  it("rechaza dígito equivocado, largo inválido y basura", () => {
    expect(isValidRut("12.345.678-9")).toBe(false);
    expect(isValidRut("12.345.678-K")).toBe(false);
    expect(isValidRut("1.234-5")).toBe(false);
    expect(isValidRut("123456789012")).toBe(false);
    expect(isValidRut("")).toBe(false);
    expect(isValidRut("abc")).toBe(false);
  });

  it("da formato con puntos y guion mientras se escribe", () => {
    expect(formatRut("1")).toBe("1");
    expect(formatRut("12")).toBe("1-2");
    expect(formatRut("123456785")).toBe("12.345.678-5");
    expect(formatRut("12345678k")).toBe("12.345.678-K");
    expect(formatRut("7775777")).toBe("777.577-7");
    expect(formatRut("12.345.678-5")).toBe("12.345.678-5");
  });

  it("limpia puntos, guion, espacios y letras sueltas; la K solo vale al final", () => {
    expect(cleanRut(" 12.345.678-5 ")).toBe("123456785");
    expect(cleanRut("1k2345678")).toBe("12345678");
    expect(formatRut("12345678-9999999")).toBe("12.345.678-9");
  });
});

describe("pasaporte y WhatsApp", () => {
  it("normaliza el pasaporte a mayúsculas sin espacios ni guiones", () => {
    expect(normalizePassport("ab-123 456")).toBe("AB123456");
    expect(normalizePassport("123")).toBeNull();
    expect(normalizePassport("AB1234$56")).toBeNull();
    expect(normalizePassport("A".repeat(21))).toBeNull();
  });

  it("acepta celulares chilenos de varias formas", () => {
    expect(normalizePhone("9 1234 5678")).toBe("+56912345678");
    expect(normalizePhone("+56 9 1234 5678")).toBe("+56912345678");
    expect(normalizePhone("56912345678")).toBe("+56912345678");
  });

  it("acepta otros países solo con código, y rechaza lo dudoso", () => {
    expect(normalizePhone("+54 9 11 2345 6789")).toBe("+5491123456789");
    expect(normalizePhone("0054 9 11 2345 6789")).toBe("+5491123456789");
    expect(normalizePhone("2345 6789")).toBeNull(); // sin país y no es celular chileno
    expect(normalizePhone("+123")).toBeNull();
    expect(normalizePhone("abc")).toBeNull();
    expect(normalizePhone("")).toBeNull();
  });
});

describe("nombres", () => {
  it("acepta tildes, ñ, guion y apóstrofe; rechaza números y símbolos", () => {
    expect(cleanPersonName("  María   José ")).toBe("María José");
    expect(cleanPersonName("Muñoz-O'Higgins")).toBe("Muñoz-O'Higgins");
    expect(cleanPersonName("J")).toBeNull();
    expect(cleanPersonName("Ana2")).toBeNull();
    expect(cleanPersonName("<script>")).toBeNull();
    expect(cleanPersonName("a".repeat(61))).toBeNull();
  });
});

describe("validateGuestBuyer", () => {
  const ok = {
    firstName: "Ana",
    lastName: "Pérez",
    documentType: "rut",
    document: "12345678-5",
    email: " ANA@Correo.CL ",
    phone: "",
  };

  it("devuelve todo normalizado", () => {
    const r = validateGuestBuyer(ok);
    expect(r).toEqual({
      ok: true,
      value: { firstName: "Ana", lastName: "Pérez", documentType: "rut", document: "12.345.678-5", email: "ana@correo.cl", phone: null },
    });
  });

  it("acepta pasaporte de extranjero y WhatsApp opcional", () => {
    const r = validateGuestBuyer({ ...ok, documentType: "passport", document: "ab 123456", phone: "+54 9 11 2345 6789" });
    expect(r).toMatchObject({ ok: true, value: { documentType: "passport", document: "AB123456", phone: "+5491123456789" } });
  });

  it("dice qué campo está mal, en el orden del formulario", () => {
    expect(validateGuestBuyer({ ...ok, firstName: "" })).toMatchObject({ ok: false, field: "firstName" });
    expect(validateGuestBuyer({ ...ok, lastName: "1" })).toMatchObject({ ok: false, field: "lastName" });
    expect(validateGuestBuyer({ ...ok, document: "12345678-9" })).toMatchObject({ ok: false, field: "document" });
    expect(validateGuestBuyer({ ...ok, email: "sin-arroba" })).toMatchObject({ ok: false, field: "email" });
    expect(validateGuestBuyer({ ...ok, phone: "123" })).toMatchObject({ ok: false, field: "phone" });
  });

  it("no revienta con basura", () => {
    expect(validateGuestBuyer(null)).toMatchObject({ ok: false });
    expect(validateGuestBuyer("hola")).toMatchObject({ ok: false });
    expect(validateGuestBuyer({ firstName: 5 })).toMatchObject({ ok: false });
  });

  it("rechaza correos con comillas, comas o saltos de línea (inyección de encabezados)", () => {
    for (const email of ['a"b@c.cl', "a,b@c.cl", "a@b.cl\nBcc: x@y.cl", "a@b.cl;c@d.cl", "<a@b.cl>"]) {
      expect(validateGuestBuyer({ ...ok, email })).toMatchObject({ ok: false, field: "email" });
    }
  });
});
