"use client";

import { useEffect, useRef, useState } from "react";
import { useIdioma } from "@/lib/useIdioma";
import { mensajeDeRespuesta } from "@/lib/dashboard";
import { Boton, Cargando, ErrorGeneral, Tarjeta } from "@/componentes/ui";

// La consulta que repiten los dashboards. `pedir` es la llamada ya armada y
// `claveBase` lo que, al cambiar, vuelve a consultar; "Actualizar" y
// "Reintentar" suman un intento. Lo que llegó de una clave vieja no cuenta.
export function useConsultaDashboard(pedir, claveBase, fallback) {
  const ultimo = useRef(pedir);
  ultimo.current = pedir;
  const [intento, setIntento] = useState(0);
  const [respuesta, setRespuesta] = useState(null);
  const clave = `${claveBase}:${intento}`;

  useEffect(() => {
    let vigente = true;
    (async () => {
      try {
        const r = await ultimo.current();
        if (vigente) setRespuesta({ clave, ...r });
      } catch {
        if (vigente) setRespuesta({ clave, ok: false, fallback });
      }
    })();
    return () => { vigente = false; };
  }, [clave, fallback]);

  return { clave, respuesta, cargando: respuesta?.clave !== clave, reintentar: () => setIntento((i) => i + 1) };
}

// El marco común: título con "Actualizar", el cargando, la tarjeta de error
// con "Reintentar" y, cuando salió bien, lo que cada dashboard dibuja.
// children es una función: así no se arma (ni lee datos en null) mientras
// carga o cuando falló.
export function MarcoDashboard({ titulo, consulta, filas = 4, debajoDelTitulo, children }) {
  const { t } = useIdioma();
  const { respuesta, cargando, reintentar } = consulta;
  return (
    <div aria-busy={cargando}>
      <div className={`${debajoDelTitulo ? "mb-3" : "mb-5"} flex flex-wrap items-center justify-between gap-3`}>
        <h2 id="dashboard-categoria-titulo" className="text-seccion">{titulo}</h2>
        <Boton disabled={cargando} onClick={reintentar}>{t("dashboard.actualizar")}</Boton>
      </div>
      {debajoDelTitulo}
      {cargando ? <Cargando filas={filas} /> : !respuesta.ok ? (
        <Tarjeta>
          <ErrorGeneral>{mensajeDeRespuesta(respuesta, t)}</ErrorGeneral>
          <Boton onClick={reintentar}>{t("dashboard.reintentar")}</Boton>
        </Tarjeta>
      ) : children()}
    </div>
  );
}
