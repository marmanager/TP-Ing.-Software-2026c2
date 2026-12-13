"use client";

// Lo que se le manda al cliente después de entregarle el trabajo: el mensaje
// de seguimiento a los pocos días (posventa) y el aviso de que le toca
// volver (R-1b, R-2). Va al final de la entrega del caso.
//
// Un renglón por mensaje: una casilla, qué es, cuándo sale y un enlace para
// cambiarlo. Los días, el texto y la fecha se abren recién al tocar
// "Cambiar…": lo de casi siempre son los valores que ya vienen cargados.
// Antes eran dos bloques con cuatro textos de ayuda, la caja de "activar" y
// una fecha que se pedía aunque el aviso estuviera apagado (auditoría de la
// entrega).
//
// Lo que no va a salir no se ofrece:
//   · un aviso apagado en el negocio no tiene renglón (y la fecha de volver
//     no se anota: sin aviso no sirve para nada);
//   · los dos apagados: una línea que dice dónde prenderlos;
//   · un cliente al que no se le puede escribir (pidió la baja, o le falta
//     el teléfono o el mail): una línea que dice por qué.

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Icono from "./Icono";
import CuandoVuelve from "./CuandoVuelve";
import { Campo, EnlaceChico } from "./ui";
import { erroresSeguimiento, SEGUIMIENTO_VACIO, telefonoWhatsAppValido } from "@/lib/seguimiento-whatsapp";
import { avisosDelCliente, conPlantilla, recordatoriosDeLaApi, versionElegida } from "@/lib/recordatorios";
import { diaEnPalabras } from "@/lib/fechas";
import { textoDeError } from "@/lib/idioma";
import { useIdioma } from "@/lib/useIdioma";

export default function AvisosAlEntregar({
  datos,
  cliente,
  // Sin permiso para cargar, el seguimiento no se ofrece (como antes).
  conSeguimiento: puedeSeguimiento = true,
  seguimiento,
  alCambiarSeguimiento,
  volverEn,
  alCambiarVolver,
  // La fecha con la que arranca marcado el aviso de volver (la típica del
  // rubro); sin una, marcarlo abre el campo vacío.
  fechaInicial,
  hoy,
  sugerencia,
  errorVolver,
  avisoVolver,
  guardando,
}) {
  const { t, locale } = useIdioma();
  const [configuracion, setConfiguracion] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [intento, setIntento] = useState(0);
  const [abierto, setAbierto] = useState({ seguimiento: false, volver: false });
  const acciones = useRef(datos);
  acciones.current = datos;
  const negocioId = datos.negocio?.id;

  useEffect(() => {
    let vivo = true;
    setCargando(true);
    setError(null);
    alCambiarSeguimiento(SEGUIMIENTO_VACIO);
    (async () => {
      const r = await acciones.current.consultarSeguimiento();
      if (!vivo) return;
      setCargando(false);
      if (!r.ok) return setError(r.error);
      setConfiguracion(r.configuracion);
      alCambiarSeguimiento({
        enviar: false,
        dias: String(r.configuracion.dias),
        mensaje: r.configuracion.mensaje,
        mensajeGuardado: r.configuracion.mensaje,
      });
    })();
    return () => { vivo = false; };
  }, [negocioId, intento, alCambiarSeguimiento]);

  const avisos = avisosDelCliente(cliente);
  const porMail = avisos.canal === "email";
  const deBaja = Boolean(cliente?.avisos_baja_en);
  const volverConfig = configuracion ? recordatoriosDeLaApi(configuracion).volver ?? null : null;

  // Qué renglones van. El de volver sale sólo por WhatsApp (R-2).
  const conSeguimiento = puedeSeguimiento && Boolean(configuracion?.activo) && avisos.puede && !deBaja;
  const conVolver = Boolean(volverConfig?.activo) && telefonoWhatsAppValido(cliente?.telefono) && !deBaja;
  const algunoPrendido = Boolean(configuracion?.activo) || Boolean(volverConfig?.activo);

  // La fecha arranca recién cuando se sabe si el aviso de volver sale:
  // marcada con la típica del rubro si sale, vacía si no (un aviso que no
  // sale no necesita fecha). Una sola vez por carga, para no pisar lo que
  // se elija después.
  const fechaPuesta = useRef(null);
  useEffect(() => {
    if (!configuracion || fechaPuesta.current === configuracion) return;
    fechaPuesta.current = configuracion;
    alCambiarVolver(conVolver ? fechaInicial ?? "" : "");
  }, [configuracion, conVolver, fechaInicial, alCambiarVolver]);

  const errores = erroresSeguimiento(seguimiento, t);
  const plantilla = configuracion && conPlantilla(configuracion) ? versionElegida(configuracion) : null;
  const conDetalle = plantilla && plantilla.version !== "salud";
  const nombre = cliente?.nombre?.split(" ")[0] ?? t("casos.comun.elCliente");

  // Con un error, el detalle se abre solo: el campo en rojo tiene que verse.
  const seguimientoAbierto = abierto.seguimiento || Boolean(errores.dias || errores.mensaje);
  const volverAbierto = abierto.volver || Boolean(errorVolver);

  if (cargando) {
    return <p role="status" className="mt-8 text-tinta-media">{t("casos.seguimiento.cargando")}</p>;
  }

  if (error) {
    return (
      <div className="mt-8">
        <p role="alert" className="font-bold text-rojo">{textoDeError(t, error)}</p>
        <EnlaceChico icono="deshacer" onClick={() => setIntento((n) => n + 1)}>
          {t("casos.seguimiento.volverACargar")}
        </EnlaceChico>
      </div>
    );
  }

  // Nada prendido en el negocio: una línea, y el lugar para prenderlos.
  if (!algunoPrendido) {
    return (
      <p className="mt-8 max-w-[65ch] text-apoyo text-tinta-media" data-avisos-apagados>
        {t("casos.alEntregar.apagados")}{" "}
        <Link href="/negocio/recordatorios" className="font-bold text-azul">
          {t("casos.alEntregar.prenderlos")}
        </Link>
      </p>
    );
  }

  // Prendidos, pero a este cliente no se le puede escribir.
  if (!conSeguimiento && !conVolver) {
    return (
      <p className="mt-8 max-w-[65ch] text-apoyo text-tinta-media" data-avisos-sin-cliente>
        {deBaja
          ? t("casos.alEntregar.pidioLaBaja", { nombre })
          : t(porMail ? "casos.alEntregar.faltaMail" : "casos.alEntregar.faltaTelefono", { nombre })}{" "}
        {cliente && !deBaja && (
          <Link href={`/clientes/${cliente.id}`} className="font-bold text-azul">
            {t(porMail ? "casos.detalle.cargarElMail" : "casos.detalle.corregirTelefono")}
          </Link>
        )}
      </p>
    );
  }

  const dias = Number(seguimiento.dias);

  return (
    <fieldset className="mt-8" disabled={guardando}>
      <legend className="mb-3 font-bold text-subtitulo">{t("casos.alEntregar.titulo")}</legend>

      <div className="flex flex-col gap-3">
        {conSeguimiento && (
          <Renglon
            id="aviso-seguimiento"
            marcado={Boolean(seguimiento.enviar)}
            alMarcar={(si) => alCambiarSeguimiento({ ...seguimiento, enviar: si })}
            titulo={t(porMail ? "casos.alEntregar.seguimientoMail" : "casos.alEntregar.seguimientoWhatsapp")}
            cuando={
              Number.isInteger(dias) && dias >= 0
                ? dias === 0
                  ? t("casos.alEntregar.enseguida")
                  : t("casos.alEntregar.enDias", { n: dias })
                : null
            }
            cambiar={t(plantilla ? "casos.alEntregar.cambiarDias" : "casos.alEntregar.cambiarDiasOMensaje")}
            abierto={seguimientoAbierto}
            alAbrir={() => setAbierto((a) => ({ ...a, seguimiento: !a.seguimiento }))}
          >
            <Campo
              id="seguimiento-entrega-dias"
              etiqueta={t("casos.seguimiento.cuantosDias")}
              ayuda={t("casos.seguimiento.cuantosDiasAyuda")}
              type="number" min="0" max="3650" step="1" inputMode="numeric"
              value={seguimiento.dias}
              error={errores.dias}
              onChange={(e) => alCambiarSeguimiento({ ...seguimiento, dias: e.target.value })}
            />
            {plantilla ? (
              <div data-plantilla-posventa>
                <p className="font-bold text-cuerpo">{t("casos.seguimiento.leVaALlegar")}</p>
                <div className="mt-2 max-w-[52ch] overflow-hidden rounded-campo border border-borde bg-tarjeta">
                  <p className="whitespace-pre-wrap p-3 text-etiqueta text-tinta [overflow-wrap:anywhere]">{plantilla.vista_previa}</p>
                  {conDetalle && (
                    <p className="flex items-center justify-center gap-2 border-t border-borde p-2 text-etiqueta font-bold text-azul">
                      <Icono nombre="ojo" className="size-4" />
                      {t("casos.seguimiento.botonDelDetalle")}
                    </p>
                  )}
                </div>
                <p className="mt-2 max-w-[65ch] text-apoyo text-tinta-suave">
                  {t(porMail ? "casos.seguimiento.textoAprobadoMail" : "casos.seguimiento.textoAprobado")}{" "}
                  <Link href="/negocio/recordatorios/cierre" className="font-bold text-azul underline">
                    {t("casos.seguimiento.irARecordatorios")}
                  </Link>
                </p>
              </div>
            ) : (
              <Campo
                id="seguimiento-entrega-mensaje"
                etiqueta={t("casos.seguimiento.mensaje")}
                ayuda={t("casos.alEntregar.mensajeAyuda")}
                error={errores.mensaje}
              >
                <textarea
                  id="seguimiento-entrega-mensaje" rows={5} maxLength={3000}
                  value={seguimiento.mensaje}
                  onChange={(e) => alCambiarSeguimiento({ ...seguimiento, mensaje: e.target.value })}
                  aria-invalid={errores.mensaje ? "true" : undefined}
                  aria-describedby={errores.mensaje ? "seguimiento-entrega-mensaje-error" : "seguimiento-entrega-mensaje-ayuda"}
                  className={`mt-2 block w-full resize-y rounded-campo border-2 bg-tarjeta p-4 text-cuerpo ${errores.mensaje ? "border-rojo" : "border-borde-fuerte"}`}
                />
              </Campo>
            )}
          </Renglon>
        )}

        {conVolver && (
          <Renglon
            id="aviso-volver"
            marcado={Boolean(volverEn)}
            alMarcar={(si) => {
              if (!si) return alCambiarVolver("");
              alCambiarVolver(fechaInicial ?? "");
              // Sin fecha típica del rubro, hay que elegirla: se abre el campo.
              if (!fechaInicial) setAbierto((a) => ({ ...a, volver: true }));
            }}
            titulo={t("casos.alEntregar.volver")}
            cuando={volverEn ? t("casos.alEntregar.elDia", { fecha: diaEnPalabras(volverEn, locale) }) : null}
            cambiar={t("casos.alEntregar.cambiarFecha")}
            abierto={volverAbierto}
            alAbrir={() => setAbierto((a) => ({ ...a, volver: !a.volver }))}
          >
            <CuandoVuelve
              valor={volverEn}
              alCambiar={alCambiarVolver}
              hoy={hoy}
              sugerencia={sugerencia}
              error={errorVolver}
              aviso={avisoVolver}
              disabled={guardando}
              sinNoVuelve
            />
          </Renglon>
        )}
      </div>

      <p className="mt-3 max-w-[65ch] text-apoyo text-tinta-suave">
        {t("casos.alEntregar.soloSiAcepto", { nombre })}
      </p>
    </fieldset>
  );
}

// Un mensaje: la casilla con qué es, abajo cuándo sale y el enlace para
// cambiarlo, y lo que se cambia, abierto sólo si se pidió.
function Renglon({ id, marcado, alMarcar, titulo, cuando, cambiar, abierto, alAbrir, children }) {
  return (
    <div className={`rounded-campo border p-3 sm:p-4 ${marcado ? "border-azul bg-azul-claro/40" : "border-borde bg-tarjeta"}`}>
      <label className="flex min-h-12 cursor-pointer items-center gap-3 font-bold text-cuerpo">
        <input
          type="checkbox"
          id={`${id}-marcar`}
          data-testid={`${id}-marcar`}
          checked={marcado}
          onChange={(e) => alMarcar(e.target.checked)}
          className="size-5 shrink-0 accent-azul"
        />
        {titulo}
      </label>
      {marcado && (
        <div className="ml-8 flex flex-wrap items-center gap-x-2 text-apoyo text-tinta-media">
          {cuando && <span>{cuando}</span>}
          {cuando && <span aria-hidden="true">·</span>}
          <button
            type="button"
            data-testid={`${id}-cambiar`}
            aria-expanded={abierto}
            onClick={alAbrir}
            className="inline-flex min-h-10 cursor-pointer items-center font-bold text-azul hover:underline"
          >
            {cambiar}
          </button>
        </div>
      )}
      {marcado && abierto && <div className="mt-3 ml-0 border-t border-borde pt-4 sm:ml-8">{children}</div>}
    </div>
  );
}
