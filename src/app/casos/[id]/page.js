"use client";

// "Ver cómo va un caso" (cartilla, sección 08).
//
// La abren el encargado y el equipo muchas veces por día, casi siempre desde
// el celular. Identificador, estado y "qué falta" tienen que entrar en la
// primera pantalla, sin scrollear.

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useDatos } from "@/lib/datos";
import { useAuth } from "@/lib/auth";
import { puede } from "@/lib/permisos";
import { useTitulo } from "@/lib/useTitulo";
import { useIdioma } from "@/lib/useIdioma";
import { textoDeError } from "@/lib/idioma";
import { conElementos } from "@/lib/conElementos";
import {
  ESTADOS,
  avanceDePasos,
  estaAbierto,
  pesos,
  queFalta,
  quedoTrabajoPendiente,
  quienLoTieneEnPalabras,
  sePuedeMarcarHecho,
} from "@/lib/estados";
import { cuando, cuantoHace, diaDeArgentina, diaEnPalabras, haceCuanto } from "@/lib/fechas";
import { cadaCuantoVuelve, comoSeIdentifica, vocabulario } from "@/lib/presets";
import {
  avisoAlAnotarVolver,
  avisoDeVolver,
  avisosDelCliente,
  errorDeVolverEn,
  faltanDatosDelNegocio,
  faltanParaElAvisoDeEstado,
  fechaSugerida,
  intervaloDeducido,
} from "@/lib/recordatorios";
import { recordatorioVolverDe, useConfiguracionSeguimiento } from "@/lib/useRecordatorioVolver";
import { presentacionEstado } from "@/lib/presentacion-estados";
import { hijosActivos } from "@/lib/modulos";
import { casoEnFrase, lineaDelCaso, subtituloDelCaso, tituloDelCaso } from "@/lib/nombres";
import { cobrosConLoDeAntes, cobrosDelCaso, cuentaDelCaso, descuentoDelCaso } from "@/lib/cobros";
import SelectorEstado from "@/componentes/SelectorEstado";
import AvisoAlCambiar from "@/componentes/AvisoAlCambiar";
import AvisosAlEntregar from "@/componentes/AvisosAlEntregar";
import CuandoVuelve from "@/componentes/CuandoVuelve";
import ListaDeRespuestas from "@/componentes/ListaDeRespuestas";
import { erroresSeguimiento, linkDelAvisoDeAvance, SEGUIMIENTO_VACIO } from "@/lib/seguimiento-whatsapp";
import SeccionCobros from "@/componentes/Cobros";
import { telefonoLegible, telefonoParaLlamar } from "@/lib/telefono";
import { linkDeWhatsAppA } from "@/lib/seguimiento";
import Icono from "@/componentes/Icono";
import {
  Boton,
  Campo,
  Cargando,
  ErrorGeneral,
  Tarjeta,
  TituloSeccion,
  Vacio,
  Volver,
  ConIcono,
  EnlaceChico,
} from "@/componentes/ui";

const EVENTOS_A_LA_VISTA = 5;


export default function VerCaso() {
  const { id } = useParams();
  const datos = useDatos();
  const { t, idioma, locale } = useIdioma();
  const { cargando, casos, clientes, empleados, pasos, eventos, insumos, negocio } = datos;
  const { usuario } = useAuth();
  // Cada bloque pide el permiso que le exige la base (058): trabajar el caso y
  // compartirlo, entregar y reabrir, cobrar, pedir insumos y asignar.
  const puedeCargar = puede(usuario, "avanzar_casos");
  const puedeEntregar = puede(usuario, "entregar_y_reabrir");
  const puedeCobrar = puede(usuario, "cobrar");
  // Pedir algo para el caso o marcar que llegó también mueve el caso: la API
  // pide los dos permisos.
  const puedePedir = puede(usuario, "editar_inventario") && puede(usuario, "avanzar_casos");
  const puedeDescontar = puede(usuario, "armar_presupuesto");
  const puedeAsignar = puede(usuario, "asignar_casos");
  const [eligiendo, setEligiendo] = useState(false);
  // Identificador del rubro y notas sueltas (SCRUM-51/52). El diagnóstico
  // vive ahora en la pantalla de los pasos.
  const [editandoIdent, setEditandoIdent] = useState(false);
  const [identificador, setIdentificador] = useState("");
  const [intentoIdent, setIntentoIdent] = useState(false);
  const [intentoNota, setIntentoNota] = useState(false);
  // Editar el caso: su nombre y lo que pidió el cliente (SCRUM-119). Sobre
  // un borrador, como la ficha de Mi negocio: "Cancelar" deshace de verdad.
  const [editandoCaso, setEditandoCaso] = useState(false);
  const [borradorCaso, setBorradorCaso] = useState({ nombre: "", servicio: "" });
  // Se tocó Guardar con algo mal: recién ahí se marca en rojo.
  const [intentoEdicion, setIntentoEdicion] = useState(false);
  const [anotando, setAnotando] = useState(false);
  const [historialEntero, setHistorialEntero] = useState(false);
  const [nota, setNota] = useState("");
  // Entregar abre el cobro en vez de cerrar de una (SCRUM-74). El monto no
  // arranca editable: confirmar lo aprobado es lo que pasa casi siempre, y
  // cambiarlo pide un toque más y su propio aviso.
  const [entregando, setEntregando] = useState(false);
  // Lo que la base contestó cuando no se pudo marcar un paso.
  const [errorPaso, setErrorPaso] = useState(null);
  // Lo que contestó la base si no se pudo entregar.
  const [errorEntrega, setErrorEntrega] = useState(null);
  const [cerrando, setCerrando] = useState(false);
  const [notificarCliente, setNotificarCliente] = useState(false);
  const [cambiandoEstado, setCambiandoEstado] = useState(false);
  // Generar el link desde "Notificar", para que el aviso de avance lo lleve (R-11).
  const [generandoLink, setGenerandoLink] = useState(false);
  const [errorLink, setErrorLink] = useState(null);
  const [seguimientoEntrega, setSeguimientoEntrega] = useState(SEGUIMIENTO_VACIO);
  // Cuándo le toca volver (R-1b): al entregar, y para corregirlo después.
  const [volverEn, setVolverEn] = useState("");
  const [corrigiendoVolver, setCorrigiendoVolver] = useState(false);
  const [guardandoVolver, setGuardandoVolver] = useState(false);
  const [errorVolver, setErrorVolver] = useState(null);
  // Cómo está el aviso de que le toca volver (R-2b): para decir, al anotar
  // la fecha, si se le va a avisar, y en el caso cerrado, cuándo sale.
  // La misma configuración dice si los avisos salen con plantilla, para
  // saber antes de cambiar el estado si al negocio le falta algún dato.
  const configSeguimiento = useConfiguracionSeguimiento();
  const recordatorioVolver = recordatorioVolverDe(configSeguimiento);
  // El estado que se eligió con "avisarle" marcado cuando el aviso no iba a
  // salir por falta de datos del negocio: { estado, faltan }. Se frena ahí y
  // se pregunta, en vez de cambiarlo y decir después que no salió.
  const [avisoSinDatos, setAvisoSinDatos] = useState(null);

  useEffect(() => {
    setNotificarCliente(false);
    setEntregando(false);
    setSeguimientoEntrega(SEGUIMIENTO_VACIO);
    setCorrigiendoVolver(false);
  }, [id]);

  // Lo que el cliente contestó a los avisos de este caso (R-10b), con el
  // aviso que contestaba cada vez. En el orden de la API, del primero al
  // último, como se lee una conversación; "Ver más" trae los siguientes.
  const [respuestas, setRespuestas] = useState({ lista: [], siguiente: null, error: null });
  // Las acciones cambian con cada dato nuevo: con la de la última vuelta,
  // el efecto corre al cambiar de caso y no con cada cambio de la pantalla.
  const acciones = useRef(datos);
  acciones.current = datos;
  const negocioId = negocio?.id;
  useEffect(() => {
    if (!negocioId) return;
    let vivo = true;
    setRespuestas({ lista: [], siguiente: null, error: null });
    acciones.current.leerRespuestasDelCaso(id, { limite: 50 }).then((r) => {
      if (!vivo) return;
      setRespuestas(r.ok ? { lista: r.respuestas, siguiente: r.siguiente, error: null } : { lista: [], siguiente: null, error: textoDeError(t, r.error) });
    });
    return () => { vivo = false; };
  }, [id, negocioId]);
  const verMasRespuestas = async () => {
    const r = await acciones.current.leerRespuestasDelCaso(id, { limite: 50, cursor: respuestas.siguiente });
    setRespuestas((antes) =>
      r.ok ? { lista: [...antes.lista, ...r.respuestas], siguiente: r.siguiente, error: null } : { ...antes, error: textoDeError(t, r.error) }
    );
  };

  const caso = casos.find((c) => c.id === id);
  useTitulo(caso ? tituloDelCaso(caso, t) : t("casos.detalle.caso"));

  if (cargando) return <Cargando />;
  if (!caso) {
    return (
      <Vacio icono="buscar" titulo={t("casos.detalle.noEncontrado")}>
        {conElementos(t("casos.detalle.noEsta"), {
          enlace: <Link href="/casos" className="font-bold text-azul">{t("casos.volver")}</Link>,
        })}
      </Vacio>
    );
  }

  const cliente = clientes.find((c) => c.id === caso.cliente_id);
  const nombreEstado = (estado) => presentacionEstado(negocio, estado, idioma).nombre;
  // El aviso de avance sale por el canal del cliente (083): si es de mail,
  // se ofrece por mail y hace falta el mail, no el teléfono.
  const avisos = avisosDelCliente(cliente);
  const porMail = avisos.canal === "email";
  const puedeNotificar = avisos.puede;
  // Sin link, el aviso de avance sale sin él: se dice antes y se ofrece generarlo.
  const sinLinkEnElAviso = notificarCliente && puedeNotificar ? linkDelAvisoDeAvance({ caso, pasos }, t) : null;
  const errorSeguimientoEntrega = Object.values(erroresSeguimiento(seguimientoEntrega, t))[0];

  // El día de hoy en Argentina, el mismo que usa la API para decidir si una
  // fecha ya pasó. Las fechas de volver son días, no instantes.
  const hoy = diaDeArgentina();
  const motivoVolver = errorDeVolverEn(volverEn, hoy, { t });
  // Qué va a pasar con el aviso de la fecha que se está anotando, y qué
  // pasó con el del caso cerrado.
  const avisoAlAnotar = motivoVolver ? null : avisoAlAnotarVolver({ volverEn, volver: recordatorioVolver, cliente, hoy }, { t, locale, idioma });
  const avisoVolver = avisoDeVolver({ caso, cliente, volver: recordatorioVolver, hoy }, { t, locale, idioma });
  // Sólo para un rubro sin intervalo típico: si el cliente ya vino tres
  // veces o más con un ritmo parejo, se le ofrece esa fecha.
  const sugerenciaVolver = cadaCuantoVuelve(negocio?.rubro)
    ? null
    : intervaloDeducido(
        casos.filter((c) => c.cliente_id === caso.cliente_id && c.id !== caso.id).map((c) => diaDeArgentina(c.abierto_en)),
        hoy
      );

  async function generarLinkDelAviso() {
    if (generandoLink) return;
    setErrorLink(null);
    setGenerandoLink(true);
    try {
      // compartirCaso() devuelve el mismo código si ya hubiera uno: nunca
      // genera otro, y el que el cliente tenga sigue andando.
      const r = await datos.compartirCaso(caso.id);
      if (!r.ok) return setErrorLink(textoDeError(t, r.error));
      datos.avisarExito(r.quedaEsperando
        ? t("casos.detalle.linkGeneradoEsperando")
        : t("casos.detalle.linkGenerado"));
    } finally {
      setGenerandoLink(false);
    }
  }

  async function cambiarEstadoDelCaso(nuevo, { sinAvisar = false } = {}) {
    if (cambiandoEstado || cerrando) return;
    const avisar = notificarCliente && puedeNotificar && !sinAvisar;
    const faltan = avisar ? faltanParaElAvisoDeEstado({ negocio, estado: nuevo, configuracion: configSeguimiento }) : [];
    if (faltan.length) return setAvisoSinDatos({ estado: nuevo, faltan });
    setAvisoSinDatos(null);
    setCambiandoEstado(true);
    try {
      await datos.cambiarEstado(caso.id, nuevo, { notificarCliente: avisar });
    } finally {
      setCambiandoEstado(false);
    }
  }
  const mios = pasos.filter((p) => p.caso_id === caso.id).sort((a, b) => a.orden - b.orden);
  const historial = eventos
    .filter((e) => e.caso_id === caso.id)
    .sort((a, b) => new Date(b.ocurrido_en) - new Date(a.ocurrido_en));
  const insumosDelCaso = insumos.filter((i) => i.caso_id === caso.id);

  const aprobado = mios.filter((p) => p.estado === "aprobado").reduce((s, p) => s + Number(p.monto), 0);
  const esperando = mios.filter((p) => p.estado === "esperando");
  const barra = ESTADOS[caso.estado].barra;
  const comoIdent = comoSeIdentifica(negocio?.rubro, idioma);
  const falta = queFalta(caso, { rubro: negocio?.rubro, pasos, insumos, cliente, idioma }, t);
  const aprobados = mios.filter((p) => p.estado === "aprobado");
  const avance = avanceDePasos(mios);
  // Los cobros de este caso y la cuenta contra lo aprobado (025). Un caso
  // puede tener varios: una seña y el resto.
  const cobrosDeEste = cobrosConLoDeAntes(cobrosDelCaso(datos.cobros ?? [], caso.id), caso);
  const descuento = descuentoDelCaso(caso, aprobado);
  const cuenta = cuentaDelCaso({ aprobado, cobros: cobrosDeEste, descuento });

  // Marcar el propio trabajo no es mover plata, así que el técnico también
  // puede — pero sólo sobre un caso que tiene asignado, que es la misma
  // frontera que ya usa la tabla "caso". La base hace cumplir las dos reglas
  // (021_paso_hecho.sql); esto es para no ofrecer un botón que va a fallar.
  const miFicha = empleados.find((e) => e.usuario_id === usuario?.id) ?? null;
  const puedoMarcar =
    puedeCargar || Boolean(miFicha && caso.responsable_id === miFicha.id);

  // Un caso cerrado es el registro de lo que pasó, no un borrador: no se le
  // cambian el diagnóstico ni los pasos sin volver a abrirlo primero. No queda
  // nada trabado, porque volver a abrirlo está a un toque acá abajo.
  const abierto = estaAbierto(caso);
  const sePuedeEditar = puedeCargar && abierto;
  const sePuedeAsignar = puedeAsignar && abierto;

  // Cómo se lee el encabezado (SCRUM-119). Lo que ya dice el título no se
  // repite en las líneas de abajo.
  const titulo = tituloDelCaso(caso, t);
  const subtitulo = subtituloDelCaso(caso, t);
  const identDistinto = caso.identificador && caso.identificador !== titulo;
  const lineaDeAbajo = lineaDelCaso(caso, cliente?.nombre, t);

  function abrirEdicionCaso() {
    setBorradorCaso({ nombre: caso.nombre ?? "", servicio: caso.servicio ?? "" });
    setIntentoEdicion(false);
    setEditandoCaso(true);
  }

  function guardarEdicionCaso() {
    setIntentoEdicion(true);
    if (motivoEdicionCaso) return document.getElementById("caso-servicio")?.focus();
    datos.editarCaso(caso.id, borradorCaso);
    setEditandoCaso(false);
    datos.avisarExito(t("casos.detalle.actualizado"));
  }

  // Lo que pidió el cliente no puede quedar vacío; el nombre sí, y vacío
  // quiere decir que el caso vuelve a verse con su número.
  const motivoEdicionCaso = !borradorCaso.servicio.trim() ? t("casos.detalle.escribiQueNecesita") : null;

  // Para "Pedir un repuesto para este caso": la palabra del rubro, y si el
  // negocio tiene la pantalla "En camino" adonde lleva.
  const { articulo } = vocabulario(negocio?.rubro, idioma);
  const conEnCamino = hijosActivos("inventario", negocio?.modulos_activos ?? []).some(
    (h) => h.clave === "en_camino"
  );

  // Qué paso del recorrido toca ahora (1 presupuesto, 2 trabajo, 3 cobro,
  // 4 entrega). Sin presupuesto pero con algo cobrado es un trabajo de
  // precio fijo: lo que sigue es entregar. Cerrado, todos están hechos.
  const pasoActual = !abierto ? 5
    : mios.length === 0 ? (cobrosDeEste.length > 0 ? 4 : 1)
      : aprobados.length === 0 ? 1
        : !avance.todoHecho ? 2
          : cuenta.falta > 0 ? 3 : 4;
  const estadoDelPaso = (n) => (n < pasoActual ? "hecho" : n === pasoActual ? "ahora" : "despues");

  // Abrir la entrega. Si falta cobrar, se llega desde "me lo paga después",
  // y el formulario lo dice arriba.
  function abrirEntrega() {
    setErrorEntrega(null);
    setSeguimientoEntrega(SEGUIMIENTO_VACIO);
    // La fecha la pone el bloque de avisos cuando sabe si el aviso de
    // volver sale (AvisosAlEntregar): con él apagado, no se anota.
    setVolverEn("");
    setEntregando(true);
  }

  return (
    <>
      <Volver href="/casos">{t("casos.volver")}</Volver>

      {/* Lo importante, sin scrollear: identificador, estado y qué falta.

          La tarjeta NO lleva overflow-hidden: el desplegable del estado sale
          de sus bordes y quedaba cortado al medio. El recorte estaba sólo
          para que la barra de color respetara las esquinas, así que la barra
          es el borde de arriba de la tarjeta (más grueso y de color): un
          borde sigue la curva solo, y cualquier menú que se abra acá adentro
          ya no se corta. */}
      <div
        className="rounded-tarjeta border border-borde bg-tarjeta"
        style={{ borderTopWidth: 6, borderTopColor: `var(--color-${barra.slice(3)})` }}
      >
        <div className="p-4 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            {/* El nombre es el título, y el número queda abajo en chiquito
                (SCRUM-119). Lo que ya dice el título no se repite abajo: un
                caso nombrado por la patente no dice "AB 123 CD · AB 123 CD",
                ni uno nombrado por el cliente lo nombra dos veces. */}
            {/* Mientras se edita, el formulario ocupa el lugar del título
                (abajo): antes se abría debajo de todo y quedaban "Qué falta" y
                los datos sueltos abajo del formulario (auditoría del caso). */}
          {/* Editar el caso (SCRUM-119). Guardar va con borde y no azul: esta
              pantalla ya tiene su botón azul, el del presupuesto, y la cartilla
              permite uno solo. */}
          {editandoCaso && sePuedeEditar ? (
            <div className="w-full max-w-[560px]">
              <Campo
                id="caso-nombre"
                etiqueta={t("casos.detalle.nombreDelCaso")}
                ayuda={t("casos.detalle.nombreDelCasoAyuda", { numero: caso.numero })}
                maxLength={80}
                autoComplete="off"
                value={borradorCaso.nombre}
                onChange={(e) => setBorradorCaso((b) => ({ ...b, nombre: e.target.value }))}
              />
              <Campo
                id="caso-servicio"
                etiqueta={t("casos.detalle.servicio")}
                ayuda={t("casos.detalle.servicioAyuda")}
                autoComplete="off"
                error={intentoEdicion ? motivoEdicionCaso : null}
                value={borradorCaso.servicio}
                onChange={(e) => setBorradorCaso((b) => ({ ...b, servicio: e.target.value }))}
              />
              <div className="flex flex-wrap gap-3">
                <Boton icono="check" onClick={guardarEdicionCaso}>
                  {t("casos.comun.guardar")}
                </Boton>
                <Boton variante="plano" onClick={() => setEditandoCaso(false)}>
                  {t("casos.comun.cancelar")}
                </Boton>
              </div>
            </div>
          ) : (
            <div className="min-w-0">
              <h1 className="text-ident">
                {titulo}
                {identDistinto && (
                  <span className="text-tinta-media"> · {caso.identificador}</span>
                )}
              </h1>
              {subtitulo && <p className="text-apoyo text-tinta-suave">{subtitulo}</p>}
              {lineaDeAbajo && <p className="mt-1 text-tinta-media">{lineaDeAbajo}</p>}
              {sePuedeEditar && !editandoCaso && (
                <EnlaceChico icono="pincel" onClick={abrirEdicionCaso}>
                  {t("casos.detalle.editar")}
                </EnlaceChico>
              )}
            </div>
          )}
            {/* El estado se cambia donde se lee. Antes había que leerlo acá
                arriba, bajar hasta "Cómo sigue" y buscar cuál de tres botones
                correspondía; ahora se toca el chip y se elige.

                Sólo mueve el caso entre los estados abiertos: entregar abre
                el formulario de cobro y tiene su botón, y de un caso cerrado
                se sale por "Volver a abrirlo". */}
            {/* Avisarle al cliente va adentro del menú del estado: es ahí donde
                se decide el cambio. Antes era una casilla suelta al lado del
                chip, con su explicación abajo, y competía con el título. */}
            {!editandoCaso && (
            <SelectorEstado
              estado={caso.estado}
              negocio={negocio}
              sePuedeCambiar={sePuedeEditar && !cambiandoEstado && !cerrando}
              alElegir={cambiarEstadoDelCaso}
              pie={
                <AvisoAlCambiar
                  marcado={notificarCliente && puedeNotificar}
                  puede={puedeNotificar}
                  porMail={porMail}
                  destino={avisos.destino}
                  cliente={cliente}
                  ocupado={cambiandoEstado || cerrando}
                  alCambiar={setNotificarCliente}
                  sinLink={sinLinkEnElAviso}
                  errorLink={errorLink}
                  generando={generandoLink}
                  alGenerar={generarLinkDelAviso}
                />
              }
            />
            )}
          </div>

          {/* El aviso no iba a salir: se dice antes de cambiar el estado, con
              lo que falta y dónde cargarlo, o se cambia sin avisarle. */}
          {avisoSinDatos && !editandoCaso && (
            <div role="alert" data-testid="caso-aviso-sin-datos" className="mt-4 rounded-campo border-2 border-espera bg-espera-fondo p-4">
              <ConIcono icono="alerta" className="gap-2 font-bold text-cuerpo text-espera">
                {t(porMail ? "casos.detalle.avisoNoSaleMail" : "casos.detalle.avisoNoSale", {
                  estado: nombreEstado(avisoSinDatos.estado),
                  nombre: cliente?.nombre?.split(" ")[0] ?? t("casos.comun.elCliente"),
                })}
              </ConIcono>
              <p className="mt-1 max-w-[65ch] text-tinta">{faltanDatosDelNegocio(avisoSinDatos.faltan, { t })}</p>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                <Link
                  href={`/negocio?volver=${encodeURIComponent(`/casos/${caso.id}`)}`}
                  data-testid="caso-aviso-sin-datos-completar"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-campo bg-azul px-6 font-bold text-cuerpo text-white hover:bg-azul-apretado"
                >
                  {t("recordatorios.plantillas.completar")}
                </Link>
                <EnlaceChico
                  enLinea
                  data-testid="caso-aviso-sin-datos-igual"
                  onClick={() => cambiarEstadoDelCaso(avisoSinDatos.estado, { sinAvisar: true })}
                >
                  {t("casos.detalle.pasarSinAvisar", { estado: nombreEstado(avisoSinDatos.estado) })}
                </EnlaceChico>
                <EnlaceChico enLinea onClick={() => setAvisoSinDatos(null)}>
                  {t("casos.detalle.dejarComoEsta")}
                </EnlaceChico>
              </div>
            </div>
          )}

          {!editandoCaso && (<>
          <p className="mt-4 text-cuerpo">
            {/* Derivado de los pasos y los insumos, no de lo guardado: así
                dice el próximo paso y no repite el chip de arriba. Se fue
                también la aclaración entre paréntesis del rubro: con un texto
                específico pasó a ser ruido, y en control final las dos salían
                del mismo lugar y se leía "Control antes de entregar (Control
                antes de entregar)". */}
            <span className="font-bold">{t("casos.detalle.queFalta")}</span> {falta}
          </p>

          {/* Los datos del caso, cada uno con su nombre arriba y su valor
              abajo. Antes eran frases sueltas con un ícono adelante, en tres
              columnas, y lo que se abría —elegir a quién asignarle— crecía
              adentro de su celda: la grilla se deformaba, los nombres del
              equipo quedaban flotando en el medio de la nada y los otros dos
              datos se iban al costado.

              Ahora la lista no se mueve: lo que se abre va abajo, a lo ancho
              de la tarjeta. Y el identificador dejó de ser un enlace suelto
              perdido al final para ser un dato más, en el lugar donde alguien
              lo va a buscar. */}
          <dl className="mt-5 grid gap-x-6 gap-y-4 @2xl:grid-cols-2">
            <Dato icono="persona" que={t("casos.detalle.quienLoTiene")}>
              {/* "Cambiar" es un enlace chico al lado del nombre: como botón
                  grande competía con el título y con el presupuesto. */}
              {quienLoTieneEnPalabras(caso, empleados, t)}
              {sePuedeAsignar && (
                <>
                  {" · "}
                  <EnlaceChico data-testid="caso-asignar" aria-expanded={eligiendo} onClick={() => setEligiendo((v) => !v)} enLinea>
                    {caso.responsable_id ? t("casos.detalle.cambiar") : t("casos.detalle.asignarAlguien")}
                  </EnlaceChico>
                </>
              )}
            </Dato>

            <Dato icono="nota" que={comoIdent.nombre}>
              {caso.identificador || (
                <span className="text-tinta-suave">{t("casos.detalle.sinCargar")}</span>
              )}
              {sePuedeEditar && !editandoIdent && (
                <>
                  {" · "}
                  <EnlaceChico
                    enLinea
                    onClick={() => {
                      setIdentificador(caso.identificador ?? "");
                      setIntentoIdent(false);
                      setEditandoIdent(true);
                    }}
                  >
                    {caso.identificador ? t("casos.detalle.corregir") : t("casos.detalle.cargar", { identificador: comoIdent.enFrase })}
                  </EnlaceChico>
                </>
              )}
            </Dato>

            <Dato icono="reloj" que={t("casos.detalle.cuandoEntro")}>
              {haceCuanto(caso.abierto_en, t)}
            </Dato>

            {/* El teléfono es lo único de esta lista que se toca, y llamar al
                cliente es lo que se hace apurado y con una mano: el área
                táctil es todo el renglón y no sólo los dígitos. */}
            {/* El número como texto, y al lado qué se puede hacer con él. Antes
                el número entero era un enlace que llamaba, y no se sabía qué
                iba a pasar al tocarlo (auditoría del caso). */}
            {cliente?.telefono && (
              <Dato icono="telefono" que={t("casos.detalle.telefono")}>
                <span className="tabular-nums">{telefonoLegible(cliente.telefono)}</span>
                <span className="-ml-2 flex flex-wrap gap-x-1">
                  <a
                    href={`tel:${telefonoParaLlamar(cliente.telefono)}`}
                    className="inline-flex min-h-12 items-center gap-1.5 rounded-campo px-2 text-etiqueta font-bold text-azul hover:bg-azul-claro"
                  >
                    <Icono nombre="telefono" className="size-5" />
                    {t("casos.detalle.llamar")}
                  </a>
                  {linkDeWhatsAppA(cliente.telefono) && (
                    <a
                      href={linkDeWhatsAppA(cliente.telefono)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-12 items-center gap-1.5 rounded-campo px-2 text-etiqueta font-bold text-azul hover:bg-azul-claro"
                    >
                      <Icono nombre="whatsapp" className="size-5" />
                      {t("casos.detalle.escribirle")}
                    </a>
                  )}
                </span>
              </Dato>
            )}

            {/* Compartido o no, sin botones: los controles viven en la
                pantalla de los pasos, que es donde está lo que se manda. Acá
                alcanza con saber si el cliente ya lo miró, que es lo que dice
                si hace falta llamarlo. */}
            {caso.seguimiento_codigo && (
              <Dato icono="sobre" que={t("casos.detalle.linkDelCliente")}>
                {caso.seguimiento_visto_en
                  ? t("casos.detalle.loAbrio", { cuando: cuantoHace(caso.seguimiento_visto_en, t) })
                  : t("casos.detalle.compartido")}
              </Dato>
            )}
          </dl>

          {/* Lo que se abre, abajo y a lo ancho. Adentro de la grilla
              deformaba la fila entera. */}
          {eligiendo && sePuedeAsignar && (
            <div className="mt-4 rounded-tarjeta bg-superficie p-4">
              <p className="font-bold text-cuerpo">{t("casos.detalle.quienLoVaAAtender")}</p>
              {empleados.length === 0 ? (
                <p className="mt-1 max-w-[65ch] text-tinta-media">
                  {conElementos(t("casos.detalle.sinEquipo"), {
                    enlace: (
                      <Link href="/equipo" className="font-bold text-azul">
                        {t("casos.detalle.equipo")}
                      </Link>
                    ),
                  })}
                </p>
              ) : (
                <>
                  <p className="mt-1 max-w-[65ch] text-tinta-media">
                    {t("casos.detalle.alElegir", { estado: nombreEstado("en_proceso").toLowerCase() })}
                  </p>
                  <ul className="mt-3 flex flex-wrap gap-2.5">
                    {empleados.map((e) => (
                      <li key={e.id}>
                        <Boton
                          variante={e.id === caso.responsable_id ? "borde" : "neutro"}
                          icono="persona"
                          data-testid={`caso-asignar-opcion-${e.nombre}`}
                          onClick={() => {
                            datos.asignarResponsable(caso.id, e.id);
                            datos.avisarExito(t("casos.detalle.loAtiende", { caso: casoEnFrase(caso, t), nombre: e.nombre }));
                            setEligiendo(false);
                          }}
                        >
                          {e.nombre}
                        </Boton>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <div className="mt-3">
                <Boton variante="plano" onClick={() => setEligiendo(false)}>
                  {t("casos.detalle.dejarloComoEsta")}
                </Boton>
              </div>
            </div>
          )}

          {/* El identificador —la patente, el DNI, el número de serie— es
              cómo se reconoce el caso, no un diagnóstico: vive acá arriba, al
              lado del número, y se carga y se corrige acá (auditoría, H2). */}
          {editandoIdent && sePuedeEditar && (
            <div className="mt-4 max-w-[320px]">
              <Campo
                id="identificador"
                etiqueta={comoIdent.nombre}
                ayuda={t("casos.detalle.identificadorAyuda", { ejemplo: comoIdent.ejemplo })}
                autoComplete="off"
                error={intentoIdent && !identificador.trim() ? t("casos.detalle.escribiIdentificador", { identificador: comoIdent.enFrase }) : null}
                value={identificador}
                onChange={(e) => setIdentificador(e.target.value)}
              />
              <div className="flex flex-wrap gap-3">
                <Boton
                  icono="check"
                  onClick={() => {
                    setIntentoIdent(true);
                    if (!identificador.trim()) return document.getElementById("identificador")?.focus();
                    datos.ponerIdentificador(caso.id, identificador.trim());
                    // "Cambiamos" y no "quedó corregida": el artículo de
                    // enFrase cambia con el rubro y el adjetivo no concuerda
                    // ("corregida la patente", pero "corregido el DNI").
                    datos.avisarExito(
                      caso.identificador
                        ? t("casos.detalle.identificadorCambiado", { identificador: comoIdent.enFrase, caso: casoEnFrase(caso, t) })
                        : t("casos.detalle.identificadorCargado", { identificador: comoIdent.enFrase, caso: casoEnFrase(caso, t) })
                    );
                    setEditandoIdent(false);
                  }}
                >
                  {t("casos.comun.guardar")}
                </Boton>
                <Boton variante="plano" onClick={() => setEditandoIdent(false)}>
                  {t("casos.comun.dejarlo")}
                </Boton>
              </div>
            </div>
          )}

          </>)}
        </div>
      </div>

      {/* EL RECORRIDO DEL CASO (auditoría del caso). Presupuesto, trabajo,
          cobro y entrega, numerados y en el orden en que pasan. Antes eran
          secciones sueltas —un botón azul al presupuesto, una lista, "Cobros",
          "Terminar el caso"— y nada decía que el cobro sale de lo que el
          cliente aprobó: parecían trámites aparte. Ahora el paso que toca va
          resaltado, los que vienen en gris, y el cobro arranca de lo aprobado.
          Todos se pueden usar en cualquier momento: el resaltado orienta, no
          traba. */}
      <TituloSeccion className="mt-12">{t("casos.recorrido.titulo")}</TituloSeccion>
      <ol className="flex flex-col">
        <PasoDelRecorrido n={1} titulo={t("casos.recorrido.presupuesto")} estado={estadoDelPaso(1)}>
          {mios.length === 0 ? (
            <p className="max-w-[65ch] text-tinta-media">
              {sePuedeEditar ? t("casos.recorrido.sinPresupuesto") : t("casos.recorrido.sinPresupuestoVer")}
            </p>
          ) : (
            <p className="max-w-[65ch] text-cuerpo">
              {aprobado > 0
                ? conElementos(t("casos.recorrido.aprobo"), {
                    nombre: cliente?.nombre?.split(" ")[0] ?? t("casos.comun.elCliente"),
                    monto: <span className="font-bold">{pesos(aprobado, locale)}</span>,
                  })
                : t("casos.recorrido.nadaAprobado")}
              {esperando.length > 0 && abierto && (
                <span className="block text-tinta-media">
                  {t("casos.recorrido.esperan", { n: esperando.length })}
                </span>
              )}
            </p>
          )}
          {estadoDelPaso(1) === "ahora" ? (
            <Link href={`/casos/${caso.id}/pasos`} className="mt-4 block sm:inline-block">
              <span className="flex min-h-14 items-center justify-center gap-2 rounded-campo bg-azul px-6 font-bold text-cuerpo text-white hover:bg-azul-apretado sm:min-h-12">
                <Icono nombre="nota" />
                {mios.length === 0 && sePuedeEditar ? t("casos.detalle.armarPresupuesto") : t("casos.detalle.verPasos")}
              </span>
            </Link>
          ) : (
            <Link href={`/casos/${caso.id}/pasos`} className="mt-2 inline-flex min-h-12 items-center gap-1.5 text-etiqueta font-bold text-azul hover:underline">
              <Icono nombre="nota" className="size-5" />
              {sePuedeEditar && abierto ? t("casos.recorrido.verOSumar") : t("casos.detalle.verPasos")}
            </Link>
          )}
        </PasoDelRecorrido>

        <PasoDelRecorrido n={2} titulo={t("casos.recorrido.trabajo")} estado={estadoDelPaso(2)}>
          {aprobados.length === 0 && (
            <p className="max-w-[65ch] text-tinta-media">{t("casos.recorrido.sinTrabajo")}</p>
          )}
          {/* Lo que el cliente ya aprobó, que es la lista de trabajo del
              técnico. Estaba un toque más adentro, en la pantalla de los
              pasos, y es lo primero que se viene a mirar. */}
          {aprobados.length > 0 && (
            <div>
              <p className="font-bold text-cuerpo">
                {t("casos.detalle.loQueHayQueHacer")}{" "}
                <span className="font-normal text-apoyo text-tinta-suave">
                  {t("casos.detalle.hechos", { hechos: avance.hechos, aprobados: avance.aprobados })}
                </span>
              </p>
              <ul className="mt-2 divide-y divide-borde rounded-campo border border-borde">
                {aprobados.map((p) => {
                  const hecho = Boolean(p.hecho_en);
                  const sePuede = puedoMarcar && sePuedeMarcarHecho(p, caso);

                  /* Hecho y pendiente se distinguen por tres cosas y no sólo
                     por el color: el ícono cambia de círculo vacío a tilde,
                     aparece la palabra "Hecho" y el nombre se pone gris. En
                     blanco y negro se sigue leyendo (cartilla, 02). */
                  const adentro = (
                    <>
                      <span
                        className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full ${
                          hecho ? "bg-completo-fondo text-completo" : "bg-superficie text-tinta-suave"
                        }`}
                      >
                        <Icono nombre={hecho ? "listo" : "circulo"} className="size-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span
                          className={`block font-bold ${hecho ? "text-tinta-suave line-through" : ""}`}
                        >
                          {p.nombre}
                        </span>
                        {hecho ? (
                          <span className="block text-apoyo font-bold text-completo">{t("casos.detalle.hecho")}</span>
                        ) : (
                          p.descripcion && (
                            <span className="block text-apoyo text-tinta-suave">
                              {p.descripcion}
                            </span>
                          )
                        )}
                      </span>
                      <span className="shrink-0 font-bold tabular-nums">{pesos(p.monto, locale)}</span>
                    </>
                  );

                  return (
                    <li key={p.id}>
                      {sePuede ? (
                        <button
                          type="button"
                          aria-pressed={hecho}
                          aria-label={
                            hecho
                              ? t("casos.detalle.estaHecho", { nombre: p.nombre })
                              : t("casos.detalle.marcarHecho", { nombre: p.nombre })
                          }
                          onClick={async () => {
                            const r = await datos.marcarPasoHecho(p.id, !hecho);
                            if (!r.ok) return setErrorPaso(textoDeError(t, r.error));
                            setErrorPaso(null);
                            if (r.cambio && !hecho) datos.avisarExito(t("casos.detalle.quedoHecho", { nombre: p.nombre }));
                          }}
                          className="flex w-full min-h-12 cursor-pointer items-start gap-3 px-4 py-3 text-left hover:bg-superficie"
                        >
                          {adentro}
                        </button>
                      ) : (
                        <div className="flex items-start gap-3 px-4 py-3">{adentro}</div>
                      )}
                    </li>
                  );
                })}
              </ul>

              {errorPaso && (
                <div className="mt-3">
                  <ErrorGeneral>{errorPaso}</ErrorGeneral>
                </div>
              )}

              {/* El camino de vuelta (flujo, punto 10). Se controló todo y
                  justo ahí apareció otra cosa: se sumó un paso, el cliente
                  lo aprobó, y el caso quedó diciendo "control final" con
                  trabajo nuevo adentro.

                  Acá se avisa y se ofrece volver, no se corrige solo: puede
                  ser que el paso nuevo se haga después de entregar, y eso lo
                  decide quien está mirando. Cuando el que aprueba es el
                  cliente desde el link no hay nadie mirando, y ahí sí el
                  caso vuelve solo (022_el_cliente_destraba.sql). */}
              {quedoTrabajoPendiente(caso, mios) && abierto && (
                <div className="mt-3 rounded-tarjeta border-2 border-espera bg-espera-fondo p-4">
                  <ConIcono icono="alerta" grande className="gap-2 font-bold text-cuerpo text-espera">{t("casos.detalle.quedoTrabajo")}</ConIcono>
                  <p className="mt-1 max-w-[65ch] text-tinta-media">
                    {t("casos.detalle.quedoTrabajoTexto", { estado: nombreEstado("revision_final"), n: avance.faltan })}
                  </p>
                  <div className="mt-4">
                    <Boton
                      icono="llave"
                      disabled={cambiandoEstado || cerrando}
                      onClick={() =>
                        cambiarEstadoDelCaso("en_proceso")
                      }
                    >
                      {t("casos.detalle.volverloA", { estado: nombreEstado("en_proceso") })}
                    </Boton>
                  </div>
                </div>
              )}

              {/* Lo ofrece, no lo hace solo: terminar el trabajo y decidir que
                  está para controlar son dos cosas, y la segunda la decide
                  una persona. */}
              {avance.todoHecho && abierto && caso.estado !== "revision_final" && (
                <div className="mt-3 rounded-tarjeta bg-superficie p-4">
                  <p className="font-bold text-cuerpo">{t("casos.detalle.terminasteTodo")}</p>
                  <p className="mt-1 max-w-[65ch] text-tinta-media">
                    {t("casos.detalle.terminasteTodoTexto", { n: avance.aprobados, estado: nombreEstado("revision_final") })}
                  </p>
                  <div className="mt-4">
                    <Boton
                      icono="nota"
                      disabled={cambiandoEstado || cerrando}
                      onClick={() =>
                        cambiarEstadoDelCaso("revision_final")
                      }
                    >
                      {t("casos.detalle.pasarloA", { estado: nombreEstado("revision_final") })}
                    </Boton>
                  </div>
                </div>
              )}
            </div>
          )}


          {/* Lo que falta que llegue, y pedir algo para este caso: es parte
              del trabajo. */}
          {abierto && puedePedir && (insumosDelCaso.some((i) => i.estado !== "en_stock") || conEnCamino) && (
            <div className="mt-4 flex flex-wrap items-start gap-3">
          {insumosDelCaso
            .filter((i) => i.estado !== "en_stock")
            .map((i) => (
              <Boton key={i.id} icono="camion" onClick={() => datos.marcarInsumoLlegado(i.id)}>
                {t("casos.detalle.marcarLlego", { nombre: i.nombre.toLowerCase() })}
              </Boton>
            ))}
          {conEnCamino && (
            <Link
              href={`/inventario/en-camino?caso=${caso.id}`}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-campo border-2 border-azul bg-tarjeta px-6 font-bold text-cuerpo text-azul hover:bg-azul-claro"
            >
              <Icono nombre="mas" className="size-6" />
              {t("casos.detalle.pedirParaElCaso", { articulo: articulo.un() })}
            </Link>
          )}
            </div>
          )}
        </PasoDelRecorrido>

        <PasoDelRecorrido n={3} titulo={t("casos.recorrido.cobro")} estado={estadoDelPaso(3)}>
          <SeccionCobros
            caso={caso}
            aprobado={aprobado}
            cobros={cobrosDeEste}
            descuento={descuento}
            puedeCargar={puedeCobrar}
            puedeDescontar={puedeDescontar}
            datos={datos}
            cliente={cliente}
            negocio={negocio}
            destacar={estadoDelPaso(3) === "ahora"}
          />
        </PasoDelRecorrido>

        <PasoDelRecorrido n={4} titulo={t("casos.recorrido.entrega")} estado={estadoDelPaso(4)} ultimo>
          {!abierto ? (
            <>
            <ConIcono icono="listo" grande className="mb-2 gap-2 font-bold text-completo">{t("casos.detalle.cerrado")}</ConIcono>
            <p className="max-w-[65ch] text-tinta-media">
              {caso.cobrado != null
                ? t("casos.detalle.seEntregoCobro", { monto: pesos(Number(caso.cobrado), locale) })
                : t("casos.detalle.seEntrego")}
              {aprobado > 0 && cuenta.falta > 0 && (
                <>
                  {" "}
                  {conElementos(t("casos.detalle.faltaCobrarResto"), {
                    falta: (
                      <span className="font-bold text-espera">
                        {t("casos.detalle.faltaCobrar", { monto: pesos(cuenta.falta, locale) })}
                      </span>
                    ),
                  })}
                </>
              )}{" "}
              {t("casos.detalle.cerradoNoSeCambia")}
            </p>
            {/* Nada es definitivo: se puede haber cerrado de más. Es la única
                acción que queda en un caso cerrado, así que se ve como un
                botón y no como un enlace perdido al final. */}
            {/* Cuándo le toca volver (R-1b): se anota al entregar y se
                corrige acá, con el caso cerrado. Es lo único que la API deja
                cambiar en un caso entregado. */}
            <div className="mt-6 border-t border-borde pt-6">
              {!corrigiendoVolver ? (
                <>
                  <p className="text-cuerpo">
                    {caso.volver_en ? (
                      conElementos(t("casos.detalle.leTocaVolver"), {
                        fecha: <span className="font-bold">{diaEnPalabras(caso.volver_en, locale)}</span>,
                      })
                    ) : (
                      t("casos.detalle.noAnotasteVolver")
                    )}
                  </p>
                  {/* Cuándo le sale el aviso, o por qué no sale (R-2b). Con
                      la baja no se dice nada: la ficha ya lo dice. */}
                  {avisoVolver && (
                    <p className="mt-2 flex max-w-[65ch] items-start gap-2 text-tinta-media">
                      <Icono nombre="reloj" className="mt-1 size-5 shrink-0" />
                      <span>{avisoVolver.frase}</span>
                    </p>
                  )}
                  {puedeCargar && (
                    <div className="mt-3">
                      <Boton
                        variante="borde"
                        icono="calendario"
                        data-testid="caso-volver-fecha"
                        onClick={() => {
                          setVolverEn(caso.volver_en ?? "");
                          setErrorVolver(null);
                          setCorrigiendoVolver(true);
                        }}
                      >
                        {caso.volver_en ? t("casos.detalle.cambiarFecha") : t("casos.detalle.anotarCuandoVuelve")}
                      </Boton>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <CuandoVuelve
                    id="volver-en-cerrado"
                    valor={volverEn}
                    alCambiar={setVolverEn}
                    hoy={hoy}
                    sugerencia={sugerenciaVolver}
                    error={motivoVolver}
                    aviso={avisoAlAnotar}
                    disabled={guardandoVolver}
                  />
                  {errorVolver && (
                    <ConIcono icono="alerta" grande role="alert" className="mb-4 gap-2 font-bold text-rojo">{errorVolver}</ConIcono>
                  )}
                  <div className="flex flex-wrap gap-3">
                    <Boton
                      variante="borde"
                      icono="listo"
                      data-testid="caso-volver-fecha-guardar"
                      disabled={guardandoVolver}
                      onClick={async () => {
                        // La fecha mal ya está en rojo en el campo.
                        if (motivoVolver) return document.getElementById("volver-en-cerrado")?.focus();
                        setErrorVolver(null);
                        setGuardandoVolver(true);
                        const r = await datos.corregirVolverEn(caso.id, volverEn);
                        setGuardandoVolver(false);
                        if (!r.ok) return setErrorVolver(textoDeError(t, r.error));
                        datos.avisarExito(
                          r.caso.volver_en
                            ? t("casos.detalle.fechaGuardada", { fecha: diaEnPalabras(r.caso.volver_en, locale) })
                            : t("casos.detalle.fechaSacada")
                        );
                        setCorrigiendoVolver(false);
                      }}
                    >
                      {guardandoVolver ? t("casos.comun.guardando") : t("casos.detalle.guardarFecha")}
                    </Boton>
                    <Boton
                      variante="plano"
                      disabled={guardandoVolver}
                      onClick={() => setCorrigiendoVolver(false)}
                    >
                      {t("casos.comun.mejorNo")}
                    </Boton>
                  </div>
                </>
              )}
            </div>

            {puedeEntregar && (
              <div className="mt-4">
                <Boton
                  variante="neutro"
                  icono="deshacer"
                  data-testid="caso-reabrir"
                  onClick={() =>
                    datos.cambiarEstado(caso.id, "en_proceso")
                  }
                >
                  {t("casos.detalle.volverAAbrirlo")}
                </Boton>
              </div>
            )}
            </>
          ) : !puedeEntregar ? (
            <p className="max-w-[65ch] text-tinta-media">{t("casos.recorrido.entregaSinPermiso")}</p>
          ) : !entregando ? (
            // No se entrega con plata sin cobrar sin decirlo: si falta, el
            // botón no está y lo que hay es la salida a propósito, "me lo
            // paga después" (auditoría del caso).
            cuenta.falta > 0 ? (
              <>
                <p className="max-w-[65ch] text-tinta-media">
                  {conElementos(t("casos.recorrido.faltaCobrar"), {
                    monto: <span className="font-bold text-tinta">{pesos(cuenta.falta, locale)}</span>,
                  })}
                </p>
                <EnlaceChico icono="listo" data-testid="caso-entregar-debe" onClick={() => abrirEntrega()}>
                  {t("casos.recorrido.entregarIgual")}
                </EnlaceChico>
              </>
            ) : (
              <>
                <p className="max-w-[65ch] text-tinta-media">
                  {aprobado === 0 && cobrosDeEste.length === 0
                    ? t("casos.recorrido.sinCobroSinPresupuesto")
                    : cliente?.nombre
                      ? t("casos.detalle.entregaTexto", { nombre: cliente.nombre.split(" ")[0] })
                      : t("casos.detalle.entregaTextoSinNombre")}
                </p>
                <div className="mt-4">
                  <Boton
                    variante={estadoDelPaso(4) === "ahora" ? "principal" : "borde"}
                    icono="listo"
                    data-testid="caso-entregar"
                    onClick={() => abrirEntrega()}
                  >
                    {t("casos.detalle.entregar")}
                  </Boton>
                </div>
              </>
            )
          ) : (
            <>
              <p className="mb-4 font-bold text-cuerpo">{t("casos.recorrido.alEntregar")}</p>
              {cuenta.falta > 0 && (
                <ConIcono icono="alerta" className="mb-6 gap-2 rounded-campo bg-espera-fondo p-3 text-espera">
                  {conElementos(t("casos.recorrido.quedaDebiendo"), {
                    monto: <span className="font-bold">{pesos(cuenta.falta, locale)}</span>,
                  })}
                </ConIcono>
              )}
                {/* Lo que se le manda después: sólo lo que está prendido y le
                    puede llegar. Un aviso apagado no pide ni fecha ni texto. */}
                <div className="mb-6">
                  <AvisosAlEntregar
                    key={caso.id}
                    datos={datos}
                    cliente={cliente}
                    conSeguimiento={puedeCargar}
                    seguimiento={seguimientoEntrega}
                    alCambiarSeguimiento={setSeguimientoEntrega}
                    volverEn={volverEn}
                    alCambiarVolver={setVolverEn}
                    fechaInicial={fechaSugerida({ rubro: negocio?.rubro, hoy })}
                    hoy={hoy}
                    sugerencia={sugerenciaVolver}
                    errorVolver={motivoVolver}
                    avisoVolver={avisoAlAnotar}
                    guardando={cerrando || cambiandoEstado}
                  />
                </div>

                {errorEntrega && (
                  <ConIcono icono="alerta" grande role="alert" className="mb-4 gap-2 font-bold text-rojo">{errorEntrega}</ConIcono>
                )}

                <div className="flex flex-wrap gap-3">
                  <Boton
                    variante="principal"
                    icono="listo"
                    data-testid="caso-entrega-confirmar"
                    disabled={cerrando || cambiandoEstado}
                    onClick={async () => {
                      // Los campos ya muestran en rojo lo que está mal: el
                      // botón no se apaga, lleva al primero.
                      if (motivoVolver) return document.getElementById("volver-en")?.focus();
                      if (errorSeguimientoEntrega) {
                        return document.getElementById(
                          erroresSeguimiento(seguimientoEntrega, t).dias ? "seguimiento-entrega-dias" : "seguimiento-entrega-mensaje"
                        )?.focus();
                      }
                      // El cobro ya no se pide acá: se hizo en el paso 3.
                      // Si se entrega con algo sin cobrar, es porque se
                      // eligió "me lo paga después".
                      const monto = null;
                      setErrorEntrega(null);

                      setCerrando(true);
                      const r = await datos.entregarCaso({
                        casoId: caso.id,
                        monto,
                        medio: null,
                        resto: "despues",
                        seguimiento: seguimientoEntrega,
                        volverEn,
                      });
                      setCerrando(false);
                      if (!r.ok) {
                        return setErrorEntrega(textoDeError(t, r.error));
                      }
                      const entregado = r.falta > 0
                        ? t("casos.detalle.entregadoFalta", { caso: casoEnFrase(caso, t), falta: pesos(r.falta, locale) })
                        : monto > 0
                          ? t("casos.detalle.entregadoCobrado", { caso: casoEnFrase(caso, t) })
                          : t("casos.detalle.entregado", { caso: casoEnFrase(caso, t) });
                      // Si el cliente pidió no recibir avisos, se dice acá
                      // mismo: es parte de cómo quedó, no un problema.
                      datos.avisarExito(r.noSeAviso ? `${entregado} ${r.noSeAviso}` : entregado);
                      setEntregando(false);
                    }}
                  >
                    {cerrando ? t("casos.recorrido.entregando") : t("casos.detalle.siEntregarYCerrar")}
                  </Boton>
                  <Boton
                    variante="plano"
                    disabled={cerrando}
                    onClick={() => {
                      setErrorEntrega(null);
                      setEntregando(false);
                    }}
                  >
                    {t("casos.comun.mejorNo")}
                  </Boton>
                </div>
            </>
          )}
        </PasoDelRecorrido>
      </ol>

      {/* El diagnóstico se mudó a la pantalla de los pasos (flujo, 3.2).
          Revisar y presupuestar son el mismo momento de trabajo, y estaban
          partidos en dos pantallas: se escribía acá qué se encontró y había
          que irse a otro lado a cargar lo que hay que hacer con eso. */}

      {/* Sin respuestas no hay sección: una vacía no dice nada que sirva. */}
      {(respuestas.lista.length > 0 || respuestas.error) && (
        <section data-respuestas-del-caso className="mt-12">
          <TituloSeccion>{t("casos.detalle.loQueContesto")}</TituloSeccion>
          {respuestas.lista.length > 0 && <ListaDeRespuestas respuestas={respuestas.lista} rubro={negocio?.rubro} />}
          {respuestas.error && <p className="mt-2 text-tinta-media">{textoDeError(t, respuestas.error)}</p>}
          {respuestas.siguiente && (
            <Boton variante="plano" icono="flecha-abajo" className="mt-3" onClick={verMasRespuestas}>
              {t("respuestas.verMas")}
            </Boton>
          )}
          {/* Acá sólo lo de este caso. La conversación entera (con lo que le
              mandamos, y para contestarle) está en la ficha del cliente. */}
          {cliente && (
            <Link
              href={`/clientes/${cliente.id}#conversacion-whatsapp`}
              data-ir-a-la-conversacion
              className="mt-3 inline-flex min-h-12 items-center gap-2 rounded-campo border-2 border-azul bg-tarjeta px-4 font-bold text-azul hover:bg-azul-claro"
            >
              <Icono nombre="chat" className="size-5" />
              {t("casos.detalle.verConversacion", { nombre: cliente.nombre.split(" ")[0] })}
            </Link>
          )}
        </section>
      )}

      {/* mb-4: en celular el botón baja a su propia línea y quedaba pegado
          a la nota o al historial que siguen. */}
      <div className="mt-12 mb-4 flex flex-wrap items-center justify-between gap-3">
        <TituloSeccion className="mb-0">{t("casos.detalle.loQuePaso")}</TituloSeccion>
        {puedeCargar && (
          <Boton icono="nota" onClick={() => setAnotando((v) => !v)}>
            {anotando ? t("casos.comun.cerrar") : t("casos.detalle.anotarAlgo")}
          </Boton>
        )}
      </div>

      {/* Una nota suelta se agrega al historial: no pisa nada de lo anterior. */}
      {anotando && puedeCargar && (
        <Tarjeta className="mb-4">
          <label htmlFor="nota" className="block font-bold text-cuerpo">
            {t("casos.detalle.queQueresAnotar")}
          </label>
          <p className="mt-1 mb-2 text-apoyo text-tinta-suave">
            {t("casos.detalle.notaApoyo")}
          </p>
          <textarea
            id="nota"
            rows={3}
            value={nota}
            onChange={(e) => setNota(e.target.value)}
            placeholder={t("casos.detalle.notaEjemplo")}
            aria-invalid={intentoNota && !nota.trim() ? "true" : undefined}
            aria-describedby={intentoNota && !nota.trim() ? "nota-error" : undefined}
            className={`block w-full rounded-campo border-2 bg-tarjeta p-4 text-cuerpo placeholder:text-tinta-suave ${intentoNota && !nota.trim() ? "border-rojo" : "border-borde-fuerte"}`}
          />
          {intentoNota && !nota.trim() && (
            <p id="nota-error" className="mt-2 flex items-start gap-2 font-bold text-rojo">
              <Icono nombre="alerta" className="mt-0.5 size-5 shrink-0" />
              {t("casos.detalle.escribiLaNota")}
            </p>
          )}
          <div className="mt-3">
            <Boton
              icono="check"
              onClick={() => {
                setIntentoNota(true);
                if (!nota.trim()) return document.getElementById("nota")?.focus();
                setIntentoNota(false);
                datos.anotarNota(caso.id, nota.trim());
                datos.avisarExito(t("casos.detalle.notaAnotada"));
                setNota("");
                setAnotando(false);
              }}
            >
              {t("casos.detalle.anotarlo")}
            </Boton>
          </div>
        </Tarjeta>
      )}

      {/* Los cinco más recientes, y el resto a pedido. Un caso de dos
          semanas deja veinte eventos, y en el celular todo lo que estaba
          debajo quedaba a un scroll que nadie hace (auditoría, H8). */}
      <ol className="flex flex-col gap-6">
        {(historialEntero ? historial : historial.slice(0, EVENTOS_A_LA_VISTA)).map((e) => (
          <li key={e.id} className="flex gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-superficie text-tinta-media">
              <Icono nombre={e.icono} className="size-5" />
            </span>
            <div className="min-w-0 flex-1 border-b border-borde pb-4">
              <p className="font-bold">{e.titulo}</p>
              <p className="text-apoyo text-tinta-suave">
                {cuando(e.ocurrido_en, locale, t)} · {e.autor}
              </p>
              {e.detalle && <p className="mt-1 text-tinta-media">{e.detalle}</p>}
            </div>
          </li>
        ))}
      </ol>
      {historial.length > EVENTOS_A_LA_VISTA && (
        <div className="mt-4">
          <Boton
            variante="plano"
            icono={historialEntero ? "volver" : "mas"}
            onClick={() => setHistorialEntero((v) => !v)}
          >
            {historialEntero
              ? t("casos.detalle.mostrarLoUltimo")
              : t("casos.detalle.verTodo", { n: historial.length })}
          </Boton>
        </div>
      )}
    </>
  );
}

// Un dato del caso: el nombre arriba, el valor abajo, el ícono al costado.
//
// El nombre va SIEMPRE, también cuando el valor se explica solo. Un ícono de
// persona al lado de "Diego" no dice si Diego es el cliente o quien hace el
// trabajo (auditoría, H2), y "hace 14 días" sin nombre no dice de qué.
function Dato({ icono, que, children }) {
  return (
    <div className="flex items-start gap-3">
      <Icono nombre={icono} className="mt-1 size-5 shrink-0 text-tinta-suave" />
      <div className="min-w-0">
        <dt className="text-apoyo text-tinta-suave">{que}</dt>
        <dd className="text-cuerpo text-tinta">{children}</dd>
      </div>
    </div>
  );
}

// Un paso del recorrido del caso: el número (o la tilde si ya pasó), el
// título y su tarjeta. La línea que los une dice que van en orden. Hecho,
// ahora y después se distinguen por el círculo, el borde y una palabra para
// el lector de pantalla, no sólo por el color (cartilla, 02).
function PasoDelRecorrido({ n, titulo, estado, ultimo = false, children }) {
  const { t } = useIdioma();
  const circulo = {
    hecho: "bg-completo-fondo text-completo",
    ahora: "bg-azul text-white",
    despues: "bg-superficie text-tinta-suave",
  }[estado];
  return (
    <li className={`relative pl-12 sm:pl-14 ${ultimo ? "" : "pb-8"}`}>
      {!ultimo && <span aria-hidden="true" className="absolute top-11 bottom-1 left-[19px] w-0.5 bg-borde" />}
      <span
        aria-hidden="true"
        className={`absolute top-0 left-0 flex size-10 items-center justify-center rounded-full font-bold text-cuerpo ${circulo}`}
      >
        {estado === "hecho" ? <Icono nombre="listo" className="size-6" /> : n}
      </span>
      <h3 className={`flex min-h-10 items-center font-bold text-subtitulo ${estado === "despues" ? "text-tinta-media" : ""}`}>
        <span className="sr-only">{t("casos.recorrido.paso", { n })} · </span>
        {titulo}
        <span className="sr-only"> ({t(`casos.recorrido.${estado}`)})</span>
      </h3>
      <div className={`mt-2 rounded-tarjeta bg-tarjeta p-4 sm:p-6 ${estado === "ahora" ? "border-2 border-azul" : "border border-borde"}`}>
        {children}
      </div>
    </li>
  );
}
