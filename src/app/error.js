"use client";

// Lo que se ve si una pantalla se rompe. Antes era el "Application error"
// de Next.js, en inglés y sin salida (auditoría, H9). Dice en simple que no
// es culpa de quien la usa y ofrece dos caminos: probar de nuevo y, si no
// alcanza, volver al inicio.
//
// En esta versión de Next el reintento llega como `retry`
// (node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/error.md).

import { useEffect } from "react";
import { useIdioma } from "@/lib/useIdioma";
import { useTitulo } from "@/lib/useTitulo";
import Icono from "@/componentes/Icono";
import { Boton, Tarjeta } from "@/componentes/ui";

export default function ErrorDePantalla({ error, retry }) {
  const { t } = useIdioma();
  useTitulo(t("ui.fallo.titulo"));

  // Para quien lo esté investigando: el detalle queda en la consola, nunca en
  // la pantalla.
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    // Con margen y ancho propios: en las direcciones públicas (/n/…, /turnos/…)
    // no hay marco de Guardia que se los dé.
    <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-6 px-4 py-10 sm:px-0">
      {/* Como Vacio, pero con el título como <h1>: es el título de la pantalla
          y se lee una sola vez. */}
      <Tarjeta className="w-full text-center">
        <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-superficie text-tinta-suave">
          <Icono nombre="alerta" />
        </div>
        <h1 className="mt-3 font-bold text-subtitulo">{t("ui.fallo.titulo")}</h1>
        <p className="mt-1 text-tinta-media">{t("ui.fallo.texto")}</p>
      </Tarjeta>
      <div className="flex flex-wrap justify-center gap-3">
        <Boton variante="principal" icono="deshacer" onClick={() => retry()}>
          {t("ui.fallo.reintentar")}
        </Boton>
        {/* Una carga completa y no router.push: si lo que falló quedó en la
            memoria de la página, así se empieza limpio. */}
        <Boton icono="volver" onClick={() => window.location.assign("/")}>
          {t("ui.fallo.volver")}
        </Boton>
      </div>
    </div>
  );
}
