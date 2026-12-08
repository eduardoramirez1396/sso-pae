import { DIA, isoLocal } from '@core/tiempo/fechas.util';
import { AMBITO_NACIONAL } from '@features/catalogos/data/ambito.data';
import { Caso } from '@features/reglas/models/caso.model';
import { Formula, Operacion, PasoFormula } from '@features/reglas/models/formula.model';
import { Condicion, ItemRegla, Marca, Operador, VersionRegla } from '@features/reglas/models/regla.model';
import { Ejemplo, FichaEjemplo, VersionEjemplo } from '../models/ejemplo.model';

export const EDITOR = { por: 'Martín Rojas Vela', sub: 'ejemplo-editor' };
export const APROBADOR = { por: 'Lucía Ferrer Salas', sub: 'ejemplo-aprobador' };

let n = 0;

export const si = (dato: string, op: Operador, ...valores: string[]): Condicion => ({ id: `c${++n}`, dato, op, valores });

export const siOtro = (dato: string, op: Operador, otro: string): Condicion => ({ ...si(dato, op, otro), otro: true });

// El valor puede ser el nombre de una fórmula de la regla (empieza con f-).
const toma = (v: string) => (v.startsWith('f-') ? { valor: '', formula: v } : { valor: v });

export const item = (valor: string, mensaje: string, ...condiciones: Condicion[]): ItemRegla => ({
  id: `i${++n}`,
  union: 'y',
  condiciones,
  ...toma(valor),
  ...(mensaje ? { mensaje } : {}),
});

export const itemO = (...x: Parameters<typeof item>): ItemRegla => ({ ...item(...x), union: 'o' });

// Cada paso: la operación y con qué. Un texto es un dato; un número va tal cual.
export function formula(id: string, nombre: string, unidad: string, decimales: number, ...pasos: [Operacion, string | number][]): Formula {
  const paso = ([op, x]: [Operacion, string | number]): PasoFormula => ({
    id: `p${++n}`,
    op,
    dato: typeof x === 'string' ? x : '',
    numero: typeof x === 'number' ? String(x) : '',
  });
  return { id, nombre, unidad, decimales, pasos: pasos.map(paso) };
}

export const caso = (nombre: string, datos: Record<string, string>): Caso => ({ id: `k${++n}`, nombre, datos });

// En horas de trabajo, y cada cosa a la suya.
export function momento(ahora: number, dias: number): number {
  if (dias < 1) return ahora;
  return new Date(ahora - dias * DIA).setHours(9 + ((dias * 5) % 8), (dias * 17) % 60, 0, 0);
}

export function ejemplo(ahora: number, codigo: string, ficha: FichaEjemplo, versiones: VersionEjemplo[], casos: Caso[]): Ejemplo {
  const hace = (quien: Omit<Marca, 't'>, dias: number): Marca => ({ ...quien, t: momento(ahora, dias) });
  const armar = (v: VersionEjemplo, k: number): VersionRegla => {
    const estado = v.estado ?? 'publicada';
    return {
      n: k + 1,
      estado,
      cambio: v.cambio ?? '',
      contenido: {
        tipo: 'tabla',
        hasta: '',
        ambito: AMBITO_NACIONAL,
        ...ficha,
        ...(v.tipo ? { tipo: v.tipo } : {}),
        valor: v.valor ?? '',
        ...(v.formula ? { formula: v.formula } : {}),
        formulas: v.formulas ?? [],
        items: v.items ?? [],
        desde: estado === 'publicada' ? isoLocal(ahora - v.hace * DIA) : '',
      },
      creada: hace(EDITOR, v.hace + 4),
      ...(v.pedida ? { editada: hace(EDITOR, v.hace), pedida: hace(EDITOR, v.hace) } : {}),
      ...(estado === 'borrador' ? {} : { aprobada: hace(APROBADOR, v.hace + (estado === 'publicada' ? 2 : 0)) }),
      ...(estado === 'publicada' ? { publicada: hace(APROBADOR, v.hace) } : {}),
    };
  };
  return { regla: { codigo, proceso: codigo.split('-')[0], activa: true, versiones: versiones.map(armar) }, casos };
}
