import { computed, inject, Signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { RelojService } from '@core/tiempo/reloj.service';
import { MOMENTOS } from '../data/cielo.data';
import { Momento } from '../models/momento.model';

export function esOscuro(m: Momento): boolean {
  return m === 'noche' || m === 'madrugada';
}

export function momentoActual(): Signal<Momento> {
  const pedido = inject(ActivatedRoute).snapshot.queryParamMap.get('cielo');
  const elegido = MOMENTOS.find((m) => m === pedido);
  const relojService = inject(RelojService);
  return computed(() => elegido ?? momentoDe(relojService.ahoraSig()));
}

function momentoDe(ms: number): Momento {
  const h = new Date(ms).getHours();
  if (h < 5) return 'madrugada';
  if (h < 7) return 'amanecer';
  if (h < 17) return 'dia';
  return h < 19 ? 'atardecer' : 'noche';
}
