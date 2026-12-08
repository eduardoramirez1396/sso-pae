const MINIMO = 6;
const BORDE = 70;

export interface Seguimiento {
  empezar?(): void;
  mover(x: number, y: number): void;
  soltar(x: number, y: number): void;
  cancelar(): void;
}

// Sigue al mouse, al dedo o al lápiz desde que se presiona. Si casi no se movió, es un clic y no hace nada.
export function seguir(inicio: PointerEvent, s: Seguimiento, caja?: HTMLElement): () => void {
  let jalando = false;
  let cuadro = 0;
  let [x, y] = [inicio.clientX, inicio.clientY];

  // Cerca del borde, lo de atrás se mueve solo.
  const hacia = (p: number, a: number, b: number) => (p < a + BORDE ? -9 : p > b - BORDE ? 9 : 0);
  const acercar = () => {
    const r = caja?.getBoundingClientRect();
    // En grande se desliza la caja; si no, la página.
    const propia = !!caja && caja.scrollHeight > caja.clientHeight;
    const dy = propia ? hacia(y, r!.top, r!.bottom) : hacia(y, 0, innerHeight);
    const dx = r ? hacia(x, r.left, r.right) : 0;
    const lugar = () => scrollY + (caja ? caja.scrollLeft + caja.scrollTop : 0);
    const antes = lugar();
    if (dy && propia) caja.scrollTop += dy;
    else if (dy) scrollBy({ top: dy, behavior: 'instant' });
    if (dx) caja!.scrollLeft += dx;
    if (antes !== lugar()) s.mover(x, y);
    cuadro = requestAnimationFrame(acercar);
  };
  const mover = (e: PointerEvent) => {
    if (e.pointerId !== inicio.pointerId) return;
    [x, y] = [e.clientX, e.clientY];
    if (!jalando) {
      if (Math.hypot(x - inicio.clientX, y - inicio.clientY) < MINIMO) return;
      jalando = true;
      document.body.classList.add('jalando');
      s.empezar?.();
      cuadro = requestAnimationFrame(acercar);
    }
    s.mover(x, y);
  };
  const terminar = () => {
    cancelAnimationFrame(cuadro);
    document.body.classList.remove('jalando');
    document.removeEventListener('pointermove', mover);
    document.removeEventListener('pointerup', soltar);
    document.removeEventListener('pointercancel', cancelar);
    document.removeEventListener('keydown', tecla, true);
  };
  const soltar = (e: PointerEvent) => {
    if (e.pointerId !== inicio.pointerId) return;
    terminar();
    if (!jalando) return;
    noEsClic();
    s.soltar(e.clientX, e.clientY);
  };
  const cancelar = () => {
    terminar();
    if (jalando) s.cancelar();
  };
  const tecla = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    if (jalando) addEventListener('pointerup', noEsClic, { once: true });
    cancelar();
  };
  document.addEventListener('pointermove', mover);
  document.addEventListener('pointerup', soltar);
  document.addEventListener('pointercancel', cancelar);
  document.addEventListener('keydown', tecla, true);
  return terminar;
}

// Al soltar, el navegador manda un clic que nadie dio.
function noEsClic(): void {
  const tragar = (e: Event) => {
    e.preventDefault();
    e.stopPropagation();
  };
  addEventListener('click', tragar, { capture: true, once: true });
  setTimeout(() => removeEventListener('click', tragar, { capture: true }));
}
