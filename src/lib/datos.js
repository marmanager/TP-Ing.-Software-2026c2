"use client";

// La capa de datos del front: lo que las pantallas leen y las acciones que
// cambian algo. Todo pasa por la API (src/lib/api.js), con la sesión de quien
// está usando el sistema; las reglas las decide la API y acá se refleja lo
// que contesta. Las pantallas no llaman a la API directo: usan estas
// funciones (pruebas/fronteras.test.js).

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "./auth";
import { comoSeIdentifica, preset, queFaltaPara, vocabulario } from "./presets";
import { buscarIgual, categoriaParaGuardar, limpiarProducto, productoParaLaApi } from "./inventario";
import {
  FIRMA_DEL_CLIENTE,
  alLlegarInsumo,
  alPedirInsumo,
  elClienteDestraba,
  elClienteVolvioADarTrabajo,
  pesos,
  sePuedeMarcarHecho,
} from "./estados";
import { conModulosPrendidos, normalizarInicio } from "./inicio";
import { respuestaDeLaApi, seguimientoDeLaApi } from "./seguimiento.js";
import { agendaDeLaApi } from "./horarios.js";
import { normalizarLanding } from "./landing.js";
import { borrarLlave, guardarLlave, leerLlave } from "./llave-landing.js";
import { pagosEnLinea } from "./pagos.js";
import { API, mandar, nuevaClave, parchar, quitar, reemplazar, traer } from "./api.js";
import { instanteParaLaApi, turnoParaLaApi } from "./turnos.js";
import { reemplazarUnicoPorId, unicosPorId } from "./listas.js";
import { erroresSeguimiento, seguimientoParaLaApi } from "./seguimiento-whatsapp.js";
import { avisoAlAnotar, conAvisoDeVolver, errorAlRevertirBaja, porQueNoSeAviso, volverEnParaLaApi } from "./recordatorios.js";
import {
  MEDIOS_DEL_LOCAL,
  MEDIOS_EN_LINEA,
  conCobro as ponerCobro,
  sePuedeAnular,
} from "./cobros.js";
import { mismaExpresion, nuevaEcuacion } from "./ecuaciones.js";
import { montoValido } from "./validaciones.js";
import { tCastellano, textoDeError } from "./idioma.js";
import { useIdioma } from "./useIdioma";

// Un error que se arma acá, sin que la API lo diga: { codigo, mensaje } igual
// que los de la API, así las pantallas lo muestran con textoDeError y sigue al
// idioma. El castellano sale del diccionario (errores.<codigo>), una sola vez.
const errorLocal = (codigo) => ({ codigo, mensaje: tCastellano(`errores.${codigo}`) });

// Por qué no salió el aviso de un cambio de estado, según el motivo de la API.
const AVISO_QUE_NO_SALIO = {
  faltan_datos_del_negocio: "estado_aviso_sin_datos_del_negocio",
  falta_nombre_del_negocio: "estado_aviso_sin_nombre_del_negocio",
  link_revocado: "estado_aviso_sin_link",
};

// El aviso sale por el canal del cliente (083), y la fila que devuelve la API
// lo dice en "canal": lo que se muestra en pantalla nombra ese canal. Cada
// texto de mail es la misma clave con "Mail" (o "_mail") al final.
const conCanal = (clave, aviso) =>
  aviso?.canal === "email" ? `${clave}${clave.includes("_") ? "_mail" : "Mail"}` : clave;

const VACIO = {
  negocio: null,
  empleados: [],
  clientes: [],
  casos: [],
  pasos: [],
  eventos: [],
  insumos: [],
  turnos: [],
  // Los cobros de cada caso (025). Un caso puede tener varios.
  cobros: [],
  // La foto de cada compañero de negocio que cargó una (034), como
  // [{ usuario_id, foto }]. Se cruza con empleado.usuario_id en Equipo.
  fotosEquipo: [],
  ecuaciones: [],
  // La lista de "Editar categorías" (064), o null si el negocio nunca la
  // editó y usa las de fábrica de su rubro.
  categorias: null,
};

const Contexto = createContext(null);

// Las respuestas por WhatsApp (R-10b). La bandeja ya viene recortada, pero
// la del caso trae la fila entera: lo que mandó Kapso tal cual ("contenido")
// y sus ids. Nada de eso se muestra, así que no entra a la pantalla.
const PAGINAS_DE_RESPUESTAS = 10;
const sinLoCrudo = ({ contenido, contacto_id, numero_emisor_id, ...respuesta }) => respuesta;

async function paginaDeRespuestas(ruta, { limite, cursor, pendientes }, token) {
  const consulta = new URLSearchParams({
    ...(limite ? { limite: String(limite) } : {}),
    ...(cursor ? { cursor } : {}),
    ...(pendientes ? { pendientes: "true" } : {}),
  });
  const r = await traer(consulta.toString() ? `${ruta}?${consulta}` : ruta, token);
  // El error de la API, con su código: la pantalla lo dice con textoDeError.
  if (!r.ok) return { ok: false, error: r.error };
  return { ok: true, respuestas: (r.datos ?? []).map(sinLoCrudo), siguiente: r.siguiente ?? null };
}

const nuevoId = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : "id" + Math.random().toString(36).slice(2);

// Buscar un caso compartido, desde afuera del sistema.
//
// Es una función suelta y no una acción del proveedor a propósito: la
// pantalla pública no tiene sesión, ni negocio, ni nada del contexto que
// useDatos() necesita. Quien la abre no es del negocio.
//
// Si la API no contesta, se dice eso: el link puede andar en un rato, y
// decir que "ya no sirve" sería mentira.
export async function buscarSeguimiento(codigo) {
  if (!API) return { sirve: false };
  const r = await traer(`/publico/seguimiento/${encodeURIComponent(codigo)}`);
  const s = seguimientoDeLaApi(r);
  if (s.sirve) return s;
  // `error` es el { codigo, mensaje } de la API: la pantalla lo traduce por
  // código (textoDeError), así sigue al idioma si cambia con el error a la vista.
  return s.problema ? { sirve: false, problema: s.problema, error: r.error } : { sirve: false };
}

// El link de baja de los mails (083, FRONT-3). Suelto, como el seguimiento:
// quien lo abre no tiene sesión. Devuelve { sirve, de_baja, negocio }, o
// { sirve: false } si el link no existe, o { problema } si la API no contestó.
const bajaDeLaApi = (r) => (r.ok ? r.datos : { sirve: false, problema: true });

export async function verBajaPorLink(token) {
  if (!API) return { sirve: false, problema: true };
  return bajaDeLaApi(await traer(`/publico/baja/${encodeURIComponent(token)}`));
}

export async function usarBajaPorLink(token) {
  if (!API) return { sirve: false, problema: true };
  return bajaDeLaApi(await mandar(`/publico/baja/${encodeURIComponent(token)}`, {}));
}

// Contestar el recordatorio del turno desde el mail (085). Igual que la baja:
// { sirve, negocio, turno, en_pie, respuesta }, o { problema } sin API.
export async function verTurnoPorLink(token) {
  if (!API) return { sirve: false, problema: true };
  return bajaDeLaApi(await traer(`/publico/turno/${encodeURIComponent(token)}`));
}

export async function responderTurnoPorLink(token, respuesta) {
  if (!API) return { sirve: false, problema: true };
  return bajaDeLaApi(await mandar(`/publico/turno/${encodeURIComponent(token)}`, { respuesta }));
}

// La respuesta del cliente a un paso del presupuesto, desde el link
// (SCRUM-68, segunda parte).
//
// Va al lado de buscarSeguimiento() y por el mismo motivo: quien contesta no
// tiene sesión ni negocio, así que no puede pasar por el proveedor.
//
// Devuelve { ok } o { ok: false, motivo }. El motivo está escrito para el
// cliente y se muestra tal cual.
export async function responderDesdeElLink(codigo, pasoId, respuesta) {
  if (!API) {
    const mensaje = "Por ahora no se puede contestar desde acá. Hablá con el negocio.";
    return { ok: false, motivo: mensaje, error: { codigo: "sin_api_contestar", mensaje } };
  }
  const r = await mandar(
    `/publico/seguimiento/${encodeURIComponent(codigo)}/pasos/${encodeURIComponent(pasoId)}/respuesta`,
    { respuesta }
  );
  const x = respuestaDeLaApi(r);
  return x.ok ? x : { ...x, error: r.error };
}

// Los horarios de un negocio y sus turnos tomados, desde afuera del sistema.
//
// Suelta y no acción del proveedor, igual que buscarSeguimiento(): quien abre
// el link de la agenda no tiene sesión ni negocio. La agenda viene de la API
// con los huecos ya armados (agendaDeLaApi). Si la API no contesta, se dice
// eso y no "el link no sirve", que sería mentira.
export async function buscarAgenda(codigo) {
  if (!API) return { sirve: false };
  const r = await traer(`/publico/agenda/${encodeURIComponent(codigo)}`);
  if (r.ok) return agendaDeLaApi(r.datos);
  if (r.error.codigo !== "agenda_no_encontrada") return { sirve: false, problema: r.error.mensaje, error: r.error };
  return { sirve: false };
}

// Pedir el turno. Devuelve { ok } o { ok: false, motivo }, con el motivo
// escrito para que el cliente lo lea tal cual. La que decide si ese horario
// se puede pedir es la API.
export async function reservarTurno({ codigo, cuando, motivo, nombre, telefono }) {
  if (!API) {
    const mensaje = "Por ahora no se puede pedir turno desde acá. Llamá al negocio.";
    return { ok: false, motivo: mensaje, error: { codigo: "sin_api_turno", mensaje } };
  }
  const r = await mandar(`/publico/agenda/${encodeURIComponent(codigo)}/turnos`, {
    empieza_en: new Date(cuando).toISOString(),
    motivo,
    nombre,
    telefono: telefono || null,
  });
  if (r.ok) return { ok: true, cuando: r.datos.cuando, minutos: r.datos.minutos };
  return { ok: false, motivo: r.error.mensaje, error: r.error };
}

// ------------------------------------------------------------
// La landing pública de un negocio (/n/[codigo])
// ------------------------------------------------------------
// Funciones sueltas, como las de arriba: quien abre la landing no tiene
// sesión ni negocio. Tres cosas valen para todas:
//
//   · Van sin token. Lo único que identifica al cliente es su llave
//     (src/lib/llave-landing.js), y viaja por "autorizacion" y no por
//     "token": api.js cambia el token por el de la sesión del dueño.
//   · Van con avisarSiVence: false. Un 401 acá (datos incorrectos, llave
//     vencida) es del cliente; si avisara, le cerraría la sesión al dueño que
//     tenga la app abierta en el mismo navegador.
//   · Las que escriben son POST sin clave de idempotencia, así que api.js no
//     las repite: un intento de entrar de más cuenta para el bloqueo.
//
// Las que piden algo devuelven { ok: true, ... } o { ok: false, codigo,
// mensaje }: el código es sobre lo que se ramifica; el mensaje, para mostrar.
const enLanding = (codigo, resto = "") => `/publico/landing/${encodeURIComponent(codigo)}${resto}`;
const SIN_AVISO = { avisarSiVence: false };
const conLlave = (llave) => ({ ...SIN_AVISO, autorizacion: `Llave ${llave}` });

const falla = (r) => ({ ok: false, codigo: r.error.codigo, mensaje: r.error.mensaje });

// Sin llave guardada no se pregunta: la respuesta de la API sería la misma.
const SIN_LLAVE = {
  ok: false,
  codigo: "llave_vencida",
  mensaje: "Pasó un rato desde que entraste. Volvé a poner tus datos.",
};

// Lo que se ve sin entrar. La landing viene normalizada (lo que el negocio
// no eligió, de fábrica) y "horarios" viene null si el negocio no publicó los
// suyos: lo decide la API. Si la API no contesta se dice eso y no "el link no
// sirve", que sería mentira.
export async function buscarLanding(codigo) {
  const r = await traer(enLanding(codigo), null, SIN_AVISO);
  if (r.ok) {
    const { negocio, landing, modulos_activos, horarios } = r.datos;
    return { sirve: true, negocio, landing: normalizarLanding(landing), modulos_activos, horarios };
  }
  if (r.error.codigo !== "landing_no_encontrada") return { sirve: false, problema: r.error.mensaje, error: r.error };
  return { sirve: false };
}

// Los días con lugar para "Sacar turno": lo mismo que buscarAgenda().
export async function agendaDeLanding(codigo) {
  const r = await traer(enLanding(codigo, "/agenda"), null, SIN_AVISO);
  if (r.ok) return agendaDeLaApi(r.datos);
  if (r.error.codigo !== "landing_no_encontrada") return { sirve: false, problema: r.error.mensaje, error: r.error };
  return { sirve: false };
}

// Pedir el código de ingreso: la API lo manda por mensaje (con el teléfono
// entero alcanza) o por mail (con el mail y los últimos 4 del teléfono). Devuelve
// { ok: true, enviado_a } con el destino tapado para mostrarlo, o el motivo.
export async function pedirCodigoDeLanding(codigo, { canal, identificador, telefono, mail, ultimos4 }) {
  const cuerpo =
    canal === "mail"
      ? { canal, identificador: String(identificador ?? "").trim(), mail: String(mail ?? "").trim(), ultimos4: String(ultimos4 ?? "").trim() }
      : { canal: "mensaje", identificador: String(identificador ?? "").trim(), telefono: String(telefono ?? "").trim() };
  const r = await mandar(enLanding(codigo, "/codigo"), cuerpo, null, SIN_AVISO);
  return r.ok ? { ok: true, enviado_a: r.datos.enviado_a } : falla(r);
}

// Entrar con el identificador (la patente, en un taller) y el código que le
// llegó. Si coinciden, la llave queda guardada en este navegador; si no, el
// código dice por qué (codigo_incorrecto, muchos_intentos...).
export async function entrarALanding(codigo, { identificador, codigoRecibido }) {
  const r = await mandar(
    enLanding(codigo, "/ingresar"),
    { identificador: String(identificador ?? "").trim(), codigo: String(codigoRecibido ?? "").trim() },
    null,
    SIN_AVISO
  );
  if (!r.ok) return falla(r);
  // Sin dónde guardarla, entrar no serviría de nada: en la pantalla siguiente
  // habría que volver a poner los datos.
  if (!guardarLlave(codigo, r.datos))
    return {
      ok: false,
      codigo: "sin_almacenamiento",
      mensaje: "Tu navegador no nos deja recordar que entraste. Probá abrir el link en otro navegador.",
    };
  return { ok: true };
}

// Lo suyo, con la llave guardada. Si la API dice que la llave venció, se
// borra: seguir mandándola sólo repetiría el error.
async function loSuyo(codigo, resto) {
  const llave = leerLlave(codigo);
  if (!llave) return { ...SIN_LLAVE };
  const r = await traer(enLanding(codigo, resto), null, conLlave(llave));
  if (r.ok) return r;
  if (r.error.codigo === "llave_vencida") borrarLlave(codigo);
  return falla(r);
}

export async function misCasosEnLanding(codigo) {
  const r = await loSuyo(codigo, "/mis-casos");
  return r.ok ? { ok: true, casos: r.datos.casos ?? [] } : r;
}

export async function misTurnosEnLanding(codigo) {
  const r = await loSuyo(codigo, "/mis-turnos");
  return r.ok ? { ok: true, turnos: r.datos.turnos ?? [] } : r;
}

// Sacar turno. Con llave, el turno va a nombre de quien entró y sólo viajan el
// horario y el motivo. Sin llave es el registro: viajan también nombre,
// teléfono e identificador, y si sale la API devuelve una llave, así que la
// persona queda adentro sin entrar aparte. La que decide si ese horario se
// puede pedir es la API.
export async function reservarEnLanding(codigo, { cuando, motivo, nombre, telefono, identificador }) {
  const llave = leerLlave(codigo);
  // Sin llave y sin datos de registro es que entró y la llave venció en el
  // camino: se dice eso, y no "falta con qué te identificamos".
  if (!llave && !String(identificador ?? "").trim()) return { ...SIN_LLAVE };
  const pedido = {
    empieza_en: new Date(cuando).toISOString(),
    motivo,
    ...(llave
      ? {}
      : {
          nombre: String(nombre ?? "").trim(),
          telefono: String(telefono ?? "").trim(),
          identificador: String(identificador ?? "").trim(),
        }),
  };
  const r = await mandar(enLanding(codigo, "/turnos"), pedido, null, llave ? conLlave(llave) : SIN_AVISO);
  if (!r.ok) {
    if (r.error.codigo === "llave_vencida") borrarLlave(codigo);
    return falla(r);
  }
  if (r.datos.llave) guardarLlave(codigo, r.datos);
  return { ok: true, cuando: r.datos.cuando, minutos: r.datos.minutos };
}

// Salir: este navegador se olvida de la llave. La llave sigue valiendo en la
// base hasta que venza, pero sin la llave en la mano no sirve de nada.
export function salirDeLanding(codigo) {
  borrarLlave(codigo);
}

// Un negocio guardado antes de que existieran los módulos no trae la lista.
// En ese caso valen los del preset de su rubro: si dejáramos la lista vacía,
// la navegación se quedaría sin secciones de golpe.
//
// Una lista vacía de verdad sí se respeta: es alguien que apagó todo a mano,
// y siempre puede volver a prenderlos desde "Mi negocio".
const conModulos = (negocio) =>
  negocio && !Array.isArray(negocio.modulos_activos)
    ? { ...negocio, modulos_activos: preset(negocio.rubro).modulos ?? [] }
    : negocio;

export function DatosProvider({ children }) {
  const { usuario, sesion, cargando: authCargando } = useAuth();
  const [datos, setDatos] = useState(VACIO);
  const [cargando, setCargando] = useState(true);
  // Sube de a uno para pedir que se vuelva a leer todo. No guarda datos: es
  // la manera de volver a correr el efecto de carga sin escribir la lectura
  // dos veces, una para entrar y otra para refrescar.
  const [refresco, setRefresco] = useState(0);
  // Los textos que arma este proveedor (avisos, "Listo…") salen en el idioma de
  // quien mira. El ref evita rehacer todas las acciones al cambiar de idioma.
  const idioma = useIdioma();
  const idiomaRef = useRef(idioma);
  idiomaRef.current = idioma;
  const tt = (clave, vars) => idiomaRef.current.t(clave, vars);
  // Un aviso es un texto, o un error { codigo, mensaje } que Aviso.js traduce.
  const [aviso, setAviso] = useState(null);
  // Confirmamos con el dato que la persona acaba de escribir, así sabe que
  // guardó lo correcto (cartilla, sección 07).
  const [exito, setExito] = useState(null);
  // Lo que deshace la acción que se acaba de confirmar, si se puede deshacer.
  // Vive mientras el aviso esté en pantalla: el "Deshacer" está donde ocurrió
  // la acción, no en un menú (auditoría, H3).
  const [deshacerExito, setDeshacerExito] = useState(null);
  // De qué negocio es lo que hay en pantalla. Al cambiar de negocio, hasta
  // tener el nuevo se muestra "cargando" y no lo del anterior.
  const cargadoDe = useRef(null);
  // Si desde otro dispositivo la cuenta pasó a otro negocio (o la sacaron de
  // éste): { nombre } del nuevo, o nombre null. Ver docs/multinegocio.md.
  const [otroNegocio, setOtroNegocio] = useState(null);
  // Las respuestas por WhatsApp sin ver: null hasta que alguna pantalla las
  // pide (leerRespuestasSinVer), y de nuevo null al cambiar de negocio o
  // refrescar, para que se vuelvan a leer.
  const [respuestasSinVer, setRespuestasSinVer] = useState(null);
  const leyendoSinVer = useRef(false);

  // Carga inicial. Corre sólo en el navegador, así no hay diferencia entre
  // lo que renderiza el servidor y lo que renderiza el cliente. Espera a que
  // la sesión resuelva.
  useEffect(() => {
    let vivo = true;
    if (authCargando) {
      return () => {
        vivo = false;
      };
    }

    (async () => {
      // Sin entrar: no hay nada que cargar. La Guardia manda a iniciar sesión.
      if (!usuario) {
        if (!vivo) return;
        cargadoDe.current = null;
        setOtroNegocio(null);
        setDatos(VACIO);
        setCargando(false);
        return;
      }

      // Cuenta todavía sin negocio: la Guardia manda a crearlo.
      if (!usuario.negocio_id) {
        if (!vivo) return;
        cargadoDe.current = null;
        setOtroNegocio(null);
        setDatos(VACIO);
        setCargando(false);
        return;
      }

      // Cuenta con negocio: se lee de la API, sólo lo de ese negocio.
      if (cargadoDe.current !== usuario.negocio_id) setCargando(true);
      try {
        const r = await traer("/datos", sesion?.access_token);
        if (!r.ok) throw new Error(r.error.mensaje);
        const traido = {
          ...r.datos,
          casos: unicosPorId(r.datos.casos),
          negocio: conModulos(r.datos.negocio),
        };
        if (!vivo) return;
        if (traido.negocio) {
          cargadoDe.current = usuario.negocio_id;
          setOtroNegocio(null);
          setDatos(traido);
            setCargando(false);
          return;
        }

        // La base ya no deja ver este negocio. Si es porque la cuenta está en
        // otro —se cambió desde otro dispositivo— o porque la sacaron, lo
        // que hay en pantalla queda, con un cartel para recargar: cambiar
        // solo podría llevarse algo que se estaba escribiendo. Mientras
        // tanto la base rechaza lo que se intente guardar acá.
        // Si la API falla, se sigue como si no hubiera respuesta: el aviso
        // genérico de abajo, o el cartel sin el nombre del negocio.
        const cuenta = await traer("/cuenta", sesion?.access_token);
        if (!vivo) return;
        const ahora = cuenta.ok ? cuenta.datos.usuario : null;
        if (ahora && ahora.negocio_id !== usuario.negocio_id) {
          // /cuenta/negocios devuelve las filas de mis_negocios en { negocios }.
          const suyos = await traer("/cuenta/negocios", sesion?.access_token);
          if (!vivo) return;
          setOtroNegocio({
            nombre: suyos.ok
              ? suyos.datos.negocios?.find((n) => n.id === ahora.negocio_id)?.nombre ?? null
              : null,
          });
          setCargando(false);
          return;
        }

        setAviso({ codigo: "negocio_sin_base", mensaje: tCastellano("errores.negocio_sin_base") });
        setDatos(VACIO);
        setCargando(false);
      } catch {
        if (!vivo) return;
        setAviso({ codigo: "servidor_sin_leer", mensaje: tCastellano("errores.servidor_sin_leer") });
        setDatos(VACIO);
        setCargando(false);
      }
    })();

    return () => {
      vivo = false;
    };
  }, [authCargando, usuario, sesion?.access_token, refresco]);

  // Volver a leer cuando la pestaña vuelve al frente.
  //
  // Los datos se leían una sola vez, al entrar. Con los turnos que pide el
  // cliente por el link (024) eso dejó de alcanzar: el turno lo crea otra
  // persona, en otro navegador, y del lado del negocio la pantalla seguía
  // mostrando lo de hace dos horas sin ninguna señal de estar vieja.
  //
  // "visibilitychange" y no un reloj que pregunta cada tanto: el momento en
  // que a alguien le importa que esté al día es cuando vuelve a mirar. Un
  // intervalo gastaría pedidos toda la tarde con la pestaña de fondo, y
  // seguiría llegando tarde justo cuando la persona vuelve.
  //
  // ponytail: refresco al volver el foco, no en vivo. Si hiciera falta que un
  // turno aparezca sin tocar nada, el camino es Supabase Realtime sobre la
  // tabla "turno".
  useEffect(() => {
    if (typeof document === "undefined") return;
    const alVolver = () => {
      if (document.visibilityState === "visible") setRefresco((n) => n + 1);
    };
    document.addEventListener("visibilitychange", alVolver);
    return () => document.removeEventListener("visibilitychange", alVolver);
  }, []);

  const acciones = useMemo(() => {
    // La sesión de quien está usando el sistema: la API actúa como esa persona.
    const tokenDeSesion = async () => sesion?.access_token ?? null;

    // Para los cambios que ya se ven en pantalla antes de que conteste la API
    // (sumar uno, escribir la cantidad, borrar): se mandan por atrás, y si la
    // API dice que no, se avisa con su mensaje y se vuelve a leer todo, para
    // que la pantalla no quede mostrando algo que no pasó. Un 409 "choque"
    // (otro lo cambió mientras tanto) es eso mismo: aviso y lo último.
    //
    // "alSalir" recibe lo que contestó la API: la fila como quedó, con su
    // actualizado_en nuevo, para que el próximo cambio no choque contra uno
    // propio.
    const enLaApi = async (pedir, alSalir) => {
      const r = await pedir(await tokenDeSesion());
      if (r.ok) return alSalir?.(r.datos);
      setAviso(r.error);
      setRefresco((n) => n + 1);
    };

    // La versión que se ve en pantalla (actualizado_en). Con ella la API sabe
    // si otro cambió la fila mientras tanto (409); sin ella, escribe igual.
    const version = (lista, id) => lista.find((x) => x.id === id)?.actualizado_en;
    const ponerFila = (lista, fila) => lista.map((x) => (x.id === fila.id ? fila : x));
    const ponerNegocio = (negocio) => setDatos((d) => ({ ...d, negocio: conModulos(negocio) }));
    // La base cambió el negocio (un código, los horarios) y la API no lo
    // devuelve entero: no se sabe su actualizado_en nuevo, así que el próximo
    // cambio va sin versión en vez de chocar contra uno propio.
    const sinVersionDelNegocio = (cambios) =>
      setDatos((d) => ({ ...d, negocio: { ...d.negocio, ...cambios, actualizado_en: undefined } }));

    // Las respuestas de editar un caso no traen su aviso de volver (R-2a):
    // sólo las lecturas. Lo que ya se sabía de él se conserva.
    const incorporarCasoApi = ({ caso, cliente, turno, evento, eventos = [] }) => setDatos((d) => ({
      ...d,
      casos: caso
        ? reemplazarUnicoPorId(d.casos, "aviso_volver" in caso ? caso : conAvisoDeVolver(caso, null, d.casos.find((c) => c.id === caso.id)))
        : unicosPorId(d.casos),
      clientes: cliente ? (d.clientes.some((x) => x.id === cliente.id)
        ? d.clientes.map((x) => x.id === cliente.id ? cliente : x) : [...d.clientes, cliente]) : d.clientes,
      turnos: turno ? d.turnos.map((x) => x.id === turno.id ? turno : x) : d.turnos,
      eventos: [...(evento ? [evento] : []), ...eventos, ...d.eventos],
    }));

    const llamarCasos = async (ruta, cuerpo, { metodo = "POST", idempotencia } = {}) => {
      const token = await tokenDeSesion();
      const opciones = { token, ...(idempotencia ? { idempotencia } : {}) };
      return metodo === "PATCH" ? parchar(ruta, cuerpo, token)
        : metodo === "DELETE" ? quitar(ruta, token)
          : mandar(ruta, cuerpo, token, opciones);
    };

    return {
      ecuaciones: datos.ecuaciones ?? [],
      async crearEcuacion(form) {
        const creada = nuevaEcuacion(form, datos.ecuaciones ?? [], idiomaRef.current.t);
        if (creada.error) return { ok: false, error: creada.error, campo: creada.campo };
        const duplicada = datos.ecuaciones?.find((e) => mismaExpresion(e.formula, creada.ecuacion.formula));
        if (duplicada && !form.confirmarVariante) {
          return { ok: false, duplicada: true };
        }
        const r = await mandar("/ecuaciones", {
          ...creada.ecuacion,
          confirmar_variante: Boolean(form.confirmarVariante),
        }, await tokenDeSesion(), { idempotencia: nuevaClave() });
        if (!r.ok) {
          if (r.error.codigo === "ecuacion_duplicada") return { ok: false, duplicada: true };
          return { ok: false, error: r.error, campo: r.error.campo };
        }
        setDatos((d) => ({ ...d, ecuaciones: [r.datos.ecuacion, ...(d.ecuaciones ?? [])] }));
        return { ok: true, ecuacion: r.datos.ecuacion };
      },
      async editarEcuacion(id, form) {
        const editada = nuevaEcuacion(form, datos.ecuaciones ?? [], idiomaRef.current.t);
        if (editada.error) return { ok: false, error: editada.error, campo: editada.campo };
        const duplicada = datos.ecuaciones?.find((e) => e.id !== id && mismaExpresion(e.formula, editada.ecuacion.formula));
        if (duplicada && !form.confirmarVariante) return { ok: false, duplicada: true };
        const r = await parchar(`/ecuaciones/${encodeURIComponent(id)}`, {
          ...editada.ecuacion,
          confirmar_variante: Boolean(form.confirmarVariante),
        }, await tokenDeSesion());
        if (!r.ok) {
          if (r.error.codigo === "ecuacion_duplicada") return { ok: false, duplicada: true };
          return { ok: false, error: r.error, campo: r.error.campo };
        }
        setDatos((d) => ({ ...d, ecuaciones: ponerFila(d.ecuaciones ?? [], r.datos.ecuacion) }));
        return { ok: true, ecuacion: r.datos.ecuacion };
      },
      async eliminarEcuacion(id) {
        const r = await quitar(`/ecuaciones/${encodeURIComponent(id)}`, await tokenDeSesion());
        if (!r.ok) return {
          ok: false,
          error: r.error,
          codigo: r.error.codigo,
          dependientes: r.error.detalles?.filter((d) => d.campo === "dependencias").map((d) => d.mensaje) ?? [],
        };
        setDatos((d) => ({ ...d, ecuaciones: (d.ecuaciones ?? []).filter((e) => e.id !== id) }));
        return { ok: true };
      },
      // ---------- casos ----------
      // Devuelve el caso creado para que la pantalla de alta pueda navegar a él.
      async abrirCaso({
        clienteId,
        nombreCliente,
        telefono,
        email = null,
        servicio,
        identificador,
        responsableId,
        turnoId = null,
      }) {
        const r = await llamarCasos("/casos", {
          servicio, identificador: identificador || null, responsable_id: responsableId || null,
          turno_id: turnoId, ...(clienteId
            ? { cliente_id: clienteId, telefono: telefono || null }
            : { cliente: { nombre: nombreCliente, telefono: telefono || null, ...(email ? { email } : {}) } }),
        }, { idempotencia: nuevaClave() });
        if (!r.ok) { setAviso(r.error); return null; }
        incorporarCasoApi(r.datos);
        return r.datos.caso;
      },

      async asignarResponsable(casoId, empleadoId) {
        const r = await llamarCasos(`/casos/${encodeURIComponent(casoId)}/asignar`, { responsable_id: empleadoId });
        if (!r.ok) return setAviso(r.error);
        incorporarCasoApi(r.datos); return r.datos.caso;
      },

      // ---------- diagnóstico e identificador (SCRUM-50 y SCRUM-51) ----------
      // "servicio" es lo que pidió el cliente; "diagnostico" es lo que se
      // encontró al revisar. Son dos cosas distintas y las dos quedan.
      async cargarDiagnostico(casoId, diagnostico) {
        const actual = datos.casos.find((c) => c.id === casoId);
        const r = await llamarCasos(`/casos/${encodeURIComponent(casoId)}`, { diagnostico, actualizado_en: actual?.actualizado_en }, { metodo: "PATCH" });
        if (!r.ok) return setAviso(r.error);
        incorporarCasoApi(r.datos); return r.datos.caso;
      },

      // Cambiar el identificador también va al historial. Es el dato por el
      // que se busca el caso: si alguien lo cambia y no queda rastro, quien
      // lo buscaba por el anterior no tiene dónde enterarse. Por eso el
      // valor viejo va en el detalle y no se pierde.
      async ponerIdentificador(casoId, identificador) {
        const actual = datos.casos.find((c) => c.id === casoId);
        const r = await llamarCasos(`/casos/${encodeURIComponent(casoId)}`, { identificador, actualizado_en: actual?.actualizado_en }, { metodo: "PATCH" });
        if (!r.ok) return setAviso(r.error);
        incorporarCasoApi(r.datos); return r.datos.caso;
      },

      // Editar el caso (SCRUM-119): el nombre y lo que pidió el cliente. Los
      // dos juntos y en una sola escritura, porque en la pantalla son un solo
      // "Guardar". Cada cambio queda en el historial, como la patente.
      async editarCaso(casoId, { nombre, servicio }) {
        const caso = datos.casos.find((c) => c.id === casoId);
        if (!caso) return;
        const r = await llamarCasos(`/casos/${encodeURIComponent(casoId)}`, {
          nombre: nombre.trim() || null, servicio: servicio.trim(), actualizado_en: caso.actualizado_en,
        }, { metodo: "PATCH" });
        if (!r.ok) return setAviso(r.error);
        incorporarCasoApi(r.datos); return r.datos.caso;
      },

      // Corregir cuándo le toca volver, también con el caso cerrado (R-1b).
      // La API sólo acepta este dato en un caso entregado, y lo valida igual
      // que al entregar. Devuelve el error para mostrarlo debajo del campo;
      // si otro cambió el caso mientras tanto (409), además vuelve a leer.
      async corregirVolverEn(casoId, volverEn) {
        const caso = datos.casos.find((c) => c.id === casoId);
        if (!caso) return { ok: false, error: errorLocal("caso_ya_no_esta") };
        const r = await llamarCasos(`/casos/${encodeURIComponent(casoId)}`, {
          volver_en: volverEnParaLaApi(volverEn), actualizado_en: caso.actualizado_en,
        }, { metodo: "PATCH" });
        if (!r.ok) {
          if (r.error.codigo === "choque") setRefresco((n) => n + 1);
          return { ok: false, error: r.error };
        }
        incorporarCasoApi({ ...r.datos, caso: conAvisoDeVolver(r.datos.caso, r.datos.volver, caso) });
        return { ok: true, caso: r.datos.caso };
      },

      // Una nota suelta en el historial (SCRUM-52). No pisa nada: el
      // historial se agrega, nunca se reescribe.
      async anotarNota(casoId, texto) {
        const r = await llamarCasos(`/casos/${encodeURIComponent(casoId)}/notas`, { texto }, { idempotencia: nuevaClave() });
        if (!r.ok) return setAviso(r.error);
        incorporarCasoApi({ evento: r.datos }); return r.datos;
      },

      // "tambien" son columnas del caso que ese mismo cambio de estado deja
      // escritas. Hoy la usa una sola pantalla: al entregar se registra el
      // cobro (SCRUM-74), y cerrar y cobrar son una sola cosa para el negocio.
      // Va acá y no en una función aparte para que sea una sola escritura a la
      // base: dos dejarían el caso cerrado y sin cobro si la segunda falla.
      //
      // Entregar es un cambio de estado, pero en el historial va aparte: es
      // lo que más se quiere contar ("cuándo terminan", dice SCRUM-75).
      // Mover el caso de estado desde el desplegable, o reabrirlo si estaba
      // entregado. Entregar no pasa por acá: es cobrar y cerrar en un gesto,
      // y tiene su acción (entregarCaso).
      async cambiarEstado(casoId, estado, { notificarCliente = false } = {}) {
        const ruta = datos.casos.find((c) => c.id === casoId)?.estado === "completado"
          ? `/casos/${encodeURIComponent(casoId)}/reabrir` : `/casos/${encodeURIComponent(casoId)}/estado`;
        const r = await llamarCasos(ruta, ruta.endsWith("/estado")
          ? { estado, notificar_cliente: Boolean(notificarCliente) } : {});
        if (!r.ok) return setAviso(r.error);
        incorporarCasoApi(r.datos);
        // Si el cliente pidió no recibir avisos (R-8a), el estado cambia
        // igual: no es un error, se dice por qué no se le avisó.
        if (r.datos.sin_aviso) {
          setDeshacerExito(null);
          setExito(tt("datos.estadoListoSinAviso", { motivo: porQueNoSeAviso(r.datos.sin_aviso, idiomaRef.current) }));
        } else if (r.datos.notificacion?.estado === "fallido") {
          setAviso(errorLocal(conCanal("estado_sin_aviso", r.datos.notificacion)));
        } else if (r.datos.notificacion?.estado === "cancelado") {
          // Con plantilla, la API no lo manda si le falta algo que el mensaje
          // lleva (API-4): se dice qué, para cargarlo. No es "pendiente".
          setAviso(errorLocal(conCanal(AVISO_QUE_NO_SALIO[r.datos.notificacion.motivo] ?? "estado_sin_aviso", r.datos.notificacion)));
        } else if (r.datos.notificacion) {
          setDeshacerExito(null);
          setExito(tt(conCanal(r.datos.notificacion.estado === "enviado" ? "datos.estadoListoEnviado" : "datos.estadoListoPendiente", r.datos.notificacion)));
        }
        return r.datos.caso;
      },

      // ---------- cobros (025) ----------
      //
      // Anotar un pago que ya pasó en el local: efectivo, transferencia o
      // tarjeta. Nace pagado. Un caso puede tener varios (una seña y el
      // resto), y caso.cobrado pasa a ser la suma: en la base lo mantiene un
      // trigger, acá lo recalcula conCobro() con la misma cuenta.
      //
      // Los cobros por link o QR no pasan por acá: los pide la API de pagos
      // y los marca pagados ella, cuando el medio de pago confirma.
      async registrarCobro({ casoId, monto, medio, nota = null }) {
        const caso = datos.casos.find((c) => c.id === casoId);
        if (!caso) return { ok: false, error: errorLocal("caso_ya_no_esta") };
        if (!montoValido(String(monto ?? ""))) {
          return { ok: false, error: errorLocal("monto_mal_escrito") };
        }
        if (!MEDIOS_DEL_LOCAL.includes(medio)) {
          return { ok: false, error: errorLocal("cobro_en_linea_aparte") };
        }

        const r = await mandar(`/casos/${encodeURIComponent(casoId)}/cobros`, {
          monto: Number(monto), medio, nota,
        }, await tokenDeSesion(), { idempotencia: nuevaClave() });
        if (!r.ok) return { ok: false, error: r.error };
        const nuevo = r.datos.cobro ?? r.datos;
        setDatos((d) => ponerCobro(d, nuevo));
        if (r.datos.evento) setDatos((d) => ({ ...d, eventos: [r.datos.evento, ...d.eventos] }));
        return { ok: true, cobro: nuevo };
      },

      // Lo que no se le cobra: un descuento, una cortesía, una garantía. Va
      // en el caso y no como cobro, porque no es plata que entra. "monto" es
      // el descuento total que queda (0 lo saca).
      async cambiarDescuento(casoId, monto, { antes = 0 } = {}) {
        const nuevo = Math.max(0, Number(monto) || 0);
        const r = await reemplazar(`/casos/${encodeURIComponent(casoId)}/descuento`, { monto: nuevo }, await tokenDeSesion());
        if (!r.ok) { setAviso(r.error); return { ok: false, error: r.error }; }
        setDatos((d) => ({ ...d, casos: d.casos.map((c) => c.id === casoId ? r.datos.caso ?? r.datos : c) }));
        if (r.datos.evento) setDatos((d) => ({ ...d, eventos: [r.datos.evento, ...d.eventos] }));
        return { ok: true };
      },

      // ---------- pagos por link o QR (la API de pagos) ----------
      //
      // Si se pueden pedir pagos por link o QR (hace falta la API). Lo lee la
      // pantalla para decidir si ofrece el botón o lo muestra apagado con el
      // motivo.
      pagosEnLinea: pagosEnLinea(),

      async estadoMercadoPago() {
        const token = await tokenDeSesion();
        if (!token) return { ok: false, error: errorLocal("sesion_vencida") };
        const r = await traer("/cobros/mercadopago/status", token);
        return r.ok ? { ok: true, conectado: Boolean(r.datos?.conectado) }
          : { ok: false, error: r.error };
      },

      async conectarMercadoPago() {
        const token = await tokenDeSesion();
        if (!token) return { ok: false, error: errorLocal("sesion_vencida") };
        const r = await mandar("/cobros/mercadopago/conectar", {}, token);
        return r.ok ? { ok: true, url: r.datos.url } : { ok: false, error: r.error };
      },

      async desvincularMercadoPago() {
        const token = await tokenDeSesion();
        if (!token) return { ok: false, error: errorLocal("sesion_vencida") };
        const r = await quitar("/cobros/mercadopago/vinculacion", token);
        return r.ok ? { ok: true } : { ok: false, error: r.error };
      },

      async conciliarCobrosMercadoPago(casoId) {
        const token = await tokenDeSesion();
        if (!token) return { ok: false, error: errorLocal("sesion_vencida") };
        const r = await mandar(`/casos/${encodeURIComponent(casoId)}/cobros/conciliar`, {}, token);
        return r.ok ? { ok: true, ...r.datos } : { ok: false, error: r.error };
      },

      // Pedir un pago: la API arma el link o el QR y guarda el cobro
      // "pendiente". Pasa a pagado sólo cuando el medio de pago le avisa a la
      // API; acá nunca.
      async pedirCobroEnLinea({ casoId, monto, medio }) {
        const caso = datos.casos.find((c) => c.id === casoId);
        if (!caso) return { ok: false, error: errorLocal("caso_ya_no_esta") };
        if (!montoValido(String(monto ?? ""))) {
          return { ok: false, error: errorLocal("monto_mal_escrito") };
        }
        if (!MEDIOS_EN_LINEA.includes(medio)) return { ok: false, error: errorLocal("medio_en_linea_invalido") };

        if (!pagosEnLinea().disponible) return { ok: false, error: errorLocal("pagos_no_conectados") };

        const token = await tokenDeSesion();
        if (!token) return { ok: false, error: errorLocal("sesion_vencida") };
        const r = await mandar(`/casos/${encodeURIComponent(casoId)}/cobros/en-linea`, {
          monto: Number(monto), medio,
        }, token, { idempotencia: nuevaClave() });
        if (!r.ok) return { ok: false, error: r.error };
        const nuevo = r.datos.cobro;
        setDatos((d) => ponerCobro(d, nuevo));
        // El renglón del historial lo anota la API y lo devuelve.
        if (r.datos.evento) setDatos((d) => ({ ...d, eventos: [r.datos.evento, ...d.eventos] }));
        return { ok: true, cobro: nuevo };
      },

      // Volver a leer los cobros de un caso: lo que cambió del otro lado
      // (un pago que entró por link) no llega solo. Devuelve los que pasaron
      // a pagado desde la última vez, para que la pantalla lo pueda contar.
      async refrescarCobros(casoId) {
        const r = await traer(`/casos/${encodeURIComponent(casoId)}/cobros`, await tokenDeSesion());
        if (!r.ok) return { ok: false, pagados: [] };
        const nuevos = r.datos ?? [];
        const antes = new Map(datos.cobros.filter((c) => c.caso_id === casoId).map((c) => [c.id, c.estado]));
        const pagados = nuevos.filter((c) => c.estado === "pagado" && antes.get(c.id) === "pendiente");
        setDatos((d) => nuevos.reduce(
          (actual, cobro) => ponerCobro(actual, cobro),
          { ...d, cobros: d.cobros.filter((c) => c.caso_id !== casoId) }
        ));
        return { ok: true, pagados };
      },

      // Corregir un cobro mal anotado. No se borra: queda anulado, y el
      // historial dice quién y por qué. Un pago por link que ya entró no se
      // anula: se devuelve desde el medio de pago.
      async anularCobro(cobroId, motivo = null) {
        const cobro = datos.cobros.find((c) => c.id === cobroId);
        if (!cobro) return { ok: false, error: errorLocal("cobro_ya_no_esta") };
        if (!sePuedeAnular(cobro)) {
          return {
            ok: false,
            error:
              cobro.estado === "pagado"
                ? errorLocal("pago_ya_entro")
                : errorLocal("cobro_sin_efecto"),
          };
        }

        // Si era un pedido por link o QR, la API además lo da de baja en el
        // medio de pago: si no, el cliente todavía podría pagarlo.
        const r = await mandar(`/cobros/${encodeURIComponent(cobroId)}/anular`, { motivo },
          await tokenDeSesion(), { idempotencia: nuevaClave() });
        if (!r.ok) return { ok: false, error: r.error };
        const anulado = r.datos.cobro;
        setDatos((d) => ponerCobro(d, anulado));
        if (r.datos.evento) setDatos((d) => ({ ...d, eventos: [r.datos.evento, ...d.eventos] }));
        return { ok: true, cobro: anulado };
      },

      // Los agregados se consultan por separado de las listas de la pantalla.
      async consultarCasosDashboard(periodo) {
        const r = await traer(`/dashboard/casos?${new URLSearchParams(periodo)}`, await tokenDeSesion());
        if (!r.ok) return { ok: false, error: r.error };
        if (r.datos.negocio_id !== datos.negocio?.id)
          return { ok: false, error: errorLocal("cambio_de_negocio") };
        if (!r.datos.cerrados || !Array.isArray(r.datos.cerrados.por_dia))
          return { ok: false, error: errorLocal("cierres_sin_datos") };
        return { ok: true, estadisticas: r.datos };
      },

      async consultarCobrosDashboard(periodo) {
        const r = await traer(`/dashboard/cobros?${new URLSearchParams(periodo)}`, await tokenDeSesion());
        if (!r.ok) return { ok: false, error: r.error };
        if (r.datos.negocio_id !== datos.negocio?.id)
          return { ok: false, error: errorLocal("cambio_de_negocio") };
        return { ok: true, estadisticas: r.datos };
      },

      async consultarInventarioDashboard() {
        const r = await traer("/dashboard/inventario", await tokenDeSesion());
        if (!r.ok) return { ok: false, error: r.error };
        if (r.datos.negocio_id !== datos.negocio?.id)
          return { ok: false, error: errorLocal("cambio_de_negocio") };
        return { ok: true, estadisticas: r.datos };
      },

      async consultarClientesDashboard(periodo) {
        const r = await traer(`/dashboard/clientes?${new URLSearchParams(periodo)}`, await tokenDeSesion());
        if (!r.ok) return { ok: false, error: r.error };
        if (r.datos.negocio_id !== datos.negocio?.id)
          return { ok: false, error: errorLocal("cambio_de_negocio") };
        return { ok: true, estadisticas: r.datos };
      },

      async consultarResumenDashboard(periodo) {
        const r = await traer(`/dashboard/resumen?${new URLSearchParams(periodo)}`, await tokenDeSesion());
        if (!r.ok) return { ok: false, error: r.error };
        if (r.datos.negocio_id !== datos.negocio?.id)
          return { ok: false, error: errorLocal("cambio_de_negocio") };
        return { ok: true, resumen: r.datos };
      },

      // Los mensajes por WhatsApp: el de seguimiento que se manda al
      // entregar y el recordatorio de turno (R-4b).
      async consultarSeguimiento() {
        const r = await traer("/negocio/seguimiento", await tokenDeSesion());
        return r.ok ? { ok: true, configuracion: r.datos } : { ok: false, error: r.error };
      },

      // Lo que contestaron los clientes por WhatsApp (R-10b). Una página por
      // pedido, con el limite y el cursor de todas las listas: la bandeja
      // del negocio, de la más vieja a la más nueva, sin contexto.
      async leerRespuestas({ limite, cursor } = {}) {
        return paginaDeRespuestas("/seguimiento/respuestas", { limite, cursor }, await tokenDeSesion());
      },

      // Las de un caso, con el aviso que contestó cada una (contexto).
      async leerRespuestasDelCaso(casoId, { limite, cursor } = {}) {
        return paginaDeRespuestas(
          `/casos/${encodeURIComponent(casoId)}/seguimiento/respuestas`, { limite, cursor }, await tokenDeSesion()
        );
      },

      // La conversación por WhatsApp de un cliente (API-2), para su ficha: lo
      // que le mandamos y lo que escribió, del más nuevo al más viejo, de a
      // una página. Trae además hasta cuándo se le puede escribir libre
      // (ventana_hasta) y cuántas respuestas suyas nadie vio (pendientes).
      async leerConversacion(clienteId, { limite, cursor } = {}) {
        const consulta = new URLSearchParams({
          ...(limite ? { limite: String(limite) } : {}),
          ...(cursor ? { cursor } : {}),
        });
        const ruta = `/clientes/${encodeURIComponent(clienteId)}/whatsapp`;
        const r = await traer(consulta.toString() ? `${ruta}?${consulta}` : ruta, await tokenDeSesion());
        if (!r.ok) return { ok: false, error: r.error };
        return {
          ok: true,
          mensajes: r.datos ?? [],
          siguiente: r.siguiente ?? null,
          ventanaHasta: r.ventana_hasta ?? null,
          pendientes: r.pendientes ?? 0,
        };
      },

      // Contestarle por WhatsApp desde la ficha (API-3): texto libre, dentro
      // de las 24 horas desde su último mensaje. La API lo firma con el nombre
      // del negocio y marca vistas sus respuestas, así que salen también de
      // las que quedan sin ver. Devuelve el mensaje con la forma de la
      // conversación, para sumarlo sin volver a leerla.
      async mandarWhatsapp(clienteId, texto) {
        const r = await mandar(`/clientes/${encodeURIComponent(clienteId)}/whatsapp`, { texto },
          await tokenDeSesion(), { idempotencia: nuevaClave() });
        if (!r.ok) return { ok: false, error: r.error };
        setRespuestasSinVer((s) => s && { ...s, lista: s.lista.filter((x) => x.cliente_id !== clienteId) });
        return { ok: true, mensaje: r.datos.mensaje };
      },

      // Retomar la conversación (API-4): pasadas las 24 horas, la plantilla
      // retomar_conversacion. Cuando conteste, se le puede volver a escribir
      // libre. Sin la plantilla aprobada, 503 plantilla_no_configurada.
      async retomarConversacion(clienteId) {
        const r = await mandar(`/clientes/${encodeURIComponent(clienteId)}/whatsapp/retomar`, {},
          await tokenDeSesion(), { idempotencia: nuevaClave() });
        if (!r.ok) return { ok: false, error: r.error };
        return { ok: true, mensaje: r.datos.mensaje };
      },

      // Las que nadie marcó con "Ya lo vi" (078), para el Inicio, las marcas
      // de Casos y Clientes y la bandeja. Se leen una vez y las comparten
      // todas las pantallas; "Ya lo vi" las saca de acá sin volver a pedirlas.
      async leerRespuestasSinVer() {
        if (leyendoSinVer.current) return;
        leyendoSinVer.current = true;
        const token = await tokenDeSesion();
        const lista = [];
        let cursor = null;
        let completas = false;
        for (let i = 0; i < PAGINAS_DE_RESPUESTAS; i++) {
          const r = await paginaDeRespuestas("/seguimiento/respuestas", { limite: 200, cursor, pendientes: true }, token);
          if (!r.ok) {
            leyendoSinVer.current = false;
            return setRespuestasSinVer({ lista: [], error: r.error, completas: true });
          }
          lista.push(...r.respuestas);
          cursor = r.siguiente;
          if (!cursor) {
            completas = true;
            break;
          }
        }
        leyendoSinVer.current = false;
        setRespuestasSinVer({ lista, error: null, completas });
      },

      // "Ya lo vi": todo lo de ese cliente, o lo de ese teléfono si no es
      // cliente de nadie. Si después escribe otra vez, vuelve a aparecer.
      async marcarRespuestasVistas({ clienteId, telefono }) {
        const token = await tokenDeSesion();
        const r = clienteId
          ? await mandar(`/clientes/${encodeURIComponent(clienteId)}/whatsapp/visto`, {}, token)
          : await mandar("/seguimiento/respuestas/visto", { telefono }, token);
        if (!r.ok) {
          setAviso(r.error);
          return { ok: false };
        }
        const esDeEse = (x) => (clienteId ? x.cliente_id === clienteId : !x.cliente_id && x.telefono === telefono);
        setRespuestasSinVer((s) => s && { ...s, lista: s.lista.filter((x) => !esDeEse(x)) });
        return { ok: true };
      },

      // Los recordatorios van por el mismo camino: arriba el posventa
      // ({ activo, dias, mensaje }), en "turno" el de turnos
      // ({ activo, horas, mensaje }) y en "volver" el de cuándo le toca
      // volver ({ activo, dias, mensaje }). Se manda sólo lo que cambió.
      async configurarSeguimiento(cambios) {
        const r = await parchar("/negocio/seguimiento", cambios, await tokenDeSesion());
        return r.ok ? { ok: true, configuracion: r.datos } : { ok: false, error: r.error };
      },

      // Entregar: cobrar y cerrar en un gesto. La API guarda cobro,
      // descuento, cierre e historial en la misma transacción.
      // Cuándo le toca volver (R-1b) viaja en la misma entrega: la API lo
      // guarda en la misma operación que el cierre y el cobro.
      async entregarCaso({ casoId, monto, medio, resto, seguimiento, volverEn }) {
        const error = Object.values(erroresSeguimiento(seguimiento))[0];
        if (error) return { ok: false, error };
        const r = await mandar(`/casos/${encodeURIComponent(casoId)}/entregar`, {
          monto: monto == null ? null : Number(monto),
          medio: Number(monto) > 0 ? medio : null,
          resto,
          volver_en: volverEnParaLaApi(volverEn),
          ...seguimientoParaLaApi(seguimiento),
        }, await tokenDeSesion(), { idempotencia: nuevaClave() });
        // El campo dice en qué paso de la entrega mostrar el error.
        if (!r.ok) return { ok: false, error: r.error, campo: r.error.campo };
        setDatos((d) => {
          let siguiente = {
            ...d,
            casos: d.casos.map((c) => c.id === casoId ? conAvisoDeVolver(r.datos.caso, r.datos.volver, c) : c),
          };
          if (r.datos.cobro) siguiente = ponerCobro(siguiente, r.datos.cobro);
          if (r.datos.evento) siguiente = { ...siguiente, eventos: [r.datos.evento, ...siguiente.eventos] };
          return siguiente;
        });
        const avisos = [];
        // Sin mensaje porque el cliente pidió no recibir avisos (R-8a): no es
        // un problema, va en el "Listo" de la entrega, y no se confunde con
        // el seguimiento apagado.
        const noSeAviso = porQueNoSeAviso(r.datos.sin_aviso, idiomaRef.current);
        if (!noSeAviso && seguimiento?.enviar && !r.datos.seguimiento) {
          avisos.push(tt("datos.cierre.seguimientoApagado"));
        } else if (r.datos.seguimiento?.estado === "fallido") {
          avisos.push(tt(conCanal("datos.cierre.seguimientoFallo", r.datos.seguimiento)));
        }
        // El borrador conserva el texto guardado al abrir el formulario. Sólo
        // actualizamos el predeterminado después de usarlo en un cierre confirmado.
        if (seguimiento?.enviar && r.datos.seguimiento
          && typeof seguimiento.mensajeGuardado === "string"
          && seguimiento.mensaje.trim() !== seguimiento.mensajeGuardado.trim()) {
          const actualizado = await parchar("/negocio/seguimiento", {
            mensaje: seguimiento.mensaje.trim(),
          }, await tokenDeSesion());
          if (!actualizado.ok) {
            avisos.push(tt("datos.cierre.mensajeNoGuardado", { motivo: textoDeError(idiomaRef.current.t, actualizado.error) }));
          }
        }
        if (avisos.length) setAviso(avisos.join(" "));
        return { ok: true, ...r.datos, noSeAviso };
      },

      // Marcar que un paso aprobado ya se hizo, o desmarcarlo (flujo, 7).
      //
      // "estado" dice qué contestó el cliente y "hecho_en" qué hizo el
      // negocio: marcar no toca la respuesta del cliente, que sigue siendo
      // un acuerdo cerrado.
      //
      // Marcar algo ya marcado no hace nada y no escribe un evento repetido:
      // dos dedos sobre el mismo botón no pueden mover la hora en que se
      // terminó el trabajo ni llenar el historial de líneas iguales.
      //
      // Con la base conectada pasa por marcar_paso_hecho(), que es lo que le
      // deja hacer esto al técnico: 008_permisos.sql no lo deja tocar la
      // tabla "paso" —mover plata es del dueño y del encargado— y marcar el
      // propio trabajo no es mover plata (021_paso_hecho.sql).
      async marcarPasoHecho(pasoId, hecho) {
        const paso = datos.pasos.find((p) => p.id === pasoId);
        if (!paso) return { ok: false, error: errorLocal("paso_ya_no_esta") };

        const caso = datos.casos.find((c) => c.id === paso.caso_id);
        if (!sePuedeMarcarHecho(paso, caso)) {
          return {
            ok: false,
            error:
              caso?.estado === "completado"
                ? errorLocal("paso_caso_entregado")
                : errorLocal("paso_no_aprobado"),
          };
        }

        // Ya estaba como se lo quiere dejar: no hay nada que escribir.
        if (Boolean(paso.hecho_en) === Boolean(hecho)) return { ok: true, cambio: false };

        const r = await llamarCasos(`/pasos/${encodeURIComponent(pasoId)}/hecho`, { hecho: Boolean(hecho) });
        if (!r.ok) return { ok: false, error: r.error };
        setDatos((d) => ({ ...d,
          pasos: d.pasos.map((x) => x.id === pasoId ? r.datos.paso : x),
          eventos: r.datos.evento ? [r.datos.evento, ...d.eventos] : d.eventos,
        }));
        return { ok: true, cambio: r.datos.cambio };
      },

      // ---------- compartir el estado con el cliente (SCRUM-68) ----------
      // Devuelve siempre el mismo código para el mismo caso. Tocar
      // "Compartir" dos veces no puede invalidar el link que el negocio ya
      // mandó por WhatsApp.
      //
      // Mandar el link es pasarle la pelota al cliente, así que el caso queda
      // esperando su respuesta. Si no, el tablero seguiría diciendo que el
      // trabajo avanza mientras en realidad no se puede hacer nada hasta que
      // conteste, y "Pendientes de aprobación" no lo mostraría.
      //
      // Son dos escrituras y no una: el código lo genera la base con su
      // propia función, y el estado va por el camino de siempre, con sus
      // permisos y su evento en el historial. Si la segunda fallara, el link
      // ya anda y el estado se puede mover a mano.
      async compartirCaso(casoId) {
        const caso = datos.casos.find((c) => c.id === casoId);
        if (!caso) return { ok: false, error: errorLocal("caso_sin_encontrar") };
        if (caso.seguimiento_codigo) return { ok: true, codigo: caso.seguimiento_codigo };

        const r = await llamarCasos(`/casos/${encodeURIComponent(casoId)}/compartir`, {});
        if (!r.ok) return { ok: false, error: r.error };
        incorporarCasoApi(r.datos);
        return { ok: true, codigo: r.datos.codigo, quedaEsperando: r.datos.queda_esperando };
      },

      // El link anterior deja de funcionar en el mismo momento. La fecha de
      // la última visita se va con él: es de ese link, no del caso.
      async dejarDeCompartirCaso(casoId) {
        const r = await llamarCasos(`/casos/${encodeURIComponent(casoId)}/dejar-de-compartir`, {});
        if (!r.ok) return { ok: false, error: r.error };
        setDatos((d) => ({ ...d, casos: d.casos.map((c) => c.id === casoId
          ? { ...c, seguimiento_codigo: null, seguimiento_visto_en: null } : c) }));
        return { ok: true };
      },

      // ---------- pasos del presupuesto ----------
      // Armar el presupuesto es sumar pasos de a uno (SCRUM-59). Cada paso
      // nace esperando la respuesta del cliente: el presupuesto se aprueba
      // parte por parte, nunca todo junto.
      async agregarPaso({ casoId, nombre, descripcion, monto }) {
        const r = await llamarCasos(`/casos/${encodeURIComponent(casoId)}/pasos`,
          { nombre, descripcion: descripcion || null, monto: Number(monto) }, { idempotencia: nuevaClave() });
        if (!r.ok) { setAviso(r.error); return null; }
        setDatos((d) => ({ ...d, pasos: [...d.pasos, r.datos.paso],
          eventos: r.datos.evento ? [r.datos.evento, ...d.eventos] : d.eventos }));
        return r.datos.paso;
      },

      // Sólo se borra lo que todavía está esperando respuesta. Un rechazado
      // primero vuelve a esperar respuesta; uno aprobado no se borra nunca,
      // porque es un acuerdo con el cliente (015_paso_aprobado_fijo.sql).
      async eliminarPaso(pasoId) {
        const paso = datos.pasos.find((p) => p.id === pasoId);
        if (!paso || paso.estado !== "esperando") return;

        const r = await llamarCasos(`/pasos/${encodeURIComponent(pasoId)}`, undefined, { metodo: "DELETE" });
        if (!r.ok) return setAviso(r.error);
        setDatos((d) => ({ ...d, pasos: d.pasos.filter((p) => p.id !== pasoId),
          eventos: r.datos.evento ? [r.datos.evento, ...d.eventos] : d.eventos }));
        return r.datos.id;
      },

      // Aprobar, rechazar y volver a esperar respuesta escriben los tres en
      // la base, así sobreviven a un F5 en vez de vivir sólo en memoria.
      //
      // Lo que el cliente aprobó ya no se cambia: es un acuerdo. Lo rechazado
      // sí puede volver a esperar respuesta, porque el cliente puede cambiar
      // de idea sobre algo que no había aceptado. La base lo hace cumplir
      // también (015_paso_aprobado_fijo.sql).
      //
      // "aprobado_en" es cuándo dijo que sí. Como no se deshace, el
      // historial suma con eso la plata aprobada en un período.
      async responderPaso(pasoId, estado) {
        const paso = datos.pasos.find((p) => p.id === pasoId);
        if (!paso || paso.estado === "aprobado") return;

        const r = await llamarCasos(`/pasos/${encodeURIComponent(pasoId)}/responder`, { estado });
        if (!r.ok) return setAviso(r.error);
        setDatos((d) => ({ ...d, pasos: d.pasos.map((p) => p.id === pasoId ? r.datos.paso : p),
          eventos: r.datos.evento ? [r.datos.evento, ...d.eventos] : d.eventos }));
        return r.datos.paso;
      },

      // ---------- inventario ----------
      // Llegó lo que se había pedido. El caso se destraba SÓLO si ya no le
      // falta nada: la regla vive en alLlegarInsumo() (estados.js), que tiene
      // prueba. Antes se pasaba a "en proceso" siempre, aunque faltara otra
      // pieza o el caso estuviera cerrado.
      async marcarInsumoLlegado(insumoId) {
        const insumo = datos.insumos.find((i) => i.id === insumoId);
        if (!insumo) return null;
        const r = await llamarCasos(`/insumos/${encodeURIComponent(insumoId)}/llego`, {}, { idempotencia: nuevaClave() });
        if (!r.ok) { setAviso(r.error); return null; }
        setDatos((d) => ({ ...d,
          insumos: r.datos.sumado ? d.insumos.filter((i) => i.id !== insumoId).map((i) => i.id === r.datos.insumo.id ? r.datos.insumo : i)
            : d.insumos.map((i) => i.id === insumoId ? r.datos.insumo : i),
          casos: r.datos.caso ? d.casos.map((c) => c.id === r.datos.caso.id ? r.datos.caso : c) : d.casos,
          eventos: r.datos.evento ? [r.datos.evento, ...d.eventos] : d.eventos,
        }));
        return r.datos.despues;
      },

      // Pedir algo para un caso, o para reponer el stock (SCRUM-113).
      //
      // Es la mitad que faltaba: todo lo de después —que el caso diga qué le
      // falta, "Marcar que llegó" en la lista, que el cliente no lo pueda
      // destrabar— ya estaba hecho y esperaba pedidos que nadie podía crear.
      //
      // Un pedido es un insumo en estado "pedido". Con caso, el caso queda
      // esperándolo (alPedirInsumo, en estados.js, decide cómo). Sin caso es
      // reponer el stock: al llegar pasa a "Lo que tenés".
      // Con los mismos datos que el alta de un producto: al llegar se busca
      // uno igual en el stock por nombre, marca, modelo y cómo viene.
      async pedirInsumo({ casoId, ...form }) {
        const r = await llamarCasos("/insumos/pedidos", { ...productoParaLaApi({ ...form, categoria: categoriaParaGuardar(form.categoria, datos.negocio?.rubro) }), caso_id: casoId || null }, { idempotencia: nuevaClave() });
        if (!r.ok) { setAviso(r.error); return null; }
        setDatos((d) => ({ ...d, insumos: [...d.insumos, r.datos.insumo],
          casos: r.datos.caso ? d.casos.map((c) => c.id === r.datos.caso.id ? r.datos.caso : c) : d.casos,
          eventos: r.datos.evento ? [r.datos.evento, ...d.eventos] : d.eventos }));
        return r.datos.insumo;
      },

      // Agregar un producto al stock. Si ya hay uno igual —mismo nombre, marca,
      // modelo y presentación, escritos como sea (mismoProducto, en
      // lib/inventario.js)— se suma a ése en vez de crear otra fila: dos filas
      // de lo mismo hacen que ninguno de los dos números sea el del estante.
      //
      // Devuelve qué pasó, para que la pantalla lo diga: { sumado, insumo,
      // antes }. "antes" es cuánto había, sólo si se sumó.
      //
      // Con el inventario por la API, la regla la decide la API (que ve el
      // stock de verdad, no el que tiene esta pestaña): se espera su
      // respuesta y recién ahí se muestra. Si dice que no, avisa y devuelve
      // null. La clave de idempotencia hace que un reintento por mala
      // conexión no sume dos veces.
      async agregarInsumo(form) {
        const r = await mandar("/insumos", productoParaLaApi({ ...form, categoria: categoriaParaGuardar(form.categoria, datos.negocio?.rubro) }), await tokenDeSesion(), {
          idempotencia: nuevaClave(),
        });
        if (!r.ok) {
          setAviso(r.error);
          return null;
        }
        const { sumado, insumo, antes } = r.datos;
        // Si se sumó a uno que esta pestaña no tenía (lo cargó otra persona
        // hace un rato), se agrega; si ya estaba, se reemplaza.
        setDatos((d) => ({
          ...d,
          insumos: d.insumos.some((i) => i.id === insumo.id)
            ? d.insumos.map((i) => (i.id === insumo.id ? insumo : i))
            : [...d.insumos, insumo],
        }));
        return { sumado, insumo, antes };
      },

      // El "Editar" de cada producto: todos sus datos y la cantidad exacta.
      // Reemplaza al − y al + de la lista, que cambiaban el stock de un toque
      // sin querer. Si uno del stock queda igual a otro, se juntan en el que
      // ya estaba (igualAlEditar); "borrado" dice cuál se fue.
      //
      // Espera a la API antes de mostrar: si se juntan, lo decide ella con el
      // stock de verdad. Devuelve { insumo, borrado }, o null si no se pudo
      // (el aviso ya se dio).
      async editarInsumo(insumoId, form) {
        const actual = datos.insumos.find((i) => i.id === insumoId);
        if (!actual) return null;
        const r = await reemplazar(`/insumos/${insumoId}`,
          { ...productoParaLaApi({ ...form, categoria: categoriaParaGuardar(form.categoria, datos.negocio?.rubro) }), actualizado_en: actual.actualizado_en }, await tokenDeSesion());
        if (!r.ok) {
          setAviso(r.error);
          if (r.error.codigo === "choque") setRefresco((n) => n + 1);
          return null;
        }
        const resultado = r.datos;
        const { insumo, borrado } = resultado;
        setDatos((d) => ({
          ...d,
          insumos: d.insumos
            .filter((i) => i.id !== borrado)
            .map((i) => (i.id === insumo.id ? insumo : i)),
        }));
        return resultado;
      },

      // "Editar categorías": la lista entera. Los productos de una categoría
      // borrada vuelven de la API sin categoría. Devuelve true si se guardó.
      async guardarCategorias(lista) {
        const r = await reemplazar("/categorias", { valor: lista }, await tokenDeSesion());
        if (!r.ok) {
          setAviso(r.error);
          return false;
        }
        const { categorias, insumos } = r.datos;
        setDatos((d) => ({
          ...d,
          categorias,
          insumos: d.insumos.map((i) => insumos.find((x) => x.id === i.id) ?? i),
        }));
        return true;
      },

      eliminarInsumo(insumoId) {
        setDatos((d) => ({ ...d, insumos: d.insumos.filter((i) => i.id !== insumoId) }));
        enLaApi((token) => quitar(`/insumos/${insumoId}`, token));
        return;
      },

      // ---------- equipo ----------
      // El equipo tal como lo devuelve la API después de aprobar un pedido
      // (docs/equipo-por-link.md): la ficha nueva la crea la base.
      reemplazarEmpleados(lista) {
        setDatos((d) => ({ ...d, empleados: lista }));
      },

      // OJO AL CAMBIAR ESTO. El rol de la ficha (rol_id) es el que da los
      // permisos en ese negocio (057, 060).
      //
      // Por eso Equipo, antes de llamar acá por alguien con cuenta, pide
      // confirmación diciendo qué gana y qué pierde esa persona: en un
      // desplegable de celular el dedo arrastra y elige otra opción sin
      // querer (auditoría, H5). Las fichas sin cuenta ya no se crean a mano (la 051
      // lo frena), pero siguen apareciendo: la siembra de datos de prueba las deja
      // y una cuenta borrada deja su ficha. Para ésas sirve el cambio directo.
      cambiarRolEmpleado(empleadoId, rolId) {
        setDatos((d) => ({
          ...d,
          empleados: d.empleados.map((e) => (e.id === empleadoId ? { ...e, rol_id: rolId } : e)),
        }));
        enLaApi((token) => parchar(`/equipo/${empleadoId}/rol`, { rol_id: rolId }, token),
          ({ empleado }) => setDatos((d) => ({ ...d, empleados: ponerFila(d.empleados, empleado) })));
        return;
      },

      // ---------- roles (docs/roles.md) ----------
      // enLaApi no devuelve el resultado (sólo avisa), y la pantalla de un rol
      // necesita saber si salió bien y qué mensaje mostrar: van directo, como
      // crearEcuacion. Sin cuentas no hay equipo al que dar roles: la
      // pantalla lo dice (api() contesta "sin_api" si se llegara a pedir).
      roles: datos.roles,

      async cargarRoles() {
        const r = await traer("/roles", await tokenDeSesion());
        if (r.ok) setDatos((d) => ({ ...d, roles: r.datos.roles }));
        else setAviso(r.error);
        return r.ok ? { ok: true } : { ok: false, error: r.error };
      },

      async guardarRol({ id, nombre, permisos }) {
        const token = await tokenDeSesion();
        const r = id
          ? await parchar(`/roles/${encodeURIComponent(id)}`, { nombre, permisos }, token)
          : await mandar("/roles", { nombre, permisos }, token);
        if (r.ok) setDatos((d) => ({ ...d, roles: r.datos.roles }));
        return r.ok ? { ok: true } : { ok: false, error: r.error };
      },

      async borrarRol(id) {
        const r = await quitar(`/roles/${encodeURIComponent(id)}`, await tokenDeSesion());
        if (r.ok) setDatos((d) => ({ ...d, roles: r.datos.roles }));
        return r.ok ? { ok: true } : { ok: false, error: r.error };
      },

      // ---------- copia de seguridad (docs/copia-de-seguridad.md) ----------
      // Como los roles, van directo: la pantalla necesita el resultado, y
      // la lista no se guarda en memoria (sólo la ve quien tiene el permiso).
      // Todas devuelven { ok, copias: { automatica, hora, copias } }. Un
      // reintento de "hacer" o "restablecer" lleva su propia clave: no hace
      // otra copia ni pisa la de "antes de restablecer".
      async cargarCopias() {
        const r = await traer("/copias", await tokenDeSesion());
        return r.ok ? { ok: true, copias: r.datos } : { ok: false, error: r.error };
      },

      async configurarCopias({ automatica, hora }) {
        const r = await reemplazar("/copias/configuracion", { automatica, hora }, await tokenDeSesion());
        return r.ok ? { ok: true, copias: r.datos } : { ok: false, error: r.error };
      },

      async hacerCopia() {
        const r = await mandar("/copias", {}, await tokenDeSesion(), { idempotencia: nuevaClave() });
        return r.ok ? { ok: true, copias: r.datos } : { ok: false, error: r.error };
      },

      // Cambia todo el negocio: quien llama tiene que recargar la pantalla.
      async restablecerCopia(id) {
        const r = await mandar(`/copias/${encodeURIComponent(id)}/restablecer`, {}, await tokenDeSesion(),
          { idempotencia: nuevaClave() });
        return r.ok ? { ok: true } : { ok: false, error: r.error };
      },

      // Los casos que tenía quedan sin responsable, no se borran: la base los
      // pone en null sola (on delete set null).
      eliminarEmpleado(empleadoId) {
        setDatos((d) => ({
          ...d,
          empleados: d.empleados.filter((e) => e.id !== empleadoId),
          casos: d.casos.map((c) =>
            c.responsable_id === empleadoId ? { ...c, responsable_id: null } : c
          ),
        }));
        enLaApi((token) => mandar(`/equipo/${empleadoId}/sacar`, {}, token));
        return;
      },

      // ---------- clientes ----------
      agregarCliente({ nombre, telefono, email = null, notas }) {
        const cliente = {
          id: nuevoId(),
          negocio_id: datos.negocio.id,
          nombre,
          telefono,
          email,
          notas: notas || "",
          // Alguien lo escribió a propósito: no hay nada que confirmar.
          confirmado: true,
        };
        setDatos((d) => ({ ...d, clientes: [...d.clientes, cliente] }));
        enLaApi(async (token) => {
          const r = await mandar("/clientes", { nombre, telefono, ...(email ? { email } : {}), notas: notas || "" }, token, {
            idempotencia: nuevaClave(),
          });
          if (r.ok) {
            setDatos((d) => ({
              ...d,
              clientes: d.clientes.map((c) => (c.id === cliente.id ? r.datos.cliente : c)),
            }));
          }
          return r;
        });
        return cliente;
      },

      // Corregir el teléfono desde la ficha del cliente. Antes, uno mal
      // cargado no se podía arreglar en ningún lado.
      corregirTelefono(clienteId, telefono) {
        setDatos((d) => ({
          ...d,
          // La marca de incompleto (055) la calcula la base: hasta que vuelva
          // la fila de la API, la regla del front decide con el teléfono nuevo.
          clientes: d.clientes.map((c) => (c.id === clienteId ? { ...c, telefono, telefono_incompleto: undefined } : c)),
        }));
        enLaApi((token) => parchar(`/clientes/${clienteId}`, { telefono, actualizado_en: version(datos.clientes, clienteId) }, token),
          ({ cliente }) => setDatos((d) => ({ ...d, clientes: ponerFila(d.clientes, cliente) })));
        return;
      },

      // El mail y el canal del cliente, desde su ficha (083). Como el
      // teléfono: se ve enseguida y la fila de la API lo confirma.
      corregirEmail(clienteId, email) {
        setDatos((d) => ({ ...d, clientes: d.clientes.map((c) => (c.id === clienteId ? { ...c, email } : c)) }));
        enLaApi((token) => parchar(`/clientes/${clienteId}`, { email: email ?? "", actualizado_en: version(datos.clientes, clienteId) }, token),
          ({ cliente }) => setDatos((d) => ({ ...d, clientes: ponerFila(d.clientes, cliente) })));
      },

      cambiarCanal(clienteId, canal) {
        setDatos((d) => ({ ...d, clientes: d.clientes.map((c) => (c.id === clienteId ? { ...c, canal } : c)) }));
        enLaApi((token) => parchar(`/clientes/${clienteId}`, { canal, actualizado_en: version(datos.clientes, clienteId) }, token),
          ({ cliente }) => setDatos((d) => ({ ...d, clientes: ponerFila(d.clientes, cliente) })));
      },

      // Que el cliente vuelva a recibir avisos (R-8b). La baja la pidió él
      // por WhatsApp y sólo se deshace por acá: la API saca la fecha y deja
      // en su historial quién y cuándo. Se espera la respuesta, porque es el
      // único camino y no hay nada que mostrar antes. El error va traducido.
      async revertirBajaDeAvisos(clienteId) {
        const r = await mandar(`/clientes/${encodeURIComponent(clienteId)}/revertir-baja`, {}, await tokenDeSesion());
        // "errorOriginal" es el de la API: la pantalla lo traduce a su idioma.
        if (!r.ok) return { ok: false, error: errorAlRevertirBaja(r.error, idiomaRef.current), errorOriginal: r.error };
        setDatos((d) => ({ ...d, clientes: ponerFila(d.clientes, r.datos.cliente) }));
        return { ok: true };
      },

      // ---------- agenda ----------
      // El cliente se puede dar de alta desde acá: alguien llama para pedir
      // turno y todavía no está cargado. No tiene sentido obligar a salir a
      // otra pantalla para poder anotarlo.
      //
      // Cuánto dura el turno no se pide: en un taller no se sabe de antemano,
      // y un número inventado no sirve para nada.
      //
      // Devuelve { ok: true } o null si no se pudo (el aviso ya se dio).
      //
      // Con los turnos por la API se espera su respuesta: si el horario ya
      // está tomado, la API lo dice ("Ya hay un turno a esa hora") y el turno
      // no aparece. Antes aparecía igual y después fallaba la base. La clave
      // de idempotencia hace que un reintento no anote dos turnos.
      async agregarTurno({ clienteId, nombreCliente, telefono, email = null, motivo, empiezaEn }) {
        const r = await mandar(
          "/turnos",
          turnoParaLaApi({ clienteId, nombreCliente, telefono, email, motivo, empiezaEn }),
          await tokenDeSesion(),
          { idempotencia: nuevaClave() }
        );
        if (!r.ok) {
          setAviso(r.error);
          return null;
        }
        // El recordatorio por WhatsApp (R-4a) viaja al lado del turno: se
        // guarda con él, para que la agenda muestre cuándo le llega.
        const { turno, cliente, recordatorio = null } = r.datos;
        setDatos((d) => ({
          ...d,
          clientes: cliente ? [...d.clientes, cliente] : d.clientes,
          turnos: [...d.turnos, { ...turno, recordatorio }],
        }));
        return { ok: true, avisoDelRecordatorio: avisoAlAnotar(recordatorio), recordatorio };
      },

      // Pasar el turno a otro día u hora. La API corre el recordatorio con la
      // misma anticipación, o lo cancela si ya no llega a tiempo, y devuelve
      // el turno con cómo quedó. Si el horario nuevo está tomado, lo dice.
      async moverTurno(turnoId, empiezaEn) {
        const r = await parchar(`/turnos/${encodeURIComponent(turnoId)}`, {
          empieza_en: instanteParaLaApi(empiezaEn),
          actualizado_en: version(datos.turnos, turnoId),
        }, await tokenDeSesion());
        if (!r.ok) return { ok: false, error: r.error };
        setDatos((d) => ({ ...d, turnos: ponerFila(d.turnos, r.datos) }));
        return { ok: true, turno: r.datos, avisoDelRecordatorio: avisoAlAnotar(r.datos.recordatorio), recordatorio: r.datos.recordatorio };
      },

      // "Vino a buscarlo": el turno era por un trabajo que ya estaba en
      // curso, así que no abre ningún caso; sólo deja constancia de que la
      // persona vino, y de por cuál de sus casos.
      marcarTurnoAtendido(turnoId, casoId = null) {
        setDatos((d) => ({
          ...d,
          turnos: d.turnos.map((t) =>
            t.id === turnoId ? { ...t, estado: "atendido", caso_id: casoId } : t
          ),
        }));
        enLaApi((token) => mandar(`/turnos/${turnoId}/atender`, { caso_id: casoId }, token), (turno) => setDatos((d) => ({ ...d, turnos: ponerFila(d.turnos, turno) })));
        return;
      },

      // Marcar que vino se puede deshacer. El caso que haya salido
      // del turno no se toca: existe por su cuenta y se cierra desde el caso.
      desmarcarTurnoAtendido(turnoId) {
        setDatos((d) => ({
          ...d,
          turnos: d.turnos.map((t) =>
            t.id === turnoId ? { ...t, estado: "confirmado", caso_id: null } : t
          ),
        }));
        enLaApi((token) => mandar(`/turnos/${turnoId}/desatender`, {}, token), (turno) => setDatos((d) => ({ ...d, turnos: ponerFila(d.turnos, turno) })));
        return;
      },

      // Confirmar, cancelar, y el "Deshacer" que vuelve al estado de antes.
      // Deshacer una cancelación puede chocar con otro turno que tomó el
      // lugar: con la API, el aviso lo dice y la agenda se vuelve a leer.
      cambiarEstadoTurno(turnoId, estado) {
        setDatos((d) => ({
          ...d,
          turnos: d.turnos.map((t) => (t.id === turnoId ? { ...t, estado } : t)),
        }));
        enLaApi((token) => parchar(`/turnos/${turnoId}`, { estado, actualizado_en: version(datos.turnos, turnoId) }, token),
          (turno) => setDatos((d) => ({ ...d, turnos: ponerFila(d.turnos, turno) })));
        return;
      },

      // ---------- negocio ----------
      // Crea el negocio al terminar el alta (SCRUM-12). La API lo crea junto
      // con su vínculo con la cuenta (crear_mi_negocio): los dos o ninguno.
      async crearNegocio({ nombre, rubro }) {
        const r = await mandar(
          "/negocios",
          { nombre, rubro, modulos: preset(rubro).modulos ?? [] },
          await tokenDeSesion(),
          { idempotencia: nuevaClave() }
        );
        if (!r.ok) return { ok: false, error: r.error };
        return { ok: true, id: r.datos.id };
      },

      // Sólo quien creó el negocio (lo decide la base, 062). El nombre va en el
      // cuerpo del DELETE como confirmación. Al salir bien, la pantalla recarga.
      async borrarNegocio(nombre) {
        const r = await quitar("/negocio", await tokenDeSesion(), { cuerpo: { nombre } });
        return r.ok ? { ok: true } : { ok: false, error: r.error };
      },

      // El rubro se cambia sólo mientras el negocio no tiene casos (SCRUM-90):
      // sirve para corregir una elección equivocada al crearlo, no para pasar
      // un taller con patentes cargadas a consultorio. La base lo rechaza
      // igual (013_rubro_fijo.sql); esto evita llegar hasta ahí.
      cambiarRubro(rubro) {
        if (datos.casos.length > 0) return false;
        setDatos((d) => ({ ...d, negocio: { ...d.negocio, rubro } }));
        enLaApi((token) => parchar("/negocio", { rubro, actualizado_en: datos.negocio?.actualizado_en }, token), ({ negocio }) => ponerNegocio(negocio));
        return true;
      },

      // Lo que se edita de la ficha del negocio: el nombre, la descripción y
      // la foto (SCRUM-30). Los tres juntos y en una sola escritura, porque
      // en la pantalla son un solo "Guardar".
      //
      // Guardar de a uno dejaría a medias una edición que la persona ve como
      // una sola: el nombre cambiado y la foto no, si la segunda falla.
      //
      // La foto viene como data URL ya achicado por src/lib/imagen.js, o null
      // para volver al ícono.
      guardarNegocio({ nombre, descripcion, foto, telefono, direccion, email }) {
        const cambios = {
          nombre: nombre.trim(),
          // Vacío es que no hay descripción, no una descripción en blanco.
          descripcion: descripcion.trim() || null,
          foto: foto ?? null,
          // El teléfono nace en 020_telefono_del_negocio.sql: en una base sin
          // esa migración la ficha se guarda igual, sin él.
          telefono: (telefono ?? "").trim() || null,
          // La dirección (082): va en el recordatorio del turno y en el aviso
          // de "listo", y se ve en la landing. En una línea, como la pide la API.
          direccion: (direccion ?? "").replace(/\s+/g, " ").trim() || null,
          // El mail (084): va como «Responder a» en los avisos por mail.
          email: (email ?? "").trim() || null,
        };
        setDatos((d) => ({ ...d, negocio: { ...d.negocio, ...cambios } }));
        enLaApi((token) => parchar("/negocio", { ...cambios, actualizado_en: datos.negocio?.actualizado_en }, token), ({ negocio }) => ponerNegocio(negocio));
        return;
      },

      // Compartir la agenda: el link con el que un cliente pide turno solo
      // (024). Devuelve siempre el mismo código: uno nuevo dejaría muerto el
      // que el negocio ya puso en su perfil de Instagram.
      async compartirAgenda() {
        if (datos.negocio?.agenda_codigo)
          return { ok: true, codigo: datos.negocio.agenda_codigo };

        const r = await mandar("/negocio/agenda/compartir", {}, await tokenDeSesion());
        if (!r.ok) return { ok: false, error: r.error };
        sinVersionDelNegocio({ agenda_codigo: r.datos.codigo });
        return { ok: true, codigo: r.datos.codigo };
      },

      async dejarDeCompartirAgenda() {
        const r = await mandar("/negocio/agenda/dejar-de-compartir", {}, await tokenDeSesion());
        if (!r.ok) return { ok: false, error: r.error };
        sinVersionDelNegocio({ agenda_codigo: null });
        return { ok: true };
      },

      // Compartir la landing: el link para el Instagram del negocio. Igual que
      // la agenda, devuelve siempre el mismo código: uno nuevo dejaría muerto el
      // que ya está publicado.
      async compartirLanding() {
        if (datos.negocio?.landing_codigo)
          return { ok: true, codigo: datos.negocio.landing_codigo };

        const r = await mandar("/negocio/landing/compartir", {}, await tokenDeSesion());
        if (!r.ok) return { ok: false, error: r.error };
        sinVersionDelNegocio({ landing_codigo: r.datos.codigo });
        return { ok: true, codigo: r.datos.codigo };
      },

      async dejarDeCompartirLanding() {
        const r = await mandar("/negocio/landing/dejar-de-compartir", {}, await tokenDeSesion());
        if (!r.ok) return { ok: false, error: r.error };
        sinVersionDelNegocio({ landing_codigo: null });
        return { ok: true };
      },

      // La landing del negocio (docs/landing-por-negocio.md): la
      // personalización entera, o null para volver a la de fábrica. No es
      // optimista como cambiarInicio: el editor tiene un botón Guardar y
      // tiene que poder decir si salió.
      async guardarLanding(valor) {
        const r = await reemplazar("/negocio/landing", { valor }, await tokenDeSesion());
        if (!r.ok) return { ok: false, error: r.error };
        if (r.datos.negocio) ponerNegocio(r.datos.negocio);
        return { ok: true };
      },

      // El link del calendario (027). Es otro código y otro interruptor que el
      // de pedir turno, porque muestran cosas distintas a gente distinta: aquél
      // sólo horarios ocupados para cualquiera, éste los turnos con nombre y
      // teléfono para el dueño.
      async compartirCalendario() {
        if (datos.negocio?.ics_codigo)
          return { ok: true, codigo: datos.negocio.ics_codigo };

        const r = await mandar("/negocio/calendario/compartir", {}, await tokenDeSesion());
        if (!r.ok) return { ok: false, error: r.error };
        sinVersionDelNegocio({ ics_codigo: r.datos.codigo });
        return { ok: true, codigo: r.datos.codigo };
      },

      async dejarDeCompartirCalendario() {
        const r = await mandar("/negocio/calendario/dejar-de-compartir", {}, await tokenDeSesion());
        if (!r.ok) return { ok: false, error: r.error };
        sinVersionDelNegocio({ ics_codigo: null });
        return { ok: true };
      },

      // Los días y horas en los que el negocio da turnos (023). De acá sale
      // lo que se le ofrece a un cliente para pedir uno solo.
      //
      // Con los turnos por la API, se ven al instante y van por atrás; la API
      // los valida (los mismos problemas que muestra la pantalla) y los
      // devuelve limpios, que es lo que queda en memoria.
      guardarHorarios(horarios) {
        setDatos((d) => ({ ...d, negocio: { ...d.negocio, horarios } }));
        (async () => {
          const r = await reemplazar("/negocio/horarios", horarios, await tokenDeSesion());
          if (!r.ok) {
            setAviso(r.error);
            setRefresco((n) => n + 1);
            return;
          }
          sinVersionDelNegocio({ horarios: r.datos.horarios });
        })();
        return;
      },

      // Después de guardar el perfil (SCRUM-118). No escribe nada en la base:
      // guardar_mi_perfil() ya cambió la cuenta y la ficha. Acá sólo se
      // refleja en memoria, para que Equipo muestre el nombre y la foto nuevos
      // sin tener que recargar la pantalla.
      reflejarMiPerfil(usuarioId, { nombre, foto }) {
        setDatos((d) => ({
          ...d,
          empleados: d.empleados.map((e) =>
            e.usuario_id === usuarioId ? { ...e, nombre } : e
          ),
          fotosEquipo: [
            ...d.fotosEquipo.filter((f) => f.usuario_id !== usuarioId),
            ...(foto ? [{ usuario_id: usuarioId, foto }] : []),
          ],
        }));
      },

      // Con qué nace el nombre de los casos nuevos (SCRUM-119). No toca los
      // que ya existen: esos se editan de a uno desde el caso.
      cambiarNombrarCasos(modo) {
        setDatos((d) => ({ ...d, negocio: { ...d.negocio, nombrar_casos: modo } }));
        enLaApi((token) => parchar("/negocio", { nombrar_casos: modo, actualizado_en: datos.negocio?.actualizado_en }, token), ({ negocio }) => ponerNegocio(negocio));
        return;
      },

      // Cómo se muestran los cinco estados del flujo. Las claves siguen
      // siendo las mismas; sólo cambian el nombre y el símbolo visibles.
      cambiarPresentacionEstados(estados) {
        setDatos((d) => ({ ...d, negocio: { ...d.negocio, estados } }));
        enLaApi((token) => parchar("/negocio", { estados, actualizado_en: datos.negocio?.actualizado_en }, token), ({ negocio }) => ponerNegocio(negocio));
      },

      // Lo que propone el Asistente y la persona aplica (src/lib/asistente.js).
      // Lo de la ficha —estados, cómo se nombran los casos, rubro— va en UNA
      // sola escritura: de a uno, el segundo chocaría (409) con la versión que
      // dejó el primero. Después los módulos, que van sin versión. A
      // diferencia del resto, espera a la API: el chat dice si salió bien.
      async aplicarConfiguracion({ modulos, prendidos = [], ...ficha }) {
        const token = await tokenDeSesion();
        if (Object.keys(ficha).length) {
          const r = await parchar("/negocio", { ...ficha, actualizado_en: datos.negocio?.actualizado_en }, token);
          if (!r.ok) return r;
          ponerNegocio(r.datos.negocio);
        }
        if (modulos) {
          const antes = datos.negocio?.modulos_activos ?? [];
          const r = await reemplazar("/negocio/modulos", { valor: modulos }, token);
          if (!r.ok) return r;
          if (r.datos.negocio) ponerNegocio(r.datos.negocio);
          // Las tarjetas de lo que se prendió van al final del Inicio, no al
          // lugar viejo que guardaban escondidas (conModulosPrendidos).
          const inicio = normalizarInicio(datos.negocio?.inicio);
          const acomodado = conModulosPrendidos(inicio, antes, modulos, prendidos);
          if (acomodado !== inicio) {
            setDatos((d) => ({ ...d, negocio: { ...d.negocio, inicio: acomodado } }));
            const ri = await reemplazar("/negocio/inicio", { valor: acomodado }, token);
            if (ri.ok && ri.datos.negocio) ponerNegocio(ri.datos.negocio);
          }
        }
        return { ok: true };
      },

      // Prende y apaga módulos (SCRUM-38). Recibe la lista completa nueva.
      cambiarModulos(claves) {
        setDatos((d) => ({ ...d, negocio: { ...d.negocio, modulos_activos: claves } }));
        enLaApi((token) => reemplazar("/negocio/modulos", { valor: claves }, token), ({ negocio }) => negocio && ponerNegocio(negocio));
        return;
      },

      // Cómo quedó acomodada la pantalla de Inicio. Recibe la lista completa,
      // igual que los módulos: qué se ve, en qué orden, de qué tamaño y con
      // qué filtro.
      cambiarInicio(config) {
        setDatos((d) => ({ ...d, negocio: { ...d.negocio, inicio: config } }));
        enLaApi((token) => reemplazar("/negocio/inicio", { valor: config }, token), ({ negocio }) => negocio && ponerNegocio(negocio));
        return;
      },

      // avisarExito("Listo…", { deshacer: () => … }) suma un botón "Deshacer"
      // al aviso. El setter recibe una función que devuelve la función, porque
      // si se le pasa la función directo React la ejecuta.
      avisarExito: (texto, { deshacer = null } = {}) => {
        setExito(texto);
        setDeshacerExito(() => deshacer);
      },
      descartarAviso: () => setAviso(null),
      descartarExito: () => {
        setExito(null);
        setDeshacerExito(null);
      },
    };
  }, [datos, sesion]);

  const negocioId = datos.negocio?.id;
  useEffect(() => setRespuestasSinVer(null), [negocioId, refresco]);

  // El Inicio se sirve ya normalizado: las pantallas nunca ven una
  // configuración a medias guardada por una versión anterior.
  const valor = {
    ...datos,
    inicio: normalizarInicio(datos.negocio?.inicio),
    respuestasSinVer,
    cargando,
    aviso,
    otroNegocio,
    exito,
    deshacerExito,
    ...acciones,
  };
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useDatos() {
  const v = useContext(Contexto);
  if (!v) throw new Error("useDatos tiene que usarse adentro de <DatosProvider>");
  return v;
}
