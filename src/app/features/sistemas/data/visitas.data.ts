import { Visita } from '../models/visita.model';

export const VISITAS: Visita[] = ['llama', 'colibri'];
export const MS_PRIMERA_VISITA = 15_000;
export const MS_ENTRE_VISITAS = 150_000;
export const MS_VISITA_PEDIDA = 1_500;

export const MS_LLAMA = 50_000;
export const MS_COLIBRI = 13_000;

const X_ENTRADA = 1660;
const X_SALIDA = -60;
const PASOS = 60;

// La misma curva de la colina del dibujo: [inicio, control, fin] de cada tramo.
const COLINA = [
  [0, 220, 200, 150, 430, 204],
  [430, 204, 660, 258, 880, 196],
  [880, 196, 1100, 134, 1290, 204],
  [1290, 204, 1480, 274, 1600, 182],
];

const enCurva = (t: number, a: number, b: number, c: number) => (1 - t) ** 2 * a + 2 * (1 - t) * t * b + t ** 2 * c;

const SUELO = COLINA.flatMap(([x0, y0, x1, y1, x2, y2]) =>
  Array.from({ length: 41 }, (_, i) => ({ x: enCurva(i / 40, x0, x1, x2), y: enCurva(i / 40, y0, y1, y2) })),
);

const altura = (x: number) => SUELO.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a)).y;

export const CAMINO_LLAMA = Array.from({ length: PASOS + 1 }, (_, i) => {
  const x = X_ENTRADA + ((X_SALIDA - X_ENTRADA) * i) / PASOS;
  return `translate(${x.toFixed(1)}px, ${(altura(x) + 4).toFixed(1)}px)`;
});

// Llega a la flor del pelo de la niña de la marinera, se queda un momento y se va.
export const VUELO_COLIBRI: Keyframe[] = [
  { offset: 0, transform: 'translate(1330px, -70px) scaleX(1)', easing: 'cubic-bezier(.3,.1,.3,1)' },
  { offset: 0.24, transform: 'translate(1000px, 70px) scaleX(1)', easing: 'ease-in-out' },
  { offset: 0.36, transform: 'translate(931px, 124px) scaleX(1)', easing: 'ease-in-out' },
  { offset: 0.46, transform: 'translate(936px, 120px) scaleX(1)', easing: 'ease-in-out' },
  { offset: 0.56, transform: 'translate(930px, 127px) scaleX(1)', easing: 'ease-in-out' },
  { offset: 0.66, transform: 'translate(946px, 112px) scaleX(1)', easing: 'ease-in-out' },
  { offset: 0.7, transform: 'translate(954px, 104px) scaleX(-1)', easing: 'cubic-bezier(.5,0,.8,.6)' },
  { offset: 1, transform: 'translate(1420px, -110px) scaleX(-1)' },
];
