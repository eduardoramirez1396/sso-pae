import { Personaje } from '@shared/escena/models/personaje.model';

export const ARBOLES = [
  { x: 96, t: 1.1 },
  { x: 214, t: 0.8 },
  { x: 1392, t: 1.15 },
  { x: 1510, t: 0.85 },
];

export const EQUIPO: Personaje[] = [
  { piel: '#c98a5e', pelo: '#2a211f', ropa: '#c8322f', peinado: 'corto', traje: 'sierra', ojos: 'abiertos' },
  { piel: '#a96b45', pelo: '#1f1a1c', ropa: '#17807f', peinado: 'trenzas', traje: 'puno', ojos: 'abiertos' },
  { piel: '#b97a50', pelo: '#1f1a1c', ropa: '#d9404a', peinado: 'trenzas', traje: 'cusco', ojos: 'felices' },
  { piel: '#dba47a', pelo: '#4a3025', ropa: '#3f6ea8', peinado: 'rulos', ojos: 'felices', lentes: true },
];
