import { inject, Injectable } from '@angular/core';
import { Actor } from '@core/auditoria/actor.model';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { IP_LOCAL } from '@core/config/sistema.config';
import { SeguridadStore } from '@core/estado/seguridad.store';
import { ConsultaAccesosService } from '@features/accesos/services/consulta-accesos.service';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { ResponsablesService } from '@features/responsables/services/responsables.service';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { Identidad } from '@features/usuarios/models/identidad.model';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { PERMISOS_ADMIN, PERMISOS_OFICIAL } from '../data/permisos.data';
import { OpcionPerfil } from '../models/opcion-perfil.model';
import { ContextoConsola, Permiso } from '../models/permiso.model';
import { ambitoDe, ambitoTexto } from '@features/responsables/utils/ambito.util';

@Injectable({ providedIn: 'root' })
export class PermisosService {
  private readonly responsablesService = inject(ResponsablesService);
  private readonly consultaAccesosService = inject(ConsultaAccesosService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly seguridadStore = inject(SeguridadStore);
  private readonly sesionesService = inject(SesionesService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly bitacoraService = inject(BitacoraService);

  contexto(sub: string | undefined): ContextoConsola {
    const vacio: ContextoConsola = { rol: null, rolNombre: 'Sin acceso a la consola', permisos: new Set() };
    if (!sub) return vacio;
    const ops = this.opciones(sub, 'consola');
    if (!ops.length) return vacio;
    const op = ops.find((o) => o.clave === this.eleccion(sub, 'consola')) ?? ops[0];
    if (op.perfil === 'p-seg-oficial') return { rol: 'oficial', rolNombre: 'Oficial de seguridad', permisos: new Set(PERMISOS_OFICIAL) };
    if (op.perfil === 'p-seg-admin') return { rol: 'admin', rolNombre: 'Administrador de accesos', permisos: new Set(PERMISOS_ADMIN) };
    const d = this.responsablesService.delegacionDe(sub);
    if (op.delegacion && d) {
      const p = new Set<Permiso>(['consola', 'identidades.ver', 'bitacora', 'reportes']);
      if (d.permisos.crear) {
        p.add('identidades.crear');
        p.add('identidades.importar');
        p.add('identidades.editar');
      }
      if (d.permisos.suspender) p.add('identidades.suspender');
      if (d.permisos.baja) p.add('identidades.baja');
      if (d.permisos.cerrarSesiones) p.add('identidades.sesiones');
      if (d.permisos.asignarAccesos) {
        p.add('accesos.asignar');
        p.add('solicitudes');
        p.add('revisiones.revisar');
      }
      return {
        rol: 'organizador',
        rolNombre: `Responsable de accesos · ${ambitoTexto(d)}`,
        unidad: d.unidad,
        unidades: ambitoDe(d),
        delegacion: d,
        permisos: p,
      };
    }
    return vacio;
  }

  opciones(sub: string, app: string): OpcionPerfil[] {
    const ops: OpcionPerfil[] = this.consultaAccesosService.asignacionesDe(sub).flatMap((a) => {
      const p = this.perfilesService.perfil(a.perfil);
      return p && p.app === app
        ? [
            {
              clave: a.id,
              app,
              perfil: p.id,
              nombre: p.nombre,
              ambito: a.ambito,
              descripcion: p.descripcion,
              privilegiado: !!p.privilegiado,
              permisos: p.permisos?.length ?? 0,
            },
          ]
        : [];
    });
    if (app === 'consola') {
      const d = this.responsablesService.delegacionDe(sub);
      if (d)
        ops.push({
          clave: `del:${d.id}`,
          app,
          perfil: 'organizador',
          nombre: 'Responsable de accesos',
          ambito: ambitoTexto(d),
          descripcion: 'Registra a la gente de su unidad y le da los accesos permitidos.',
          privilegiado: false,
          permisos: 0,
          delegacion: true,
        });
      const orden = (o: OpcionPerfil) => (o.perfil === 'p-seg-oficial' ? 0 : o.perfil === 'p-seg-admin' ? 1 : 2);
      ops.sort((x, y) => orden(x) - orden(y));
    }
    return ops;
  }

  eleccion(sub: string, app: string, sid?: string): string | undefined {
    const e = this.seguridadStore.valor().elecciones?.[`${sub}|${app}`];
    if (!e || (sid && e.sid !== sid)) return undefined;
    return this.sesionesService.sesionVigente(e.sid) ? e.clave : undefined;
  }

  opcionActiva(sub: string, app: string, sid?: string): OpcionPerfil | undefined {
    const ops = this.opciones(sub, app);
    const c = this.eleccion(sub, app, sid);
    return ops.find((o) => o.clave === c) ?? (ops.length === 1 ? ops[0] : undefined);
  }

  debeElegir(sub: string, app: string): boolean {
    const ops = this.opciones(sub, app);
    const c = this.eleccion(sub, app);
    return ops.length > 1 && !ops.some((o) => o.clave === c);
  }

  elegir(sub: string, app: string, clave: string, sid: string, actor: Actor): OpcionPerfil | undefined {
    const op = this.opciones(sub, app).find((o) => o.clave === clave);
    if (!op) return undefined;
    const antes = this.opcionActiva(sub, app);
    this.seguridadStore.mutar((e) => (e.elecciones = { ...(e.elecciones ?? {}), [`${sub}|${app}`]: { sid, clave } }));
    const id = this.consultaUsuariosService.identidad(sub);
    const donde = app === 'consola' ? 'la consola' : `${this.consultaAplicativosService.cliente(app)?.nombre ?? app}`;
    const txt = (o: OpcionPerfil) => `${o.nombre} · ${o.ambito}`;
    this.bitacoraService.registrar({
      tipo: 'cambio_perfil',
      actor: actor.nombre,
      actorSub: actor.sub,
      sujeto: id?.nombre,
      sujetoSub: sub,
      unidad: id?.unidad,
      aplicativo: app === 'consola' ? undefined : app,
      ip: IP_LOCAL,
      detalle:
        antes && antes.clave !== op.clave
          ? `Cambió de perfil en ${donde}: de ${txt(antes)} a ${txt(op)}.`
          : `Eligió trabajar en ${donde} como ${txt(op)}.`,
      antes: antes && antes.clave !== op.clave ? txt(antes) : '—',
      despues: txt(op),
      resultado: 'ok',
    });
    return op;
  }

  alcanza(actorSub: string, objetivo: Identidad): boolean {
    const c = this.contexto(actorSub);
    if (c.rol === 'oficial' || c.rol === 'admin') return true;
    if (c.rol !== 'organizador' || !c.delegacion) return false;
    return (
      ambitoDe(c.delegacion).includes(objetivo.unidad) &&
      c.delegacion.tipos.includes(objetivo.tipo) &&
      !this.consultaAccesosService.esPrivilegiada(objetivo.sub) &&
      !this.responsablesService.delegacionDe(objetivo.sub) &&
      objetivo.sub !== actorSub
    );
  }

  puede(actorSub: string, permiso: Permiso, objetivo?: Identidad): boolean {
    const c = this.contexto(actorSub);
    if (!c.permisos.has(permiso)) return false;
    if (objetivo && !this.alcanza(actorSub, objetivo)) return false;
    if (objetivo && objetivo.sub === actorSub && permiso !== 'identidades.ver') return false;
    // Con estos permisos alguien podría quedarse con una cuenta privilegiada: solo el oficial.
    if (
      objetivo &&
      (permiso === 'identidades.editar' || permiso === 'identidades.clave' || permiso === 'identidades.reactivar') &&
      this.consultaAccesosService.esPrivilegiada(objetivo.sub) &&
      c.rol !== 'oficial'
    )
      return false;
    return true;
  }

  visiblesPara(actorSub: string): Identidad[] {
    const c = this.contexto(actorSub);
    if (c.rol === 'organizador') return this.consultaUsuariosService.identidades().filter((i) => c.unidades!.includes(i.unidad));
    if (c.rol) return this.consultaUsuariosService.identidades();
    return [];
  }

  aprobadores(): string[] {
    return [
      ...new Set(
        this.seguridadStore
          .valor()
          .asignaciones.filter((a) => a.perfil === 'p-seg-oficial' || a.perfil === 'p-seg-admin')
          .map((a) => a.sub),
      ),
    ];
  }

  denegar(actor: Actor, que: string, sujeto?: Identidad): void {
    this.bitacoraService.registrar({
      tipo: 'acceso_denegado',
      actor: actor.nombre,
      actorSub: actor.sub,
      sujeto: sujeto?.nombre,
      sujetoSub: sujeto?.sub,
      unidad: sujeto?.unidad,
      ip: IP_LOCAL,
      detalle: `Acción negada por falta de permiso o de alcance: ${que}.`,
      resultado: 'denegado',
    });
  }
}
