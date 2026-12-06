export function conPrefijo(texto: string, prefijo: string): string {
  let t = texto.trim().replace(/\s+/g, ' ').toUpperCase();
  if (!t) return '';
  const p = prefijo.trim().replace(/\s*·$/, '').toUpperCase();
  if (p && (t === p || t.startsWith(p + ' ') || t.startsWith(p + '·'))) t = t.slice(p.length).replace(/^[\s·]+/, '');
  return t ? prefijo + t : '';
}

export function queFalta(falta: (string | false)[], hayErrores: boolean): string {
  const l = falta.filter((x): x is string => !!x);
  if (l.length) return `Para continuar, completa ${l.join(', ').replace(/, ([^,]*)$/, ' y $1')}.`;
  return hayErrores ? 'Para continuar, corrige lo marcado en rojo.' : '';
}
