import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Dato } from '../models/dato.model';
import { Regla } from '../models/regla.model';
import { idRegla } from './contexto.util';
import { ultima } from './version.util';

const GRUPOS = { formula: 'Fórmulas de esta regla', situacion: 'Lo sabe el motor' };

export const opcionDato = (d: Dato): OpcionSelector => ({
  valor: d.id,
  etiqueta: d.nombre,
  ...(d.origen === 'formula' || d.origen === 'situacion' ? { grupo: GRUPOS[d.origen] } : { grupo: 'Datos' }),
});

export const opcionRegla = (r: Regla): OpcionSelector => ({
  valor: idRegla(r.codigo),
  etiqueta: ultima(r).contenido.nombre,
  detalle: r.codigo,
  grupo: 'Resultado de otra regla',
});

export const porNombre = (a: Dato, b: Dato) => a.nombre.localeCompare(b.nombre, 'es');
