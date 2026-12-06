import { inject, Injectable } from '@angular/core';
import { Actor } from '@core/auditoria/actor.model';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { IP_LOCAL, RUTA_SISTEMAS } from '@core/config/sistema.config';
import { DIA } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { Asignacion } from '@features/accesos/models/asignacion.model';
import { AccesosService } from '@features/accesos/services/accesos.service';
import { ConsultaAccesosService } from '@features/accesos/services/consulta-accesos.service';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { AvisosService } from '@features/avisos/services/avisos.service';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';

@Injectable({ providedIn: 'root' })
export class ReemplazosService {
  private readonly consultaAccesosService = inject(ConsultaAccesosService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly relojService = inject(RelojService);
  private readonly permisosService = inject(PermisosService);
  private readonly accesosService = inject(AccesosService);
  private readonly bitacoraService = inject(BitacoraService);
  private readonly avisosService = inject(AvisosService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  readonly maxDiasReemplazo = 90;

  reemplazos(): (Asignacion & { vigencia: 'vigente' | 'por_vencer' | 'vencido' })[] {
    return this.consultaAccesosService.accesosConEstado().filter((a) => a.reemplazo);
  }

  prestables(sub: string): Asignacion[] {
    return this.consultaAccesosService
      .asignacionesDe(sub)
      .filter(
        (a) =>
          !a.reemplazo && !this.perfilesService.perfil(a.perfil)?.privilegiado && this.perfilesService.perfil(a.perfil)?.app !== 'consola',
      );
  }

  revisarPrestamo(titular: string, suplente: string, aids: string[]): { aid: string; estado: 'dar' | 'ya' | 'no'; motivo?: string }[] {
    const i = this.consultaUsuariosService.identidad(suplente);
    return aids.map((aid) => {
      const a = this.consultaAccesosService.asignacion(aid);
      const p = a ? this.perfilesService.perfil(a.perfil) : undefined;
      if (!a || !p || a.sub !== titular) return { aid, estado: 'no' as const, motivo: 'No es un acceso del titular' };
      if (this.consultaAplicativosService.deBaja(p.app)) return { aid, estado: 'no' as const, motivo: 'Aplicativo de baja' };
      if (!i) return { aid, estado: 'no' as const, motivo: 'Elige quién lo reemplaza' };
      if (!p.tipos.includes(i.tipo))
        return { aid, estado: 'no' as const, motivo: `El perfil no es para ${this.tiposUsuarioService.nombre(i.tipo).toLowerCase()}` };
      if (this.consultaAccesosService.asignacionesDe(suplente).some((x) => x.perfil === a.perfil && x.ambito === a.ambito))
        return { aid, estado: 'ya' as const, motivo: 'Ya lo tiene' };
      return { aid, estado: 'dar' as const };
    });
  }

  problemaReemplazo(d: { titular: string; suplente: string; aids: string[]; hasta: number | null; motivo?: string }): string | null {
    const ahora = this.relojService.ahora();
    if (!d.titular) return 'Elige a quién se reemplaza.';
    const t = this.consultaUsuariosService.identidad(d.titular);
    if (!t || t.estado === 'baja') return 'El titular ya no está en el sistema.';
    if (!d.aids.length) return 'Elige al menos un acceso para prestar.';
    if (!d.suplente) return 'Elige quién lo reemplaza.';
    if (d.suplente === d.titular) return 'El reemplazo debe ser otra persona.';
    const s = this.consultaUsuariosService.identidad(d.suplente);
    if (!s || s.estado !== 'activa') return 'Quien reemplaza debe tener la cuenta activa.';
    if (!d.hasta || d.hasta <= ahora) return 'Elige hasta cuándo (una fecha futura).';
    if (d.hasta > ahora + (this.maxDiasReemplazo + 1) * DIA) return `Un reemplazo dura como máximo ${this.maxDiasReemplazo} días.`;
    const corto = d.aids.map((x) => this.consultaAccesosService.asignacion(x)).find((a) => a?.hasta && a.hasta < d.hasta!);
    if (corto?.hasta)
      return `No puede durar más que el acceso del titular, que vence el ${new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium' }).format(corto.hasta)}.`;
    if (!this.revisarPrestamo(d.titular, d.suplente, d.aids).some((x) => x.estado === 'dar'))
      return 'Ninguno de los accesos elegidos se puede prestar a esta persona.';
    if (d.motivo !== undefined && d.motivo.trim().length < 10) return 'Explica el motivo (al menos 10 caracteres).';
    return null;
  }

  crearReemplazo(d: { titular: string; suplente: string; aids: string[]; hasta: number; motivo: string }, actor: Actor): number {
    if (!this.permisosService.contexto(actor.sub).permisos.has('reemplazos')) throw new Error('No tienes permiso para delegar accesos.');
    if (actor.sub === d.suplente) throw new Error('No puedes delegarte accesos a ti: lo hace otro administrador.');
    const problema = this.problemaReemplazo(d);
    if (problema) throw new Error(problema);
    const t = this.consultaUsuariosService.identidad(d.titular)!;
    const s = this.consultaUsuariosService.identidad(d.suplente)!;
    const dar = this.revisarPrestamo(d.titular, d.suplente, d.aids).filter((x) => x.estado === 'dar');
    for (const x of dar) {
      const a = this.consultaAccesosService.asignacion(x.aid)!;
      this.accesosService.asignar(d.suplente, a.perfil, a.ambito, actor, {
        hasta: d.hasta,
        origen: 'reemplazo',
        reemplazo: { aid: a.id, titular: d.titular, motivo: d.motivo.trim() },
      });
    }
    const f = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium' }).format(d.hasta);
    const lista = dar.map((x) => this.perfilesService.perfil(this.consultaAccesosService.asignacion(x.aid)!.perfil)?.nombre).join(', ');
    this.bitacoraService.registrar({
      tipo: 'reemplazo',
      actor: actor.nombre,
      actorSub: actor.sub,
      sujeto: s.nombre,
      sujetoSub: s.sub,
      unidad: s.unidad,
      ip: IP_LOCAL,
      detalle: `${s.nombre} reemplaza a ${t.nombre} hasta el ${f}. Recibe prestado: ${lista}. Motivo: ${d.motivo.trim()}`,
      antes: '—',
      despues: `hasta ${f}`,
      resultado: 'ok',
    });
    this.avisosService.avisarEvento(
      'reemplazo',
      [d.suplente],
      `Reemplazas a ${t.nombre} hasta el ${f}`,
      `Tienes prestado: ${lista}. Vence solo en esa fecha.`,
      'info',
      RUTA_SISTEMAS,
    );
    this.avisosService.avisarEvento(
      'reemplazo',
      [d.titular],
      `${s.nombre} te reemplaza hasta el ${f}`,
      `Le prestamos: ${lista}. Tú conservas tus accesos.`,
      'info',
      RUTA_SISTEMAS,
    );
    return dar.length;
  }
}
