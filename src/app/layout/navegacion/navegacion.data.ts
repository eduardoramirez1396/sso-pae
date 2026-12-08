import { Permiso } from '@features/ingreso/services/sesion.service';

export interface ItemNav {
  t: string;
  url: string;
  icono: string;
  // Otras direcciones que también lo marcan como activo.
  tambien?: string[];
  permisos: Permiso[];
  contador?: 'aprobar';
}

export const MENU: ItemNav[] = [
  { t: 'Procesos', url: '/procesos', icono: 'capas', tambien: ['/reglas'], permisos: ['REG/PRO/CON'] },
  { t: 'Situaciones', url: '/situaciones', icono: 'lluvia', permisos: ['REG/REG/CON'] },
  {
    t: 'Catálogos',
    url: '/datos',
    icono: 'lista',
    tambien: ['/categorias', '/normas', '/alcances', '/feriados'],
    permisos: ['REG/REG/CON'],
  },
  { t: 'Por aprobar', url: '/por-aprobar', icono: 'escudo-check', permisos: ['REG/REG/APR', 'REG/REG/PUB'], contador: 'aprobar' },
  { t: 'Bitácora', url: '/bitacora', icono: 'historial', permisos: ['AUD/BIT/CON'] },
];
