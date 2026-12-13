import { $, browser, expect } from "@wdio/globals";
import { entrar, noVerTexto, reemplazarTexto, ruta, tid, verTexto } from "./ayudas.js";
import { fechaSugerida } from "../../../src/lib/recordatorios.js";
import { diaDeArgentina, diaEnPalabras } from "../../../src/lib/fechas.js";

// R-1b · Anotar cuándo le toca volver (módulo Recordatorios).
//
// Necesita la API con R-1a (volver_en, migración 048). "taller-completo" es
// un taller: el intervalo típico es de seis meses. El caso 239 es de
// Marcela Suárez (c1), que no tiene ninguna fecha anotada al empezar.

const HOY = diaDeArgentina();

// El <input type="date"> se escribe distinto según el idioma del navegador
// (dd/mm/aaaa, mm/dd/aaaa). Se le pone el valor como lo deja el
// calendario, "2027-05-20", y se avisa a React como si se hubiera elegido.
async function ponerFecha(selector, dia) {
  await browser.execute((sel, valor) => {
    const input = document.querySelector(sel);
    const poner = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    poner.call(input, valor);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }, selector, dia);
}

// En "taller-completo" los avisos arrancan apagados. Prender el de volver
// desde su pantalla, como lo haría el dueño, y volver al caso.
async function prenderElAviso(tipo, nombre) {
  await browser.url(`/negocio/recordatorios/${tipo}`);
  await tid(`recordatorio-${tipo}-interruptor`).click();
  await tid("recordatorio-guardar").click();
  await verTexto(`«${nombre}» quedó prendido`);
  await browser.url(ruta("/casos/{k239}"));
  await expect($("h1")).toHaveText(expect.stringContaining("Caso 239"));
}

// La entrega ya no cobra: el caso de prueba debe lo aprobado, así que se
// entrega por "Me lo paga después". Con el aviso de volver prendido, la
// fecha es un renglón marcado; "Cambiar la fecha" abre el campo.
async function abrirEntrega() {
  await tid("caso-entregar-debe").click();
  await expect(tid("aviso-volver-marcar")).toBeDisplayed();
}

async function abrirLaFecha() {
  await abrirEntrega();
  await tid("aviso-volver-cambiar").click();
  await expect($("#volver-en")).toBeDisplayed();
}

async function irALaFicha() {
  await browser.url(ruta("/clientes/{c1}"));
  await expect($("h1")).toHaveText(expect.stringContaining("Marcela"));
}

describe("Historia: anotar cuándo le toca volver", () => {
  beforeEach(async () => {
    await entrar("/casos/{k239}");
    await expect($("h1")).toHaveText(expect.stringContaining("Caso 239"));
  });

  it("con los avisos apagados, la entrega no pide fecha ni mensaje", async () => {
    await tid("caso-entregar-debe").click();
    await verTexto("Los avisos después de entregar están apagados.");
    await expect($("#volver-en")).not.toExist();
    await expect(tid("aviso-volver-marcar")).not.toExist();
    await tid("caso-entrega-confirmar").click();
    await verTexto("El caso está cerrado");
    await irALaFicha();
    await noVerTexto("Le toca volver");
  });

  describe("con el aviso de volver prendido", () => {
    beforeEach(async () => {
      await prenderElAviso("volver", "Cuando le toca volver");
    });

    it("AC1 y AC2: al entregar, el aviso viene marcado con el intervalo del rubro", async () => {
      await abrirEntrega();
      await expect(tid("aviso-volver-marcar")).toBeSelected();
      await verTexto(`El ${diaEnPalabras(fechaSugerida({ rubro: "taller", hoy: HOY }))}`);
      await tid("aviso-volver-cambiar").click();
      await expect($("#volver-en")).toHaveValue(fechaSugerida({ rubro: "taller", hoy: HOY }));
    });

    it("nada se guarda hasta confirmar la entrega", async () => {
      await abrirLaFecha();
      await ponerFecha("#volver-en", "2030-05-20");
      await expect($("#volver-en")).toHaveValue("2030-05-20");
      await noVerTexto("El caso está cerrado");
    });

    it("AC5: con una fecha que ya pasó, el campo se marca y no se entrega", async () => {
      await abrirLaFecha();
      await ponerFecha("#volver-en", "2020-01-01");
      await verTexto("Esa fecha ya pasó.");
      await tid("caso-entrega-confirmar").click();
      await expect($("#volver-en")).toBeFocused();
      await noVerTexto("El caso está cerrado");
    });

    it("AC3 y AC9: sin el aviso el caso se entrega igual, y la ficha no muestra una sección vacía", async () => {
      await abrirEntrega();
      await tid("aviso-volver-marcar").click();
      await expect(tid("aviso-volver-marcar")).not.toBeSelected();
      await tid("caso-entrega-confirmar").click();

      await verTexto("El caso está cerrado");
      await verTexto("No anotaste cuándo le toca volver.");
      await irALaFicha();
      await noVerTexto("Le toca volver");
    });

    it("AC6, AC7 y AC8: se entrega con fecha, sigue al recargar, se ve en la ficha y se corrige", async () => {
      await abrirLaFecha();
      await ponerFecha("#volver-en", "2030-05-20");
      await tid("caso-entrega-confirmar").click();
      await verTexto("El caso está cerrado");

      await browser.refresh();
      await verTexto(`Le toca volver el ${diaEnPalabras("2030-05-20")}`);

      // Corregirla desde el caso ya entregado.
      await tid("caso-volver-fecha").click();
      await ponerFecha("#volver-en-cerrado", "2030-06-03");
      await tid("caso-volver-fecha-guardar").click();
      await verTexto(`Le toca volver el ${diaEnPalabras("2030-06-03")}`);

      await irALaFicha();
      await verTexto("Le toca volver");
      await verTexto(`El ${diaEnPalabras("2030-06-03")}`);
    });
  });

  it("con el mensaje de después prendido, se ofrece con sus días", async () => {
    await prenderElAviso("cierre", "Después de entregar");
    await tid("caso-entregar-debe").click();
    await expect(tid("aviso-seguimiento-marcar")).not.toBeSelected();
    await expect(tid("aviso-volver-marcar")).not.toExist();
    await tid("aviso-seguimiento-marcar").click();
    await expect(tid("aviso-seguimiento-cambiar")).toBeDisplayed();
  });

  it("si la API rechaza el cobro, el error se muestra en el cobro", async () => {
    await tid("cobro-otro-monto").click();
    // Más de lo aprobado ($120.000): la API no lo deja anotar.
    await reemplazarTexto("#monto-cobro", "125000");
    await tid("cobro-anotar-confirmar").click();

    await expect($("#monto-cobro")).toBeDisplayed();
    await expect($("p[role=alert]")).toHaveText(expect.stringContaining("supera lo que falta cobrar"));
    await noVerTexto("El caso está cerrado");
  });
});
