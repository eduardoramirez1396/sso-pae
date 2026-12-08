// Lo que se copia de Excel llega separado por tabulaciones; un CSV, por comas o punto y coma.
function separador(t: string): string {
  const primera = t.split('\n').find((l) => l.trim()) ?? '';
  if (primera.includes('\t')) return '\t';
  const fuera = primera.replace(/"[^"]*"/g, '');
  return fuera.split(';').length > fuera.split(',').length ? ';' : ',';
}

// Las filas de una hoja, sin las que vienen vacías.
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
  return parejas(filas.filter((f) => f.some(Boolean)));
}

// Todas del mismo largo, sin las columnas vacías del final.
export function parejas(filas: string[][]): string[][] {
  let ancho = 0;
  for (const f of filas) for (let k = f.length; k > ancho; k--) if (f[k - 1]) ancho = k;
  return filas.map((f) => (f.length === ancho ? f : Array.from({ length: ancho }, (_, k) => f[k] ?? '')));
}
