import { sinTildes } from './texto.util';

const VACIAS = new Set(
  'con cada como cual cuando cuanto del desde dice ella entre esta este falta hace hacer hacia hasta hay las los mas otra otro para pero por puede pueden que quien recibe reciben segun ser sin sobre son sus tiene tienen todo una uno'.split(
    ' ',
  ),
);

// Las palabras que dicen algo, como se escribieron y sin tildes.
export function palabras(t: string): { dicha: string; limpia: string }[] {
  return (t.normalize('NFC').match(/[\p{L}\d]+/gu) ?? [])
    .map((d) => ({ dicha: d.toLocaleLowerCase('es'), limpia: sinTildes(d) }))
    .filter((p) => p.limpia.length > 2 && !VACIAS.has(p.limpia));
}

// De la misma familia: alimento, alimentos y alimentación; lote y lotes.
export function parecidas(a: string, b: string): boolean {
  const corta = Math.min(a.length, b.length);
  if (corta < 5) return a === b || a === `${b}s` || b === `${a}s` || a === `${b}es` || b === `${a}es`;
  let n = 0;
  while (n < corta && a[n] === b[n]) n++;
  return n >= Math.max(5, Math.ceil(corta * 0.8));
}

// Cuántos temas toca un texto y con qué palabras suyas, para poder decir por qué.
export function coincide(texto: string, temas: string[]): { puntos: number; dichas: string[] } {
  const suyas = palabras(texto);
  const halladas = temas.flatMap((t) => {
    const l = palabras(t).map((p) => suyas.find((s) => parecidas(s.limpia, p.limpia))?.dicha);
    return l.length && l.every(Boolean) ? [l.join(' ')] : [];
  });
  return { puntos: halladas.length, dichas: [...new Set(halladas)] };
}

const LISTA = new Intl.ListFormat('es');

export const porque = (dichas: string[], quien = ''): string =>
  ['Porque', quien, 'dice', LISTA.format([...new Set(dichas)].slice(0, 2))].filter(Boolean).join(' ');
