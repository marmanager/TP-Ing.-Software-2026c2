// arrastrar() (P9): mientras dura, el cursor y la selección son del
// arrastre; al soltar se deja todo como estaba y ya no escucha más.

import { expect, test } from "@jest/globals";
import { arrastrar } from "@/lib/arrastrar";

test("al soltar limpia el body, deja de escuchar y avisa una sola vez", () => {
  const oyentes = {};
  globalThis.window = {
    addEventListener: (tipo, fn) => { oyentes[tipo] = fn; },
    removeEventListener: (tipo, fn) => { if (oyentes[tipo] === fn) delete oyentes[tipo]; },
  };
  globalThis.document = { body: { style: {} } };
  const movidas = [];
  let soltadas = 0;

  arrastrar("col-resize", (e) => movidas.push(e.x), () => soltadas++);
  expect(document.body.style).toEqual({ cursor: "col-resize", userSelect: "none" });

  oyentes.pointermove({ x: 10 });
  oyentes.pointerup();

  expect(movidas).toEqual([10]);
  expect(soltadas).toBe(1);
  expect(document.body.style).toEqual({ cursor: "", userSelect: "" });
  expect(oyentes).toEqual({});
});
