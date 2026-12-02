// El arrastre con el puntero, que repiten la barra lateral y el selector de
// la vista maestra: mientras dura, el cursor y la selección de texto son del
// arrastre en toda la pantalla, aunque el mouse se salga de lo que se agarró.
// Al soltar se deja todo como estaba y se avisa con alSoltar().
export function arrastrar(cursor, alMover, alSoltar) {
  document.body.style.cursor = cursor;
  document.body.style.userSelect = "none";
  const soltar = () => {
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
    window.removeEventListener("pointermove", alMover);
    window.removeEventListener("pointerup", soltar);
    alSoltar();
  };
  window.addEventListener("pointermove", alMover);
  window.addEventListener("pointerup", soltar);
}
