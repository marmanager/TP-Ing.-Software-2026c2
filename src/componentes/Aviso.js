"use client";

// Los mensajes del sistema dicen qué pasó y qué hacer, sin culpar a nadie
// y sin jerga (cartilla, sección 07).
//
// Tienen que verse donde la persona está mirando (auditoría, H1). Antes se
// dibujaban arriba del contenido: quien guardaba algo abajo de todo —un
// paso, un insumo, la contraseña— no veía la confirmación y volvía a tocar
// el botón creyendo que no había pasado nada.
//
// - En celular van fijos abajo, encima de la barra de secciones (64 px).
// - En escritorio quedan fijos abajo para conservar la posición al cobrar.

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useDatos } from "@/lib/datos";
import { useIdioma } from "@/lib/useIdioma";
import { textoDeError } from "@/lib/idioma";
import Icono from "./Icono";
import { Boton } from "./ui";

function Banda({ tono, icono, texto, alDescartar, deshacer, rol, textoDescartar }) {
  const { t } = useIdioma();
  return (
    <div
      role={rol}
      className={`flex flex-wrap items-start gap-3 rounded-tarjeta border border-borde border-l-4 p-4 shadow-lg md:shadow-none ${tono}`}
    >
      <Icono nombre={icono} className="size-6" />
      <p className="min-w-0 flex-1 text-cuerpo">{texto}</p>
      <div className="flex shrink-0 gap-2">
        {deshacer && (
          <Boton
            icono="deshacer"
            onClick={() => {
              deshacer();
              alDescartar();
            }}
          >
            {t("ui.aviso.deshacer")}
          </Boton>
        )}
        <Boton variante="plano" onClick={alDescartar}>
          {textoDescartar ?? t("ui.aviso.entendido")}
        </Boton>
      </div>
    </div>
  );
}

const RECIEN = 2000;

export default function Aviso() {
  const { t } = useIdioma();
  const { aviso, exito, deshacerExito, descartarAviso, descartarExito, otroNegocio } = useDatos();

  // Al cambiar de pantalla la confirmación ya cumplió: no hace falta tocar
  // "Entendido". Salvo la que llegó recién: muchas pantallas avisan y en el
  // mismo toque llevan a otra (crear un caso lleva al caso), y la borraba el
  // mismo cambio de pantalla que la acompañaba. La que tiene menos de
  // RECIEN ms sobrevive a un cambio; al siguiente, se va.
  const ruta = usePathname();
  const rutaAnterior = useRef(ruta);
  const llego = useRef(0);
  useEffect(() => {
    if (exito) llego.current = Date.now();
  }, [exito]);
  useEffect(() => {
    if (rutaAnterior.current !== ruta) {
      if (Date.now() - llego.current < RECIEN) llego.current = 0;
      else descartarExito();
    }
    rutaAnterior.current = ruta;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ruta]);

  if (!exito && !aviso && !otroNegocio) return null;

  return (
    <div
      className="fixed inset-x-3 bottom-[calc(var(--alto-barra,4rem)+0.75rem)] z-30 flex flex-col gap-2 md:inset-x-auto md:right-6 md:bottom-24 md:w-[min(32rem,calc(100vw-3rem))]"
    >
      {exito && (
        <Banda
          rol="status"
          tono="border-l-completo bg-completo-fondo text-completo"
          icono="listo"
          texto={exito}
          deshacer={deshacerExito}
          alDescartar={descartarExito}
        />
      )}
      {aviso && (
        <Banda
          rol="alert"
          tono="border-l-espera bg-espera-fondo text-espera"
          icono="alerta"
          texto={textoDeError(t, aviso)}
          alDescartar={descartarAviso}
        />
      )}
      {/* No se descarta: lo de abajo ya es de un negocio en el que no está.
          Recargar lleva al Inicio del negocio en el que está: la misma
          dirección, si era un detalle, no existiría en el nuevo. */}
      {otroNegocio && (
        <Banda
          rol="alert"
          tono="border-l-espera bg-espera-fondo text-espera"
          icono="alerta"
          texto={
            otroNegocio.nombre
              ? t("ui.aviso.otroNegocio", { nombre: otroNegocio.nombre })
              : t("ui.aviso.yaNoEstas")
          }
          textoDescartar={t("ui.aviso.recargar")}
          alDescartar={() => window.location.assign("/")}
        />
      )}
    </div>
  );
}
