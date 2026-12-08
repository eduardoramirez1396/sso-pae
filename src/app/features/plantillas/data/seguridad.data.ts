import { DIA, isoLocal } from '@core/tiempo/fechas.util';
import { AMBITO_NACIONAL } from '@features/catalogos/data/ambito.data';
import { Caso } from '@features/reglas/models/caso.model';
import { Condicion, ContenidoRegla, ItemRegla, Operador, Regla } from '@features/reglas/models/regla.model';
import { idRegla } from '@features/reglas/utils/contexto.util';
import { Plantilla } from '../models/plantilla.model';

const EDITOR = { por: 'Martín Rojas Vela', sub: 'ejemplo-editor' };
const APROBADOR = { por: 'Lucía Ferrer Salas', sub: 'ejemplo-aprobador' };
const DUENO = 'Sede central · UTI';
const SUSTENTO = 'Directiva de seguridad de la información (dato ficticio).';
const USUARIO = 'tipo-usuario';
const FALLAS = 'seg-fallas';
const SIN_INGRESAR = 'seg-sin-ingresar';

type Propio = Pick<ContenidoRegla, 'nombre' | 'descripcion' | 'categoria' | 'tipo' | 'salida' | 'valor' | 'items'>;

function publicada(ahora: number, codigo: string, hace: number, propio: Propio): Regla {
  const t = (dias: number) => new Date(ahora - dias * DIA).setHours(10, 20, 0, 0);
  return {
    codigo,
    proceso: 'SEG',
    activa: true,
    versiones: [
      {
        n: 1,
        estado: 'publicada',
        cambio: '',
        contenido: {
          ...propio,
          sistemas: ['consola'],
          formulas: [],
          desde: isoLocal(ahora - hace * DIA),
          hasta: '',
          ambito: AMBITO_NACIONAL,
          sustento: SUSTENTO,
          dueno: DUENO,
        },
        creada: { ...EDITOR, t: t(hace + 4) },
        aprobada: { ...APROBADOR, t: t(hace + 2) },
        publicada: { ...APROBADOR, t: t(hace) },
      },
    ],
  };
}

const condicion = (id: string, dato: string, op: Operador, ...valores: string[]): Condicion => ({ id, dato, op, valores });

const item = (id: string, valor: string, mensaje: string, c: Condicion): ItemRegla => ({
  id,
  union: 'y',
  condiciones: [c],
  valor,
  ...(mensaje ? { mensaje } : {}),
});

const segunUsuario = (id: string, valor: string, ...usuarios: string[]) =>
  item(id, valor, '', condicion(`${id}-c`, USUARIO, 'alguno', ...usuarios));

const [PAE, CAMPO, PROVEEDOR, CGC] = ['Personal del PAE', 'Personal en campo', 'Proveedor', 'Miembro de CGC'];
const INGRESO = ['Entra', 'Entra con el código', 'Cuenta bloqueada', 'Cuenta desactivada'];

// Los mismos valores que las políticas de ingreso del SSO.
export const seguridad = (ahora: number): Plantilla => ({
  id: 'seguridad',
  version: 1,
  proceso: {
    codigo: 'SEG',
    nombre: 'Seguridad',
    descripcion: 'Quién entra a los sistemas, cómo y por cuánto tiempo.',
    icono: 'escudo',
    dueno: DUENO,
    sistemas: ['consola'],
    sustento: SUSTENTO,
    categorias: ['Autenticación', 'Ingreso'],
    activo: true,
  },
  datos: [
    { id: USUARIO, nombre: 'Tipo de usuario', tipo: 'lista', opciones: [PAE, CAMPO, PROVEEDOR, CGC] },
    { id: FALLAS, nombre: 'Contraseñas falladas seguidas', tipo: 'numero', unidad: 'veces' },
    { id: SIN_INGRESAR, nombre: 'Días desde el último ingreso', tipo: 'numero', unidad: 'días' },
  ],
  reglas: [
    publicada(ahora, 'SEG-01', 60, {
      nombre: 'Intentos antes de bloquear',
      descripcion: 'Cuántas veces se puede fallar la contraseña.',
      categoria: 'Autenticación',
      tipo: 'parametro',
      salida: { nombre: 'Intentos permitidos', tipo: 'numero', unidad: 'intentos' },
      valor: '5',
      items: [],
    }),
    publicada(ahora, 'SEG-02', 45, {
      nombre: 'Doble factor al ingresar',
      descripcion: 'A quién se le pide el segundo código.',
      categoria: 'Autenticación',
      tipo: 'tabla',
      salida: { nombre: 'Doble factor', tipo: 'lista', opciones: ['Obligatorio', 'Opcional'] },
      valor: 'Obligatorio',
      items: [segunUsuario('seg-i1', 'Obligatorio', PAE, CAMPO, PROVEEDOR), segunUsuario('seg-i2', 'Opcional', CGC)],
    }),
    publicada(ahora, 'SEG-03', 45, {
      nombre: 'Días sin ingresar',
      descripcion: 'Después de estos días, la cuenta se desactiva.',
      categoria: 'Autenticación',
      tipo: 'tabla',
      salida: { nombre: 'Días permitidos', tipo: 'numero', unidad: 'días' },
      valor: '60',
      items: [segunUsuario('seg-i3', '90', PAE, CAMPO), segunUsuario('seg-i4', '180', PROVEEDOR), segunUsuario('seg-i5', '60', CGC)],
    }),
    publicada(ahora, 'SEG-04', 40, {
      nombre: 'Qué pasa al ingresar',
      descripcion: 'Lo que decide el ingreso después de escribir la contraseña.',
      categoria: 'Ingreso',
      tipo: 'tabla',
      salida: { nombre: 'Ingreso', tipo: 'lista', opciones: INGRESO },
      valor: INGRESO[0],
      items: [
        item('seg-i6', INGRESO[2], 'Falló la contraseña muchas veces.', {
          ...condicion('seg-i6-c', FALLAS, 'mayorIgual', idRegla('SEG-01')),
          otro: true,
        }),
        item('seg-i7', INGRESO[3], 'Pasó mucho tiempo sin ingresar.', {
          ...condicion('seg-i7-c', SIN_INGRESAR, 'mayor', idRegla('SEG-03')),
          otro: true,
        }),
        item('seg-i8', INGRESO[1], '', condicion('seg-i8-c', idRegla('SEG-02'), 'alguno', 'Obligatorio')),
      ],
    }),
    publicada(ahora, 'SEG-05', 40, {
      nombre: 'Cuánto dura la sesión',
      descripcion: 'Después hay que volver a ingresar.',
      categoria: 'Ingreso',
      tipo: 'tabla',
      salida: { nombre: 'Duración de la sesión', tipo: 'numero', unidad: 'horas' },
      valor: '4',
      items: [
        item('seg-i9', '0', 'No llegó a entrar.', condicion('seg-i9-c', idRegla('SEG-04'), 'alguno', INGRESO[2], INGRESO[3])),
        segunUsuario('seg-i10', '8', PAE),
        segunUsuario('seg-i11', '12', CAMPO),
        segunUsuario('seg-i12', '4', PROVEEDOR, CGC),
      ],
    }),
  ],
  casos: Object.fromEntries(['SEG', 'SEG-04', 'SEG-05'].map((c) => [c, casos(c)])),
});

const casos = (c: string): Caso[] => [
  { id: `${c}-k1`, nombre: 'Un proveedor', datos: { [USUARIO]: PROVEEDOR, [FALLAS]: '0', [SIN_INGRESAR]: '12' } },
  { id: `${c}-k2`, nombre: 'Falló cinco veces', datos: { [USUARIO]: PAE, [FALLAS]: '5', [SIN_INGRESAR]: '1' } },
  { id: `${c}-k3`, nombre: 'Un miembro de CGC que no entraba', datos: { [USUARIO]: CGC, [FALLAS]: '0', [SIN_INGRESAR]: '75' } },
];
