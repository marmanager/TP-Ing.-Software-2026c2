"use client";

// Crear la cuenta, en dos pasos (auditoría de sesión): primero cómo vas a
// entrar —Google, o mail y contraseña— y después quién sos —nombre y
// teléfono—. Todo en una pantalla eran cuatro campos con su ayuda cada uno
// más el botón de Google, y se veía como un formulario largo de trámite.
//
// La cuenta se crea recién al final del paso 2: la API necesita los cuatro
// datos juntos. Si dice que el mail ya tiene cuenta, se vuelve al paso 1,
// que es donde está el mail.
//
// El botón no se apaga: al tocarlo con algo mal, cada campo se marca en rojo
// con lo que le falta y el foco va al primero. Antes se apagaba y sumaba el
// motivo al lado del texto, y crecía a dos o tres renglones.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { useIdioma } from "@/lib/useIdioma";
import { textoDeError } from "@/lib/idioma";
import { useTitulo } from "@/lib/useTitulo";
import { emailValido, contrasenaValida } from "@/lib/validaciones";
import { paisInicial } from "@/lib/telefono";
import CampoTelefono, { useTelefono } from "@/componentes/CampoTelefono";
import { Boton, Campo, CampoContrasena, Tarjeta, TituloPantalla, ErrorGeneral } from "@/componentes/ui";
import BotonGoogle, { SeparadorO } from "@/componentes/BotonGoogle";
import { OtraOpcion } from "@/componentes/PantallaEntrada";

// El primer campo con error recibe el foco, así quien usa teclado o lector de
// pantalla llega directo a lo que tiene que corregir.
const enfocar = (errores, orden) => {
  const primero = orden.find((id) => errores[id]);
  if (primero) document.getElementById(primero)?.focus();
};

export default function CrearCuenta() {
  const router = useRouter();
  const { crearCuenta, hayApi } = useAuth();
  const { t } = useIdioma();
  useTitulo(t("acceso.crearCuenta.titulo"));

  const [paso, setPaso] = useState(1);
  const [email, setEmail] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [nombre, setNombre] = useState("");
  const paisPorDefecto = paisInicial(null);
  const tel = useTelefono("", paisPorDefecto);
  // Qué campos ya se dejaron (se marca el error al salir del campo) y qué
  // pasos ya se intentaron mandar (se marcan todos los del paso).
  const [tocado, setTocado] = useState({});
  const [intentado, setIntentado] = useState({});
  const [enviando, setEnviando] = useState(false);
  const [errorGeneral, setErrorGeneral] = useState(null);

  const alEscribir = (set) => (e) => {
    setErrorGeneral(null);
    set(e.target.value);
  };
  const salir = (campo) => () => setTocado((antes) => ({ ...antes, [campo]: true }));
  const mostrar = (campo, n) => tocado[campo] || intentado[n];

  // Lo que está mal en cada campo, se vea o no todavía.
  const mal = {
    email: !email.trim()
      ? t("acceso.crearCuenta.errorMail")
      : !emailValido(email)
        ? t("acceso.crearCuenta.mailIncorrecto")
        : null,
    contrasena: !contrasena
      ? t("acceso.crearCuenta.errorContrasena")
      : !contrasenaValida(contrasena)
        ? t("acceso.contrasenaCorta")
        : null,
    nombre: !nombre.trim() ? t("acceso.crearCuenta.errorNombre") : null,
    telefono: tel.vacio ? t("acceso.crearCuenta.errorTelefono") : !tel.armado.ok ? tel.armado.mensaje : null,
  };
  const error = (campo, n) => (mostrar(campo, n) ? mal[campo] : null);

  function seguir(e) {
    e.preventDefault();
    setIntentado((antes) => ({ ...antes, 1: true }));
    if (mal.email || mal.contrasena) return enfocar(mal, ["email", "contrasena"]);
    setPaso(2);
    // El paso nuevo empieza arriba: si no, se queda a mitad de pantalla.
    window.scrollTo({ top: 0 });
  }

  async function crear(e) {
    e.preventDefault();
    setIntentado((antes) => ({ ...antes, 2: true }));
    if (mal.nombre || mal.telefono) return enfocar(mal, ["nombre", "telefono"]);

    setErrorGeneral(null);
    setEnviando(true);
    const r = await crearCuenta({ nombre, email, telefono: tel.telefono, contrasena });
    setEnviando(false);
    if (!r.ok) {
      if (r.error?.codigo === "cuenta_existente") setPaso(1);
      setErrorGeneral(r.error);
      return;
    }
    router.replace(r.necesitaConfirmar ? "/confirma-tu-mail" : "/crear-negocio");
  }

  return (
    <>
      <p className="mb-2 text-etiqueta font-bold text-tinta-media">{t("acceso.crearCuenta.paso", { n: paso })}</p>
      {paso === 1 ? (
        <>
          <TituloPantalla apoyo={t("acceso.crearCuenta.apoyo")}>
            {t("acceso.crearCuenta.encabezado")}
          </TituloPantalla>

          <Tarjeta>
            {/* Con Google no hace falta nada de lo de abajo: el nombre y el mail
                salen de la cuenta de Google, y no hay contraseña que inventar. */}
            {hayApi && (
              <>
                <BotonGoogle>{t("acceso.crearCuenta.conGoogle")}</BotonGoogle>
                <SeparadorO />
              </>
            )}

            <form onSubmit={seguir} noValidate>
              <Campo
                id="email"
                etiqueta={t("acceso.crearCuenta.mail")}
                ayuda={t("acceso.crearCuenta.mailAyuda", { ejemplo: t("acceso.ejemploMail") })}
                error={error("email", 1)}
                type="email"
                inputMode="email"
                autoComplete="email"
                value={email}
                onChange={alEscribir(setEmail)}
                onBlur={salir("email")}
              />

              <CampoContrasena
                id="contrasena"
                etiqueta={t("acceso.crearCuenta.contrasena")}
                error={error("contrasena", 1)}
                reglas
                autoComplete="new-password"
                value={contrasena}
                onChange={alEscribir(setContrasena)}
                onBlur={salir("contrasena")}
              />

              {errorGeneral && <ErrorGeneral>{textoDeError(t, errorGeneral)}</ErrorGeneral>}

              <Boton variante="principal" icono="flecha" type="submit" className="min-h-14 w-full">
                {t("acceso.crearCuenta.seguir")}
              </Boton>
            </form>
          </Tarjeta>
        </>
      ) : (
        <>
          <TituloPantalla apoyo={t("acceso.crearCuenta.paso2Apoyo")}>
            {t("acceso.crearCuenta.paso2Titulo")}
          </TituloPantalla>

          <Tarjeta>
            <form onSubmit={crear} noValidate>
              <Campo
                id="nombre"
                etiqueta={t("acceso.crearCuenta.nombre")}
                ayuda={t("acceso.crearCuenta.nombreAyuda")}
                error={error("nombre", 2)}
                autoComplete="name"
                value={nombre}
                onChange={alEscribir(setNombre)}
                onBlur={salir("nombre")}
              />

              <CampoTelefono
                id="telefono"
                etiqueta={t("acceso.crearCuenta.telefono")}
                paisPorDefecto={paisPorDefecto}
                error={error("telefono", 2)}
                exito={tel.armado.ok ? t("acceso.crearCuenta.telefonoListo") : null}
                valor={tel.valor}
                onChange={(v) => {
                  setErrorGeneral(null);
                  tel.setValor(v);
                }}
                onBlur={salir("telefono")}
              />

              {errorGeneral && <ErrorGeneral>{textoDeError(t, errorGeneral)}</ErrorGeneral>}

              <Boton variante="principal" icono="check" type="submit" disabled={enviando} className="min-h-14 w-full">
                {enviando ? t("acceso.crearCuenta.creando") : t("acceso.crearCuenta.titulo")}
              </Boton>
              <Boton
                variante="plano"
                icono="volver"
                onClick={() => {
                  setErrorGeneral(null);
                  setPaso(1);
                  window.scrollTo({ top: 0 });
                }}
                disabled={enviando}
                className="mt-3 w-full"
              >
                {t("acceso.crearCuenta.volver")}
              </Boton>
            </form>
          </Tarjeta>
        </>
      )}

      <OtraOpcion pregunta={t("acceso.crearCuenta.yaTenes")} href="/iniciar-sesion">
        {t("acceso.iniciaSesion")}
      </OtraOpcion>
    </>
  );
}
