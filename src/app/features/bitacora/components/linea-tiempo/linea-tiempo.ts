import { ChangeDetectionStrategy, Component, inject, input, linkedSignal } from '@angular/core';
import { Evento } from '@core/auditoria/evento.model';
import { ETIQUETA_EVENTO, TONO_EVENTO } from '@core/auditoria/eventos.data';
import { fechaHora, hace } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { Icono } from '@shared/ui/icono/icono';

@Component({
  selector: 'app-linea-tiempo',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './linea-tiempo.html',
})
export class LineaTiempo {
  private readonly relojService = inject(RelojService);

  readonly eventos = input.required<Evento[]>();
  readonly max = input(5);

  protected readonly visibles = linkedSignal(() => this.max());
  protected readonly Math = Math;
  protected readonly fh = fechaHora;

  protected mas(): void {
    this.visibles.update((v) => Math.min(this.eventos().length, v + 10));
  }

  protected texto(e: Evento): string {
    const t = this.tono(e);
    return t === 'ok'
      ? 'text-emerald-700'
      : t === 'peligro'
        ? 'text-red-700'
        : t === 'aviso'
          ? 'text-amber-700'
          : t === 'marca'
            ? 'text-marca-700'
            : t === 'info'
              ? 'text-sky-700'
              : 'text-tinta-2';
  }

  protected etiqueta(e: Evento): string {
    return ETIQUETA_EVENTO[e.tipo];
  }

  protected tono(e: Evento): string {
    return e.resultado === 'denegado' ? 'peligro' : TONO_EVENTO[e.tipo];
  }

  protected punto(e: Evento): string {
    const t = this.tono(e);
    return t === 'ok'
      ? 'bg-emerald-500'
      : t === 'peligro'
        ? 'bg-red-500'
        : t === 'aviso'
          ? 'bg-amber-500'
          : t === 'marca'
            ? 'bg-marca-500'
            : t === 'info'
              ? 'bg-sky-500'
              : 'bg-slate-400';
  }

  protected rel(t: number): string {
    return hace(t, this.relojService.ahoraSig());
  }

  protected iso(t: number): string {
    return new Date(t).toISOString();
  }
}
