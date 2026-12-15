// El marco que comparten los cinco dashboards (P7): mientras carga, el
// esqueleto; si falló, el error con "Reintentar"; si salió bien, lo propio
// de cada uno. Y "Actualizar" apagado mientras carga.
// Lo propio es una función: si se armara mientras carga o cuando falló, leería
// datos en null y rompería toda la pantalla (pasó en Estadísticas).

import { expect, test } from "@jest/globals";
import { renderToStaticMarkup } from "react-dom/server";
import { IdiomaProvider } from "@/lib/useIdioma";
import es from "@/lib/idiomas/es";
import { MarcoDashboard } from "@/componentes/dashboard/MarcoDashboard";

const dibujar = (consulta) =>
  renderToStaticMarkup(
    <IdiomaProvider idioma="es" diccionario={es} base={null}>
      <MarcoDashboard titulo="Cobros" consulta={{ reintentar: () => {}, ...consulta }}>
        {() => {
          if (!consulta.respuesta?.ok) throw new Error("armó lo propio sin datos");
          return <p>lo propio</p>;
        }}
      </MarcoDashboard>
    </IdiomaProvider>
  );

test("cargando: esqueleto, Actualizar apagado y nada propio", () => {
  const h = dibujar({ cargando: true, respuesta: null });
  expect(h).toContain('aria-busy="true"');
  expect(h).toContain('role="status"');
  expect(h).toMatch(/<button[^>]*disabled=""[^>]*><span>Actualizar/);
  expect(h).not.toContain("lo propio");
});

test("falló: el error y Reintentar, sin lo propio", () => {
  const h = dibujar({ cargando: false, respuesta: { ok: false, fallback: "dashboard.cobros.noPudimos" } });
  expect(h).toContain(es.dashboard.reintentar);
  expect(h).not.toContain("lo propio");
});

test("salió bien: lo propio, con el título", () => {
  const h = dibujar({ cargando: false, respuesta: { ok: true } });
  expect(h).toContain('id="dashboard-categoria-titulo"');
  expect(h).toContain("Cobros");
  expect(h).toContain("lo propio");
  expect(h).not.toContain(es.dashboard.reintentar);
});
