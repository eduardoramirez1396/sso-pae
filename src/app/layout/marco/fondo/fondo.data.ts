import { Personaje } from '@shared/escena/models/personaje.model';

export const ARBOLES = [
  { x: 96, t: 1.1 },
  { x: 214, t: 0.8 },
  { x: 1392, t: 1.15 },
  { x: 1510, t: 0.85 },
];

export const PROFESOR: Personaje = {
  piel: '#c98a5e',
  pelo: '#4b4038',
  ropa: '#3f6ea8',
  peinado: 'corto',
  ojos: 'abiertos',
  lentes: true,
  corbata: '#d9404a',
};

export const PROFESORA: Personaje = { piel: '#dba47a', pelo: '#3a2823', ropa: '#0c9546', peinado: 'largo', ojos: 'felices' };

export const NINOS: Personaje[] = [
  { piel: '#c98a5e', pelo: '#2a211f', ropa: '#c8322f', peinado: 'corto', traje: 'sierra', ojos: 'felices' },
  { piel: '#b97a50', pelo: '#1f1a1c', ropa: '#d9404a', peinado: 'trenzas', ojos: 'felices' },
  { piel: '#dba47a', pelo: '#4a3025', ropa: '#0c9546', peinado: 'rulos', ojos: 'abiertos' },
  { piel: '#a96b45', pelo: '#1f1a1c', ropa: '#17807f', peinado: 'trenzas', traje: 'puno', ojos: 'felices' },
];

export const CARPETAS = [
  { x: 1040, n: 1, mano: true },
  { x: 1192, n: 2, mano: false },
  { x: 1344, n: 3, mano: true },
  { x: 366, n: 0, mano: true },
];
