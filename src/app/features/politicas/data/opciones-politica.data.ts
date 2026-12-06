import { Politica } from '../models/politica.model';

export const SUSTENTOS_POLITICA = [
  'Acuerdo del comité de seguridad del 05/12: se endurece la política tras la revisión trimestral.',
  'Recomendación de auditoría interna: reducir el tiempo de sesión sin actividad.',
  'Se detectaron intentos de acceso indebido: se baja el número de intentos antes del bloqueo.',
  'Pedido de la UTI para alinear la política con la norma de seguridad digital vigente.',
  'Las jornadas en campo son más largas: se amplía la duración de la sesión.',
  'Se exige doble factor porque este tipo de usuario ve información sensible.',
  'Muchas cuentas inactivas: se acorta el plazo de días sin ingreso para suspender.',
  'Se permite una sola sesión a la vez para evitar cuentas compartidas.',
  'Se restauran valores anteriores porque el cambio generó problemas de acceso.',
];

export const NUMEROS_POLITICA: {
  k: 'sesionMin' | 'inactividadMin' | 'intentos' | 'diasSinIngreso';
  t: string;
  min: number;
  max: number;
}[] = [
  { k: 'sesionMin', t: 'Duración de la sesión (min)', min: 30, max: 1440 },
  { k: 'inactividadMin', t: 'Cierre por inactividad (min)', min: 5, max: 240 },
  { k: 'intentos', t: 'Intentos antes del bloqueo', min: 3, max: 10 },
  { k: 'diasSinIngreso', t: 'Días sin ingreso para suspender', min: 30, max: 365 },
];

export const PRIMERA_CLAVE: { id: 'enlace' | 'documento'; t: string; d: string }[] = [
  { id: 'enlace', t: 'Enlace al correo', d: 'Le llega un enlace de un solo uso para crearla. Vence en 24 h. Es lo más seguro.' },
  {
    id: 'documento',
    t: 'Su número de documento',
    d: 'Ingresa con su documento como contraseña temporal, confirma con el doble factor y debe cambiarla al entrar. Vence en 72 h.',
  },
];

export const FACTORES_POLITICA: { valor: Politica['dobleFactor']; etiqueta: string }[] = [
  { valor: 'obligatorio', etiqueta: 'Obligatorio' },
  { valor: 'opcional', etiqueta: 'Opcional' },
];
