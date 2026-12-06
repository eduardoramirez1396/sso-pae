import { computed, inject, Signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { RelojService } from '@core/tiempo/reloj.service';
import { TEMPORADAS } from '../data/fiestas.data';
import { Fiesta } from '../models/fiesta.model';

export function fiestaActual(): Signal<Fiesta | null> {
  const pedida = inject(ActivatedRoute).snapshot.queryParamMap.get('fiesta');
  const relojService = inject(RelojService);
  const elegida = TEMPORADAS.find((t) => t.fiesta === pedida)?.fiesta;
  return computed(() => (pedida === 'ninguna' ? null : (elegida ?? fiestaDe(relojService.ahoraSig()))));
}

function fiestaDe(ms: number): Fiesta | null {
  const d = new Date(ms);
  const dia = `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return TEMPORADAS.find((t) => t.desde <= dia && dia <= t.hasta)?.fiesta ?? null;
}
