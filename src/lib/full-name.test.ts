import { describe, expect, it } from "vitest";
import { splitFullName, validateFullIdentity } from "./guest-buyer";

describe("nombre y apellido en una sola casilla", () => {
  it("separa el primer nombre del resto, sin perder nada al volver a unirlos", () => {
    expect(splitFullName("Ana Pérez")).toEqual({ firstName: "Ana", lastName: "Pérez" });
    const r = splitFullName("  María   José  Pérez Soto ")!;
    expect(r).toEqual({ firstName: "María", lastName: "José Pérez Soto" });
    expect(`${r.firstName} ${r.lastName}`).toBe("María José Pérez Soto");
  });

  it("exige al menos dos palabras: nombre y apellido", () => {
    expect(splitFullName("Ana")).toBeNull();
    expect(splitFullName("   ")).toBeNull();
    expect(splitFullName("")).toBeNull();
  });

  it("rechaza números y símbolos", () => {
    expect(splitFullName("Ana 123")).toBeNull();
    expect(splitFullName("<b>Ana</b> Pérez")).toBeNull();
  });

  it("acepta apellidos compuestos, tildes, ñ, guion y apóstrofe", () => {
    expect(splitFullName("Pedro Muñoz-O'Higgins")).not.toBeNull();
    expect(splitFullName("José de la Cruz Núñez")).toEqual({ firstName: "José", lastName: "de la Cruz Núñez" });
  });

  it("valida la identidad completa y dice qué casilla corregir", () => {
    expect(validateFullIdentity({ fullName: "Ana Pérez", documentType: "rut", document: "123456785" })).toEqual({
      ok: true,
      value: { firstName: "Ana", lastName: "Pérez", documentType: "rut", document: "12.345.678-5" },
    });
    expect(validateFullIdentity({ fullName: "Ana", documentType: "rut", document: "123456785" })).toMatchObject({ ok: false, field: "fullName" });
    expect(validateFullIdentity({ fullName: "Ana Pérez", documentType: "rut", document: "123456789" })).toMatchObject({ ok: false, field: "document" });
    expect(validateFullIdentity({ fullName: "Ana Pérez", documentType: "passport", document: "ab 123456" })).toMatchObject({ ok: true, value: { document: "AB123456" } });
  });

  it("un nombre demasiado largo no pasa los límites de la base (máximo 60 por parte)", () => {
    const long = `${"A".repeat(30)} ${"B".repeat(70)}`;
    expect(splitFullName(long)).toBeNull();
  });
});
