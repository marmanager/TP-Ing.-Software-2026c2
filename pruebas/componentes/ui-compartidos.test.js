// Las piezas compartidas que salieron de los recortes (P7–P9) reemplazan
// copias escritas a mano en varias pantallas. La promesa del recorte es que
// la pantalla no cambia: cada pieza tiene que dar el mismo HTML que la copia
// que reemplazó. Las copias de abajo son las originales, tal cual estaban.

import { describe, expect, test } from "@jest/globals";
import { renderToStaticMarkup } from "react-dom/server";
import Icono from "@/componentes/Icono";
import { AvatarNegocio, Confirmar, ConIcono, FallaConReintento, Opcion, Boton } from "@/componentes/ui";

// El orden de las clases no cambia nada en pantalla: se comparan ordenadas.
const html = (el) =>
  renderToStaticMarkup(el).replace(/class="([^"]*)"/g, (_, c) => `class="${c.split(" ").sort().join(" ")}"`);

describe("Opcion da el mismo botón que las copias", () => {
  const campoOriginal = (puesto) => (
    <button
      type="button"
      aria-pressed={puesto}
      className={[
        "flex min-h-12 cursor-pointer items-center gap-2 rounded-campo border-2 px-4 font-bold text-cuerpo",
        puesto ? "border-azul bg-azul-claro text-azul" : "border-borde-fuerte bg-tarjeta text-tinta hover:bg-superficie",
      ].join(" ")}
    >
      {puesto && <Icono nombre="listo" className="size-5" />}
      Efectivo
    </button>
  );

  const pastillaOriginal = (elegida) => (
    <button
      type="button"
      aria-pressed={elegida}
      data-testid="x"
      className={[
        "flex min-h-12 cursor-pointer items-center gap-2 rounded-full border-2 px-4 text-etiqueta",
        elegida ? "border-azul bg-azul-claro font-bold text-azul" : "border-borde bg-tarjeta text-tinta-media hover:bg-superficie",
      ].join(" ")}
    >
      Todas
    </button>
  );

  test.each([true, false])("campo con tilde, marcada=%s (Cobros)", (marcada) => {
    expect(html(<Opcion marcada={marcada} tilde>Efectivo</Opcion>)).toBe(html(campoOriginal(marcada)));
  });

  test.each([true, false])("pastilla, marcada=%s (BibliotecaDeEcuaciones)", (marcada) => {
    expect(html(<Opcion forma="pastilla" marcada={marcada} data-testid="x">Todas</Opcion>)).toBe(html(pastillaOriginal(marcada)));
  });
});

test("Confirmar da el mismo bloque que la confirmación en línea (SedesVinculadas)", () => {
  const original = (
    <div className="mt-4 rounded-tarjeta bg-superficie p-4">
      <p className="font-bold">¿Desvincular?</p>
      <p className="mt-1 max-w-[65ch] text-tinta-media">Deja de compartir.</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <Boton variante="peligro">Sí</Boton>
        <Boton variante="plano">Mejor no</Boton>
      </div>
    </div>
  );
  const nuevo = (
    <Confirmar pregunta="¿Desvincular?" texto="Deja de compartir.">
      <Boton variante="peligro">Sí</Boton>
      <Boton variante="plano">Mejor no</Boton>
    </Confirmar>
  );
  expect(html(nuevo)).toBe(html(original));
});

test("ConIcono da la misma línea ícono + texto (Producto)", () => {
  const original = (
    <p className="mb-6 flex items-start gap-2 rounded-campo bg-azul-claro p-3 font-bold text-azul">
      <Icono nombre="cajas" className="mt-0.5 size-5 shrink-0" />
      <span>Se suma al stock.</span>
    </p>
  );
  const nuevo = (
    <ConIcono icono="cajas" className="mb-6 gap-2 rounded-campo bg-azul-claro p-3 font-bold text-azul">
      Se suma al stock.
    </ConIcono>
  );
  expect(html(nuevo)).toBe(html(original));
});

describe("AvatarNegocio da el mismo avatar que Navegacion y FilaNegocio", () => {
  test("con foto", () => {
    expect(html(<AvatarNegocio negocio={{ foto: "f.png" }} className="size-11" />)).toBe(
      html(<img src="f.png" alt="" className="size-11 shrink-0 rounded-campo object-cover" />)
    );
  });

  test("sin foto: la tienda sobre azul", () => {
    expect(html(<AvatarNegocio negocio={{}} className="size-12" />)).toBe(
      html(
        <span className="flex size-12 shrink-0 items-center justify-center rounded-campo bg-azul text-white">
          <Icono nombre="tienda" />
        </span>
      )
    );
  });

  test("en la vista maestra: el ojo sobre espera, aunque haya foto", () => {
    expect(html(<AvatarNegocio negocio={{ foto: "f.png" }} enVista className="size-11" />)).toBe(
      html(
        <span className="flex size-11 shrink-0 items-center justify-center rounded-campo bg-espera text-white">
          <Icono nombre="ojo" />
        </span>
      )
    );
  });
});

test("FallaConReintento: el problema como alerta y el botón sólo si hay a qué reintentar", () => {
  const sin = html(<FallaConReintento>No cargó.</FallaConReintento>);
  expect(sin).toContain('role="alert"');
  expect(sin).toContain("No cargó.");
  expect(sin).not.toContain("<button");
  expect(html(<FallaConReintento probar="Volver a probar" alProbar={() => {}}>No cargó.</FallaConReintento>)).toContain("Volver a probar");
});
