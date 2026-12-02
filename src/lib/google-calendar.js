import { duracionDe } from "./calendario.js";
import { textosDelTurno } from "./ics.js";

// Datos de un turno en Google. El ID estable evita duplicados al reintentar.
export const idEventoGoogle = (id) => `m${id.replaceAll("-", "").toLowerCase()}`;

export function eventoGoogle(turno, cliente, minutosPorDefecto = 30) {
  const empieza = new Date(turno.empieza_en);
  const { resumen, detalle } = textosDelTurno(turno.motivo, cliente?.nombre, cliente?.telefono);
  return {
    id: idEventoGoogle(turno.id),
    summary: resumen,
    description: detalle.join("\n"),
    start: { dateTime: empieza.toISOString() },
    end: { dateTime: new Date(empieza.getTime() + duracionDe(turno, minutosPorDefecto) * 60000).toISOString() },
  };
}
