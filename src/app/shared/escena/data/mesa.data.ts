import { Escolar, Personaje } from '../models/personaje.model';
import { oscurecer } from '../utils/oscurecer.util';

export const COLORES_PARAGUAS = ['#f4b53d', '#3f8de0', '#e8584f', '#8a63d2', '#34a56f', '#ef7fb0'];

export const ESCOLARES: Escolar[] = [
  {
    x: 452,
    piel: '#c98a5e',
    pelo: '#2a211f',
    ropa: '#c8322f',
    peinado: 'corto',
    traje: 'sierra',
    come: true,
    ojos: 'abiertos',
    plato: 'sopa',
  },
  {
    x: 592,
    piel: '#b97a50',
    pelo: '#1f1a1c',
    ropa: '#2d2a4a',
    manga: '#d42f3a',
    peinado: 'trenzas',
    traje: 'cusco',
    come: false,
    ojos: 'felices',
    plato: 'arroz',
  },
  {
    x: 731,
    piel: '#b97a50',
    pelo: '#1f1a1c',
    ropa: '#e9d3a8',
    peinado: 'largo',
    traje: 'selva',
    come: true,
    ojos: 'felices',
    plato: 'arroz',
  },
  {
    x: 869,
    piel: '#dba47a',
    pelo: '#2a211f',
    ropa: '#fdf6f3',
    peinado: 'recogido',
    traje: 'marinera',
    come: false,
    ojos: 'abiertos',
    plato: 'fruta',
  },
  {
    x: 1008,
    piel: '#a96b45',
    pelo: '#1f1a1c',
    ropa: '#fbf8ee',
    peinado: 'corto',
    traje: 'chalan',
    come: false,
    ojos: 'felices',
    plato: 'arroz',
  },
  {
    x: 1148,
    piel: '#c98a5e',
    pelo: '#1f1a1c',
    ropa: '#17807f',
    peinado: 'trenzas',
    traje: 'puno',
    come: true,
    ojos: 'abiertos',
    plato: 'sopa',
  },
];

export const COLORES_MANGA = ESCOLARES.map((e) => e.manga ?? oscurecer(e.ropa, 0.93));

export const MAESTRA: Personaje = { piel: '#dba47a', pelo: '#3a2823', ropa: '#0c9546', peinado: 'largo', ojos: 'felices' };

export const FLORES_MAESTRA: Record<number, string> = { 2: '#f0526a', 3: '#f6a63c' };
