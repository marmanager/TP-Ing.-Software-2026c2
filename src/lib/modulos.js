// Catálogo de módulos (SCRUM-38 los prende y apaga; acá sólo se definen).
//
// Un módulo es una sección del sistema que un negocio puede tener o no. El
// núcleo —Inicio, Casos y Mi negocio— está siempre: sin casos no hay sistema,
// y sin Mi negocio no habría desde dónde volver a prender lo que se apagó.
//
// Sumar un módulo nuevo en el futuro es agregar una entrada acá: aparece solo
// en el selector de Mi negocio y en la navegación de los negocios que lo tengan.
//
// El orden es el de la barra lateral, a propósito: quien busca en "Módulos"
// la sección que ve en el menú la encuentra en el mismo lugar.

import { tCastellano } from "./idioma.js";
import { conClave } from "./listas.js";

// Los textos están en el diccionario (modulos.<clave>.*) y los da
// traducirModulo(): "nombre"; "descripcion", el renglón corto para listas y
// resúmenes; y "queHace", la explicación de la pantalla de módulos, donde
// alguien está decidiendo si le sirve o no.
//
// "deFabrica" marca los que vienen prendidos sin que nadie los elija. Ver
// estaPrendido() más abajo: es la diferencia entre los módulos que existieron
// siempre como opcionales y los que antes eran núcleo.
export const MODULOS = conClave({
  agenda: { icono: "calendario", ruta: "/agenda" },
  // SCRUM-122. Era núcleo; pasó a módulo, prendido de fábrica.
  clientes: { icono: "persona", ruta: "/clientes", deFabrica: true },
  // Las descripciones no nombran lo que se guarda —"repuestos", "insumos"—
  // porque eso depende del rubro y este catálogo es uno solo para todos. Las
  // pantallas sí lo nombran, con vocabulario() de presets.js.
  inventario: { icono: "cajas", ruta: "/inventario" },
  ecuaciones: { icono: "nota", ruta: "/ecuaciones" },
  // "oculto": no aparece en Módulos, el menú ni la bienvenida hasta que esté
  // terminado. La página /lienzo y los colores de la landing siguen.
  lienzo: { icono: "pincel", ruta: "/lienzo", oculto: true },
  // SCRUM-121. La clave sigue siendo "presupuesto" y no "aprobar": está
  // escrita en la lista de módulos de cada negocio que existe y en cada preset,
  // y cambiarla obligaba a migrar todo eso para decir lo mismo.
  //
  // Lo que cambió es el nombre, porque el de antes prometía algo que no
  // hacía. Se llamaba "Presupuesto" y apagarlo no apagaba ningún presupuesto:
  // los pasos se siguen armando y aprobando adentro de cada caso. Lo único que
  // prende y apaga es la pantalla "Pendientes de aprobación" y su tarjeta del Inicio. Ahora
  // se llama como lo que hace, y es el mismo nombre que tiene en el menú.
  presupuesto: { icono: "persona-check", ruta: "/aprobar" },
  equipo: { icono: "personas", ruta: "/equipo" },
  // SCRUM-120. Era núcleo; pasó a módulo, prendido de fábrica.
  historial: { icono: "historial", ruta: "/historial", deFabrica: true },
  dashboard: { icono: "grafico", ruta: "/dashboard" },
});

export const LISTA_MODULOS = Object.values(MODULOS);

// ------------------------------------------------------------
// Si un módulo está prendido
// ------------------------------------------------------------
// La lista "modulos_activos" de cada negocio dice lo que está PRENDIDO. Eso
// anda para los módulos que fueron opcionales desde el principio, pero no para
// los que antes eran núcleo.
//
// EL PROBLEMA. Ningún negocio que existe hoy tiene "clientes" ni "historial" en
// su lista: hasta ahora no hacía falta, estaban siempre. Si se preguntara
// "¿está en la lista?", el día que esto se publique todos los negocios
// perderían Clientes e Historial de un saque y sin aviso.
//
// POR QUÉ NO UNA MIGRACIÓN. Agregarlos a la lista de cada negocio con SQL
// parece lo directo, pero las migraciones de este repo se pueden volver a
// correr, y volver a correr ésa prendería de nuevo lo que un dueño apagó.
// Taparlo pedía una columna de versión, y dejaba un caso donde la elección
// de alguien se deshace sola.
//
// LO QUE SE HACE. Los "deFabrica" están prendidos salvo que alguien los haya
// apagado, y apagarlos se anota explícito como "-clientes". Nada que migrar,
// y ningún negocio pierde nada.
const apagado = (clave) => `-${clave}`;

export function estaPrendido(clave, activos = []) {
  if (MODULOS[clave]?.deFabrica) return !activos.includes(apagado(clave));
  return activos.includes(clave);
}

// Si el negocio no tiene ningún módulo prendido, ni los de fábrica. Es como
// arranca el rubro "personalizable", y mientras siga así el Inicio lo manda a
// elegir los suyos (SCRUM-95).
export const ningunoPrendido = (activos = []) =>
  LISTA_MODULOS.every((m) => !estaPrendido(m.clave, activos));

// ------------------------------------------------------------
// Submódulos: las pantallas de adentro de un módulo
// ------------------------------------------------------------
// La Agenda pasó a tener dos pantallas —los turnos en lista y el calendario
// del mes— y no todo negocio quiere las dos. Son submódulos y no módulos
// sueltos porque sin Agenda no significan nada: un calendario de turnos de
// un negocio que no lleva turnos está vacío por definición.
//
// Van en un catálogo aparte y no adentro de MODULOS a propósito. LISTA_MODULOS
// es "los módulos que se prenden y se apagan", y de ahí salen el contador de
// "Mi negocio" ("tenés 3 de 4 prendidos") y la lista que recomienda cada
// preset. Meter los hijos ahí adentro cambiaría esos dos números sin que
// nadie lo pidiera.
export const SUBMODULOS = conClave({
  turnos: { padre: "agenda", icono: "reloj", ruta: "/agenda" },
  calendario: { padre: "agenda", icono: "calendario", ruta: "/agenda/calendario" },

  // El Inventario, partido igual que la Agenda: lo que hay y lo que viene.
  //
  // "En camino" es un submódulo y no un módulo suelto por lo mismo que el
  // Calendario: un pedido es una fila del inventario, y al llegar pasa a "Lo
  // que tenés". Sin Inventario no hay dónde pedir ni adónde llegar.
  stock: { padre: "inventario", icono: "cajas", ruta: "/inventario" },
  // SCRUM-113.
  en_camino: { padre: "inventario", icono: "camion", ruta: "/inventario/en-camino" },
  // Ver el inventario de varias sedes de una vez (docs/red-de-sedes.md). A
  // pedido: la mayoría de los negocios tiene una sola sede, así que no viene
  // prendido, no lo prende Inventario y no entra en la regla de
  // compatibilidad de hijosActivos().
  sedes: { padre: "inventario", icono: "tienda", ruta: "/inventario/sedes", aPedido: true },
  // Lo que pidieron las otras sedes, adentro de "En camino" y no en una
  // pantalla propia: "sinPantalla" lo deja fuera de las pestañas. Sólo se
  // mira (nombre, modelo, cantidad y a qué sede va), sin el caso ni el
  // cliente de la otra sede. A pedido, como "Todas las sedes".
  en_camino_sedes: { padre: "inventario", icono: "camion", aPedido: true, sinPantalla: true },
});

export const LISTA_SUBMODULOS = Object.values(SUBMODULOS);

export const hijosDe = (clave) => LISTA_SUBMODULOS.filter((s) => s.padre === clave);

// Los hijos prendidos de un módulo. Vacío si el padre está apagado: un hijo
// no existe sin su padre.
//
// COMPATIBILIDAD, Y POR QUÉ NO HAY MIGRACIÓN. Un negocio de antes de los
// submódulos tiene "agenda" en la lista y ninguno de sus hijos escrito. Eso
// no quiere decir "los dos apagados": quiere decir que nadie eligió todavía,
// y hasta ayer la Agenda era una sola pantalla. Así que sin ninguno escrito
// valen los dos, y la primera vez que alguien toca el interruptor quedan
// escritos los dos. Es lo mismo que hace conModulos() en datos.js con un
// negocio que no tiene la lista.
export function hijosActivos(clave, activos = []) {
  if (!estaPrendido(clave, activos)) return [];
  const hijos = hijosDe(clave);
  const escritos = hijos.filter((h) => activos.includes(h.clave));
  return escritos.length ? escritos : hijos.filter((h) => !h.aPedido);
}

// Los hijos prendidos que son una pantalla: los que van en las pestañas.
export const pantallasDe = (clave, activos = []) =>
  hijosActivos(clave, activos).filter((h) => !h.sinPantalla);

// Prender o apagar, devolviendo la lista nueva. Es una función suelta y no
// dos líneas adentro de la pantalla porque tiene cinco reglas que no se ven:
// los de fábrica se apagan anotando que se apagaron, prender un padre prende a
// sus hijos, apagarlo se los lleva, tocar un hijo por primera vez tiene que
// dejar escritos a los hermanos que hasta entonces valían sin estar, y apagar
// el último hijo apaga al padre.
export function alternarModulo(clave, activos = []) {
  // Los de fábrica no tienen hijos (hay una prueba que lo cuida), así que no
  // hace falta cruzar esta regla con la de los submódulos.
  if (MODULOS[clave]?.deFabrica) {
    const marca = apagado(clave);
    return activos.includes(marca)
      ? activos.filter((c) => c !== marca)
      : [...activos, marca];
  }

  const hijos = hijosDe(clave).map((h) => h.clave);

  if (hijos.length) {
    return activos.includes(clave)
      ? activos.filter((c) => c !== clave && !hijos.includes(c))
      : [...activos, clave, ...hijosDe(clave).filter((h) => !h.aPedido).map((h) => h.clave)];
  }

  const def = SUBMODULOS[clave];
  if (def) {
    const hermanos = hijosActivos(def.padre, activos).map((h) => h.clave);
    // Apagar la última pantalla es apagar el módulo entero. Antes no se podía
    // (el botón decía "apagá Inventario"). Y no alcanza con sacar al hijo:
    // un padre prendido sin ningún hijo escrito vale como "los dos" (ver
    // hijosActivos), y volvería a prender lo que se acababa de apagar. Un
    // hijo sin pantalla no cuenta: solo, dejaría un módulo sin nada que abrir.
    const pantallas = pantallasDe(def.padre, activos).map((h) => h.clave);
    if (!def.sinPantalla && pantallas.length === 1 && pantallas[0] === clave) {
      return alternarModulo(def.padre, activos);
    }
    const resto = activos.filter((c) => !hermanos.includes(c));
    return hermanos.includes(clave)
      ? [...resto, ...hermanos.filter((c) => c !== clave)]
      : [...resto, ...hermanos, clave];
  }

  return activos.includes(clave)
    ? activos.filter((c) => c !== clave)
    : [...activos, clave];
}

// Cuáles son las secciones del núcleo no se declara acá: la navegación
// marca con "modulo" las que se pueden apagar, y el resto está siempre.
// Una segunda lista con lo mismo se desincroniza sola.
//
// Y nadie pregunta "activos.includes(...)" a mano: se pregunta
// estaPrendido(), que es el único que sabe cuáles son de fábrica.

// De una lista de claves a las definiciones, salteando las que no existan.
export const modulosDe = (claves = []) =>
  claves.map((c) => MODULOS[c]).filter(Boolean);

// El módulo (o submódulo) con su nombre, descripción y queHace en el idioma de
// t. Los textos están en el diccionario (modulos.<clave>.*), con la misma
// clave que el módulo. Sin t, salen en castellano.
export const traducirModulo = (m, t = tCastellano) =>
  m && {
    ...m,
    nombre: t(`modulos.${m.clave}.nombre`),
    descripcion: t(`modulos.${m.clave}.descripcion`),
    queHace: t(`modulos.${m.clave}.queHace`),
  };

// Sólo el nombre, para títulos y etiquetas ("Las pantallas de Inventario").
export const nombreDeModulo = (clave, t = tCastellano) =>
  traducirModulo(MODULOS[clave] ?? SUBMODULOS[clave], t)?.nombre ?? clave;

// La palabra de cada lugar de la barra de secciones. Los módulos se llaman en
// la barra como en Mi negocio → Módulos (mismo texto, modulos.<clave>.nombre);
// los que no son módulos tienen el suyo. "ecuaciones" es la excepción: en la
// barra es la palabra corta, y el módulo se llama "Ecuaciones personalizadas".
const PALABRA_PROPIA_DE_BARRA = {
  inicio: "inicio.titulo",
  casos: "casos.lista.titulo",
  ecuaciones: "navegacion.ecuaciones",
  respuestas: "respuestas.titulo",
  asistente: "asistente.titulo",
  negocio: "negocio.titulo",
  perfil: "cuenta.titulo",
};
export const palabraDeBarra = (clave, t = tCastellano) =>
  PALABRA_PROPIA_DE_BARRA[clave] ? t(PALABRA_PROPIA_DE_BARRA[clave]) : nombreDeModulo(clave, t);
