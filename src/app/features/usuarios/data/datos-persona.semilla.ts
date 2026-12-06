import { sinTildes } from '@shared/utils/texto.util';
import { GradoAcademico, Identidad } from '../models/identidad.model';
import { separarNombre } from '../utils/nombre.util';

const FEMENINOS = new Set([
  'lucia',
  'carmen',
  'elena',
  'sofia',
  'ana',
  'rosa',
  'ines',
  'nora',
  'gina',
  'vilma',
  'delia',
  'valeria',
  'beatriz',
  'isabel',
  'raquel',
]);

export const VERSION_DATOS_PERSONA = 2;

export function completarDemo(i: Identidad): Identidad {
  const interno = i.tipo === 'personal_pae' || i.tipo === 'personal_campo';
  if (i.numeroDocumento) return i.modalidad === undefined && interno ? { ...i, modalidad: modalidadDemo(i) } : i;
  const s = separarNombre(i.nombre);
  const n = Number(i.codigo.replace(/\D/g, '')) || 1;
  const h = [...i.sub].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 1_000_003, 7);
  const primero = sinTildes(s.nombres.split(' ')[0] ?? '');
  const extranjero = n % 17 === 0;
  const grados: Record<string, GradoAcademico[]> = {
    personal_pae: ['titulado', 'maestria', 'bachiller', 'titulado'],
    personal_campo: ['tecnico', 'bachiller'],
    miembro_cgc: ['secundaria', 'tecnico'],
    proveedor: ['titulado', 'bachiller'],
  };
  const g = grados[i.tipo] ?? ['secundaria'];
  return {
    ...i,
    modalidad: i.modalidad ?? (interno ? modalidadDemo(i) : undefined),
    nombres: i.nombres ?? s.nombres,
    apellidoPaterno: i.apellidoPaterno ?? s.apellidoPaterno,
    apellidoMaterno: i.apellidoMaterno ?? (s.apellidoMaterno || undefined),
    tipoDocumento: extranjero ? 'CE' : 'DNI',
    numeroDocumento: extranjero ? String(1_000_000_00 + n * 104_729).slice(0, 9) : String(41_000_000 + n * 7_919),
    sexo: i.sexo ?? (FEMENINOS.has(primero) || (primero.endsWith('a') && primero !== 'luca') ? 'F' : 'M'),
    nacimiento: i.nacimiento ?? `${1966 + (h % 34)}-${String(1 + (h % 12)).padStart(2, '0')}-${String(1 + (h % 28)).padStart(2, '0')}`,
    celular: i.celular ?? `9${String(10_000_000 + ((h * 97) % 89_999_999)).padStart(8, '0')}`,
    grado: i.grado ?? g[h % g.length],
  };
}

function modalidadDemo(i: Identidad): string {
  if (i.tipo === 'personal_campo') return 'presencial';
  const h = [...i.sub].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 1_000_003, 7);
  return ['presencial', 'presencial', 'teletrabajo', 'mixta'][h % 4];
}
