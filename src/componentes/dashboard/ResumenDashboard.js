"use client";

import { useIdioma } from "@/lib/useIdioma";
import { formatoNumero } from "@/lib/formatoNumero";
import { useDatos } from "@/lib/datos";
import { hijosActivos } from "@/lib/modulos";
import { destinoDashboard, horaDeConsulta } from "@/lib/dashboard";
import Icono from "@/componentes/Icono";
import { Tarjeta } from "@/componentes/ui";
import { MarcoDashboard, useConsultaDashboard } from "./MarcoDashboard";

const pesos = (locale) => formatoNumero(locale, { style: "currency", currency: "ARS", maximumFractionDigits: 2 });

export default function ResumenDashboard({ periodo }) {
  const { locale, t } = useIdioma();
  const { negocio, consultarResumenDashboard } = useDatos();
  const activos = negocio.modulos_activos ?? [];
  const consulta = useConsultaDashboard(
    () => consultarResumenDashboard({ desde: periodo.desde, hasta: periodo.hasta }),
    `${negocio.id}:${JSON.stringify(activos)}:${periodo.desde}:${periodo.hasta}`,
    "dashboard.resumen.noPudimos",
  );
  const { respuesta, cargando } = consulta;

  const resumen = !cargando && respuesta?.ok ? respuesta.resumen : null;
  const tarjetas = resumen ? [
    { clave: "total_cobrado", categoria: "cobros", icono: "nota", periodo: true },
    { clave: "clientes_nuevos", categoria: "clientes", icono: "persona", periodo: true },
    { clave: "casos_abiertos", categoria: "casos", icono: "carpeta", periodo: false },
    { clave: "productos_reponer", categoria: "inventario", soloStock: true, icono: "cajas", periodo: false },
  ].filter((tarjeta) => resumen[tarjeta.clave] != null && destinoDashboard(tarjeta.categoria, activos) &&
    (!tarjeta.soloStock || hijosActivos("inventario", activos).some((h) => h.clave === "stock"))) : [];

  return (
    <MarcoDashboard titulo={t("dashboard.categorias.resumen.nombre")} consulta={consulta}>
      {() => (<>
          <div className="grid min-w-0 auto-rows-fr gap-4 xl:grid-cols-2">
            {tarjetas.map((tarjeta) => (
              <Tarjeta key={tarjeta.clave} className="flex flex-col">
                <div className="flex items-center gap-2 text-tinta-media">
                  <Icono nombre={tarjeta.icono} className="size-6 shrink-0 text-azul" />
                  <h3 className="font-bold text-cuerpo">{t(`dashboard.resumen.${tarjeta.clave}.nombre`)}</h3>
                </div>
                <p className="mt-4 break-words text-3xl font-bold tabular-nums sm:text-4xl">
                  {tarjeta.clave === "total_cobrado" ? pesos(locale).format(resumen[tarjeta.clave]) : formatoNumero(locale).format(resumen[tarjeta.clave])}
                </p>
                <p className="mt-1 text-etiqueta text-tinta-media">{t(`dashboard.resumen.${tarjeta.clave}.unidad`)}</p>
                <p className="mt-4 font-bold text-etiqueta text-azul">{tarjeta.periodo ? t("dashboard.resumen.enPeriodo") : t("dashboard.resumen.actual")}</p>
                <p className="mt-3 text-etiqueta text-tinta-media">{t(`dashboard.resumen.${tarjeta.clave}.detalle`)}</p>
              </Tarjeta>
            ))}
          </div>
          <p className="mt-4 text-etiqueta text-tinta-media">
            {t("dashboard.consultado", { hora: horaDeConsulta(resumen.actualizado_en, locale) })}
          </p>
      </>)}
    </MarcoDashboard>
  );
}
