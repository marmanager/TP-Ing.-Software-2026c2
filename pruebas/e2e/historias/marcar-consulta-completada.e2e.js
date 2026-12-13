import { $, $$, browser, expect } from "@wdio/globals";
import { entrar, reemplazarTexto, tid, verTexto } from "./ayudas.js";

describe("Historia: Marcar consulta completada", () => {
  beforeEach(async () => {
    await entrar("/casos/{k239}");
    await expect($("h1")).toHaveText(expect.stringContaining("Caso 239"));
  });

  // Cobrar (paso 3 del recorrido) y entregar (paso 4). Con todo cobrado se
  // entrega con "Entregar y cerrar"; con algo debido, sólo por "Me lo paga
  // después". La entrega ya no pide el monto.
  async function entregar(monto = "120000") {
    await tid("cobro-otro-monto").click();
    await reemplazarTexto("#monto-cobro", monto);
    await tid("cobro-anotar-confirmar").click();
    await verTexto("Anotamos");
    await tid(monto === "120000" ? "caso-entregar" : "caso-entregar-debe").click();
    await tid("caso-entrega-confirmar").click();
    // Lo que sigue mira el caso ya cerrado: esperar a que la API conteste.
    await verTexto("El caso está cerrado");
  }

  it("AC1: permite entregar y cerrar una consulta abierta", async () => {
    await entregar();
    await verTexto("El caso está cerrado");
    await expect($("p=Entregaron el trabajo")).toBeDisplayed();
  });

  it("AC2: registra el cobro y conserva el cierre al recargar", async () => {
    // Menos de lo aprobado: la API no deja anotar más de lo que falta.
    await entregar("100000");
    // Recargar recién cuando la API contestó: si no, la recarga corta la
    // entrega en el camino y el caso sigue abierto.
    await verTexto("El caso está cerrado");
    await browser.refresh();
    await verTexto("$100.000");
    await verTexto("El caso está cerrado");
  });

  it("AC3: no duplica la acción y permite corregir un cierre accidental", async () => {
    await entregar();
    await expect(tid("caso-entregar")).not.toExist();
    await expect(await $$("p=Entregaron el trabajo")).toBeElementsArrayOfSize(1);
    await tid("caso-reabrir").click();
    await expect($("p=Volvieron a abrir el caso")).toBeDisplayed();
  });
});
