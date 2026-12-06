import { inject, Injectable } from '@angular/core';
import { Actor } from '@core/auditoria/actor.model';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { IP_LOCAL } from '@core/config/sistema.config';
import { SeguridadStore } from '@core/estado/seguridad.store';
import { Recurso } from '@features/permisos/models/permiso.model';
import { ESTRUCTURAS_SEMILLA } from '../data/estructuras.semilla';
import { ModuloApp } from '../models/estructura.model';
import { ModuloPermitido } from '../models/que-permite.model';
import { rutasDe } from '../utils/estructura.util';
import { ConsultaAplicativosService } from './consulta-aplicativos.service';
import { PerfilesService } from './perfiles.service';

@Injectable({ providedIn: 'root' })
export class EstructurasService {
  private readonly seguridadStore = inject(SeguridadStore);
  private readonly perfilesService = inject(PerfilesService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly bitacoraService = inject(BitacoraService);

  estructura(app: string): ModuloApp[] {
    return this.seguridadStore.valor().estructuras?.[app] ?? ESTRUCTURAS_SEMILLA[app] ?? [];
  }

  recurso(app: string, ruta: string): Recurso {
    const [m, o, a] = ruta.split('/');
    const modulo = this.estructura(app).find((x) => x.codigo === m);
    const opcion = modulo?.opciones.find((x) => x.codigo === o);
    const accion = opcion?.acciones.find((x) => x.codigo === a);
    const activo = !!(modulo && opcion && accion) && modulo.estado === 'activo' && opcion.estado === 'activo' && accion.estado === 'activo';
    return { modulo, opcion, accion, activo, texto: accion ? `${modulo!.nombre} › ${opcion!.nombre} › ${accion.nombre}` : ruta };
  }

  modulosDe(perfil: string): ModuloPermitido[] {
    const p = this.perfilesService.perfil(perfil);
    if (!p) return [];
    const modulos: ModuloPermitido[] = [];
    for (const ruta of p.permisos ?? []) {
      const { activo, modulo, opcion, accion } = this.recurso(p.app, ruta);
      if (!activo || !modulo || !opcion || !accion) continue;
      let m = modulos.find((x) => x.nombre === modulo.nombre);
      if (!m) modulos.push((m = { nombre: modulo.nombre, opciones: [] }));
      let o = m.opciones.find((x) => x.nombre === opcion.nombre);
      if (!o) m.opciones.push((o = { nombre: opcion.nombre, acciones: [] }));
      o.acciones.push(accion.nombre);
    }
    return modulos;
  }

  guardarEstructura(app: string, mods: ModuloApp[], cambios: string[], actor: Actor): void {
    this.consultaAplicativosService.exigirActivo(app);
    const validas = new Set(rutasDe(mods));
    const afectados: string[] = [];
    const perfiles = this.perfilesService.catalogo().filter((p) => p.app === app);
    this.seguridadStore.mutar((e) => {
      e.estructuras = { ...(e.estructuras ?? {}), [app]: mods };
      for (const p of perfiles) {
        const quedan = (p.permisos ?? []).filter((r) => validas.has(r));
        if (quedan.length === (p.permisos ?? []).length) continue;
        afectados.push(p.nombre);
        e.perfilesEditados = { ...(e.perfilesEditados ?? {}), [p.id]: { ...(e.perfilesEditados?.[p.id] ?? {}), permisos: quedan } };
      }
    });
    const nombre = this.consultaAplicativosService.cliente(app)?.nombre ?? app;
    this.bitacoraService.registrar({
      tipo: 'estructura',
      actor: actor.nombre,
      actorSub: actor.sub,
      aplicativo: app,
      ip: IP_LOCAL,
      detalle: `Actualizó la estructura de ${nombre}: ${cambios.join('; ')}.${afectados.length ? ` Se quitaron los permisos eliminados de: ${afectados.join(', ')}.` : ''}`,
      resultado: 'ok',
    });
  }
}
