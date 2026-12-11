import { describe, expect, it } from "vitest";
import {
  calcularPagoMes,
  domingoDePascua,
  esDiaHabil,
  esMesISO,
  fechaEntregaPago,
  festivosColombia,
  mesesParaElegir,
  moverMes,
  nombreMes,
  sumarDiasHabiles,
} from "@/lib/pagosMes";

describe("calcularPagoMes", () => {
  it("descuenta 120.000 del banco y luego el 30 % de lo que queda", () => {
    expect(calcularPagoMes(1_000_000)).toEqual({
      montoRecibido: 1_000_000,
      descuentoBanco: 120_000,
      baseCooperativa: 880_000,
      descuentoCooperativa: 264_000,
      valorAsociado: 616_000,
    });
  });

  it("redondea al peso y la cooperativa se queda la diferencia", () => {
    const c = calcularPagoMes(120_005); // base 5 → 3,5 → 4
    expect(c.valorAsociado).toBe(4);
    expect(c.descuentoCooperativa).toBe(1);
    expect(c.valorAsociado + c.descuentoCooperativa + c.descuentoBanco).toBe(120_005);
  });

  it("nunca da negativo", () => {
    expect(calcularPagoMes(100_000).valorAsociado).toBe(0);
  });
});

describe("festivos de Colombia", () => {
  it("calcula la Pascua", () => {
    expect(domingoDePascua(2026)).toBe("2026-04-05");
    expect(domingoDePascua(2027)).toBe("2027-03-28");
    expect(domingoDePascua(2025)).toBe("2025-04-20");
  });

  it("tiene los 18 festivos de 2026 (calendario oficial)", () => {
    expect([...festivosColombia(2026)].sort()).toEqual([
      "2026-01-01", "2026-01-12", "2026-03-23", "2026-04-02", "2026-04-03",
      "2026-05-01", "2026-05-18", "2026-06-08", "2026-06-15", "2026-06-29",
      "2026-07-20", "2026-08-07", "2026-08-17", "2026-10-12", "2026-11-02",
      "2026-11-16", "2026-12-08", "2026-12-25",
    ]);
  });

  it("tiene los festivos de 2027 trasladados al lunes", () => {
    const f = festivosColombia(2027);
    expect(f.size).toBe(18);
    for (const d of ["2027-01-11", "2027-03-22", "2027-03-25", "2027-03-26", "2027-05-10", "2027-05-31", "2027-06-07", "2027-07-05", "2027-08-16", "2027-10-18", "2027-11-01", "2027-11-15"]) {
      expect(f.has(d)).toBe(true);
    }
  });

  it("fines de semana y festivos no son hábiles", () => {
    expect(esDiaHabil("2026-12-12")).toBe(false); // sábado
    expect(esDiaHabil("2026-12-13")).toBe(false); // domingo
    expect(esDiaHabil("2026-12-08")).toBe(false); // Inmaculada Concepción
    expect(esDiaHabil("2026-12-11")).toBe(true); // viernes
  });
});

describe("fecha de entrega (3 días hábiles)", () => {
  it("viernes 11-dic-2026 → miércoles 16", () => {
    expect(fechaEntregaPago("2026-12-11")).toBe("2026-12-16");
  });

  it("salta festivos: lunes 7-dic-2026 → viernes 11 (el 8 es festivo)", () => {
    expect(fechaEntregaPago("2026-12-07")).toBe("2026-12-11");
  });

  it("salta Navidad y Año Nuevo", () => {
    // Mié 23-dic → jue 24 (1), lun 28 (2), mar 29 (3).
    expect(fechaEntregaPago("2026-12-23")).toBe("2026-12-29");
    // Mié 30-dic → jue 31 (1), lun 4-ene (2), mar 5-ene (3). 1-ene es festivo.
    expect(fechaEntregaPago("2026-12-30")).toBe("2027-01-05");
  });

  it("salta Semana Santa", () => {
    // Mar 31-mar-2026 → mié 1-abr (1), [jue 2 y vie 3 festivos], lun 6 (2), mar 7 (3).
    expect(fechaEntregaPago("2026-03-31")).toBe("2026-04-07");
  });

  it("un aviso en sábado cuenta desde el lunes", () => {
    expect(sumarDiasHabiles("2026-12-12", 3)).toBe("2026-12-16");
  });
});

describe("meses", () => {
  it("valida y nombra meses", () => {
    expect(esMesISO("2026-12")).toBe(true);
    expect(esMesISO("2026-13")).toBe(false);
    expect(esMesISO("2026-12-01")).toBe(false);
    expect(nombreMes("2026-12")).toBe("Diciembre de 2026");
    expect(nombreMes("2027-01-01")).toBe("Enero de 2027");
    expect(moverMes("2026-01", -1)).toBe("2025-12");
    expect(moverMes("2026-12", 1)).toBe("2027-01");
  });

  it("ofrece del mes siguiente a 11 meses atrás (13 en total)", () => {
    const m = mesesParaElegir("2026-12-11");
    expect(m).toHaveLength(13);
    expect(m[0].valor).toBe("2027-01");
    expect(m[1].valor).toBe("2026-12");
    expect(m[12].valor).toBe("2026-01");
  });
});
