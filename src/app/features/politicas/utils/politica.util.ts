import { Cambio } from '../models/impacto.model';
import { Politica } from '../models/politica.model';

const ETIQUETAS_POLITICA: [keyof Politica, string, (v: unknown) => string][] = [
  ['dobleFactor', 'Doble factor', (v) => (v === 'obligatorio' ? 'Obligatorio' : 'Opcional')],
  ['metodos', 'Métodos', (v) => (v as string[]).map((m) => (m === 'app' ? 'Aplicación autenticadora' : 'Código al correo')).join(' y ')],
  [
    'metodoIngreso',
    'Con qué se comprueba la contraseña',
    (v) => (v === 'directorio' ? 'Directorio institucional (LDAPS)' : 'Cuenta del PAE'),
  ],
  [
    'primeraClave',
    'Primera contraseña',
    (v) => (v === 'documento' ? 'Su número de documento (la cambia al ingresar)' : 'Enlace al correo'),
  ],
  ['sesionMin', 'Duración de la sesión', (v) => `${v} min`],
  ['inactividadMin', 'Cierre por inactividad', (v) => `${v} min`],
  ['intentos', 'Intentos antes del bloqueo', (v) => String(v)],
  ['diasSinIngreso', 'Días sin ingreso para suspender', (v) => `${v} días`],
  ['sesionUnica', 'Una sola sesión a la vez', (v) => (v ? 'Sí' : 'No')],
  ['ventanaUnica', 'Una sola ventana a la vez', (v) => (v ? 'Sí' : 'No')],
];

// El documento no es secreto: si es la primera contraseña, el doble factor es obligatorio.
export const SUSTENTO_FACTOR_DOCUMENTO =
  'Regla del sistema: si la primera contraseña es el número de documento, el doble factor es obligatorio.';

export function exigeFactor(p: Pick<Politica, 'dobleFactor' | 'primeraClave'>): boolean {
  return p.dobleFactor === 'obligatorio' || p.primeraClave === 'documento';
}

export function diferencias(a0: Politica, b0: Politica): Cambio[] {
  const [a, b] = [a0, b0].map((p) => ({ ...p, primeraClave: p.primeraClave ?? 'enlace' }));
  return ETIQUETAS_POLITICA.filter(([k]) => JSON.stringify(a[k]) !== JSON.stringify(b[k])).map(([k, campo, f]) => ({
    campo,
    antes: f(a[k]),
    despues: f(b[k]),
  }));
}

export function valorPolitica(p: Politica): { campo: string; valor: string }[] {
  return ETIQUETAS_POLITICA.map(([k, campo, f]) => ({ campo, valor: f(p[k]) }));
}

export function conReglaDocumento<T extends Pick<Politica, 'dobleFactor' | 'primeraClave'>>(p: T): T {
  return p.primeraClave === 'documento' ? { ...p, dobleFactor: 'obligatorio' } : p;
}
