"use client";

// Sesión y cuentas (SCRUM-5). Todo pasa por la API: entrar, crear la
// cuenta, renovar la sesión. La sesión la guarda el front (src/lib/sesion.js).
//
// Para probar el sistema sin crear una cuenta a mano, la API siembra una con
// datos listos (npm run sembrar, en la API).
//
// La tabla `usuario` liga la cuenta con su negocio, y de ahí cuelgan todas
// las políticas de Row Level Security (supabase/005_rls.sql y 008_permisos.sql).
//
// Sin API configurada, api() ya contesta { ok: false, error: { codigo:
// "sin_api" } }: las acciones de acá no lo vuelven a chequear.

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { nombreDeLaCuenta } from "./ingreso-google.js";
import { alPedirConSesion, alVencerLaSesion, API, mandar, quitar, reemplazar, traer } from "./api.js";
import {
  borrar as borrarSesion,
  conStorage,
  guardar as guardarSesion,
  leer as leerSesion,
  sesionDeRespuesta,
  sesionDelFragmento,
  sesionParaLaApp,
  tokenVigente,
} from "./sesion.js";

// Entrar es lo primero que se pide después de un rato, y la API (Render) puede
// estar dormida: despertarla tarda más que los 15 s de siempre. Sin esto, el
// primer intento da "no pudimos conectarnos" y el segundo entra.
const ESPERA_LARGA = { segundos: 60 };

const LLAVE_MAIL = "marmanager.mail-a-confirmar";
const LLAVE_INVITACION = "marmanager.invitacion";
const Contexto = createContext(null);

// Si alguien llegó por una invitación y tuvo que crearse la cuenta primero,
// nos guardamos el código para no hacerle buscar el link de nuevo. El mail a
// confirmar se guarda al crear la cuenta, porque todavía no hay sesión de
// donde sacarlo.
//
// Van en localStorage y no en sessionStorage a propósito: el enlace del mail
// de confirmación abre una pestaña NUEVA, y sessionStorage no cruza pestañas.
// Si el navegador no deja guardar, conStorage se calla: siempre queda volver
// a abrir el link.
export const recordarInvitacion = (codigo) => conStorage(null, (s) => s.setItem(LLAVE_INVITACION, codigo));
export const invitacionPendiente = () => conStorage(null, (s) => s.getItem(LLAVE_INVITACION));
export const olvidarInvitacion = () => conStorage(null, (s) => s.removeItem(LLAVE_INVITACION));
export const mailAConfirmar = () => conStorage(null, (s) => s.getItem(LLAVE_MAIL));
export const olvidarMail = () => conStorage(null, (s) => s.removeItem(LLAVE_MAIL));

export function AuthProvider({ children }) {
  // La API también resuelve si Google está habilitado, y devuelve un error
  // legible si la configuración externa todavía no está completa.
  const hayApi = Boolean(API);
  const [sesion, setSesion] = useState(null);
  const [usuario, setUsuario] = useState(null);
  const [cargando, setCargando] = useState(true);
  // Se prende cuando la persona entró por el enlace de "recuperar contraseña",
  // para dejarla llegar a /nueva-contrasena aunque ya tenga sesión y negocio.
  const [recuperando, setRecuperando] = useState(false);

  // Toda llamada autenticada pasa por acá antes de salir. Así usa el token
  // vigente aunque otra llamada lo haya renovado, y mantiene el estado de
  // React al día para las rutas internas de Google Calendar.
  useEffect(() => {
    alPedirConSesion(async () => {
      const token = await tokenVigente();
      const propia = leerSesion();
      if (!token || !propia) {
        setSesion(null);
        setUsuario(null);
        return null;
      }
      setSesion((actual) => actual?.access_token === token ? actual : sesionParaLaApp(propia));
      return token;
    });
    alVencerLaSesion(() => {
      borrarSesion();
      setSesion(null);
      setUsuario(null);
      setRecuperando(false);
    });
    return () => {
      alPedirConSesion(null);
      alVencerLaSesion(null);
    };
  }, []);

  // Trae (o crea) la fila de `usuario` que liga la cuenta con su negocio.
  async function traerUsuario(user, accessToken = null) {
    if (!user) return null;
    const sinBase = {
      id: user.id,
      email: user.email ?? null,
      telefono: user.user_metadata?.telefono ?? null,
      // Con mail y contraseña viene como "nombre"; con Google, como
      // "full_name" (ingreso-google.js).
      nombre: nombreDeLaCuenta(user.user_metadata),
      negocio_id: null,
      // Sin base (modo de ejemplo) la cuenta es la dueña de su negocio local.
      es_duenio: true,
      permisos: [],
      rol_nombre: "Dueño",
    };
    const token = accessToken ?? await tokenVigente();
    if (token) {
      const r = await traer("/cuenta", token);
      if (r.ok && r.datos.usuario) return r.datos.usuario;
    }
    return sinBase;
  }

  useEffect(() => {
    let vivo = true;

    if (!hayApi) {
      setCargando(false);
      return () => {
        vivo = false;
      };
    }

    (async () => {
      const deLaVuelta = sesionDelFragmento(window.location.hash);
      if (deLaVuelta) {
        guardarSesion(null, deLaVuelta);
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
      }

      const token = await tokenVigente();
      if (!vivo) return;
      if (!token) {
        setSesion(null);
        setUsuario(null);
        setCargando(false);
        return;
      }

      const cuenta = await traer("/cuenta", token);
      if (!vivo) return;
      if (!cuenta.ok) {
        if (cuenta.error.codigo === "sesion_vencida") borrarSesion();
        setSesion(null);
        setUsuario(null);
        setCargando(false);
        return;
      }

      const guardada = leerSesion();
      const propia = {
        ...guardada,
        auth_usuario: cuenta.datos.auth_usuario,
        recuperando: deLaVuelta?.recuperando ?? guardada?.recuperando ?? false,
      };
      guardarSesion(null, propia);
      setSesion(sesionParaLaApp(propia));
      setUsuario(cuenta.datos.usuario ?? null);
      setRecuperando(Boolean(propia.recuperando));
      setCargando(false);
    })();

    return () => {
      vivo = false;
    };
  }, []);

  useEffect(() => {
    if (!sesion?.access_token || !usuario?.negocio_id) return;
    let activo = true;
    let timer;
    (async () => {
      try {
        const token = await tokenVigente();
        if (!token) return;
        const headers = { authorization: `Bearer ${token}` };
        const response = await fetch("/api/google-calendar", { headers });
        const status = await response.json();
        if (!activo || !status.conectado) return;
        const sincronizar = async () => {
          const vigente = await tokenVigente();
          if (!vigente) return;
          return fetch("/api/google-calendar", {
            method: "POST",
            headers: { authorization: `Bearer ${vigente}`, "content-type": "application/json" },
            body: JSON.stringify({ action: "sync" }),
          }).catch(() => {});
        };
        await sincronizar();
        if (activo) timer = setInterval(sincronizar, 60_000);
      } catch { /* La agenda funciona aunque Google esté desconectado. */ }
    })();
    return () => { activo = false; clearInterval(timer); };
  }, [sesion?.access_token, usuario?.negocio_id]);

  const acciones = useMemo(() => {
    const token = sesion?.access_token;

    // Vuelve a leer la fila de `usuario` después de algo que cambia el
    // negocio, el rol o el perfil.
    const releer = async () => {
      if (sesion?.user) setUsuario(await traerUsuario(sesion.user, token));
    };
    const yReleer = async (r) => {
      if (!r.ok) return r;
      await releer();
      return { ok: true };
    };
    const entrar = (r) => {
      const propia = sesionDeRespuesta(r.datos);
      guardarSesion(null, propia);
      setSesion(sesionParaLaApp(propia));
      setUsuario(r.datos.usuario ?? null);
    };

    // Devuelven { ok: true, ... } o { ok: false, error: { codigo, mensaje } }.
    return {
      tokenActual: tokenVigente,

      async crearCuenta({ nombre, email, telefono, contrasena }) {
        const r = await mandar("/cuentas", { nombre, email, telefono, contrasena }, null, ESPERA_LARGA);
        if (!r.ok) return r;
        if (r.datos.necesita_confirmar) {
          conStorage(null, (s) => s.setItem(LLAVE_MAIL, email.trim()));
          return { ok: true, necesitaConfirmar: true, email: email.trim() };
        }
        if (r.datos.token && r.datos.refresh_token) entrar(r);
        return { ok: true, necesitaConfirmar: false };
      },

      async iniciarSesion({ email, contrasena }) {
        const r = await mandar("/sesiones", { email, contrasena }, null, ESPERA_LARGA);
        if (!r.ok) return r;
        entrar(r);
        return { ok: true };
      },

      // Entrar con Google. Sirve igual para entrar y para crear la cuenta: si
      // no existe, Supabase la crea. Sale de la página hacia Google y vuelve
      // a /iniciar-sesion con la sesión puesta; de ahí la Guardia la lleva a
      // donde corresponda (crear el negocio, o Inicio). Una invitación
      // pendiente sobrevive al viaje porque está guardada en el navegador.
      //
      // Pide sólo quién es la persona: NO conecta Google Calendar, que es un
      // permiso aparte (src/lib/google-calendar-server.js).
      async entrarConGoogle() {
        const r = await mandar("/sesiones/google", {}, null, ESPERA_LARGA);
        if (!r.ok) return r;
        window.location.assign(r.datos.url);
        return { ok: true };
      },

      async cerrarSesion() {
        if (token) await quitar("/sesiones", token);
        borrarSesion();
        setSesion(null);
        setUsuario(null);
        setRecuperando(false);
        return { ok: true };
      },

      // Borra la cuenta de quien está adentro (DELETE /cuenta, base 086). El
      // mail escrito es la confirmación; la API y la base lo vuelven a mirar.
      // Si se borró, la sesión ya no sirve: se limpia como al cerrarla.
      async borrarCuenta(email) {
        const r = await quitar("/cuenta", token, { cuerpo: { email } });
        if (!r.ok) return r;
        borrarSesion();
        setSesion(null);
        setUsuario(null);
        setRecuperando(false);
        return { ok: true };
      },

      // La respuesta de la API no se mira a propósito: no dice si el mail
      // existe. Sólo se avisa si no hay API a la que pedírselo.
      async pedirResetContrasena(email) {
        const r = await mandar("/sesiones/recuperar", { email });
        return r.error?.codigo === "sin_api" ? r : { ok: true };
      },

      // "anterior" es la contraseña de ahora, para cambiarla desde Mi perfil:
      // la API la comprueba. Desde el link del mail de recuperación no hay
      // anterior, y la API lo reconoce por cómo se abrió la sesión.
      async definirContrasena(nueva, { anterior } = {}) {
        const r = await mandar("/sesiones/contrasena",
          { contrasena: nueva, ...(anterior ? { contrasena_actual: anterior } : {}) }, token);
        if (!r.ok) return r;
        const propia = leerSesion();
        if (propia) guardarSesion(null, { ...propia, recuperando: false });
        setRecuperando(false);
        return { ok: true };
      },

      async reenviarConfirmacion(email) {
        const r = await mandar("/cuentas/confirmacion", { email });
        return r.ok ? { ok: true } : r;
      },

      // Los negocios de la cuenta (docs/multinegocio.md): uno por cada ficha
      // de equipo que tiene. Sin la 038 corrida la función no existe y da
      // ok: false; quien la usa sigue como antes, con el negocio activo.
      async misNegocios() {
        const r = await traer("/cuenta/negocios", token);
        return r.ok ? { ok: true, negocios: r.datos.negocios ?? [] } : r;
      },

      // Pasa la cuenta a otro de sus negocios. La base verifica que tenga
      // ficha ahí y copia el rol de esa ficha (038). Después se vuelve a leer
      // la fila de usuario, y con eso datos.js carga el negocio nuevo.
      entrarAlNegocio: async (negocioId) =>
        yReleer(await mandar("/cuenta/negocio", { negocio_id: negocioId }, token)),

      // La vista maestra (docs/vista-maestra.md): mirar todos los negocios de
      // la cuenta sin cambiar nada. Como la visita entre sedes, cada negocio
      // que se mira pasa a ser el activo; la base frena toda escritura
      // mientras dure (076).
      entrarAVistaMaestra: async () => yReleer(await mandar("/vista-maestra", {}, token)),

      mirarEnVistaMaestra: async (negocioId) =>
        yReleer(await mandar("/vista-maestra/negocio", { negocio_id: negocioId }, token)),

      // Vuelve al negocio de antes; si ya no está ahí, a ninguno, y la
      // Guardia lleva al selector de negocios.
      //
      // La vista se puede terminar desde otro lado (Inicio rápido en otro
      // dispositivo, "Editar en este negocio" en otra pestaña) y esta pantalla
      // no se entera. Si la base dice que no, se relee la cuenta: si ya no
      // está en vista, salir ya pasó y se sigue como si hubiera salido.
      async salirDeVistaMaestra() {
        const r = await quitar("/vista-maestra", token);
        const fila = sesion?.user ? await traerUsuario(sesion.user, token) : null;
        if (r.ok) {
          if (fila) setUsuario(fila);
          return { ok: true, negocioId: r.datos.negocio_id ?? null };
        }
        // Sólo vale la fila leída de la base: si /cuenta también falló,
        // traerUsuario devuelve una de relleno, sin este campo.
        if (fila && "vista_maestra_desde" in fila && !fila.vista_maestra_desde) {
          setUsuario(fila);
          return { ok: true, negocioId: fila.negocio_id ?? null };
        }
        return { ok: false, error: r.error };
      },

      // El predeterminado y el Inicio rápido: valen para la cuenta, en todos
      // los dispositivos, por eso van a la base y no al navegador.
      guardarPreferenciasDeEntrada: async ({ predeterminado, inicioRapido }) =>
        yReleer(await reemplazar("/cuenta/preferencias", {
          predeterminado: predeterminado ?? null,
          inicio_rapido: Boolean(inicioRapido),
        }, token)),

      // Guarda el perfil de quien entró (SCRUM-118): nombre, teléfono y foto,
      // y el nombre también en su ficha del equipo. Lo hace una función de la
      // base (034) en una sola operación, porque la ficha sólo la puede tocar
      // el dueño y el historial firma con ella. Después vuelve a leer la fila,
      // así todo lo que muestra el usuario queda al día.
      guardarPerfil: async ({ nombre, telefono, foto }) =>
        yReleer(await reemplazar("/cuenta/perfil", { nombre, telefono, foto: foto ?? null }, token)),

      // Vuelve a leer la fila de `usuario`. Se usa después de aceptar una
      // invitación o de crear un negocio, donde cambian el negocio y el rol
      // de una sola vez.
      async refrescarUsuario() {
        if (!sesion?.user) return { ok: false };
        const u = await traerUsuario(sesion.user, token);
        setUsuario(u);
        return { ok: true, usuario: u };
      },

      // Mira una invitación con sólo el código, sin pertenecer al negocio.
      async verInvitacion(codigo) {
        const r = await traer(`/publico/invitaciones/${encodeURIComponent(codigo)}`);
        if (!r.ok) return r;
        const fila = r.datos.invitacion;
        if (!fila) return {
          ok: false,
          error: { codigo: "link_no_existe", mensaje: "Este link no existe. Fijate que esté completo." },
        };
        return { ok: true, negocio: fila.negocio_nombre, sirve: fila.sirve, motivo: fila.motivo };
      },
    };
  }, [sesion]);

  const necesitaConfirmarMail = Boolean(
    sesion?.user && !sesion.user.email_confirmed_at && !sesion.user.confirmed_at
  );

  const valor = {
    sesion,
    usuario,
    recuperando,
    cargando,
    necesitaConfirmarMail,
    hayApi,
    ...acciones,
  };

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useAuth() {
  const v = useContext(Contexto);
  if (!v) throw new Error("useAuth tiene que usarse adentro de <AuthProvider>");
  return v;
}
