import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, inject, input, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ExportadorService } from '@core/exportar/exportador.service';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { ProcesosService } from '@features/procesos/services/procesos.service';
import { conMiles } from '@features/reglas/utils/valor.util';
import { Icono } from '@shared/ui/icono/icono';
import { PegaHoja } from '@shared/ui/pega-hoja/pega-hoja';
import { Suelta } from '@shared/ui/suelta/suelta';
import { ReglaCorrida } from '../../models/corrida.model';
import { CorridaHojaStore, MAXIMO, ReglaHecha } from '../../services/corrida-hoja.store';
import { DetalleRegla } from '../detalle-regla/detalle-regla';
import { DetalleResultado } from '../detalle-resultado/detalle-resultado';

const LISTA = new Intl.ListFormat('es');
const CABEN = 3;

// Un Excel entero por todas las reglas: a la izquierda qué respondió cada una, a la derecha fila por fila.
@Component({
  selector: 'app-corrida-hoja',
  imports: [DetalleRegla, DetalleResultado, Icono, PegaHoja, RouterLink, Suelta],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  templateUrl: './corrida-hoja.html',
})
export class CorridaHoja {
  protected readonly corrida = inject(CorridaHojaStore);
  private readonly procesosService = inject(ProcesosService);
  private readonly exportadorService = inject(ExportadorService);
  private readonly sesionService = inject(SesionService);

  readonly proceso = input.required<string>();

  protected readonly MAXIMO = MAXIMO;
  protected readonly miles = (n: number) => conMiles(String(n));
  protected readonly reconoce = computed(() => LISTA.format(this.corrida.campos().map((d) => d.nombre)));
  protected readonly edita = computed(() => this.sesionService.puede('REG/PRO/MOD'));
  // Si no se eligió nada, primero lo que sale de todo.
  protected readonly resultado = computed(() => {
    const l = this.corrida.resultados();
    return this.corrida.elegida() ? l.find((r) => r.id === this.corrida.elegida()) : this.corrida.salen()[0];
  });
  protected readonly elegida = computed(
    () => this.corrida.reglas().find((r) => r.codigo === this.corrida.elegida()) ?? this.corrida.reglas()[0],
  );

  constructor() {
    effect(() => {
      this.corrida.proceso.set(this.proceso());
      this.corrida.filas();
      this.corrida.reglas();
      this.corrida.columnas();
      this.corrida.fijos();
      untracked(() => void this.corrida.correr());
    });
    inject(DestroyRef).onDestroy(() => this.corrida.detener());
  }

  // Lo más repetido, en una línea.
  protected resumen(h: ReglaHecha): string {
    if (h.total) return `Suman ${h.total}`;
    if (h.resumen.length === 1) return h.resumen[0].texto;
    const l = h.resumen.slice(0, CABEN).map((x) => `${x.texto}: ${this.miles(x.n)}`);
    return l.join(' · ') + (h.resumen.length > CABEN ? '…' : '');
  }

  protected sinRespuesta(h: ReglaHecha): boolean {
    return h.respuestas.every((x) => x.falta);
  }

  // Respondió, pero sin saber esto.
  protected sin(r: ReglaCorrida): string {
    const l = r.pide.filter((d) => !(this.corrida.columnas()[d.id] >= 0) && !this.corrida.fijos()[d.id]).map((d) => d.nombre);
    return l.length ? `Sin saber ${LISTA.format(l)}` : '';
  }

  // Su archivo tal como vino, con lo que respondió cada regla al final.
  protected descargar(): void {
    const l = this.corrida.reglas().flatMap((r) => {
      const h = this.corrida.hechas().get(r.codigo);
      return h && !this.sinRespuesta(h) ? [{ r, h }] : [];
    });
    this.exportadorService.csv(
      `Corrida de ${this.procesosService.proceso(this.proceso())!.nombre}`,
      [...this.corrida.titulos(), ...l.map(({ r }) => `${r.codigo} ${r.contenido.nombre}`)],
      this.corrida.filas().map((f, k) => [
        ...f,
        ...l.map(({ r, h }) => {
          const x = h.respuestas[h.cual[k]];
          return r.contenido.salida.tipo === 'numero' && x.valor ? x.valor : x.texto;
        }),
      ]),
    );
  }
}
