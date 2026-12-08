import { Operador } from '../models/regla.model';
import { DefinicionDato, TipoDato } from '../models/dato.model';

export const TIPOS_DATO: { id: TipoDato; t: string; ejemplo: string }[] = [
  { id: 'numero', t: 'Número', ejemplo: 'Edad, intentos, monto' },
  { id: 'fecha', t: 'Fecha', ejemplo: 'Fecha de postulación' },
  { id: 'lista', t: 'Lista', ejemplo: 'Provincia, grado académico' },
  { id: 'sino', t: 'Sí o no', ejemplo: 'Tiene sanciones' },
  { id: 'texto', t: 'Texto', ejemplo: 'Cargo, observación' },
];

// Con qué puede responder una regla, con una respuesta de ejemplo.
export const RESPUESTAS: { id: TipoDato; t: string; ejemplo: string }[] = [
  { id: 'lista', t: 'Lista', ejemplo: 'Una o varias' },
  { id: 'sino', t: 'Sí o no', ejemplo: 'Cumple o no' },
  { id: 'numero', t: 'Número', ejemplo: '5 días' },
  { id: 'fecha', t: 'Fecha', ejemplo: '15/03/2027' },
  { id: 'texto', t: 'Texto', ejemplo: 'Una frase' },
];

export const nombreTipo = (t: TipoDato) => TIPOS_DATO.find((x) => x.id === t)?.t ?? t;

export const OPERADORES: Record<TipoDato, { op: Operador; t: string }[]> = {
  numero: [
    { op: 'mayorIgual', t: 'mayor o igual que' },
    { op: 'mayor', t: 'mayor que' },
    { op: 'menorIgual', t: 'menor o igual que' },
    { op: 'menor', t: 'menor que' },
    { op: 'igual', t: 'igual a' },
    { op: 'distinto', t: 'distinto de' },
    { op: 'entre', t: 'entre' },
  ],
  fecha: [
    { op: 'menorIgual', t: 'hasta el' },
    { op: 'mayorIgual', t: 'desde el' },
    { op: 'igual', t: 'el mismo día' },
    { op: 'entre', t: 'entre el' },
  ],
  lista: [
    { op: 'alguno', t: 'es' },
    { op: 'ninguno', t: 'no es' },
  ],
  sino: [{ op: 'igual', t: 'es' }],
  texto: [
    { op: 'igual', t: 'es igual a' },
    { op: 'distinto', t: 'es distinto de' },
    { op: 'contiene', t: 'contiene' },
    { op: 'empieza', t: 'empieza con' },
  ],
};

// Lo que trae varias opciones las incluye o no.
const INCLUYE: { op: Operador; t: string }[] = [
  { op: 'alguno', t: 'incluye' },
  { op: 'ninguno', t: 'no incluye' },
];

export const operadoresDe = (d: DefinicionDato) => (d.varias ? INCLUYE : OPERADORES[d.tipo]);

// Cuando se compara con otro dato: el monto con la capacidad, la entrega con la fecha programada.
export const OPERADORES_DATO: Record<TipoDato, { op: Operador; t: string }[]> = {
  numero: OPERADORES.numero.filter((o) => o.op !== 'entre'),
  fecha: [
    { op: 'menorIgual', t: 'hasta' },
    { op: 'mayor', t: 'después de' },
    { op: 'igual', t: 'el mismo día que' },
  ],
  lista: [
    { op: 'igual', t: 'es igual a' },
    { op: 'distinto', t: 'es distinto de' },
  ],
  sino: [],
  texto: [
    { op: 'igual', t: 'es igual a' },
    { op: 'distinto', t: 'es distinto de' },
  ],
};

// Con qué otro dato se puede comparar. Una lista de varias opciones, con ninguno.
export const operadoresConOtro = (d: DefinicionDato) => (d.varias ? [] : OPERADORES_DATO[d.tipo]);
