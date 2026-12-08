import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Archivo } from '@core/archivos/archivo.model';
import { ArchivosService } from '@core/archivos/archivos.service';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { DIA, fecha, hora, isoLocal } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { Avatar } from '@shared/ui/avatar/avatar';
import { ACCIONES } from '../../data/acciones.data';

const PAGINA = 12;

// La etiqueta ya dice qué hizo: no se repite en el texto.
const sinVerbo = (t: string, verbo: string) => (t.startsWith(`${verbo} `) ? t.slice(verbo.length + 1) : t);

// Todo lo que se hizo, con su hora: si algo cambia tres veces el mismo día, se ven las tres.
@Component({
  selector: 'app-historial-cambios',
  imports: [Avatar, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'tarjeta block overflow-hidden' },
  templateUrl: './historial-cambios.html',
})
export class HistorialCambios {
  private readonly bitacoraService = inject(BitacoraService);
  private readonly relojService = inject(RelojService);
  private readonly archivosService = inject(ArchivosService);

  readonly urls = input.required<string[]>();
  readonly titulo = input('Línea de tiempo');
  // Cuando junta varias cosas, dice de cuál es cada cambio.
  readonly conNombre = input(false);

  private readonly todos = computed(() => {
    const l = new Set(this.urls());
    return this.bitacoraService.eventos().filter((e) => l.has(e.url ?? ''));
  });
  private readonly cuantos = linkedSignal({ source: () => this.urls().join(), computation: () => PAGINA });
  protected readonly faltan = computed(() => Math.max(0, this.todos().length - this.cuantos()));
  protected readonly dias = computed(() => {
    const ahora = this.relojService.ahoraSig();
    const hoy = isoLocal(ahora);
    const ayer = isoLocal(ahora - DIA);
    const mapa = new Map<string, { t: string; eventos: object[] }>();
    const l = this.todos()
      .slice(0, this.cuantos())
      .map((e) => ({
        ...e,
        hora: hora(e.t),
        hizo: ACCIONES[e.accion],
        detalle: sinVerbo(e.detalle, ACCIONES[e.accion].t),
        cambios: e.cambios ?? [],
      }));
    for (const e of l) {
      const dia = isoLocal(e.t);
      const t = dia === hoy ? 'Hoy' : dia === ayer ? 'Ayer' : fecha(e.t);
      if (!mapa.has(dia)) mapa.set(dia, { t, eventos: [] });
      mapa.get(dia)!.eventos.push(e);
    }
    return [...mapa.entries()].map(([dia, x]) => ({ dia, t: x.t, eventos: x.eventos as typeof l }));
  });

  protected abrir(a: Archivo): void {
    void this.archivosService.abrir(a);
  }

  protected mas(): void {
    this.cuantos.update((n) => n + PAGINA * 2);
  }
}
