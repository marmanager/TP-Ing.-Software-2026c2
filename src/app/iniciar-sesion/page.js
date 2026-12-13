"use client";

// "Iniciar sesión" (SCRUM-9).
//
// Mail y contraseña para entrar a una cuenta ya creada, o la cuenta de
// Google (BotonGoogle). Es también adonde vuelve Google después de entrar.

import { OtraOpcion } from "@/componentes/PantallaEntrada";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { useIdioma } from "@/lib/useIdioma";
import { textoDeError } from "@/lib/idioma";
import { useTitulo } from "@/lib/useTitulo";
import { Boton, Campo, CampoContrasena, Tarjeta, TituloPantalla, ErrorGeneral } from "@/componentes/ui";
import BotonGoogle, { SeparadorO } from "@/componentes/BotonGoogle";

export default function IniciarSesion() {
  const router = useRouter();
  const { iniciarSesion, hayApi } = useAuth();
  const { t } = useIdioma();
  useTitulo(t("acceso.ingreso.titulo"));

  const [email, setEmail] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [errorGeneral, setErrorGeneral] = useState(null);
  // El botón no se apaga: al tocarlo con algo vacío, el campo se marca en
  // rojo y recibe el foco (auditoría de sesión).
  const [intentado, setIntentado] = useState(false);

  const mal = {
    email: !email.trim() ? t("acceso.ingreso.faltaMail") : null,
    contrasena: !contrasena ? t("acceso.ingreso.faltaContrasena") : null,
  };
  const error = (campo) => (intentado ? mal[campo] : null);

  const alEscribir = (set) => (e) => {
    setErrorGeneral(null);
    set(e.target.value);
  };

  async function entrar(ev) {
    ev.preventDefault();
    setIntentado(true);
    const primero = ["email", "contrasena"].find((c) => mal[c]);
    if (primero) return document.getElementById(primero)?.focus();
    if (enviando) return;
    setErrorGeneral(null);
    setEnviando(true);
    const r = await iniciarSesion({ email, contrasena });
    setEnviando(false);
    if (!r.ok) {
      setErrorGeneral(r.error);
      return;
    }
    router.replace("/negocios");
  }

  return (
    <>
      <TituloPantalla apoyo={t("acceso.ingreso.apoyo")}>
        {t("acceso.ingreso.titulo")}
      </TituloPantalla>

      <Tarjeta>
        {hayApi && (
          <>
            <BotonGoogle>{t("acceso.ingreso.conGoogle")}</BotonGoogle>
            <SeparadorO />
          </>
        )}

        <form onSubmit={entrar} noValidate>
        <Campo
          id="email"
          etiqueta={t("acceso.ingreso.mail")}
          error={error("email")}
          type="email"
          inputMode="email"
          autoComplete="email"
          value={email}
          onChange={alEscribir(setEmail)}
        />

        <CampoContrasena
          id="contrasena"
          etiqueta={t("acceso.ingreso.contrasena")}
          error={error("contrasena")}
          autoComplete="current-password"
          value={contrasena}
          onChange={alEscribir(setContrasena)}
        />
        {/* Mostrar la contraseña es el ojito de adentro del campo. Antes era
            un enlace igual a este, al lado, y se confundían. */}
        <div className="-mt-4 mb-6 flex justify-end">
          <Link
            href="/recuperar-contrasena"
            className="inline-flex min-h-12 items-center text-etiqueta font-bold text-azul"
          >
            {t("acceso.ingreso.olvide")}
          </Link>
        </div>

        {errorGeneral && (
          <ErrorGeneral>{textoDeError(t, errorGeneral)}</ErrorGeneral>
        )}

        <Boton
          variante="principal"
          icono="check"
          type="submit"
          disabled={enviando}
          className="min-h-14 w-full"
        >
          {enviando ? t("acceso.ingreso.entrando") : t("acceso.ingreso.titulo")}
        </Boton>
        </form>

        {!hayApi && (
          <p className="mt-6 text-etiqueta text-tinta-media">
            {t("acceso.ingreso.sinApi")}
          </p>
        )}
      </Tarjeta>

      {/* Debajo de la tarjeta y como enlace, no como segundo botón de ancho
          completo: quien viene a entrar a su cuenta no está eligiendo entre
          dos caminos (auditoría, H8). */}
      <OtraOpcion pregunta={t("acceso.ingreso.sinCuenta")} href="/crear-cuenta">
        {t("acceso.ingreso.crearUna")}
      </OtraOpcion>
    </>
  );
}
