import { inject, Injectable } from '@angular/core';
import { Actor } from '@core/auditoria/actor.model';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { IP_LOCAL } from '@core/config/sistema.config';
import { SeguridadStore } from '@core/estado/seguridad.store';
import { Recurso } from '@features/permisos/models/permiso.model';
import { ESTRUCTURAS_SEMILLA } from '../data/estructuras.semilla';
import { ModuloApp } from '../models/estructura.model';
import { ModuloPermitido } from '../models/que-permite.model';
import { NOMBRE_ACCESO, resolver, rutasDe, textoRuta } from '../utils/estructura.util';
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
    const mods = this.estructura(app);
    const r = resolver(mods, ruta);
    const opcion = r.cadena.at(-1);
    const hoja = !!opcion && (!!r.accion || !opcion.acciones.length);
    const activo =
      r.completa &&
      hoja &&
      r.modulo!.estado === 'activo' &&
      r.cadena.every((o) => o.estado === 'activo') &&
      (!r.accion || r.accion.estado === 'activo');
    return { modulo: r.modulo, opcion, accion: r.accion, activo, texto: r.completa ? textoRuta(mods, ruta) : ruta };
  }

  modulosDe(perfil: string): ModuloPermitido[] {
    const p = this.perfilesService.perfil(perfil);
    if (!p) return [];
    const mods = this.estructura(p.app);
    const modulos: ModuloPermitido[] = [];
    for (const ruta of p.permisos ?? []) {
      const { activo, modulo, accion } = this.recurso(p.app, ruta);
      if (!activo || !modulo) continue;
      const r = resolver(mods, ruta);
      const nombreOpcion = r.cadena.map((o) => o.nombre).join(' › ');
      let m = modulos.find((x) => x.nombre === modulo.nombre);
      if (!m) modulos.push((m = { nombre: modulo.nombre, opciones: [] }));
      let o = m.opciones.find((x) => x.nombre === nombreOpcion);
      if (!o) m.opciones.push((o = { nombre: nombreOpcion, acciones: [] }));
      o.acciones.push(accion ? accion.nombre : NOMBRE_ACCESO);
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
