import { inject, Injectable } from '@angular/core';
import { Actor } from '@core/auditoria/actor.model';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { IP_LOCAL } from '@core/config/sistema.config';
import { SeguridadStore } from '@core/estado/seguridad.store';
import { RelojService } from '@core/tiempo/reloj.service';
import { AccesosService } from '@features/accesos/services/accesos.service';
import { ConsultaAccesosService } from '@features/accesos/services/consulta-accesos.service';
import { ReglasAccesoService } from '@features/accesos/services/reglas-acceso.service';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { PoliticasService } from '@features/politicas/services/politicas.service';
import { ResponsablesService } from '@features/responsables/services/responsables.service';
import { RevisionesService } from '@features/revisiones/services/revisiones.service';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { SolicitudesService } from '@features/solicitudes/services/solicitudes.service';
import { UnidadesService } from '@features/unidades/services/unidades.service';
import { ambitoDe } from '@features/unidades/utils/unidad.util';
import { CambioCuenta, CuentaPersona } from '../models/cuenta-persona.model';
import { EfectoBaja, EfectoCambioCuenta } from '../models/efecto-cuenta.model';
import { Identidad } from '../models/identidad.model';
import { cambiosCuenta } from '../utils/cambios-persona.util';
import { ConsultaUsuariosService } from './consulta-usuarios.service';
import { CredencialesService } from './credenciales.service';
import { TiposUsuarioService } from './tipos-usuario.service';
import { UsuariosService } from './usuarios.service';

@Injectable({ providedIn: 'root' })
export class CicloVidaService {
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly permisosService = inject(PermisosService);
  private readonly unidadesService = inject(UnidadesService);
  private readonly consultaAccesosService = inject(ConsultaAccesosService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly reglasAccesoService = inject(ReglasAccesoService);
  private readonly relojService = inject(RelojService);
  private readonly sesionesService = inject(SesionesService);
  private readonly responsablesService = inject(ResponsablesService);
  private readonly revisionesService = inject(RevisionesService);
  private readonly solicitudesService = inject(SolicitudesService);
  private readonly bitacoraService = inject(BitacoraService);
  private readonly usuariosService = inject(UsuariosService);
  private readonly accesosService = inject(AccesosService);
  private readonly seguridadStore = inject(SeguridadStore);
  private readonly politicasService = inject(PoliticasService);
  private readonly credencialesService = inject(CredencialesService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  efectoCambioCuenta(sub: string, d: CuentaPersona, actorSub: string): EfectoCambioCuenta {
    const vacio: EfectoCambioCuenta = {
      problema: null,
      cambios: [],
      quitar: [],
      llegan: [],
      sesiones: 0,
      dejaDeSer: null,
      revisiones: 0,
      pedidos: [],
    };
    const i = this.consultaUsuariosService.identidad(sub);
    if (!i) return { ...vacio, problema: 'La cuenta ya no existe.' };
    if (i.estado === 'baja') return { ...vacio, problema: 'La cuenta está dada de baja.' };
    const nueva: CuentaPersona = { tipo: d.tipo, unidad: d.unidad.trim(), cargo: d.cargo.trim() };
    const cambios = cambiosCuenta(i, nueva, this.tiposUsuarioService.nombre);
    if (!cambios.length) return vacio;
    const c = this.permisosService.contexto(actorSub);
    if (!c.permisos.has('accesos.asignar'))
      return {
        ...vacio,
        cambios,
        problema: 'Cambiar el tipo, la unidad o el cargo mueve sus accesos: necesitas permiso para asignar accesos.',
      };
    if (nueva.tipo !== i.tipo && !this.tiposUsuarioService.esActivo(nueva.tipo))
      return { ...vacio, cambios, problema: 'Ese tipo de usuario no existe o está desactivado.' };
    if (!nueva.unidad) return { ...vacio, cambios, problema: 'Elige la unidad.' };
    if (nueva.unidad !== i.unidad && this.unidadesService.unidad(nueva.unidad)?.estado !== 'activa')
      return { ...vacio, cambios, problema: 'Esa unidad no existe o está inactiva.' };
    const persona: Identidad = { ...i, ...nueva };
    if (c.rol === 'organizador' && !this.permisosService.alcanza(actorSub, persona))
      return {
        ...vacio,
        cambios,
        problema: `Solo puedes dejarla en ${c.unidades!.join(', ')} y con los tipos de usuario que te delegaron.`,
      };
    const quitar: EfectoCambioCuenta['quitar'] = [];
    const ambAntes = ambitoDe(i.unidad);
    const ambNuevo = ambitoDe(nueva.unidad);
    for (const a of this.consultaAccesosService.asignacionesDe(sub)) {
      const p = this.perfilesService.perfil(a.perfil);
      if (!p) continue;
      const r = a.regla ? this.consultaAccesosService.regla(a.regla) : undefined;
      let motivo = '';
      if (!p.tipos.includes(nueva.tipo)) motivo = `El perfil no es para ${this.tiposUsuarioService.nombre(nueva.tipo)}`;
      else if (r && !this.reglasAccesoService.enGrupo(persona, r.tipos, r.unidades, r.cargos))
        motivo = r.cargos?.length ? `Le llegó por ser ${r.cargos.join(', ')}` : `Le llegó por un grupo al que ya no pertenece`;
      else if (!r && a.origen === 'cargo' && nueva.cargo !== i.cargo) motivo = `Le llegó por su cargo anterior`;
      else if (ambNuevo !== ambAntes && a.ambito === ambAntes) motivo = `Era de su unidad anterior`;
      if (motivo) quitar.push({ id: a.id, perfil: a.perfil, ambito: a.ambito, motivo });
    }
    const quedan = this.consultaAccesosService.asignacionesDe(sub).filter((a) => !quitar.some((q) => q.id === a.id));
    const ahora = this.relojService.ahora();
    const llegan: EfectoCambioCuenta['llegan'] = [];
    for (const r of this.consultaAccesosService
      .reglas()
      .filter((x) => x.estado === 'vigente' && x.automatica && (!x.hasta || x.hasta > ahora))) {
      if (
        !this.reglasAccesoService.enGrupo(persona, r.tipos, r.unidades, r.cargos) ||
        !this.perfilesService.perfil(r.perfil)?.tipos.includes(nueva.tipo)
      )
        continue;
      const amb = r.ambito === 'propia' ? ambNuevo : r.ambito;
      if (quedan.some((a) => a.perfil === r.perfil && a.ambito === amb) || llegan.some((x) => x.perfil === r.perfil && x.ambito === amb))
        continue;
      llegan.push({ perfil: r.perfil, ambito: amb, motivo: r.cargos?.length ? `por ser ${r.cargos.join(', ')}` : `por su grupo ${r.id}` });
    }
    const sesiones = nueva.tipo !== i.tipo ? this.sesionesService.sesionesDe(sub).filter((s) => s.estado === 'activa').length : 0;
    const del = this.responsablesService.delegacionDe(sub);
    const dejaDeSer = del && nueva.unidad !== i.unidad ? del.unidad : null;
    const revisiones = dejaDeSer ? this.revisionesService.porRevisarDe(sub).reduce((n, x) => n + x.items.length, 0) : 0;
    const pedidos: EfectoCambioCuenta['pedidos'] = [];
    for (const s of this.solicitudesService.solicitudes().filter((x) => x.estado === 'pendiente' && x.sub === sub)) {
      const motivo = !this.perfilesService.perfil(s.perfil)?.tipos.includes(nueva.tipo)
        ? `El perfil no es para ${this.tiposUsuarioService.nombre(nueva.tipo)}`
        : ambNuevo !== ambAntes && s.ambito === ambAntes
          ? 'Era para su unidad anterior'
          : '';
      if (motivo) pedidos.push({ id: s.id, perfil: s.perfil, ambito: s.ambito, motivo });
    }
    return { problema: null, cambios, quitar, llegan, sesiones, dejaDeSer, revisiones, pedidos };
  }

  cambiarCuenta(
    sub: string,
    d: CuentaPersona,
    motivo: string,
    actor: Actor,
  ): {
    cambios: CambioCuenta[];
    quitados: number;
    dados: number;
    sesiones: number;
    dejaDeSer: string | null;
    revisiones: number;
    pedidos: number;
  } {
    const i = this.consultaUsuariosService.identidad(sub);
    if (!i || !this.permisosService.puede(actor.sub, 'identidades.editar', i)) {
      if (i) this.permisosService.denegar(actor, 'cambiar el tipo, la unidad o el cargo de un usuario fuera de su alcance', i);
      throw new Error('No puedes cambiar los datos de esta persona.');
    }
    const ef = this.efectoCambioCuenta(sub, d, actor.sub);
    if (ef.problema) {
      this.bitacoraService.registrar({
        tipo: 'datos_persona',
        actor: actor.nombre,
        actorSub: actor.sub,
        sujeto: i.nombre,
        sujetoSub: sub,
        unidad: i.unidad,
        ip: IP_LOCAL,
        detalle: `Se negó el cambio de tipo, unidad o cargo: ${ef.problema}`,
        resultado: 'denegado',
      });
      throw new Error(ef.problema);
    }
    if (!ef.cambios.length) return { cambios: [], quitados: 0, dados: 0, sesiones: 0, dejaDeSer: null, revisiones: 0, pedidos: 0 };
    const r = this.usuariosService.moverCuenta(sub, d, motivo, actor);
    const que = r.cambios
      .map((c) => `su ${c.campo}`)
      .join(', ')
      .replace(/, (?=[^,]*$)/, ' y ');
    const del = ef.dejaDeSer ? this.responsablesService.delegacionDe(sub) : undefined;
    if (del) this.responsablesService.revocarDelegacion(del.id, `Se trasladó a ${d.unidad.trim()}`, actor);
    for (const q of ef.quitar) this.accesosService.quitar(q.id, actor, `${q.motivo}: cambió ${que}.`);
    for (const p of ef.pedidos) this.solicitudesService.anularSolicitud(p.id, `${p.motivo}: cambió ${que}`, actor);
    const revisiones = this.revisionesService.reasignarRevisiones(
      sub,
      actor,
      del ? `${i.nombre} dejó de ser responsable de accesos de ${del.unidad}` : `${i.nombre} se trasladó a ${d.unidad.trim()}`,
      { comoRevisor: !!del, comoPersona: r.cambios.some((c) => c.campo === 'unidad') },
    );
    const dados = this.reglasAccesoService.aplicarReglas(sub, actor);
    return {
      cambios: r.cambios,
      quitados: ef.quitar.length,
      dados,
      sesiones: r.sesiones,
      dejaDeSer: del?.unidad ?? null,
      revisiones,
      pedidos: ef.pedidos.length,
    };
  }

  efectoBaja(sub: string): EfectoBaja {
    const suyos = this.seguridadStore.valor().asignaciones.filter((a) => a.sub === sub);
    const ids = new Set(suyos.map((a) => a.id));
    return {
      accesos: suyos.length,
      prestados: this.seguridadStore.valor().asignaciones.filter((a) => a.reemplazo && ids.has(a.reemplazo.aid)).length,
      dejaDeSer: this.responsablesService.delegacionDe(sub)?.unidad ?? null,
      revisiones: this.revisionesService.porRevisarDe(sub).reduce((n, x) => n + x.items.length, 0),
      pedidos: this.solicitudesService.solicitudes().filter((s) => s.estado === 'pendiente' && s.sub === sub).length,
    };
  }

  darDeBaja(sub: string, motivo: string, actor: Actor): EfectoBaja {
    const i = this.consultaUsuariosService.identidad(sub);
    if (!i || i.estado === 'baja') throw new Error('La cuenta ya está dada de baja.');
    if (!this.permisosService.puede(actor.sub, 'identidades.baja', i)) {
      this.permisosService.denegar(actor, 'dar de baja una cuenta fuera de su alcance', i);
      throw new Error('No puedes dar de baja esta cuenta.');
    }
    const ef = this.efectoBaja(sub);
    this.usuariosService.baja(sub, motivo, actor);
    const del = this.responsablesService.delegacionDe(sub);
    if (del) this.responsablesService.revocarDelegacion(del.id, 'Se dio de baja su cuenta', actor);
    for (const id of this.seguridadStore
      .valor()
      .asignaciones.filter((a) => a.sub === sub)
      .map((a) => a.id))
      this.accesosService.quitar(id, actor, 'Se dio de baja su cuenta.');
    for (const s of this.solicitudesService.solicitudes().filter((x) => x.estado === 'pendiente' && x.sub === sub))
      this.solicitudesService.anularSolicitud(s.id, 'Se dio de baja su cuenta', actor);
    this.revisionesService.reasignarRevisiones(sub, actor, `se dio de baja la cuenta de ${i.nombre}`, {
      comoRevisor: true,
      comoPersona: false,
    });
    return ef;
  }

  sePuedeReactivar(i: Identidad): boolean {
    return i.estado === 'suspendida' || (i.estado === 'baja' && !i.rechazada);
  }

  async reactivar(sub: string, motivo: string, actor: Actor): Promise<{ deBaja: boolean; dados: number }> {
    const i = this.consultaUsuariosService.identidad(sub);
    if (!i || !this.sePuedeReactivar(i)) throw new Error('Esta cuenta no se puede reactivar.');
    if (!this.permisosService.puede(actor.sub, 'identidades.reactivar', i)) {
      this.permisosService.denegar(actor, 'reactivar una cuenta fuera de su alcance', i);
      throw new Error('No puedes reactivar esta cuenta.');
    }
    const deBaja = i.estado === 'baja';
    this.usuariosService.reactivar(sub, motivo, actor);
    if (!deBaja) return { deBaja, dados: 0 };
    const dados = this.reglasAccesoService.aplicarReglas(sub, actor);
    if (this.politicasService.viaIngreso(i) !== 'directorio')
      await this.credencialesService.reiniciarClave(sub, `Volvió a tener cuenta. ${motivo}`, actor, true);
    return { deBaja, dados };
  }
}
