import { limpio } from '@features/reglas/utils/valor.util';

export interface PasoGuia {
  id: string;
  t: string;
  listo: boolean;
  // Lo que se agrega al tocarlo, para seguir escribiendo desde ahí.
  agrega: string;
}

// Lo que necesita un sustento para que otra persona encuentre la norma.
export function guiaSustento(texto: string): PasoGuia[] {
  const t = limpio(texto);
  return [
    {
      id: 'norma',
      t: 'Qué norma es',
      listo:
        /\b(ley|decreto|resolucion|directiva|norma|procedimiento|reglamento|protocolo|manual|contrato|bases|informe|acta|aviso|lineamientos?)\b/.test(
          t,
        ),
      agrega: 'Resolución ',
    },
    { id: 'numero', t: 'Su número', listo: /\d{2,}/.test(t), agrega: ' N.° ' },
    {
      id: 'parte',
      t: 'En qué parte lo dice',
      listo: /\b(art(iculo)?s?|numeral(es)?|literal|anexo|clausula|capitulo|seccion)\b/.test(t),
      agrega: ', numeral ',
    },
  ];
}
