import { DefEstructura } from '../models/def-estructura.model';
import { ModuloApp } from '../models/estructura.model';
import { rutasDe } from '../utils/estructura.util';

export const ACCIONES_BASE: Record<string, string> = {
  CON: 'Consultar',
  REG: 'Registrar',
  MOD: 'Modificar',
  ELI: 'Eliminar',
  APR: 'Aprobar',
  EXP: 'Exportar',
  ANU: 'Anular',
  FIR: 'Firmar',
  PUB: 'Publicar',
};

function estructura(def: DefEstructura): ModuloApp[] {
  return def.map(([codigo, nombre, ops]) => ({
    codigo,
    nombre,
    estado: 'activo',
    opciones: ops.map(([oc, on, acs]) => ({
      codigo: oc,
      nombre: on,
      estado: 'activo',
      acciones: acs.split(' ').map((a) => ({ codigo: a, nombre: ACCIONES_BASE[a] ?? a, estado: 'activo' })),
    })),
  }));
}

export const ESTRUCTURAS_SEMILLA: Record<string, ModuloApp[]> = {
  'sgi-web': estructura([
    [
      'PAD',
      'Padrón',
      [
        ['IIEE', 'Instituciones educativas', 'CON REG MOD EXP'],
        ['USU', 'Usuarios del servicio', 'CON EXP'],
      ],
    ],
    [
      'COM',
      'Compras',
      [
        ['PRO', 'Procesos de compra', 'CON REG MOD APR'],
        ['CTR', 'Contratos', 'CON REG MOD FIR'],
      ],
    ],
    [
      'ENT',
      'Entregas',
      [
        ['PRG', 'Programación de entregas', 'CON REG MOD APR EXP'],
        ['ACT', 'Actas de entrega', 'CON REG ANU'],
      ],
    ],
    ['REP', 'Reportes', [['TAB', 'Tablero operativo', 'CON EXP']]],
  ]),
  'portal-proveedores': estructura([
    [
      'CTR',
      'Contratos',
      [
        ['MIS', 'Mis contratos', 'CON EXP'],
        ['PER', 'Personal del proveedor', 'CON REG MOD ELI'],
      ],
    ],
    ['CAL', 'Calidad', [['CER', 'Certificados de calidad', 'CON REG MOD']]],
    [
      'COB',
      'Cobros',
      [
        ['EXP', 'Expedientes de cobro', 'CON REG'],
        ['PAG', 'Estado de pagos', 'CON'],
      ],
    ],
  ]),
  'cgc-web': estructura([
    ['EVA', 'Evaluación', [['OFE', 'Ofertas', 'CON MOD APR']]],
    ['ACT', 'Actas', [['SES', 'Actas de sesión', 'CON REG FIR']]],
    ['CNF', 'Conformidades', [['ENT', 'Conformidad de entrega', 'CON REG APR']]],
  ]),
  'app-campo': estructura([
    ['INS', 'Inspección en planta', [['FIC', 'Ficha de inspección', 'CON REG MOD']]],
    [
      'ENT',
      'Entrega en la IE',
      [
        ['REC', 'Recepción de alimentos', 'CON REG'],
        ['INC', 'Incidencias', 'CON REG'],
      ],
    ],
  ]),
  'motor-reglas': estructura([
    [
      'REG',
      'Reglas',
      [
        ['PRO', 'Procesos', 'CON REG MOD'],
        ['REG', 'Reglas', 'CON REG MOD APR PUB'],
      ],
    ],
    ['AUD', 'Auditoría', [['BIT', 'Bitácora', 'CON EXP']]],
  ]),
};

// Ejemplo de menú en varios niveles: Reportes › Reportes de gestión › Por unidad territorial / Por región.
// "Por región" no tiene acciones: el permiso es entrar a la opción.
ESTRUCTURAS_SEMILLA['sgi-web']
  .find((m) => m.codigo === 'REP')!
  .opciones.push({
    codigo: 'GES',
    nombre: 'Reportes de gestión',
    estado: 'activo',
    acciones: [],
    opciones: [
      {
        codigo: 'UT',
        nombre: 'Por unidad territorial',
        estado: 'activo',
        acciones: ['CON', 'EXP'].map((a) => ({ codigo: a, nombre: ACCIONES_BASE[a], estado: 'activo' as const })),
      },
      { codigo: 'REG', nombre: 'Por región', estado: 'activo', acciones: [] },
    ],
  });

export const R = (app: string, f: (r: string) => boolean = () => true) => rutasDe(ESTRUCTURAS_SEMILLA[app]).filter(f);

export const fin =
  (...acs: string[]) =>
  (r: string) =>
    acs.some((a) => r.endsWith('/' + a));

export const ini =
  (...pre: string[]) =>
  (r: string) =>
    pre.some((p) => r.startsWith(p));
