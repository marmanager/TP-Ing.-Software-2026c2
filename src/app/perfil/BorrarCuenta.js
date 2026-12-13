"use client";

// Borrar la cuenta, al pie de Mi perfil (auditoría de sesión: no había cómo).
// En rojo y separado del resto. Primero dice qué pasa; después pide escribir
// el mail de la cuenta, que es la confirmación. Un botón solo no alcanza:
// esto no se puede deshacer.
//
// La API y la base (086) vuelven a mirar el mail y dicen cuándo no se puede:
// si creaste un negocio con más gente, o con la suscripción pagando.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { useIdioma } from "@/lib/useIdioma";
import { textoDeError } from "@/lib/idioma";
import { Boton, Campo, ErrorGeneral, Tarjeta } from "@/componentes/ui";

export default function BorrarCuenta({ mail, motivo }) {
  const { t } = useIdioma();
  const router = useRouter();
  const { borrarCuenta } = useAuth();
  const [abierto, setAbierto] = useState(false);
  const [escrito, setEscrito] = useState("");
  const [intentado, setIntentado] = useState(false);
  const [borrando, setBorrando] = useState(false);
  const [error, setError] = useState(null);

  const coincide = escrito.trim().toLowerCase() === (mail ?? "").toLowerCase();
  const errorCampo = intentado && !coincide
    ? escrito.trim() ? t("cuenta.borrarCuenta.noCoincide") : t("cuenta.borrarCuenta.faltaMail")
    : null;

  function cerrar() {
    setAbierto(false);
    setEscrito("");
    setIntentado(false);
    setError(null);
  }

  async function borrar(e) {
    e.preventDefault();
    setIntentado(true);
    if (!coincide) return document.getElementById("borrar-mail")?.focus();
    if (borrando) return;
    setError(null);
    setBorrando(true);
    const r = await borrarCuenta(escrito.trim());
    setBorrando(false);
    if (!r.ok) return setError(r.error);
    router.replace("/bienvenida");
  }

  if (!abierto) {
    return (
      <Boton variante="peligro" icono="tacho" motivo={motivo} onClick={() => setAbierto(true)}>
        {t("cuenta.borrarCuenta.boton")}
      </Boton>
    );
  }

  return (
    <Tarjeta className="border-rojo">
      <h2 className="font-bold text-subtitulo text-rojo">{t("cuenta.borrarCuenta.titulo")}</h2>
      <ul className="mt-3 flex list-disc flex-col gap-2 pl-5 text-tinta-media">
        <li>{t("cuenta.borrarCuenta.queSeBorra")}</li>
        <li>{t("cuenta.borrarCuenta.queQueda")}</li>
        <li>{t("cuenta.borrarCuenta.noSeDeshace")}</li>
      </ul>
      <form onSubmit={borrar} noValidate className="mt-6">
        <Campo
          id="borrar-mail"
          etiqueta={t("cuenta.borrarCuenta.escribi", { mail })}
          error={errorCampo}
          type="email"
          inputMode="email"
          autoComplete="off"
          value={escrito}
          onChange={(ev) => {
            setError(null);
            setEscrito(ev.target.value);
          }}
        />
        {error && <ErrorGeneral>{textoDeError(t, error)}</ErrorGeneral>}
        <div className="flex flex-wrap gap-3">
          <Boton variante="peligro" icono="tacho" type="submit" disabled={borrando}>
            {borrando ? t("cuenta.borrarCuenta.borrando") : t("cuenta.borrarCuenta.confirmar")}
          </Boton>
          <Boton variante="plano" onClick={cerrar} disabled={borrando}>
            {t("cuenta.borrarCuenta.cancelar")}
          </Boton>
        </div>
      </form>
    </Tarjeta>
  );
}
