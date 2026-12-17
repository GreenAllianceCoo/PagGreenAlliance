import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { ETIQUETA_ALERTA, TIPOS_ALERTA_ASOCIADO } from "@/lib/alertasAsociado";
import { textoAvisoCambioCuenta } from "@/lib/correo/cuentaBancaria";
import { resumenCuentaNomina, textoCuentaNomina } from "@/lib/cuentaNomina";
import { esquemaCambioCuenta } from "@/lib/validaciones/perfil";

const base = { nomina_entidad: "", nomina_entidad_otra: "", nomina_tipo: "", nomina_numero: "" };

describe("esquemaCambioCuenta (cambiar cuenta bancaria en /cuenta/perfil)", () => {
  it("acepta un banco con tipo y número, y limpia puntos y guiones", () => {
    const r = esquemaCambioCuenta.safeParse({ ...base, nomina_entidad: "Davivienda", nomina_tipo: "ahorros", nomina_numero: "0550-1234.5678" });
    expect(r.success && r.data).toEqual({ entidad: "Davivienda", tipo: "ahorros", numero: "055012345678" });
  });

  it("una billetera es depósito electrónico y el número es el celular", () => {
    const r = esquemaCambioCuenta.safeParse({ ...base, nomina_entidad: "Nequi", nomina_numero: "300 123 4567" });
    expect(r.success && r.data).toEqual({ entidad: "Nequi", tipo: "deposito_electronico", numero: "3001234567" });
  });

  it("«Otra» guarda el nombre escrito", () => {
    const r = esquemaCambioCuenta.safeParse({
      ...base,
      nomina_entidad: "otra",
      nomina_entidad_otra: "  Cooperativa   Ejemplo ",
      nomina_tipo: "corriente",
      nomina_numero: "1234567",
    });
    expect(r.success && r.data.entidad).toBe("Cooperativa Ejemplo");
  });

  it("pide entidad, tipo y número válidos", () => {
    expect(esquemaCambioCuenta.safeParse(base).success).toBe(false);
    expect(esquemaCambioCuenta.safeParse({ ...base, nomina_entidad: "Bancolombia", nomina_numero: "1234567" }).success).toBe(false);
    expect(esquemaCambioCuenta.safeParse({ ...base, nomina_entidad: "Bancolombia", nomina_tipo: "ahorros", nomina_numero: "12" }).success).toBe(false);
    expect(esquemaCambioCuenta.safeParse({ ...base, nomina_entidad: "Banco Inventado", nomina_tipo: "ahorros", nomina_numero: "1234567" }).success).toBe(false);
    expect(esquemaCambioCuenta.safeParse({ ...base, nomina_entidad: "Daviplata", nomina_numero: "1234567890" }).success).toBe(false);
  });
});

describe("resumen de la cuenta (sin el número completo)", () => {
  it("muestra solo los últimos 4 dígitos", () => {
    const r = resumenCuentaNomina({ nomina_entidad: "Bancolombia", nomina_tipo: "ahorros", nomina_numero: "1234567890" });
    expect(r && textoCuentaNomina(r)).toBe("Bancolombia · Ahorros · terminada en 7890");
    expect(r && textoCuentaNomina(r)).not.toContain("123456");
  });

  it("sin cuenta registrada: null", () => {
    expect(resumenCuentaNomina({ nomina_entidad: null, nomina_tipo: null, nomina_numero: null })).toBeNull();
  });
});

describe("tipo de alerta", () => {
  it("«cambio_cuenta» tiene su etiqueta para la bandeja del admin", () => {
    expect(TIPOS_ALERTA_ASOCIADO).toContain("cambio_cuenta");
    expect(ETIQUETA_ALERTA.cambio_cuenta).toBe("Cambió su cuenta bancaria");
  });
});

describe("aviso al asociado cuando cambia su cuenta (auditoría 2026-12-17)", () => {
  it("no lleva ningún dato de la cuenta y dice qué hacer si no fue él", () => {
    const { asunto, texto } = textoAvisoCambioCuenta("Daniela Ríos");
    expect(asunto).toContain("cuenta bancaria");
    expect(texto).toContain("Hola, Daniela Ríos.");
    expect(texto).toContain("Si no fuiste tú");
    expect(texto).not.toContain("terminada en");
  });

  it("limpia saltos de línea del nombre", () => {
    expect(textoAvisoCambioCuenta("Ana\r\nBcc: x").texto.split("\n")[0]).toBe("Hola, Ana Bcc: x.");
  });
});
