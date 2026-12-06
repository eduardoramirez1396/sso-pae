import { azar } from '../utils/azar.util';

const COLORES = ['#e5383b', '#ffc83d', '#2fa866', '#3f8de0', '#f07fb4'];
const CANTIDAD = 18;

export const PAPELITOS = Array.from({ length: CANTIDAD }, (_, i) => ({
  x: -135 + (i * 270) / (CANTIDAD - 1),
  y: -58 + azar(i + 40) * 34,
  giro: 180 + azar(i + 80) * 420,
  espera: 0.35 + azar(i + 120) * 0.35,
  color: COLORES[i % COLORES.length],
}));
