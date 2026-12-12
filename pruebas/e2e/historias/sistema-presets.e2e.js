import { $, browser, expect } from "@wdio/globals";
import { empezarElMesGratis, entrar, noVerTexto, tid, verTexto } from "./ayudas.js";

const botonRubro = (clave) => tid(`rubro-${clave}`);

describe("Historia parcial: Sistema de presets", () => {
  it("AC1-AC3: permite elegir entre varios rubros y anticipa sus módulos", async () => {
    await entrar("/crear-negocio", "sin-negocio");

    await expect(botonRubro("taller")).toBeDisplayed();
    await expect(botonRubro("medicina")).toBeDisplayed();
    await expect(botonRubro("service")).toBeDisplayed();

    await botonRubro("medicina").click();
    await expect(botonRubro("medicina")).toHaveAttribute("aria-pressed", "true");
    await verTexto("Con «Medicina» vas a arrancar con:");
    await verTexto("Agenda");
    // El módulo de la clave "presupuesto" se llama "Pendientes de aprobación" (SCRUM-121):
    // es lo único que prende y apaga, y así se llama en el menú.
    await verTexto("Pendientes de aprobación");
  });

  it("AC4 y AC6: aplica el preset elegido y lo conserva al recargar", async () => {
    await entrar("/crear-negocio", "sin-negocio");
    await $("#nombre").setValue("Consultorio Norte");
    await botonRubro("medicina").click();
    await tid("crear-negocio-crear").click();
    await empezarElMesGratis();

    await browser.waitUntil(async () => (await browser.getUrl()).endsWith("/"), {
      timeoutMsg: "El alta no llevó al inicio del negocio",
    });
    await browser.url("/negocio");
    await verTexto("Tu negocio es Medicina");
    await verTexto("Turno pedido");
    await verTexto("En consulta");

    await browser.refresh();
    await verTexto("Tu negocio es Medicina");
    await verTexto("Dado de alta");
  });

  it("AC7: permite cambiar el rubro antes de abrir el primer caso", async () => {
    await entrar("/negocio", "taller-sin-casos");

    await tid("negocio-rubro-cambiar").click();
    await botonRubro("service").click();
    await tid("negocio-rubro-confirmar").click();
    await verTexto("Tu negocio es Service técnico");
    await verTexto("En reparación");

    await browser.refresh();
    await verTexto("Tu negocio es Service técnico");
  });

  it("AC8: bloquea el cambio de rubro después del primer caso", async () => {
    await entrar("/negocio");
    // Con el primer caso la sección del rubro se va entera: no hay nada que cambiar.
    await verTexto("Taller Sur");
    await noVerTexto("El rubro de tu negocio");
    await noVerTexto("Cambiar el rubro");
  });

  it.skip("[NO IMPLEMENTADA] AC1: permite seleccionar Sin preset", async () => {});
  it.skip("[NO IMPLEMENTADA] AC5: permite editar estados, roles, ejemplos, identificador y módulos", async () => {});
  it.skip("[NO IMPLEMENTADA] AC6: conserva la configuración manual al recargar", async () => {});
  it.skip("[NO IMPLEMENTADA] AC7: permite cambiar la configuración manual antes del primer caso", async () => {});
  it.skip("[NO IMPLEMENTADA] AC8: bloquea la configuración manual después del primer caso", async () => {});
});
