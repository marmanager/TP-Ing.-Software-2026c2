import { $, browser, expect } from "@wdio/globals";
import { entrar, noVerTexto, tid, verTexto } from "./ayudas.js";

describe("Historia: Cambiar el estado desde el detalle del caso", () => {
  beforeEach(async () => {
    await entrar("/casos/{k248}");
  });

  it("AC1: el estado actual abre un selector con los otros estados abiertos", async () => {
    const selector = tid("caso-estado");
    await expect(selector).toHaveAttribute("data-estado", "esperando");
    await expect(selector).toHaveAttribute("aria-expanded", "false");
    await selector.click();
    await expect(selector).toHaveAttribute("aria-expanded", "true");

    await expect(tid("caso-estado-opcion-nuevo")).toBeDisplayed();
    await expect(tid("caso-estado-opcion-en_proceso")).toBeDisplayed();
    await expect(tid("caso-estado-opcion-revision_final")).toBeDisplayed();
    await expect(tid("caso-estado-opcion-completado")).not.toExist();
  });

  it("AC2: cambiar el estado actualiza la ficha, el historial y persiste", async () => {
    await tid("caso-estado").click();
    await tid("caso-estado-opcion-en_proceso").click();

    await expect(tid("caso-estado")).toHaveAttribute("data-estado", "en_proceso");
    await verTexto("Se puso a trabajar");

    await browser.refresh();
    await expect(tid("caso-estado")).toHaveAttribute("data-estado", "en_proceso");
  });

  it("AC3: entregar no aparece en el selector y conserva su flujo de cobro", async () => {
    await tid("caso-estado").click();
    await expect(tid("caso-estado-opcion-completado")).not.toExist();

    // El cobro es el paso 3 del recorrido: un botón con lo que falta, y
    // "Cobrar otro monto" para escribirlo a mano.
    await expect(tid("cobro-cobrar")).toHaveText(expect.stringMatching(/^Cobrar \$[0-9.]+$/));
    await tid("cobro-otro-monto").click();
    await expect($("#monto-cobro")).toBeDisplayed();
    await verTexto("¿Cuánto te pagó?");
    await noVerTexto("Pasar el caso a");
  });
});
