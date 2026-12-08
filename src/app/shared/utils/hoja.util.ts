// Lo que se copia de Excel llega separado por tabulaciones; un CSV, por comas o punto y coma.
function separador(t: string): string {
  const primera = t.split('\n').find((l) => l.trim()) ?? '';
  if (primera.includes('\t')) return '\t';
  const fuera = primera.replace(/"[^"]*"/g, '');
  return fuera.split(';').length > fuera.split(',').length ? ';' : ',';
}

// Las filas de una hoja, sin las que vienen vacías y todas del mismo largo.
export function leerHoja(texto: string, sep = separador(texto)): string[][] {
  const t = texto.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  const filas: string[][] = [[]];
  let celda = '';
  let entreComillas = false;
  const cerrar = () => {
    filas.at(-1)!.push(celda.trim().replace(/\s+/g, ' '));
    celda = '';
  };
  for (let i = 0; i < t.length; i++) {
    const x = t[i];
    if (entreComillas) {
      if (x !== '"') celda += x;
      else if (t[i + 1] === '"') celda += t[++i];
      else entreComillas = false;
    } else if (x === '"' && !celda.trim()) entreComillas = true;
    else if (x === sep) cerrar();
    else if (x === '\n') {
      cerrar();
      filas.push([]);
    } else celda += x;
  }
  cerrar();
  const llenas = filas.filter((f) => f.some(Boolean));
  const ancho = Math.max(0, ...llenas.map((f) => f.reduce((n, x, k) => (x ? k + 1 : n), 0)));
  return llenas.map((f) => Array.from({ length: ancho }, (_, k) => f[k] ?? ''));
}
