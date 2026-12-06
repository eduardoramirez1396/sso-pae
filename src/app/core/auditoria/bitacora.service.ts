import { computed, inject, Injectable } from '@angular/core';
import { Almacen } from '../almacenamiento/almacen';
import { IP_LOCAL } from '../config/sistema.config';
import { uuid } from '../cripto/aleatorio.util';
import { RelojService } from '../tiempo/reloj.service';
import { Actor } from './actor.model';
import { Evento, EventoNuevo, TipoEvento } from './evento.model';

// Solo se agregan eventos. Los códigos, las contraseñas y los secretos nunca entran aquí.
@Injectable({ providedIn: 'root' })
export class BitacoraService {
  private readonly relojService = inject(RelojService);

  private readonly almacen = new Almacen<Evento[]>('aud', () => []);
  readonly eventos = computed(() => [...this.almacen.valor()].sort((a, b) => b.t - a.t));

  registrar(e: EventoNuevo): Evento {
    const detalle = e.detalle?.replace(/(?<!\.)\.\.(?!\.)/g, '.');
    const evento: Evento = {
      id: uuid(),
      t: e.t ?? this.relojService.ahora(),
      ...e,
      ...(detalle !== undefined ? { detalle } : {}),
    } as Evento;
    this.almacen.mutar((l) => l.push(evento));
    return evento;
  }

  registrarAdmin(tipo: TipoEvento, actor: Actor, detalle: string, extra: Partial<EventoNuevo> = {}): void {
    const como = actor.comoOrganizador ? ` (como responsable de accesos de ${actor.comoOrganizador})` : '';
    this.registrar({ tipo, actor: actor.nombre + como, actorSub: actor.sub, ip: IP_LOCAL, detalle, resultado: 'ok', ...extra });
  }

  cargar(eventos: Omit<Evento, 'id'>[]): void {
    this.almacen.fijar(eventos.map((e) => ({ id: uuid(), ...e })));
  }

  deSujeto(sub: string): Evento[] {
    return this.eventos().filter((e) => e.sujetoSub === sub || e.actorSub === sub);
  }
}
