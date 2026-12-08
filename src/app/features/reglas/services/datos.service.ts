import { computed, inject, Injectable } from '@angular/core';
import { Almacen } from '@core/almacenamiento/almacen';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { cambiosDe } from '@core/auditoria/cambios.util';
import { uuid } from '@core/cripto/aleatorio.util';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { SituacionesService } from '@features/situaciones/services/situaciones.service';
import { textoCatalogo } from '@shared/utils/texto.util';
import { nombreTipo } from '../data/tipos-dato.data';
import { Dato, DefinicionDato } from '../models/dato.model';
import { SITUACION } from '../utils/contexto.util';
import { errorDefinicion } from '../utils/revisar.util';
import { limpio } from '../utils/valor.util';

// Los datos con los que se arman las condiciones (edad, provincia…). Se crean una vez y sirven para todas las reglas.
@Injectable({ providedIn: 'root' })
export class DatosService {
  private readonly sesionService = inject(SesionService);
  private readonly bitacoraService = inject(BitacoraService);
  private readonly situacionesService = inject(SituacionesService);
  private readonly almacen = new Almacen<Dato[]>('datos', () => []);

  readonly lista = this.almacen.valor.asReadonly();

  // La situación la sabe el motor: no la manda el sistema que consulta.
  readonly situacion = computed<Dato>(() => ({
    id: SITUACION,
    nombre: 'Situación',
    tipo: 'lista',
    opciones: this.situacionesService.nombres(),
    origen: 'situacion',
  }));

  dato = (id: string): Dato | undefined => (id === SITUACION ? this.situacion() : this.lista().find((d) => d.id === id));

  error(d: DefinicionDato, propio = ''): string {
    if (limpio(d.nombre) === limpio(this.situacion().nombre)) return 'La situación ya la pone el motor.';
    const repetido = this.lista().find((x) => x.id !== propio && limpio(x.nombre) === limpio(d.nombre));
    return repetido ? `El dato ${repetido.nombre} ya existe.` : errorDefinicion(d);
  }

  crear(d: DefinicionDato): Dato {
    this.sesionService.exigir('REG/REG/MOD');
    const nuevo: Dato = { id: uuid(), ...this.revisado(d) };
    this.almacen.fijar([...this.almacen.valor(), nuevo]);
    this.bitacoraService.registrar({
      accion: 'crear',
      objeto: nuevo.nombre,
      url: `/datos/${nuevo.id}`,
      detalle: `Creó el dato, de tipo ${nombreTipo(nuevo.tipo).toLowerCase()}${nuevo.opciones ? `: ${nuevo.opciones.join(', ')}` : ''}.`,
    });
    return nuevo;
  }

  corregir(id: string, d: DefinicionDato, usado: boolean): void {
    this.sesionService.exigir('REG/REG/MOD');
    const antes = this.lista().find((x) => x.id === id);
    if (!antes) throw new Error('Ese dato ya no existe.');
    const nuevo: Dato = { id, ...this.revisado(d, id) };
    const perdidas = (antes.opciones ?? []).filter((o) => !nuevo.opciones?.includes(o));
    // Si una regla ya lo usa, solo se le agregan opciones: las versiones publicadas no cambian de sentido.
    if (usado && (nuevo.nombre !== antes.nombre || nuevo.tipo !== antes.tipo || nuevo.unidad !== antes.unidad || perdidas.length))
      throw new Error('Una regla ya lo usa. Solo puedes agregar opciones.');
    const cambios = cambiosDe([
      ['Nombre', antes.nombre, nuevo.nombre],
      ['Tipo', nombreTipo(antes.tipo), nombreTipo(nuevo.tipo)],
      ['Se mide en', antes.unidad ?? '', nuevo.unidad ?? ''],
      ['Opciones', antes.opciones?.join(', ') ?? '', nuevo.opciones?.join(', ') ?? ''],
    ]);
    if (!cambios.length) return;
    this.almacen.fijar(this.almacen.valor().map((x) => (x.id === id ? nuevo : x)));
    this.bitacoraService.registrar({ accion: 'cambiar', objeto: nuevo.nombre, url: `/datos/${id}`, detalle: '', cambios });
  }

  agregarOpcion(id: string, opcion: string): string {
    this.sesionService.exigir('REG/REG/MOD');
    const d = this.dato(id);
    if (d?.tipo !== 'lista') throw new Error('Ese dato no es una lista.');
    const o = textoCatalogo(opcion);
    const ya = d.opciones?.find((x) => limpio(x) === limpio(o));
    if (ya) return ya;
    this.almacen.mutar((l) => l.find((x) => x.id === id)?.opciones?.push(o));
    this.bitacoraService.registrar({ accion: 'cambiar', objeto: d.nombre, url: `/datos/${id}`, detalle: `Agregó la opción ${o}.` });
    return o;
  }

  cargar(l: Dato[]): void {
    this.almacen.fijar(l);
  }

  private revisado(d: DefinicionDato, propio = ''): DefinicionDato {
    const error = this.error(d, propio);
    if (error) throw new Error(error);
    return {
      nombre: textoCatalogo(d.nombre),
      tipo: d.tipo,
      ...(d.tipo === 'numero' && d.unidad?.trim() ? { unidad: d.unidad.trim() } : {}),
      ...(d.tipo === 'lista' ? { opciones: (d.opciones ?? []).map(textoCatalogo) } : {}),
    };
  }
}
