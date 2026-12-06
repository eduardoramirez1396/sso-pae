import { computed, inject, Injectable } from '@angular/core';
import { Tono } from '@shared/models/tono.model';
import { Almacen } from '../almacenamiento/almacen';
import { uuid } from '../cripto/aleatorio.util';
import { RelojService } from '../tiempo/reloj.service';
import { Notificacion } from './notificacion.model';

@Injectable({ providedIn: 'root' })
export class NotificacionesService {
  private readonly relojService = inject(RelojService);

  private readonly almacen = new Almacen<Notificacion[]>('notificaciones', () => []);
  readonly todas = computed(() => [...this.almacen.valor()].sort((a, b) => b.t - a.t));

  avisar(sub: string, titulo: string, texto: string, tono: Tono = 'info', enlace?: string): void {
    this.almacen.mutar((l) => l.push({ id: uuid(), sub, t: this.relojService.ahora(), titulo, texto, tono, leida: false, enlace }));
  }

  de(sub: string): Notificacion[] {
    return this.todas().filter((n) => n.sub === sub);
  }

  marcarLeidas(sub: string): void {
    this.almacen.mutar((l) => l.filter((n) => n.sub === sub).forEach((n) => (n.leida = true)));
  }
}
