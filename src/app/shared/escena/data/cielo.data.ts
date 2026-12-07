import { Momento } from '../models/momento.model';
import { azar } from '../utils/azar.util';

const lejosDelTexto = (e: { x: number; y: number }) => Math.abs(e.x - 50) > 12 || e.y > 86;

export const MOMENTOS: Momento[] = ['madrugada', 'amanecer', 'dia', 'atardecer', 'noche'];

export const RAYOS = Array.from({ length: 12 }, (_, i) => i * 30);

export const COLORES_ARCOIRIS = ['#f26d6d', '#f9a857', '#f8de6a', '#7ccf8d', '#6cb4ee', '#9a8be0'];

export const ESTRELLAS_FIJAS = Array.from({ length: 130 }, (_, i) => ({
  x: azar(i) * 100,
  y: azar(i + 200) * 100,
  r: 0.6 + azar(i + 400) * 1,
  o: 0.35 + azar(i + 600) * 0.55,
})).filter(lejosDelTexto);

export const ESTRELLAS_VIVAS = Array.from({ length: 26 }, (_, i) => ({
  x: ((i + azar(i + 800)) / 26) * 98,
  y: azar(i + 1000) * 92,
  t: 6 + azar(i + 1200) * 12,
  d: -azar(i + 1400) * 5,
  s: 2.4 + azar(i + 1600) * 3.4,
})).filter(lejosDelTexto);

export const ESTRELLAS_FUGACES = Array.from({ length: 9 }, (_, i) => ({
  x: 18 + azar(i + 2000) * 80,
  y: azar(i + 2100) * 42,
  d: i * 0.28,
}));

export const GOTAS = Array.from({ length: 90 }, (_, i) => ({
  x: azar(i + 3000) * 104,
  t: 13 + azar(i + 3100) * 15,
  o: 0.35 + azar(i + 3200) * 0.45,
  s: 0.75 + azar(i + 3300) * 0.55,
  d: azar(i + 3400) * 2,
}));

export const NUBES = [
  { y: 6.5, w: 11, x: 0.2, s: 150, lejana: false },
  { y: 11.5, w: 7.5, x: 0.77, s: 210, lejana: false },
  { y: 5, w: 8, x: 0.62, s: 190, lejana: true },
  { y: 17, w: 12, x: 0.84, s: 140, lejana: false },
  { y: 22, w: 8, x: 0.1, s: 180, lejana: true },
];

export const BANDADAS = [
  {
    s: 34,
    d: -5,
    aves: [
      { x: 124, y: 20, t: 36 },
      { x: 80, y: 6, t: 31 },
      { x: 76, y: 36, t: 31 },
      { x: 36, y: 0, t: 27 },
      { x: 28, y: 46, t: 27 },
    ],
  },
  {
    s: 46,
    d: -32,
    aves: [
      { x: 56, y: 14, t: 26 },
      { x: 18, y: 0, t: 22 },
      { x: 12, y: 32, t: 22 },
    ],
  },
];
