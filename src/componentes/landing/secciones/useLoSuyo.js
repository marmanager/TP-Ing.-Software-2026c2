"use client";

import { useEffect, useRef, useState } from "react";

// Lo del cliente que entró (sus casos, sus turnos): se pide al montar y cada
// vez que cambia algo de `otras`. Si la llave venció, alVencer() lo manda de
// vuelta al Ingreso; cualquier otro problema queda en `problema`, y
// `probarDeNuevo` lo limpia y vuelve a pedir. `campo` es la clave de la
// respuesta donde viene la lista.
export function useLoSuyo(pedir, campo, alVencer, otras) {
  const [datos, setDatos] = useState(null);
  const [problema, setProblema] = useState(null);
  const [vuelta, setVuelta] = useState(0);
  const ultimo = useRef(pedir);
  ultimo.current = pedir;

  useEffect(() => {
    let vivo = true;
    (async () => {
      const r = await ultimo.current();
      if (!vivo) return;
      if (r.ok) setDatos(r[campo]);
      else if (r.codigo === "llave_vencida") alVencer({ codigo: r.codigo, mensaje: r.mensaje });
      else setProblema({ codigo: r.codigo, mensaje: r.mensaje });
    })();
    return () => {
      vivo = false;
    };
  }, [campo, vuelta, alVencer, ...otras]);

  const probarDeNuevo = () => {
    setProblema(null);
    setVuelta((v) => v + 1);
  };
  return { datos, problema, probarDeNuevo };
}
