"use client";

// El estado del caso, y desde el mismo lugar se cambia.
//
// Antes esto eran botones sueltos en una sección "Cómo sigue", abajo de todo:
// para cambiar el estado había que leer el chip arriba, bajar, y buscar cuál
// de tres botones correspondía. Ahora se toca donde se lee.
//
// No es un <select>: cada opción es un botón de 48 px con el color, el ícono y
// la palabra del estado —las tres señales de la sección 02— más una línea que
// dice qué significa. Un <select> mostraría sólo texto y perdería las tres.
//
// Las palabras salen del preset del rubro: un taller lee "En el taller" y un
// consultorio "En consulta". Es el mismo estado abajo.

import { useEffect, useRef, useState } from "react";
import { estadosAElegir, significadoDeEstado } from "@/lib/estados";
import { preset } from "@/lib/presets";
import { presentacionEstado } from "@/lib/presentacion-estados";
import { useIdioma } from "@/lib/useIdioma";
import Icono from "./Icono";

// `pie`, si viene, va al final del menú: en el caso es la casilla de avisarle
// al cliente, que se decide junto con el estado nuevo.
export default function SelectorEstado({ estado, negocio, rubro, sePuedeCambiar, alElegir, pie = null }) {
  const { t, idioma } = useIdioma();
  const [abierto, setAbierto] = useState(false);
  const caja = useRef(null);

  // Se cierra al tocar afuera o con Escape: un menú que queda abierto tapando
  // la pantalla es peor que no tenerlo.
  useEffect(() => {
    if (!abierto) return;

    const afuera = (e) => {
      if (caja.current && !caja.current.contains(e.target)) setAbierto(false);
    };
    const escape = (e) => e.key === "Escape" && setAbierto(false);

    document.addEventListener("pointerdown", afuera);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", afuera);
      document.removeEventListener("keydown", escape);
    };
  }, [abierto]);

  const negocioVisual = negocio ?? { rubro };
  const actual = presentacionEstado(negocioVisual, estado, idioma);
  if (!actual) return null;

  const palabra = actual.nombre;
  const explica = preset(negocioVisual?.rubro, idioma).explica ?? {};

  // Sin permiso para cambiarlo, el chip es un chip y nada más.
  if (!sePuedeCambiar) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-bold text-etiqueta ${actual.fondo} ${actual.texto}`}
      >
        <Icono nombre={actual.icono} className="size-5" />
        {palabra}
      </span>
    );
  }

  return (
    <div ref={caja} className="relative">
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-haspopup="true"
        aria-expanded={abierto}
        aria-label={t("casos.selector.aria", { estado: palabra })}
        data-testid="caso-estado"
        data-estado={estado}
        className={`inline-flex min-h-12 cursor-pointer items-center gap-1.5 rounded-full px-4 font-bold text-etiqueta ${actual.fondo} ${actual.texto} hover:brightness-95`}
      >
        <Icono nombre={actual.icono} className="size-5" />
        {palabra}
        <Icono
          nombre={abierto ? "flecha-arriba" : "flecha-abajo"}
          className="size-5 opacity-70"
        />
      </button>

      {/* El menú se ancla a la izquierda del chip en celular y recién a la
          derecha en pantalla grande: en celular el chip baja de renglón y
          queda a la izquierda, así que anclado a la derecha el menú arrancaba
          en −64 px y se salía de la pantalla. El ancho además nunca pasa de
          lo que entra, para que en un teléfono angosto no vuelva a pasar. */}
      {abierto && (
        <div className="absolute left-0 z-20 mt-2 w-[min(18rem,calc(100vw-3rem))] overflow-hidden rounded-tarjeta border border-borde bg-tarjeta shadow-sm sm:left-auto sm:right-0">
          <p className="border-b border-borde px-4 py-3 font-bold text-etiqueta">
            {t("casos.selector.pasarA")}
          </p>
          <ul>
            {estadosAElegir(estado).map((otro) => {
              const e = presentacionEstado(negocioVisual, otro, idioma);
              const suPalabra = e.nombre;
              return (
                <li key={otro} className="border-b border-borde last:border-b-0">
                  <button
                    type="button"
                    onClick={() => {
                      setAbierto(false);
                      alElegir(otro);
                    }}
                    aria-label={t("casos.selector.marcar", { estado: suPalabra })}
                    data-testid={`caso-estado-opcion-${otro}`}
                    className="flex w-full min-h-12 cursor-pointer flex-col items-start gap-1 px-4 py-3 text-left hover:bg-superficie"
                  >
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-bold text-etiqueta ${e.fondo} ${e.texto}`}
                    >
                      <Icono nombre={e.icono} className="size-5" />
                      {suPalabra}
                    </span>
                    <span className="text-apoyo text-tinta-suave">
                      {explica[otro] ?? significadoDeEstado(otro, t)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {pie && <div className="border-t border-borde bg-superficie px-4 py-3">{pie}</div>}
        </div>
      )}
    </div>
  );
}
