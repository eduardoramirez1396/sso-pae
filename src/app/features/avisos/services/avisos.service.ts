import { inject, Injectable } from '@angular/core';
import { Actor } from '@core/auditoria/actor.model';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { IP_LOCAL } from '@core/config/sistema.config';
import { SeguridadStore } from '@core/estado/seguridad.store';
import { BuzonService } from '@core/externos/buzon.service';
import { NotificacionesService } from '@core/externos/notificaciones.service';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { Tono } from '@shared/models/tono.model';
import { EVENTOS_AVISO } from '../data/eventos-aviso.data';
import { CanalAviso, EventoAviso } from '../models/aviso.model';

@Injectable({ providedIn: 'root' })
export class AvisosService {
  private readonly seguridadStore = inject(SeguridadStore);
  private readonly permisosService = inject(PermisosService);
  private readonly bitacoraService = inject(BitacoraService);
  private readonly notificacionesService = inject(NotificacionesService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly buzonService = inject(BuzonService);

  canal(ev: EventoAviso): CanalAviso {
    return this.seguridadStore.valor().avisos?.[ev] ?? EVENTOS_AVISO.find((e) => e.id === ev)!.fabrica;
  }

  guardarAvisos(cfg: Record<EventoAviso, CanalAviso>, actor: Actor): number {
    if (!this.permisosService.contexto(actor.sub).permisos.has('notificaciones'))
      throw new Error('No tienes permiso para cambiar las notificaciones.');
    const si = (b: boolean) => (b ? 'sí' : 'no');
    const cambios = EVENTOS_AVISO.filter(
      (e) => this.canal(e.id).sistema !== cfg[e.id].sistema || this.canal(e.id).correo !== cfg[e.id].correo,
    );
    if (!cambios.length) return 0;
    this.seguridadStore.mutar((e) => (e.avisos = Object.fromEntries(EVENTOS_AVISO.map((x) => [x.id, { ...cfg[x.id] }]))));
    this.bitacoraService.registrar({
      tipo: 'notificaciones',
      actor: actor.nombre,
      actorSub: actor.sub,
      ip: IP_LOCAL,
      detalle: `Cambió las notificaciones. ${cambios.map((e) => `${e.nombre}: en el sistema ${si(cfg[e.id].sistema)}, por correo ${si(cfg[e.id].correo)}`).join('. ')}.`,
      resultado: 'ok',
    });
    return cambios.length;
  }

  avisarEvento(ev: EventoAviso, subs: string[], titulo: string, texto: string, tono: Tono = 'info', enlace?: string): void {
    const c = this.canal(ev);
    for (const sub of subs) {
      if (c.sistema) this.notificacionesService.avisar(sub, titulo, texto, tono, enlace);
      const i = this.consultaUsuariosService.identidad(sub);
      if (c.correo && i)
        this.buzonService.enviar({
          para: i.correo,
          asunto: titulo,
          cuerpo: `Hola, ${i.nombre}.\n\n${texto}\n\nIngresa al SGI-PAE para verlo.`,
        });
    }
  }
}
