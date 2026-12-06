import { inject, Injectable } from '@angular/core';
import { Actor } from '@core/auditoria/actor.model';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { Evento } from '@core/auditoria/evento.model';
import { IP_LOCAL } from '@core/config/sistema.config';
import { IdpStore } from '@core/estado/idp.store';
import { SeguridadStore } from '@core/estado/seguridad.store';
import { RelojService } from '@core/tiempo/reloj.service';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { TipoUsuario, TipoUsuarioId } from '@features/usuarios/models/tipo-usuario.model';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { exigirMotivo } from '@shared/utils/motivo.util';
import { sinTildes, textoCatalogo } from '@shared/utils/texto.util';
import { Politica } from '../models/politica.model';
import { PoliticasService } from './politicas.service';

@Injectable({ providedIn: 'root' })
export class EdicionTiposUsuarioService {
  private readonly idpStore = inject(IdpStore);
  private readonly seguridadStore = inject(SeguridadStore);
  private readonly relojService = inject(RelojService);
  private readonly bitacoraService = inject(BitacoraService);
  private readonly permisosService = inject(PermisosService);
  private readonly politicasService = inject(PoliticasService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  crear(nombre: string, parecido: string, actor: Actor): TipoUsuario {
    this.exigirPermiso(actor);
    const problema = this.tiposUsuarioService.problemaNombre(nombre);
    if (problema) throw new Error(problema);
    const base = this.tiposUsuarioService.tipo(parecido);
    if (!base) throw new Error('Elige a qué tipo se parece.');
    const limpio = textoCatalogo(nombre);
    const tipo: TipoUsuario = { id: this.idLibre(limpio), nombre: limpio, externo: base.externo };
    this.copiarPolitica(base, tipo, actor);
    const perfiles = this.copiarPerfiles(base.id, tipo.id);
    this.registrar(actor, {
      detalle: `Creó el tipo de usuario ${tipo.nombre}, parecido a ${base.nombre}. Puede recibir ${perfiles} ${perfiles === 1 ? 'perfil' : 'perfiles'}.`,
      antes: '—',
      despues: tipo.nombre,
    });
    return tipo;
  }

  renombrar(id: TipoUsuarioId, nombre: string, actor: Actor): TipoUsuario {
    this.exigirPermiso(actor);
    const t = this.tiposUsuarioService.tipo(id);
    if (!t) throw new Error('Ese tipo de usuario ya no existe.');
    const problema = this.tiposUsuarioService.problemaNombre(nombre, id);
    if (problema) throw new Error(problema);
    const nuevo: TipoUsuario = { ...t, nombre: textoCatalogo(nombre) };
    if (nuevo.nombre === t.nombre) throw new Error('El nombre es el mismo.');
    this.guardar(nuevo);
    this.registrar(actor, {
      detalle: `Cambió el nombre del tipo de usuario ${t.nombre} por ${nuevo.nombre}.`,
      antes: t.nombre,
      despues: nuevo.nombre,
    });
    return nuevo;
  }

  alternar(id: TipoUsuarioId, motivo: string, actor: Actor): boolean {
    this.exigirPermiso(actor);
    const t = this.tiposUsuarioService.tipo(id);
    if (!t) throw new Error('Ese tipo de usuario ya no existe.');
    if (id === 'personal_pae') throw new Error('Este tipo no se desactiva: lo usan quienes administran la consola.');
    const m = exigirMotivo(motivo);
    this.guardar({ ...t, inactivo: !t.inactivo });
    this.registrar(actor, { detalle: `${t.inactivo ? 'Activó' : 'Desactivó'} el tipo de usuario ${t.nombre}. Motivo: ${m}.` });
    return !!t.inactivo;
  }

  private exigirPermiso(actor: Actor): void {
    if (this.permisosService.puede(actor.sub, 'politicas.publicar')) return;
    this.permisosService.denegar(actor, 'cambiar los tipos de usuario');
    throw new Error('Solo el Oficial de seguridad cambia los tipos de usuario.');
  }

  private idLibre(nombre: string): TipoUsuarioId {
    const raiz =
      sinTildes(nombre)
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'tipo';
    let id: TipoUsuarioId = `tu-${raiz}`;
    for (let n = 2; this.tiposUsuarioService.tipo(id); n++) id = `tu-${raiz}-${n}`;
    return id;
  }

  private copiarPolitica(base: TipoUsuario, tipo: TipoUsuario, actor: Actor): void {
    const origen = this.politicasService.politica(base.id);
    const politica: Politica = {
      ...structuredClone(origen),
      tipo: tipo.id,
      version: 1,
      publicada: this.relojService.ahora(),
      autor: actor.nombre,
      sustento: `Versión inicial: empieza igual que ${base.nombre} (v${origen.version}).`,
    };
    this.idpStore.mutar((e) => {
      e.tiposUsuario = [...(e.tiposUsuario ?? []), tipo];
      e.politicas.push(politica);
    });
    this.registrar(actor, { tipo: 'politica', detalle: `Publicó la versión 1 de ${tipo.nombre}. Sustento: ${politica.sustento}` });
  }

  private copiarPerfiles(base: TipoUsuarioId, tipo: TipoUsuarioId): number {
    const perfiles = this.perfilesService
      .perfilesPara(base)
      .filter((p) => p.app !== 'consola' && !p.privilegiado && this.consultaAplicativosService.cliente(p.app)?.estado === 'activo');
    this.seguridadStore.mutar((e) => {
      const editados = { ...(e.perfilesEditados ?? {}) };
      for (const p of perfiles) editados[p.id] = { ...(editados[p.id] ?? {}), tipos: [...p.tipos, tipo] };
      e.perfilesEditados = editados;
    });
    return perfiles.length;
  }

  private guardar(t: TipoUsuario): void {
    this.idpStore.mutar((e) => {
      const l = e.tiposUsuario ?? [];
      e.tiposUsuario = l.some((x) => x.id === t.id) ? l.map((x) => (x.id === t.id ? t : x)) : [...l, t];
    });
  }

  private registrar(actor: Actor, e: Pick<Evento, 'detalle' | 'antes' | 'despues'> & { tipo?: Evento['tipo'] }): void {
    this.bitacoraService.registrar({ tipo: 'catalogo', actor: actor.nombre, actorSub: actor.sub, ip: IP_LOCAL, ...e, resultado: 'ok' });
  }
}
