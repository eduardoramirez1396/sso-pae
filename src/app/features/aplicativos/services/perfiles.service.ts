import { computed, inject, Injectable } from '@angular/core';
import { Actor } from '@core/auditoria/actor.model';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { IP_LOCAL } from '@core/config/sistema.config';
import { SeguridadStore } from '@core/estado/seguridad.store';
import { TipoUsuarioId } from '@features/usuarios/models/tipo-usuario.model';
import { PERFILES } from '../data/perfiles.semilla';
import { PerfilCatalogo } from '../models/perfil-catalogo.model';
import { ConsultaAplicativosService } from './consulta-aplicativos.service';

@Injectable({ providedIn: 'root' })
export class PerfilesService {
  private readonly seguridadStore = inject(SeguridadStore);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly bitacoraService = inject(BitacoraService);

  readonly catalogo = computed<PerfilCatalogo[]>(() => {
    const e = this.seguridadStore.valor();
    return [...PERFILES, ...(e.perfilesExtra ?? [])].map((p) => ({ ...p, ...(e.perfilesEditados?.[p.id] ?? {}) }));
  });

  perfil(id: string): PerfilCatalogo | undefined {
    return this.catalogo().find((p) => p.id === id);
  }

  perfilesPara(tipo: TipoUsuarioId): PerfilCatalogo[] {
    return this.catalogo().filter((p) => p.tipos.includes(tipo));
  }

  agregarPerfiles(app: string, nombres: string[], tipos: TipoUsuarioId[]): PerfilCatalogo[] {
    this.consultaAplicativosService.exigirActivo(app);
    const nuevos = nombres.map((n, k) => ({
      id: `p-${app}-${k + 1}-${Math.random().toString(36).slice(2, 5)}`,
      app,
      nombre: n,
      descripcion: `Perfil de ${n.toLowerCase()} en el aplicativo.`,
      tipos: [...tipos],
    }));
    this.seguridadStore.mutar((e) => (e.perfilesExtra = [...(e.perfilesExtra ?? []), ...nuevos]));
    return nuevos;
  }

  guardarPerfil(
    d: {
      id?: string;
      app: string;
      nombre: string;
      descripcion: string;
      tipos: TipoUsuarioId[];
      privilegiado?: boolean;
      permisos: string[];
    },
    actor: Actor,
  ): string {
    this.consultaAplicativosService.exigirActivo(d.app);
    const app = this.consultaAplicativosService.cliente(d.app)?.nombre ?? d.app;
    if (!d.id) {
      const id = `p-${d.app}-${Math.random().toString(36).slice(2, 7)}`;
      this.seguridadStore.mutar(
        (e) =>
          (e.perfilesExtra = [
            ...(e.perfilesExtra ?? []),
            { id, app: d.app, nombre: d.nombre, descripcion: d.descripcion, tipos: [...d.tipos], permisos: [...d.permisos] },
          ]),
      );
      this.bitacoraService.registrar({
        tipo: 'estructura',
        actor: actor.nombre,
        actorSub: actor.sub,
        aplicativo: d.app,
        ip: IP_LOCAL,
        detalle: `Creó el perfil ${d.nombre} en ${app} con ${d.permisos.length} permisos.`,
        antes: '—',
        despues: d.nombre,
        resultado: 'ok',
      });
      return id;
    }
    const antes = this.perfil(d.id)!;
    const previos = new Set(antes.permisos ?? []);
    const mas = d.permisos.filter((r) => !previos.has(r)).length;
    const menos = [...previos].filter((r) => !d.permisos.includes(r)).length;
    this.seguridadStore.mutar(
      (e) =>
        (e.perfilesEditados = {
          ...(e.perfilesEditados ?? {}),
          [d.id!]: {
            ...(e.perfilesEditados?.[d.id!] ?? {}),
            nombre: d.nombre,
            descripcion: d.descripcion,
            tipos: [...d.tipos],
            permisos: [...d.permisos],
          },
        }),
    );
    const personas = new Set(
      this.seguridadStore
        .valor()
        .asignaciones.filter((a) => a.perfil === d.id)
        .map((a) => a.sub),
    ).size;
    this.bitacoraService.registrar({
      tipo: 'estructura',
      actor: actor.nombre,
      actorSub: actor.sub,
      aplicativo: d.app,
      ip: IP_LOCAL,
      detalle: `Editó el perfil ${d.nombre} en ${app}: ${mas} permisos más y ${menos} menos. Aplica de inmediato a ${personas} ${personas === 1 ? 'persona' : 'personas'}.`,
      antes: `${previos.size} permisos`,
      despues: `${d.permisos.length} permisos`,
      resultado: 'ok',
    });
    return d.id;
  }
}
