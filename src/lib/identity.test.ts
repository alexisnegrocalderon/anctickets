import { describe, expect, it } from "vitest";
import { attendeeKey, documentSearchKey, formatDocument, fullName } from "./identity";

describe("identidad de la entrada", () => {
  it("muestra el documento con su etiqueta", () => {
    expect(formatDocument("rut", "12.345.678-5")).toBe("RUT 12.345.678-5");
    expect(formatDocument("passport", "AB123456")).toBe("Pasaporte AB123456");
    expect(formatDocument("otro", "X")).toBe("otro X");
  });

  it("une nombre y apellido", () => {
    expect(fullName("Ana", "Pérez")).toBe("Ana Pérez");
    expect(fullName("Ana", "")).toBe("Ana");
  });

  it("la clave de la entrada incluye el tipo: el número reinicia en cada tipo", () => {
    expect(attendeeKey("o1", "tA", 1)).not.toBe(attendeeKey("o1", "tB", 1));
    expect(attendeeKey("o1", "tA", 1)).toBe("o1:tA:1");
  });

  it("al buscar un documento se ignoran puntos, guion, espacios y mayúsculas", () => {
    expect(documentSearchKey("12.345.678-5")).toBe("123456785");
    expect(documentSearchKey("10.000.013-k")).toBe("10000013K");
    expect(documentSearchKey("ab 123-456")).toBe("AB123456");
  });
});

import { ERROR_DOCUMENT_WARNING, MISSING_DOCUMENT_WARNING, identityDisplay, identityStateFromEntry } from "./identity";

describe("lo que muestra la puerta", () => {
  it("con documento: lo muestra y no avisa nada", () => {
    expect(identityDisplay("ok", "RUT 12.345.678-5")).toEqual({ document: "RUT 12.345.678-5", warning: null });
  });

  it("sin documento registrado: avisa en grande (y deja la decisión al staff)", () => {
    expect(identityDisplay("missing", null)).toEqual({ document: null, warning: MISSING_DOCUMENT_WARNING });
    expect(identityDisplay("ok", null)).toEqual({ document: null, warning: MISSING_DOCUMENT_WARNING });
  });

  it("si no se pudo consultar: avisa que no se pudo cargar (no se calla)", () => {
    expect(identityDisplay("error", null)).toEqual({ document: null, warning: ERROR_DOCUMENT_WARNING });
  });

  it("lista antigua sin el dato: no inventa avisos", () => {
    expect(identityDisplay("unknown", null)).toEqual({ document: null, warning: null });
  });

  it("interpreta la fila de la lista sin conexión", () => {
    expect(identityStateFromEntry("RUT 12.345.678-5")).toBe("ok");
    expect(identityStateFromEntry(null)).toBe("missing");
    expect(identityStateFromEntry(undefined)).toBe("unknown");
    expect(identityStateFromEntry("")).toBe("unknown");
  });
});
