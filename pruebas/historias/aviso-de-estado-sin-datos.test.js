// Correr con: npm run test:unit
//
// El aviso de un cambio de estado sin los datos del negocio: con plantillas,
// la API cambia el estado pero cancela el aviso si le falta algo que el
// mensaje lleva (con-plantilla.ts). La pantalla del caso lo pregunta antes,
// con la misma cuenta.

import { describe, expect, it } from "@jest/globals";
import { faltanParaElAvisoDeEstado, hayPlantillasPrendidas } from "../../src/lib/recordatorios.js";

const COMPLETO = { nombre: "Taller Sur", rubro: "taller", direccion: "Av. Pellegrini 1520", telefono: "5493414567890" };
const CON_PLANTILLAS = { versiones: [{ version: "taller", prendida: true }], turno: { versiones: [] } };
const SIN_PLANTILLAS = { versiones: [{ version: "taller", prendida: false }], volver: { versiones: [{ prendida: false }] } };

describe("lo que le falta al negocio para el aviso del estado", () => {
  it("el de listo para retirar pide la dirección y el teléfono", () => {
    const negocio = { ...COMPLETO, direccion: " ", telefono: null };
    expect(faltanParaElAvisoDeEstado({ negocio, estado: "revision_final", configuracion: CON_PLANTILLAS }))
      .toEqual(["direccion", "telefono"]);
  });

  it("los otros estados sólo piden el nombre", () => {
    const negocio = { ...COMPLETO, direccion: null, telefono: null };
    expect(faltanParaElAvisoDeEstado({ negocio, estado: "en_proceso", configuracion: CON_PLANTILLAS })).toEqual([]);
    expect(faltanParaElAvisoDeEstado({ negocio: { ...negocio, nombre: "" }, estado: "en_proceso", configuracion: CON_PLANTILLAS }))
      .toEqual(["nombre"]);
  });

  it("en salud no hay listo para retirar: no pide la dirección", () => {
    const negocio = { ...COMPLETO, rubro: "medicina", direccion: null, telefono: null };
    expect(faltanParaElAvisoDeEstado({ negocio, estado: "revision_final", configuracion: CON_PLANTILLAS })).toEqual([]);
  });

  it("sin plantillas prendidas sale en texto libre y no le falta nada", () => {
    const negocio = { ...COMPLETO, direccion: null };
    expect(faltanParaElAvisoDeEstado({ negocio, estado: "revision_final", configuracion: SIN_PLANTILLAS })).toEqual([]);
  });

  it("sin la configuración leída, se avisa igual", () => {
    const negocio = { ...COMPLETO, direccion: null };
    expect(faltanParaElAvisoDeEstado({ negocio, estado: "revision_final" })).toEqual(["direccion"]);
  });

  it("con todo cargado no falta nada", () => {
    expect(faltanParaElAvisoDeEstado({ negocio: COMPLETO, estado: "revision_final", configuracion: CON_PLANTILLAS })).toEqual([]);
  });

  it("hay plantillas si alguno de los recordatorios tiene la suya prendida", () => {
    expect(hayPlantillasPrendidas(CON_PLANTILLAS)).toBe(true);
    expect(hayPlantillasPrendidas({ versiones: [], presupuesto: { versiones: [{ prendida: true }] } })).toBe(true);
    expect(hayPlantillasPrendidas(SIN_PLANTILLAS)).toBe(false);
    expect(hayPlantillasPrendidas(null)).toBe(false);
  });
});
