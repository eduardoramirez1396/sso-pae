import { computed, inject, Injectable } from '@angular/core';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { Evento } from '@core/auditoria/evento.model';
import { ETIQUETA_EVENTO, TONO_EVENTO } from '@core/auditoria/eventos.data';
import { SeguridadStore } from '@core/estado/seguridad.store';
import { DIA, fecha, fechaHora } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { ConsultaAccesosService } from '@features/accesos/services/consulta-accesos.service';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { PoliticasService } from '@features/politicas/services/politicas.service';
import { NOMBRE_PERMISO_DELEGADO } from '@features/responsables/data/permisos-delegados.data';
import { PermisosDelegados } from '@features/responsables/models/delegacion.model';
import { ResponsablesService } from '@features/responsables/services/responsables.service';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { ESTADO_SOLICITUD } from '@features/solicitudes/data/estado-solicitud.data';
import { SolicitudesService } from '@features/solicitudes/services/solicitudes.service';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { estadoTexto, estadoTono } from '@features/usuarios/utils/estado-cuenta.util';
import { Tono } from '@shared/models/tono.model';
import { EVENTOS_CAMBIO, REPORTES } from '../data/reportes.data';
import { FilaReporte, Reporte } from '../models/reporte.model';

@Injectable({ providedIn: 'root' })
export class ReportesService {
  private readonly sesionesService = inject(SesionesService);
  private readonly permisosService = inject(PermisosService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly seguridadStore = inject(SeguridadStore);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly consultaAccesosService = inject(ConsultaAccesosService);
  private readonly politicasService = inject(PoliticasService);
  private readonly solicitudesService = inject(SolicitudesService);
  private readonly responsablesService = inject(ResponsablesService);
  private readonly vigilanteService = inject(VigilanteService);
  private readonly bitacoraService = inject(BitacoraService);
  private readonly relojService = inject(RelojService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  private readonly yo = computed(() => this.sesionesService.personaActual()?.sub ?? '');
  private readonly personas = computed(() => this.permisosService.visiblesPara(this.yo()));
  readonly esOrg = computed(() => this.vigilanteService.contexto().rol === 'organizador');
  readonly unidad = computed(() => this.vigilanteService.contexto().unidad ?? '');

  eventos(dias: number): Evento[] {
    const desde = this.relojService.ahora() - dias * DIA;
    const e = this.bitacoraService.eventos().filter((x) => x.t >= desde && x.tipo !== 'reporte');
    return this.esOrg() ? e.filter((x) => x.unidad === this.unidad()) : e;
  }

  generar(dias: number): Reporte[] {
    const eventos = this.eventos(dias);
    const filas: Record<string, FilaReporte[]> = {
      vigentes: this.vigentes(),
      privilegiadas: this.privilegiadas(),
      inactivas: this.inactivas(),
      fallidos: this.fallidos(eventos),
      cambios: eventos.filter((x) => EVENTOS_CAMBIO.includes(x.tipo)).map((e) => this.filaEvento(e)),
      negados: eventos.filter((x) => x.resultado === 'denegado').map((e) => this.filaEvento(e)),
      solicitudes: this.solicitudes(dias),
      organizadores: this.responsables(),
    };
    return REPORTES.map((r) => ({ ...r, filas: filas[r.id] }));
  }

  private vigentes(): FilaReporte[] {
    const subs = new Set(this.personas().map((i) => i.sub));
    const asign = this.seguridadStore.valor().asignaciones.filter((a) => subs.has(a.sub));
    return asign.map((a) => {
      const i = this.consultaUsuariosService.identidad(a.sub)!;
      const p = this.perfilesService.perfil(a.perfil);
      return {
        id: a.id,
        v: {
          persona: i.nombre,
          app: this.app(p?.app ?? ''),
          perfil: p?.nombre ?? a.perfil,
          nivel: p?.privilegiado ? 'Seguridad' : 'Normal',
          ambito: a.ambito,
          desde: fecha(a.desde),
          por: a.otorgadoPor,
        },
        sub: { persona: `${this.tiposUsuarioService.nombre(i.tipo)} · ${i.unidad}` },
        tono: { nivel: p?.privilegiado ? 'peligro' : 'neutra' },
        ord: { desde: a.desde },
      };
    });
  }

  private privilegiadas(): FilaReporte[] {
    return this.personas()
      .filter((i) => this.consultaAccesosService.esPrivilegiada(i.sub))
      .map((i) => {
        const perfiles = this.consultaAccesosService
          .asignacionesDe(i.sub)
          .map((a) => this.perfilesService.perfil(a.perfil))
          .filter((p) => p?.privilegiado)
          .map((p) => p!.nombre);
        const factor = i.factor === 'app' ? 'Aplicación autenticadora' : i.factor === 'correo' ? 'Código al correo' : 'Sin configurar';
        return {
          id: i.sub,
          v: {
            persona: i.nombre,
            perfiles: perfiles.join(', '),
            exige: i.exigeAutenticador ? 'Exigida' : 'No exigida',
            factor,
            ingreso: i.ultimoIngreso ? fechaHora(i.ultimoIngreso) : 'Nunca',
            estado: estadoTexto(i),
          },
          sub: { persona: i.unidad },
          tono: { exige: i.exigeAutenticador ? 'ok' : 'aviso', factor: i.factor === 'app' ? 'ok' : 'aviso', estado: estadoTono(i) },
          ord: { ingreso: i.ultimoIngreso ?? 0 },
        };
      });
  }

  private inactivas(): FilaReporte[] {
    const ahora = this.relojService.ahora();
    return this.personas()
      .filter((i) => i.estado === 'activa')
      .map((i) => ({
        i,
        lim: this.politicasService.politica(i.tipo).diasSinIngreso,
        d: i.ultimoIngreso ? Math.floor((ahora - i.ultimoIngreso) / DIA) : null,
      }))
      .filter((x) => x.d === null || x.d > x.lim)
      .map(({ i, lim, d }) => ({
        id: i.sub,
        v: {
          persona: i.nombre,
          tipo: this.tiposUsuarioService.nombre(i.tipo),
          unidad: i.unidad,
          ingreso: i.ultimoIngreso ? fecha(i.ultimoIngreso) : 'Nunca',
          dias: d === null ? 'Nunca ingresó' : `${d} días`,
          limite: `${lim} días`,
          sugerido: 'Suspender',
        },
        sub: { persona: i.cargo },
        tono: { sugerido: 'aviso' },
        ord: { dias: d ?? 99999 },
      }));
  }

  private fallidos(eventos: Evento[]): FilaReporte[] {
    const porPersona = new Map<string, { nombre: string; unidad: string; f: number; b: number; ultimo: number; ip: string }>();
    for (const e of eventos.filter((x) => x.tipo === 'intento_fallido' || x.tipo === 'bloqueo')) {
      const k = e.sujetoSub ?? e.actor;
      const x = porPersona.get(k) ?? { nombre: e.sujeto ?? e.actor, unidad: e.unidad ?? '', f: 0, b: 0, ultimo: 0, ip: '' };
      if (e.tipo === 'intento_fallido') x.f++;
      else x.b++;
      if (e.t > x.ultimo) {
        x.ultimo = e.t;
        x.ip = e.ip ?? '';
      }
      porPersona.set(k, x);
    }
    return [...porPersona.entries()].map(([k, x]) => {
      const i = this.consultaUsuariosService.identidad(k);
      return {
        id: k,
        v: {
          persona: x.nombre,
          fallidos: String(x.f),
          bloqueos: String(x.b),
          ultimo: fechaHora(x.ultimo),
          ip: x.ip || '—',
          ahora: i?.bloqueada ? 'Bloqueada' : 'Puede ingresar',
        },
        sub: { persona: x.unidad },
        tono: { ahora: i?.bloqueada ? 'peligro' : 'ok', bloqueos: x.b ? 'peligro' : 'neutra' },
        ord: { fallidos: x.f, bloqueos: x.b, ultimo: x.ultimo },
      };
    });
  }

  private filaEvento(e: Evento): FilaReporte {
    return {
      id: e.id,
      v: {
        fecha: fechaHora(e.t),
        evento: ETIQUETA_EVENTO[e.tipo],
        quien: e.actor,
        sobre: e.sujeto ?? '—',
        app: e.aplicativo ? this.app(e.aplicativo) : '—',
        detalle: e.detalle,
        cambio: e.antes || e.despues ? `${e.antes ?? '—'} → ${e.despues ?? '—'}` : '—',
      },
      sub: { sobre: e.unidad ?? '' },
      tono: { evento: e.resultado === 'denegado' ? 'peligro' : (TONO_EVENTO[e.tipo] as Tono) },
      ord: { fecha: e.t },
    };
  }

  private solicitudes(dias: number): FilaReporte[] {
    const ahora = this.relojService.ahora();
    const desde = ahora - dias * DIA;
    return this.solicitudesService
      .solicitudesVisibles(this.yo())
      .filter((s) => s.creada >= desde || (s.decidida ?? 0) >= desde)
      .map((s) => {
        const p = this.perfilesService.perfil(s.perfil);
        const horas = s.decidida ? Math.max(1, Math.round((s.decidida - s.creada) / 3_600_000)) : null;
        return {
          id: s.id,
          v: {
            fecha: fechaHora(s.creada),
            persona: this.consultaUsuariosService.identidad(s.sub)?.nombre ?? '—',
            perfil: p?.nombre ?? s.perfil,
            ambito: s.ambito,
            estado: ESTADO_SOLICITUD[s.estado][0],
            decidio: s.decididaPor ?? '—',
            tiempo: horas === null ? `Esperando ${Math.max(1, Math.round((ahora - s.creada) / 3_600_000))} h` : `${horas} h`,
          },
          sub: { perfil: this.app(p?.app ?? '') },
          tono: { estado: ESTADO_SOLICITUD[s.estado][1] },
          ord: { fecha: s.creada },
        };
      });
  }

  private responsables(): FilaReporte[] {
    const ahora = this.relojService.ahora();
    return this.responsablesService
      .delegaciones()
      .filter((d) => d.estado === 'vigente' && d.hasta > ahora && (!this.esOrg() || d.sub === this.yo()))
      .map((d) => {
        const i = this.consultaUsuariosService.identidad(d.sub);
        const puede = (Object.keys(d.permisos) as (keyof PermisosDelegados)[])
          .filter((k) => d.permisos[k])
          .map((k) => NOMBRE_PERMISO_DELEGADO[k]);
        const perfiles = d.apps.map((a) => {
          const l = this.responsablesService
            .perfilesDelegables(d)
            .filter((p) => p.app === a)
            .map((p) => p.nombre);
          return `${this.app(a)}: ${l.join(', ')}`;
        });
        return {
          id: d.id,
          v: {
            persona: i?.nombre ?? '—',
            unidad: d.unidad,
            puede: puede.join(', ') || 'Solo ver',
            perfiles: perfiles.join(' · ') || '—',
            tipos: this.tiposUsuarioService.nombres(d.tipos),
            vence: fecha(d.hasta),
            por: d.otorgadoPor,
          },
          sub: { persona: i?.cargo ?? '' },
          tono: { vence: d.hasta - ahora < 30 * DIA ? 'aviso' : 'neutra' },
          ord: { vence: d.hasta },
        };
      });
  }

  private app(id: string): string {
    return this.consultaAplicativosService.nombreApp(id);
  }
}
