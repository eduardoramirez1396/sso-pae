import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { timer } from 'rxjs';
import { MS_ENTRE_VISITAS, MS_PRIMERA_VISITA, MS_VISITA_PEDIDA, VISITAS } from '../../data/visitas.data';
import { Visita } from '../../models/visita.model';

@Injectable()
export class VisitasStore {
  private readonly destroyRef = inject(DestroyRef);
  private readonly parametros = inject(ActivatedRoute).snapshot.queryParamMap;

  readonly actual = signal<Visita | null>(null);

  empezar(puedeVolar: () => boolean): void {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const pedida = VISITAS.find((v) => v === this.parametros.get('visita'));
    timer(pedida ? MS_VISITA_PEDIDA : MS_PRIMERA_VISITA, MS_ENTRE_VISITAS)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((n) => {
        const toca = pedida ?? VISITAS[n % VISITAS.length];
        this.actual.set(toca === 'colibri' && !puedeVolar() ? 'llama' : toca);
      });
  }

  terminar(): void {
    this.actual.set(null);
  }
}
