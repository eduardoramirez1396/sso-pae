import { computed, inject, Injectable } from '@angular/core';
import { Actor } from '@core/auditoria/actor.model';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { IdpStore } from '@core/estado/idp.store';
import { MIN } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { Identidad } from '@features/usuarios/models/identidad.model';
import { TipoUsuarioId } from '@features/usuarios/models/tipo-usuario.model';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { Impacto } from '../models/impacto.model';
import { MetodoIngreso, Politica } from '../models/politica.model';
import { diferencias, SUSTENTO_FACTOR_DOCUMENTO } from '../utils/politica.util';

@Injectable({ providedIn: 'root' })
export class PoliticasService {
  private readonly idpStore = inject(IdpStore);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly relojService = inject(RelojService);
  private readonly bitacoraService = inject(BitacoraService);
  private readonly sesionesService = inject(SesionesService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  readonly politicasVigentes = computed(() => {
    const mapa = new Map<TipoUsuarioId, Politica>();
    for (const p of this.idpStore.valor().politicas) {
      const actual = mapa.get(p.tipo);
      if (!actual || p.version > actual.version) mapa.set(p.tipo, p);
    }
    return mapa;
  });

  politica(tipo: TipoUsuarioId): Politica {
    return this.politicasVigentes().get(tipo)!;
  }

  versionesDe(tipo: TipoUsuarioId): Politica[] {
    return this.idpStore
      .valor()
      .politicas.filter((p) => p.tipo === tipo)
      .sort((a, b) => b.version - a.version);
  }

  viaIngreso(i: Identidad): MetodoIngreso {
    return this.politica(i.tipo).metodoIngreso === 'directorio' && !this.tiposUsuarioService.esExterno(i.tipo) && !!i.idDirectorio
      ? 'directorio'
      : 'cuenta_pae';
  }

  impacto(tipo: TipoUsuarioId, nueva: Pick<Politica, 'dobleFactor' | 'metodos' | 'sesionMin' | 'inactividadMin' | 'intentos'>): Impacto {
    const actual = this.politica(tipo);
    const activas = this.idpStore.valor().identidades.filter((i) => i.tipo === tipo && i.estado === 'activa');
    const nuevasConFactor =
      nueva.dobleFactor === 'obligatorio' && actual.dobleFactor === 'opcional' ? activas.filter((i) => i.factor === null).length : 0;
    const soloApp = nueva.metodos.length === 1 && nueva.metodos[0] === 'app';
    const debenRegistrarApp =
      nueva.dobleFactor === 'obligatorio' || nueva.metodos.includes('app') ? activas.filter((i) => soloApp && !i.totp).length : 0;
    const sesiones = this.idpStore
      .valor()
      .sesiones.filter((s) => s.estado === 'activa' && this.consultaUsuariosService.identidad(s.sub)?.tipo === tipo);
    const sesionesSinFactor = nueva.dobleFactor === 'obligatorio' ? sesiones.filter((s) => !s.amr.includes('otp')).length : 0;
    const sesionesAcortadas = sesiones.filter(
      (s) => s.inicio + nueva.sesionMin * MIN < s.venceMax || nueva.inactividadMin < s.inactividadMin,
    ).length;
    const cercaDelBloqueo = activas.filter(
      (i) => !i.bloqueada && i.fallidos >= nueva.intentos - 1 && nueva.intentos < actual.intentos,
    ).length;
    const lineas: string[] = [];
    if (nuevasConFactor)
      lineas.push(
        `${nuevasConFactor} ${nuevasConFactor === 1 ? 'persona activa no usa' : 'personas activas no usan'} doble factor y tendrán que usarlo desde su próximo ingreso.`,
      );
    if (debenRegistrarApp)
      lineas.push(
        `${debenRegistrarApp} ${debenRegistrarApp === 1 ? 'persona no tiene' : 'personas no tienen'} aplicación autenticadora: la registrarán en su próximo ingreso.`,
      );
    if (sesionesSinFactor)
      lineas.push(
        `${sesionesSinFactor} ${sesionesSinFactor === 1 ? 'sesión abierta entró' : 'sesiones abiertas entraron'} sin segundo factor: al pedir otro aplicativo se les pedirá ingresar de nuevo.`,
      );
    if (sesionesAcortadas)
      lineas.push(
        `${sesionesAcortadas} ${sesionesAcortadas === 1 ? 'sesión abierta se acortará' : 'sesiones abiertas se acortarán'} al publicar.`,
      );
    if (cercaDelBloqueo)
      lineas.push(
        `${cercaDelBloqueo} ${cercaDelBloqueo === 1 ? 'cuenta queda' : 'cuentas quedan'} a un intento del bloqueo con el nuevo límite.`,
      );
    if (!lineas.length) lineas.push('El cambio no deja a nadie fuera ni cierra sesiones abiertas.');
    return {
      personasActivas: activas.length,
      nuevasConFactor,
      debenRegistrarApp,
      sesionesAbiertas: sesiones.length,
      sesionesSinFactor,
      sesionesAcortadas,
      cercaDelBloqueo,
      lineas,
    };
  }

  aplicarReglaDocumento(): void {
    const pendientes = [...this.politicasVigentes().values()].filter(
      (p) => p.primeraClave === 'documento' && p.dobleFactor !== 'obligatorio',
    );
    if (!pendientes.length) return;
    const ahora = this.relojService.ahora();
    const nuevas = pendientes.map((p): Politica => ({
      ...p,
      dobleFactor: 'obligatorio',
      version: p.version + 1,
      publicada: ahora,
      autor: 'Sistema',
      sustento: SUSTENTO_FACTOR_DOCUMENTO,
    }));
    this.idpStore.mutar((e) => e.politicas.push(...nuevas));
    for (const n of nuevas)
      this.bitacoraService.registrar({
        tipo: 'politica',
        actor: 'Sistema',
        actorSub: '',
        detalle: `Publicó la versión ${n.version} de ${this.tiposUsuarioService.nombre(n.tipo)}. Sustento: ${n.sustento}`,
        antes: 'Doble factor: Opcional',
        despues: 'Doble factor: Obligatorio',
        resultado: 'ok',
      });
  }

  publicarPolitica(
    borrador: Omit<Politica, 'version' | 'publicada' | 'autor'>,
    actor: Actor,
    cerrarSesiones: boolean,
  ): { ok: boolean; mensaje: string } {
    if (borrador.primeraClave === 'documento' && borrador.dobleFactor !== 'obligatorio') {
      this.bitacoraService.registrar({
        tipo: 'politica',
        actor: actor.nombre,
        actorSub: actor.sub,
        detalle: `Publicación rechazada: ${this.tiposUsuarioService.nombre(borrador.tipo)} usa el número de documento como primera contraseña y dejaba el doble factor como opcional.`,
        resultado: 'denegado',
      });
      return { ok: false, mensaje: 'Si la primera contraseña es el número de documento, el doble factor tiene que ser obligatorio.' };
    }
    if (this.tiposUsuarioService.esExterno(borrador.tipo) && borrador.metodoIngreso === 'directorio') {
      this.bitacoraService.registrar({
        tipo: 'politica',
        actor: actor.nombre,
        actorSub: actor.sub,
        detalle: `Publicación rechazada: un tipo externo (${this.tiposUsuarioService.nombre(borrador.tipo)}) no puede ingresar por el directorio institucional.`,
        resultado: 'denegado',
      });
      return { ok: false, mensaje: 'Un tipo de usuario externo no puede ingresar por el directorio institucional.' };
    }
    const actual = this.politica(borrador.tipo);
    const nueva: Politica = { ...borrador, version: actual.version + 1, publicada: this.relojService.ahora(), autor: actor.nombre };
    const cambios = diferencias(actual, nueva);
    this.idpStore.mutar((e) => {
      e.politicas.push(nueva);
      for (const s of e.sesiones.filter((x) => x.estado === 'activa' && e.identidades.find((i) => i.sub === x.sub)?.tipo === nueva.tipo)) {
        s.inactividadMin = nueva.inactividadMin;
        s.venceMax = Math.min(s.venceMax, s.inicio + nueva.sesionMin * MIN);
      }
    });
    this.bitacoraService.registrar({
      tipo: 'politica',
      actor: actor.nombre,
      actorSub: actor.sub,
      detalle: `Publicó la versión ${nueva.version} de ${this.tiposUsuarioService.nombre(nueva.tipo)}. Sustento: ${nueva.sustento}`,
      antes: cambios.map((c) => `${c.campo}: ${c.antes}`).join(' · ') || '—',
      despues: cambios.map((c) => `${c.campo}: ${c.despues}`).join(' · ') || '—',
      resultado: 'ok',
    });
    if (cerrarSesiones) {
      for (const s of this.idpStore
        .valor()
        .sesiones.filter(
          (x) =>
            x.estado === 'activa' &&
            this.consultaUsuariosService.identidad(x.sub)?.tipo === nueva.tipo &&
            x.navegador !== this.sesionesService.navegador,
        ))
        this.sesionesService.finalizarSesion(s.sid, 'anulada', `Nueva versión ${nueva.version} de la política`, actor);
    }
    return { ok: true, mensaje: `Se publicó la versión ${nueva.version} de ${this.tiposUsuarioService.nombre(nueva.tipo)}.` };
  }
}
