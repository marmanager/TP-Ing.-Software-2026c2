// Los pasajes de un estado a otro: qué ofrece el desplegable del caso. El
// texto que queda en el historial lo escribe la API.
//
// Correr con: npm test

import { test } from "@jest/globals";
import assert from "node:assert/strict";
import {
  estadosAElegir,
  ORDEN_ESTADOS,
} from "../src/lib/estados.js";

// Entregar no es un pasaje más.
//
// Cerrar un caso abre el formulario de cobro: escribe "cobrado" y
// "cobrado_en", y es el único momento en que alguien tiene el número
// delante. Si "Completado" fuera una opción del desplegable, habría dos
// formas de cerrar un caso y una de las dos se saltearía la plata.
//
// Por eso el desplegable mueve el caso entre los estados abiertos y nada
// más. Entregar tiene su botón, y reabrir el suyo.
test("el desplegable no ofrece entregar: eso va por el botón que cobra", () => {
  for (const actual of ORDEN_ESTADOS) {
    assert.ok(
      !estadosAElegir(actual).includes("completado"),
      `desde "${actual}" el desplegable ofrece cerrar sin pasar por el cobro`
    );
  }
});

test("desde un caso abierto se puede ir a los otros tres estados abiertos", () => {
  for (const actual of ORDEN_ESTADOS.filter((e) => e !== "completado")) {
    const otros = estadosAElegir(actual);

    assert.equal(otros.length, 3, `desde "${actual}" no son tres opciones`);
    assert.ok(!otros.includes(actual), `"${actual}" se ofrece a sí mismo`);
    assert.equal(new Set(otros).size, otros.length, "hay repetidos");

    // El orden del recorrido se respeta: se lee igual que la sección 02.
    assert.deepEqual(
      otros,
      ORDEN_ESTADOS.filter((e) => e !== actual && e !== "completado")
    );
  }
});
