import { GradoAcademico, Identidad, Sexo, TipoDocumento } from './modelo';

/** Dominio del correo institucional del personal interno. */
export const DOMINIO_PAE = 'pae.gob.pe';
export const FORMA_CORREO = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/**
 * Correo personal: opcional, con forma válida, distinto del institucional, fuera del dominio del PAE
 * y sin otra persona que ya lo use (como institucional, usuario o personal).
 */
export function errorCorreoPersonal(personal: string, institucional: string, dueno?: Identidad): string {
  const c = personal.trim().toLowerCase();
  if (!c) return '';
  if (c === institucional.trim().toLowerCase()) return 'Debe ser distinto del correo institucional.';
  if (c.endsWith('@' + DOMINIO_PAE)) return 'Un correo del PAE va en el institucional. Aquí va uno personal.';
  if (dueno) return `Ese correo ya lo usa ${dueno.nombre}.`;
  if (!FORMA_CORREO.test(c)) return 'Revisa el correo: debe tener la forma nombre@dominio.com.';
  return '';
}

/** La foto llega ya reducida desde la pantalla; aquí se revisa otra vez por si alguien la cambió a mano. */
export function errorFoto(f?: string): string {
  if (!f) return '';
  if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(f)) return 'La foto no es una imagen válida.';
  if (f.length > 300_000) return 'La foto pesa demasiado. Elige otra.';
  return '';
}

/**
 * Datos de la persona: quién es, más allá de su cuenta. Las mismas reglas se usan al escribir
 * (para avisar en vivo) y al guardar (por si alguien quitó el disabled del botón).
 */
export interface DatosPersona {
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  tipoDocumento: TipoDocumento | '';
  numeroDocumento: string;
  sexo: Sexo | '';
  nacimiento: string; // AAAA-MM-DD
  celular: string;
  grado: GradoAcademico | '';
}
export type CampoPersona = keyof DatosPersona;

export const TIPOS_DOCUMENTO: { id: TipoDocumento; nombre: string; corto: string; ayuda: string; largo: number; soloNumeros: boolean }[] = [
  { id: 'DNI', nombre: 'DNI', corto: 'DNI', ayuda: '8 dígitos', largo: 8, soloNumeros: true },
  { id: 'CE', nombre: 'Carné de extranjería', corto: 'CE', ayuda: '9 dígitos', largo: 9, soloNumeros: true },
  { id: 'CPP', nombre: 'Carné de permiso temporal de permanencia', corto: 'CPP', ayuda: '9 dígitos', largo: 9, soloNumeros: true },
  { id: 'PAS', nombre: 'Pasaporte', corto: 'Pasaporte', ayuda: 'De 6 a 12 letras o números', largo: 12, soloNumeros: false },
];


export const SEXOS: { id: Sexo; nombre: string }[] = [
  { id: 'F', nombre: 'Femenino' },
  { id: 'M', nombre: 'Masculino' },
];

export const personaVacia = (): DatosPersona => ({ nombres: '', apellidoPaterno: '', apellidoMaterno: '', tipoDocumento: 'DNI', numeroDocumento: '', sexo: '', nacimiento: '', celular: '', grado: '' });

const espacios = (t: string) => (t ?? '').trim().replace(/\s+/g, ' ');

const PARTICULAS = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'e', 'da', 'di', 'van', 'von']);
/** Nombres y apellidos con la primera letra en mayúscula: "MARÍA DEL PILAR" → "María del Pilar". */
export function tituloNombre(t: string): string {
  return espacios(t)
    .toLocaleLowerCase('es')
    .split(' ')
    .map((p, i) => (i > 0 && PARTICULAS.has(p) ? p : p.replace(/(^|[-'])(\p{L})/gu, (_m, a: string, l: string) => a + l.toLocaleUpperCase('es'))))
    .join(' ');
}

export function limpiarPersona(d: DatosPersona): DatosPersona {
  return {
    ...d,
    nombres: tituloNombre(d.nombres),
    apellidoPaterno: tituloNombre(d.apellidoPaterno),
    apellidoMaterno: tituloNombre(d.apellidoMaterno),
    numeroDocumento: (d.numeroDocumento ?? '').replace(/\s+/g, '').toUpperCase(),
    celular: ((c) => (c.length > 9 && c.startsWith('51') ? c.slice(2) : c))((d.celular ?? '').replace(/[\s()+-]/g, '')),
    nacimiento: (d.nacimiento ?? '').trim(),
  };
}

/** El nombre para mostrar sale siempre de nombres y apellidos. */
export function nombreCompleto(d: Pick<DatosPersona, 'nombres' | 'apellidoPaterno' | 'apellidoMaterno'>): string {
  return [d.nombres, d.apellidoPaterno, d.apellidoMaterno].map(espacios).filter(Boolean).join(' ');
}

/** ¿Existe esa fecha? 1990-02-31 no. */
function fechaReal(y: number, m: number, d: number): boolean {
  const f = new Date(y, m - 1, d);
  return f.getFullYear() === y && f.getMonth() === m - 1 && f.getDate() === d;
}

/** Lleva a AAAA-MM-DD lo que suele venir de Excel: 14/03/1988, 14-03-1988, 4/3/1988 o 1988-03-14. Si no se entiende, la deja igual para que se marque el error. */
export function fechaIso(t: string): string {
  const v = (t ?? '').trim();
  if (!v) return '';
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(v);
  if (m) return fechaReal(+m[1], +m[2], +m[3]) ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : v;
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(v);
  if (m) return fechaReal(+m[3], +m[2], +m[1]) ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : v;
  return v;
}

export function edad(nacimiento: string | undefined, ahora: number): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(nacimiento ?? '');
  if (!m || !fechaReal(+m[1], +m[2], +m[3])) return null;
  const hoy = new Date(ahora);
  let e = hoy.getFullYear() - Number(m[1]);
  const mes = hoy.getMonth() + 1;
  if (mes < Number(m[2]) || (mes === Number(m[2]) && hoy.getDate() < Number(m[3]))) e--;
  return e;
}

const LETRAS = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' .-]+$/;

export function errorDocumento(tipo: TipoDocumento | '', numero: string): string {
  const t = TIPOS_DOCUMENTO.find((x) => x.id === tipo);
  if (!t || !numero) return '';
  const ok = t.soloNumeros ? new RegExp(`^\\d{${t.largo}}$`).test(numero) : /^[A-Z0-9]{6,12}$/.test(numero);
  return ok ? '' : t.soloNumeros ? `El ${t.corto} tiene ${t.largo} dígitos.` : 'El pasaporte tiene de 6 a 12 letras o números.';
}

/** Errores de formato y de documento repetido, campo por campo. Lo que falta se pide aparte. */
export function erroresPersona(d0: DatosPersona, ahora: number, dueno?: (tipo: TipoDocumento, numero: string) => Identidad | undefined): Partial<Record<CampoPersona, string>> {
  const d = limpiarPersona(d0);
  const e: Partial<Record<CampoPersona, string>> = {};
  if (d.nombres && !LETRAS.test(d.nombres)) e.nombres = 'Los nombres solo admiten letras.';
  if (d.apellidoPaterno && !LETRAS.test(d.apellidoPaterno)) e.apellidoPaterno = 'El apellido solo admite letras.';
  if (d.apellidoMaterno && !LETRAS.test(d.apellidoMaterno)) e.apellidoMaterno = 'El apellido solo admite letras.';
  if (d.tipoDocumento && d.numeroDocumento) {
    const f = errorDocumento(d.tipoDocumento, d.numeroDocumento);
    const x = f ? undefined : dueno?.(d.tipoDocumento, d.numeroDocumento);
    if (f || x) e.numeroDocumento = f || (x!.estado === 'baja' ? `${x!.nombre} ya tuvo una cuenta con ese documento y está dada de baja: reactívala en vez de crear otra.` : `Ese documento ya lo tiene ${x!.nombre}.`);
  }
  if (d.nacimiento) {
    const a = edad(d.nacimiento, ahora);
    if (a === null) e.nacimiento = 'Revisa la fecha: usa dd/mm/aaaa, por ejemplo 14/03/1988.';
    else if (a < 18 || a > 90) e.nacimiento = 'Revisa la fecha: debe tener entre 18 y 90 años.';
  }
  if (d.celular && !/^9\d{8}$/.test(d.celular)) e.celular = 'El celular tiene 9 dígitos y empieza con 9.';
  return e;
}

export function faltantesPersona(d0: DatosPersona): string[] {
  const d = limpiarPersona(d0);
  return [!d.nombres && 'los nombres', !d.apellidoPaterno && 'el apellido paterno', !d.tipoDocumento && 'el tipo de documento', !d.numeroDocumento && 'el número de documento', !d.sexo && 'el sexo'].filter((x): x is string => !!x);
}

/** Primer problema en palabras simples, o vacío si está todo bien. */
export function problemaPersona(d: DatosPersona, ahora: number, dueno?: (tipo: TipoDocumento, numero: string) => Identidad | undefined): string {
  const falta = faltantesPersona(d);
  if (falta.length) return `Completa ${falta.join(', ').replace(/, ([^,]*)$/, ' y $1')}.`;
  const e = erroresPersona(d, ahora, dueno);
  return Object.values(e)[0] ?? '';
}

export function datosDe(i: Identidad): DatosPersona {
  const s = separarNombre(i.nombre);
  return {
    nombres: i.nombres ?? s.nombres,
    apellidoPaterno: i.apellidoPaterno ?? s.apellidoPaterno,
    apellidoMaterno: i.apellidoMaterno ?? s.apellidoMaterno,
    tipoDocumento: i.tipoDocumento ?? 'DNI',
    numeroDocumento: i.numeroDocumento ?? '',
    sexo: i.sexo ?? '',
    nacimiento: i.nacimiento ?? '',
    celular: i.celular ?? '',
    grado: i.grado ?? '',
  };
}

/** Lo que se guarda en la cuenta a partir de los datos escritos (vacíos opcionales fuera). */
export function camposPersona(d0: DatosPersona): Partial<Identidad> {
  const d = limpiarPersona(d0);
  return {
    nombre: nombreCompleto(d),
    nombres: d.nombres,
    apellidoPaterno: d.apellidoPaterno,
    apellidoMaterno: d.apellidoMaterno || undefined,
    tipoDocumento: d.tipoDocumento || undefined,
    numeroDocumento: d.numeroDocumento || undefined,
    sexo: d.sexo || undefined,
    nacimiento: d.nacimiento || undefined,
    celular: d.celular || undefined,
    grado: d.grado || undefined,
  };
}

export function documentoTexto(i: Pick<Identidad, 'tipoDocumento' | 'numeroDocumento'>): string {
  if (!i.numeroDocumento) return '';
  return `${TIPOS_DOCUMENTO.find((t) => t.id === i.tipoDocumento)?.corto ?? i.tipoDocumento ?? ''} ${i.numeroDocumento}`.trim();
}
export const textoSexo = (s?: Sexo | '') => SEXOS.find((x) => x.id === s)?.nombre ?? '';
export const celularTexto = (c?: string) => (c && c.length === 9 ? `${c.slice(0, 3)} ${c.slice(3, 6)} ${c.slice(6)}` : (c ?? ''));

/** Separa un nombre escrito de corrido: el último par de palabras son los apellidos. */
export function separarNombre(texto: string): Pick<DatosPersona, 'nombres' | 'apellidoPaterno' | 'apellidoMaterno'> {
  const p = espacios(texto).split(' ').filter(Boolean);
  if (p.length >= 3) return { nombres: p.slice(0, -2).join(' '), apellidoPaterno: p[p.length - 2], apellidoMaterno: p[p.length - 1] };
  return { nombres: p[0] ?? '', apellidoPaterno: p[1] ?? '', apellidoMaterno: '' };
}

const FEMENINOS = new Set(['lucia', 'carmen', 'elena', 'sofia', 'ana', 'rosa', 'ines', 'nora', 'gina', 'vilma', 'delia', 'valeria', 'beatriz', 'isabel', 'raquel']);
const sinTildes = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Datos ficticios para las cuentas de prueba que aún no los tienen. Siempre los mismos para la misma cuenta. */
export const VERSION_DATOS_PERSONA = 2;

export function completarDemo(i: Identidad): Identidad {
  const interno = i.tipo === 'personal_pae' || i.tipo === 'personal_campo';
  // v2 agregó la modalidad de trabajo: a quien ya tenía documento solo se le completa eso.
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

const RENIEC_DEMO = {
  F: ['María Elena', 'Rosa Amelia', 'Juana Beatriz', 'Carla Sofía', 'Milagros', 'Yesenia', 'Flor de María', 'Nélida'],
  M: ['José Antonio', 'Luis Alberto', 'Pedro Pablo', 'Juan Diego', 'Wilmer', 'Percy', 'Carlos Enrique', 'Hernán'],
  apellidos: ['Huamán', 'Chávez', 'Mamani', 'Torres', 'Ccori', 'Vilca', 'Paredes', 'Salinas', 'Yupanqui', 'Rojas', 'Arce', 'Medina', 'Tello'],
};

/** Lo que respondería RENIEC para un DNI: siempre lo mismo para el mismo número. Los que empiezan con 00 no figuran. */
export function reniecDemo(dni: string): Pick<DatosPersona, 'nombres' | 'apellidoPaterno' | 'apellidoMaterno' | 'sexo' | 'nacimiento'> | null {
  if (!/^\d{8}$/.test(dni) || dni.startsWith('00')) return null;
  const h = [...dni].reduce((a, c) => (a * 31 + Number(c) + 7) % 1_000_003, 11);
  const sexo: Sexo = h % 2 ? 'F' : 'M';
  const ap = RENIEC_DEMO.apellidos;
  return {
    nombres: RENIEC_DEMO[sexo][h % 8],
    apellidoPaterno: ap[h % ap.length],
    apellidoMaterno: ap[(h * 7 + 3) % ap.length],
    sexo,
    nacimiento: `${1964 + (h % 38)}-${String(1 + (h % 12)).padStart(2, '0')}-${String(1 + (h % 28)).padStart(2, '0')}`,
  };
}

function modalidadDemo(i: Identidad): string {
  if (i.tipo === 'personal_campo') return 'presencial';
  const h = [...i.sub].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 1_000_003, 7);
  return ['presencial', 'presencial', 'teletrabajo', 'mixta'][h % 4];
}

/**
 * Usuario sugerido como se usa en el PAE: inicial del primer nombre y primer apellido (rquispe).
 * Si ya existe, se agrega la inicial del segundo nombre (Rocío Elena → requispe) o, si no tiene segundo
 * nombre, la segunda letra del primero (Rocío → roquispe). Después, la inicial del segundo
 * apellido al final (rquispel) y, si todo está tomado, un número (rquispe2).
 */
export function sugerirUsuario(d: Pick<DatosPersona, 'nombres' | 'apellidoPaterno' | 'apellidoMaterno'>, existe: (u: string) => boolean): string {
  const partes = (t: string) =>
    (t ?? '')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z\s]/g, '')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
  const [n1 = '', n2 = ''] = partes(d.nombres);
  // Apellidos compuestos van juntos: De la Cruz → delacruz.
  const paterno = partes(d.apellidoPaterno).join('');
  const materno = partes(d.apellidoMaterno)[0] ?? '';
  if (!n1 || !paterno) return '';
  const base = n1[0] + paterno;
  const candidatos = [base, n2 ? n1[0] + n2[0] + paterno : n1.slice(0, 2) + paterno, ...(n2 ? [n1.slice(0, 2) + paterno] : []), ...(materno ? [base + materno[0]] : [])];
  const libre = candidatos.find((u) => u.length >= 3 && !existe(u));
  if (libre) return libre;
  let n = 2;
  while (existe(`${base}${n}`)) n++;
  return `${base}${n}`;
}
