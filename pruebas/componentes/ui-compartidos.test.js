// Las piezas compartidas que salieron de los recortes (P7–P9) reemplazan
// copias escritas a mano en varias pantallas. La promesa del recorte es que
// la pantalla no cambia: cada pieza tiene que dar el mismo HTML que la copia
// que reemplazó. Las copias de abajo son las originales, tal cual estaban.

import { describe, expect, test } from "@jest/globals";
import { renderToStaticMarkup } from "react-dom/server";
import Link from "next/link";
import Icono from "@/componentes/Icono";
import { AvatarNegocio, Confirmar, ConIcono, FallaConReintento, Opcion, Boton, Volver } from "@/componentes/ui";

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

// ---------- Las copias de app/ (P10–P16) ----------
// Cada una de estas es el markup que había en la pantalla, tal cual, contra
// la pieza con las props con las que la pantalla la usa ahora.

describe("Opcion da el mismo botón que las copias de app/", () => {
  test.each([true, false])("pastilla con ícono y aria-controls, elegida=%s (dashboard)", (seleccionada) => {
    const original = (
      <button
        type="button"
        aria-pressed={seleccionada}
        aria-controls="dashboard-categoria"
        className={[
          "flex min-h-12 cursor-pointer items-center gap-2 rounded-full border-2 px-4 text-etiqueta",
          seleccionada
            ? "border-azul bg-azul-claro font-bold text-azul"
            : "border-borde bg-tarjeta text-tinta-media hover:bg-superficie",
        ].join(" ")}
      >
        <Icono nombre="cajas" className="size-5" />
        Stock
      </button>
    );
    const nuevo = (
      <Opcion forma="pastilla" marcada={seleccionada} aria-controls="dashboard-categoria">
        <Icono nombre="cajas" className="size-5" />
        Stock
      </Opcion>
    );
    expect(html(nuevo)).toBe(html(original));
  });

  test.each([true, false])("pastilla con tilde y un número al lado, elegido=%s (filtros de inventario)", (elegido) => {
    const original = (
      <button
        type="button"
        aria-pressed={elegido}
        className={[
          "flex min-h-12 cursor-pointer items-center gap-2 rounded-full border-2 px-4 text-etiqueta",
          elegido ? "border-azul bg-azul-claro font-bold text-azul" : "border-borde bg-tarjeta text-tinta-media hover:bg-superficie",
        ].join(" ")}
      >
        {elegido && <Icono nombre="check" className="size-5" />}
        NGK
        <span className="font-normal text-tinta-suave">3</span>
      </button>
    );
    const nuevo = (
      <Opcion forma="pastilla" marcada={elegido}>
        {elegido && <Icono nombre="check" className="size-5" />}
        NGK
        <span className="font-normal text-tinta-suave">3</span>
      </Opcion>
    );
    expect(html(nuevo)).toBe(html(original));
  });

  test.each([true, false])("pastilla que abre un panel (aria-expanded, sin aria-pressed), abierto=%s (botón Filtros)", (abierto) => {
    const original = (
      <button
        type="button"
        aria-expanded={abierto}
        aria-controls="panel-filtros"
        className={[
          "flex min-h-12 cursor-pointer items-center gap-2 rounded-full border-2 px-4 text-etiqueta",
          abierto ? "border-azul bg-azul-claro font-bold text-azul" : "border-borde bg-tarjeta text-tinta-media hover:bg-superficie",
        ].join(" ")}
      >
        Filtros
        <Icono nombre="filtro" className="size-5" />
      </button>
    );
    const nuevo = (
      <Opcion forma="pastilla" marcada={abierto} aria-pressed={undefined} aria-expanded={abierto} aria-controls="panel-filtros">
        Filtros
        <Icono nombre="filtro" className="size-5" />
      </Opcion>
    );
    expect(html(nuevo)).toBe(html(original));
  });

  test.each([true, false])("campo con el círculo o el tilde siempre a la vista, puesto=%s (días de horarios)", (puesto) => {
    const original = (
      <button
        type="button"
        aria-pressed={puesto}
        className={[
          "flex min-h-12 cursor-pointer items-center gap-2 rounded-campo border-2 px-4 font-bold text-cuerpo",
          puesto ? "border-azul bg-azul-claro text-azul" : "border-borde-fuerte bg-tarjeta text-tinta hover:bg-superficie",
        ].join(" ")}
      >
        <Icono nombre={puesto ? "listo" : "circulo"} className="size-5" />
        lunes
      </button>
    );
    const nuevo = (
      <Opcion marcada={puesto}>
        <Icono nombre={puesto ? "listo" : "circulo"} className="size-5" />
        lunes
      </Opcion>
    );
    expect(html(nuevo)).toBe(html(original));
  });
});

describe("ConIcono da la misma línea que las copias de app/", () => {
  test("grande, con role y color (error de casos/[id])", () => {
    const original = (
      <p role="alert" className="mb-4 flex items-start gap-2 font-bold text-rojo">
        <Icono nombre="alerta" className="mt-0.5 size-6 shrink-0" />
        <span>No se pudo.</span>
      </p>
    );
    const nuevo = (
      <ConIcono icono="alerta" grande role="alert" className="mb-4 gap-2 font-bold text-rojo">
        No se pudo.
      </ConIcono>
    );
    expect(html(nuevo)).toBe(html(original));
  });

  test("chico, con un atributo de datos y el flex en el medio de las clases (clientes/[id])", () => {
    const original = (
      <p data-telefono-incompleto className="mt-2 flex max-w-[65ch] items-start gap-2 text-tinta-media">
        <Icono nombre="alerta" className="mt-0.5 size-5 shrink-0" />
        <span>Falta el teléfono.</span>
      </p>
    );
    const nuevo = (
      <ConIcono icono="alerta" data-telefono-incompleto className="mt-2 max-w-[65ch] gap-2 text-tinta-media">
        Falta el teléfono.
      </ConIcono>
    );
    expect(html(nuevo)).toBe(html(original));
  });
});

test("Volver da el mismo link que las 14 copias de app/", () => {
  const original = (
    <Link href="/negocio" className="mb-4 inline-flex min-h-12 items-center gap-2 font-bold text-azul">
      <Icono nombre="volver" />
      Volver al negocio
    </Link>
  );
  expect(html(<Volver href="/negocio">Volver al negocio</Volver>)).toBe(html(original));
  // Los atributos de más (el data-testid de seguimiento) pasan de largo.
  expect(html(<Volver href="/x" data-testid="seguimiento-volver-landing">Volver</Volver>)).toBe(
    html(
      <Link href="/x" data-testid="seguimiento-volver-landing" className="mb-4 inline-flex min-h-12 items-center gap-2 font-bold text-azul">
        <Icono nombre="volver" />
        Volver
      </Link>
    )
  );
});
