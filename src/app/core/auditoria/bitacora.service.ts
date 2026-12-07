import { computed, inject, Injectable } from '@angular/core';
import { Almacen } from '../almacenamiento/almacen';
import { uuid } from '../cripto/aleatorio.util';
import { RelojService } from '../tiempo/reloj.service';
import { ACTOR_ACTUAL } from './actor-actual.token';
import { Evento } from './evento.model';

const MAXIMO = 3000;

// Solo se agrega: ninguna pantalla cambia ni borra lo ya registrado.
@Injectable({ providedIn: 'root' })
export class BitacoraService {
  private readonly actorActual = inject(ACTOR_ACTUAL);
  private readonly relojService = inject(RelojService);
  private readonly almacen = new Almacen<Evento[]>('bitacora', () => []);

  readonly eventos = computed(() => [...this.almacen.valor()].sort((a, b) => b.t - a.t));

  registrar(e: Omit<Evento, 'id' | 't' | 'actor' | 'sub'>): void {
    const actor = this.actorActual();
    if (!actor) return;
    const evento: Evento = { ...e, id: uuid(), t: this.relojService.ahora(), actor: actor.nombre, sub: actor.sub };
    this.almacen.fijar([...this.almacen.valor(), evento].slice(-MAXIMO));
  }

  cargar(eventos: Evento[]): void {
    this.almacen.fijar(eventos);
  }
}
