import { computed, inject, Injectable } from '@angular/core';
import { Actor } from '@core/auditoria/actor.model';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { IP_LOCAL } from '@core/config/sistema.config';
import { SeguridadStore } from '@core/estado/seguridad.store';
import { RelojService } from '@core/tiempo/reloj.service';
import { ConsultaAccesosService } from '@features/accesos/services/consulta-accesos.service';
import { PerfilCatalogo } from '@features/aplicativos/models/perfil-catalogo.model';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { TiposUnidadService } from '@features/unidades/services/tipos-unidad.service';
import { UnidadesService } from '@features/unidades/services/unidades.service';
import { TipoUsuarioId } from '@features/usuarios/models/tipo-usuario.model';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { NOMBRE_PERMISO_DELEGADO } from '../data/permisos-delegados.data';
import { Delegacion, PermisosDelegados } from '../models/delegacion.model';
import { ambitoTexto } from '../utils/ambito.util';

@Injectable({ providedIn: 'root' })
export class ResponsablesService {
  private readonly seguridadStore = inject(SeguridadStore);
  private readonly relojService = inject(RelojService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly unidadesService = inject(UnidadesService);
  private readonly tiposUnidadService = inject(TiposUnidadService);
  private readonly consultaAccesosService = inject(ConsultaAccesosService);
  private readonly bitacoraService = inject(BitacoraService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  readonly delegaciones = computed(() => this.seguridadStore.valor().delegaciones);

  delegacion(id: string): Delegacion | undefined {
    return this.seguridadStore.valor().delegaciones.find((d) => d.id === id);
  }

  delegacionDe(sub: string): Delegacion | undefined {
    return this.seguridadStore
      .valor()
      .delegaciones.find((d) => d.sub === sub && d.estado === 'vigente' && d.hasta > this.relojService.ahora());
  }

  delegable(d: Delegacion | undefined, perfilId: string): boolean {
    const p = this.perfilesService.perfil(perfilId);
    if (!d || !p || p.privilegiado || !d.apps.includes(p.app)) return false;
    const delApp = (d.perfiles ?? []).filter((x) => this.perfilesService.perfil(x)?.app === p.app);
    return !delApp.length || delApp.includes(p.id);
  }

  perfilesDelegables(d: Delegacion | undefined): PerfilCatalogo[] {
    return d ? this.perfilesService.catalogo().filter((p) => this.delegable(d, p.id)) : [];
  }

  motivoNoOrganizador(sub: string, unidad: string): string | null {
    const i = this.consultaUsuariosService.identidad(sub);
    const u = this.unidadesService.unidad(unidad);
    if (!i) return 'La persona no existe.';
    if (!u || u.estado !== 'activa') return 'La unidad no existe o está inactiva.';
    if (this.tiposUnidadService.esExterna(u)) return `Los usuarios de ${u.nombre} son de fuera del PAE: no lleva responsable de accesos.`;
    if (i.tipo !== 'personal_pae') return 'Solo el personal del PAE puede ser responsable de accesos.';
    if (i.estado !== 'activa') return `${i.nombre} no tiene la cuenta activa.`;
    if (i.unidad !== u.nombre) return `${i.nombre} no trabaja en ${u.nombre}: solo puede organizar su propia unidad.`;
    if (this.consultaAccesosService.esPrivilegiada(sub))
      return `${i.nombre} tiene permisos altos de seguridad: no puede ser responsable de accesos.`;
    const d = this.delegacionDe(sub);
    if (d && d.unidad !== u.nombre) return `${i.nombre} ya organiza ${d.unidad}.`;
    return null;
  }

  /** Por qué no se puede atender alguna de estas unidades (inactiva o de fuera del PAE). */
  motivoAmbito(unidades: string[]): string | null {
    if (!unidades.length) return 'Elige al menos una unidad del ámbito.';
    for (const n of unidades) {
      const u = this.unidadesService.unidad(n);
      if (!u || u.estado !== 'activa') return `La unidad ${n} no existe o está inactiva.`;
      if (this.tiposUnidadService.esExterna(u)) return `${u.nombre} es de fuera del PAE: no lleva responsable de accesos.`;
    }
    return null;
  }

  delegar(
    d: {
      sub: string;
      unidad: string;
      unidades?: string[];
      tipos: TipoUsuarioId[];
      permisos: PermisosDelegados;
      apps: string[];
      perfiles?: string[];
      hasta: number;
    },
    actor: Actor,
  ): Delegacion {
    const motivo = this.motivoNoOrganizador(d.sub, d.unidad);
    if (motivo) throw new Error(motivo);
    const fuera = this.motivoAmbito(d.unidades ?? [d.unidad]);
    if (fuera) throw new Error(fuera);
    if (!d.tipos.length) throw new Error('Elige al menos un tipo de usuario.');
    if (!(d.hasta > this.relojService.ahora())) throw new Error('La fecha de fin debe ser futura.');
    const id = this.consultaUsuariosService.identidad(d.sub)!;
    const existente = this.delegacionDe(d.sub);
    const n = this.seguridadStore.valor().delegaciones.length + 1;
    const nueva: Delegacion = {
      ...d,
      id: existente?.id ?? `DL-${String(n).padStart(2, '0')}`,
      otorgadoPor: actor.nombre,
      creado: existente?.creado ?? this.relojService.ahora(),
      estado: 'vigente',
    };
    this.seguridadStore.mutar((e) => {
      const i = e.delegaciones.findIndex((x) => x.id === nueva.id);
      if (i >= 0) e.delegaciones[i] = nueva;
      else e.delegaciones.push(nueva);
    });
    const permisos = (Object.keys(d.permisos) as (keyof PermisosDelegados)[])
      .filter((k) => d.permisos[k])
      .map((k) => NOMBRE_PERMISO_DELEGADO[k].toLowerCase());
    this.bitacoraService.registrar({
      tipo: 'delegacion',
      actor: actor.nombre,
      actorSub: actor.sub,
      sujeto: id.nombre,
      sujetoSub: id.sub,
      unidad: d.unidad,
      ip: IP_LOCAL,
      detalle: `${existente ? 'Actualizó los límites de' : 'Nombró a'} ${id.nombre} como responsable de accesos de ${ambitoTexto(d)} hasta el ${new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium' }).format(d.hasta)}. Puede: ${permisos.join(', ') || 'solo ver'}. Tipos: ${this.tiposUsuarioService.nombres(d.tipos)}.${d.perfiles?.length ? ` Perfiles que puede dar: ${d.perfiles.map((x) => this.perfilesService.perfil(x)?.nombre ?? x).join(', ')}.` : ''}`,
      antes: existente ? `${ambitoTexto(existente)} · ${this.tiposUsuarioService.nombres(existente.tipos)}` : '—',
      despues: `${ambitoTexto(d)} · ${this.tiposUsuarioService.nombres(d.tipos)}`,
      resultado: 'ok',
    });
    return nueva;
  }

  revocarDelegacion(delegacionId: string, motivo: string, actor: Actor): void {
    const d = this.delegacion(delegacionId)!;
    const id = this.consultaUsuariosService.identidad(d.sub);
    this.seguridadStore.mutar((e) => (e.delegaciones.find((x) => x.id === delegacionId)!.estado = 'revocada'));
    this.bitacoraService.registrar({
      tipo: 'delegacion',
      actor: actor.nombre,
      actorSub: actor.sub,
      sujeto: id?.nombre,
      sujetoSub: d.sub,
      unidad: d.unidad,
      ip: IP_LOCAL,
      detalle: `${id?.nombre ?? 'La persona'} dejó de ser responsable de accesos de ${ambitoTexto(d)}. Motivo: ${motivo}.`,
      antes: 'vigente',
      despues: 'revocada',
      resultado: 'ok',
    });
  }
}
