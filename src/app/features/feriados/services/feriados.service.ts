import { computed, inject, Injectable } from '@angular/core';
import { Almacen } from '@core/almacenamiento/almacen';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { cambiosDe } from '@core/auditoria/cambios.util';
import { AccionEvento, Cambio } from '@core/auditoria/evento.model';
import { uuid } from '@core/cripto/aleatorio.util';
import { diaDe } from '@core/tiempo/fechas.util';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { textoCatalogo } from '@shared/utils/texto.util';
import { FERIADOS } from '../data/feriados.data';
import { Calendario } from '../models/calendario.model';
import { DatosFeriado, Feriado } from '../models/feriado.model';
import { calendarioDe, indice } from '../utils/calendario.util';
import { repetido, textoFechas, textoRegiones } from '../utils/feriado.util';

const MAXIMO_DIAS = 31;

const repite = (f: DatosFeriado) => (f.cadaAnio ? 'Todos los años' : 'Solo ese año');

// Los días que no se cuentan cuando una regla habla de días hábiles.
@Injectable({ providedIn: 'root' })
export class FeriadosService {
  private readonly sesionService = inject(SesionService);
  private readonly bitacoraService = inject(BitacoraService);
  private readonly almacen = new Almacen<Feriado[]>('feriados', () => FERIADOS);

  readonly lista = this.almacen.valor.asReadonly();
  readonly indice = computed(() => indice(this.lista()));

  feriado = (id: string): Feriado | undefined => this.lista().find((f) => f.id === id);

  calendario = (unidad: string): Calendario => calendarioDe(this.indice(), unidad);

  errorNombre(nombre: string): string {
    return nombre.trim().length < 4 ? 'Escribe al menos 4 letras.' : '';
  }

  errorFechas(d: DatosFeriado, propio = ''): string {
    if (!d.desde) return 'Elige la fecha.';
    if (d.hasta && d.hasta < d.desde) return 'Debe terminar después de empezar.';
    if (d.hasta && diaDe(d.hasta) - diaDe(d.desde) >= MAXIMO_DIAS) return 'No puede durar más de un mes.';
    const mismoLugar = (f: Feriado) => (d.regiones.length ? f.regiones.some((r) => d.regiones.includes(r)) : !f.regiones.length);
    const otro = repetido(
      d,
      this.lista().filter((f) => f.id !== propio && mismoLugar(f)),
    );
    return otro ? `Ya está en el catálogo: ${otro.nombre}, ${textoFechas(otro)}.` : '';
  }

  crear(d: DatosFeriado): Feriado {
    this.sesionService.exigir('REG/REG/MOD');
    const f: Feriado = { id: uuid(), ...this.revisado(d) };
    this.almacen.fijar([...this.lista(), f]);
    this.registrar('crear', f, `Agregó el feriado: ${textoFechas(f)}, ${textoRegiones(f.regiones)}.`);
    return f;
  }

  cambiar(id: string, d: DatosFeriado): void {
    this.sesionService.exigir('REG/REG/MOD');
    const antes = this.existente(id);
    const nuevo = this.revisado(d, id);
    const cambios = cambiosDe([
      ['Nombre', antes.nombre, nuevo.nombre],
      ['Fecha', textoFechas(antes), textoFechas(nuevo)],
      ['Dónde', textoRegiones(antes.regiones), textoRegiones(nuevo.regiones)],
      ['Se repite', repite(antes), repite(nuevo)],
      ['Norma', antes.norma, nuevo.norma],
    ]);
    if (!cambios.length) return;
    this.almacen.fijar(this.lista().map((f) => (f.id === id ? { id, ...nuevo } : f)));
    this.registrar('cambiar', { id, ...nuevo }, '', cambios);
  }

  quitar(id: string): void {
    this.sesionService.exigir('REG/REG/MOD');
    const f = this.existente(id);
    this.almacen.fijar(this.lista().filter((x) => x.id !== id));
    this.registrar('descartar', f, `Quitó el feriado: ${textoFechas(f)}, ${textoRegiones(f.regiones)}.`);
  }

  revisado(d: DatosFeriado, propio = ''): DatosFeriado {
    const error = this.errorNombre(d.nombre) || this.errorFechas(d, propio);
    if (error) throw new Error(error);
    return {
      nombre: textoCatalogo(d.nombre),
      desde: d.desde,
      hasta: d.hasta === d.desde ? '' : d.hasta,
      regiones: [...d.regiones].sort((a, b) => a.localeCompare(b, 'es')),
      cadaAnio: d.cadaAnio,
      norma: d.norma.trim(),
    };
  }

  private existente(id: string): Feriado {
    const f = this.feriado(id);
    if (!f) throw new Error('Ese feriado ya no está en el catálogo.');
    return f;
  }

  private registrar(accion: AccionEvento, f: Feriado, detalle: string, cambios?: Cambio[]): void {
    const url = accion === 'descartar' ? {} : { url: `/feriados/${f.id}` };
    this.bitacoraService.registrar({ accion, objeto: f.nombre, ...url, detalle, ...(cambios ? { cambios } : {}) });
  }
}
