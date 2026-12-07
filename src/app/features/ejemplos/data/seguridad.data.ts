import { Ejemplo } from '../models/ejemplo.model';
import { caso, ejemplo, item, si } from '../utils/armar.util';

const COMUN = {
  categoria: 'Autenticación',
  sistemas: ['consola'],
  sustento: 'Directiva de seguridad de la información (dato ficticio).',
  dueno: 'Sede central · UTI',
};

export const seguridad = (ahora: number): Ejemplo[] => [
  ejemplo(
    ahora,
    'SEG-01',
    {
      ...COMUN,
      tipo: 'parametro',
      nombre: 'Intentos antes de bloquear',
      descripcion: 'Cuántas veces se puede fallar la contraseña.',
      salida: { nombre: 'Intentos permitidos', tipo: 'numero', unidad: 'intentos' },
    },
    [{ hace: 60, valor: '5' }],
    [],
  ),
  ejemplo(
    ahora,
    'SEG-02',
    {
      ...COMUN,
      nombre: 'Doble factor al ingresar',
      descripcion: 'A quién se le pide el segundo código.',
      salida: { nombre: 'Doble factor', tipo: 'lista', opciones: ['Obligatorio', 'Opcional'] },
    },
    [
      {
        hace: 45,
        valor: 'Obligatorio',
        items: [
          item('Obligatorio', '', si('tipo-usuario', 'alguno', 'Personal del PAE', 'Personal en campo', 'Proveedor')),
          item('Opcional', '', si('tipo-usuario', 'alguno', 'Miembro de CGC')),
        ],
      },
    ],
    [caso('Un proveedor', { 'tipo-usuario': 'Proveedor' }), caso('Un miembro de CGC', { 'tipo-usuario': 'Miembro de CGC' })],
  ),
];
