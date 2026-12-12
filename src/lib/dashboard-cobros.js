import { cobrosConLoDeAntes, medioDe } from "./cobros.js";
import { acumular, delNegocio, diaArgentino, intervalosDashboard, porFecha } from "./dashboard-periodos.js";
import { tCastellano } from "./idioma.js";

// Agrupar usa centavos y los mismos datos diarios, sin otra consulta a la API.
export function serieCobros(periodo, porDia, agrupacion = "día", locale = "es-AR", t = tCastellano) {
  const puntos = intervalosDashboard(periodo, agrupacion, locale, t).map((punto) => ({ ...punto, centavos: 0 }));
  acumular(puntos, porDia, periodo, "centavos", (fila) => Math.round(Number(fila.monto) * 100));
  return puntos.map(({ centavos, ...punto }) => ({ ...punto, monto: centavos / 100 }));
}

// Sólo para el modo de ejemplo. Las cuentas reales reciben estos agregados
// de la API, que consulta todos los cobros del negocio.
export function estadisticasCobrosDemo(datos, periodo) {
  const cobros = (datos.cobros ?? []).filter(delNegocio(datos));
  const anteriores = (datos.casos ?? []).filter(delNegocio(datos))
    .filter((caso) => !cobros.some((c) => c.caso_id === caso.id))
    .flatMap((caso) => cobrosConLoDeAntes([], caso));
  const inicio = Date.parse(`${periodo.desde}T00:00:00-03:00`);
  const fin = Date.parse(`${periodo.hasta}T00:00:00-03:00`) + 86_400_000;
  const porDia = new Map();
  const porMedio = new Map();
  let total = 0;
  let cantidad = 0;
  for (const cobro of [...cobros, ...anteriores]) {
    const pago = Date.parse(cobro.pagado_en);
    if (cobro.estado !== "pagado" || !(pago >= inicio && pago < fin)) continue;
    const centavos = Math.round(Number(cobro.monto) * 100);
    const fecha = diaArgentino(pago);
    const medio = medioDe(cobro.medio).clave;
    const anterior = porMedio.get(medio) ?? { centavos: 0, cantidad: 0 };
    porDia.set(fecha, (porDia.get(fecha) ?? 0) + centavos);
    porMedio.set(medio, { centavos: anterior.centavos + centavos, cantidad: anterior.cantidad + 1 });
    total += centavos;
    cantidad++;
  }
  return {
    negocio_id: datos.negocio?.id,
    periodo: { ...periodo, zona_horaria: "America/Argentina/Buenos_Aires" },
    actualizado_en: new Date().toISOString(),
    total_cobrado: total / 100,
    cantidad_cobros: cantidad,
    por_dia: porFecha(porDia, "monto", (centavos) => centavos / 100),
    por_medio: [...porMedio].sort(([, a], [, b]) => b.centavos - a.centavos)
      .map(([medio, fila]) => ({ medio, monto: fila.centavos / 100, cantidad: fila.cantidad })),
  };
}
