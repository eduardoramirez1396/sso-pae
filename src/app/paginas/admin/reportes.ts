import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { OpcionSelector, Selector } from '../../ui/selector';
import { Icono } from '../../ui/icono';
import { Cifra, Encabezado } from '../../ui/comunes';
import { Columna, Tabla } from '../../ui/tabla';
import { Idp } from '../../nucleo/idp';
import { NOMBRE_PERMISO_DELEGADO, SegApi } from '../../nucleo/seg-api';
import { Vigilante } from '../../nucleo/vigilante';
import { Bitacora, ETIQUETA_EVENTO, TONO_EVENTO } from '../../nucleo/externos';
import { estadoTexto, estadoTono } from '../../nucleo/acciones';
import { Interfaz } from '../../nucleo/ui-estado';
import { Exportador } from '../../nucleo/exportar';
import { DIA, fecha, fechaHora, Reloj } from '../../nucleo/reloj';
import { nombreTipo } from '../../nucleo/semilla';
import { Evento, PermisosDelegados, TipoEvento, Tono } from '../../nucleo/modelo';
import { ESTADO_SOLICITUD } from './solicitudes';

const MIGA_ADMIN = { t: 'Administración', url: '/admin' };

/** Fila genérica: cada reporte arma sus celdas; la tabla y el CSV salen de lo mismo. */
interface Fila {
  id: string;
  v: Record<string, string>;
  sub?: Record<string, string>;
  tono?: Record<string, Tono>;
  ord?: Record<string, number | string>;
}
interface DefColumna {
  id: string;
  t: string;
  movil?: boolean;
}
interface Reporte {
  id: string;
  t: string;
  icono: string;
  desc: string;
  /** Usa el periodo elegido (eventos) o es una foto de hoy. */
  periodo: boolean;
  cols: DefColumna[];
  orden: string;
  filas: Fila[];
}

const CAMBIOS: TipoEvento[] = ['alta', 'suspension', 'reactivacion', 'baja', 'acceso_perfil', 'delegacion', 'estructura', 'politica', 'solicitud_acceso', 'aplicativo'];

// =====================================================================
// Reportes de auditoría
// =====================================================================
@Component({
  selector: 'app-reportes',
  imports: [Encabezado, Cifra, Tabla, Icono, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado titulo="Reportes de auditoría" [sub]="esOrg() ? 'Datos de ' + unidad() + '. Cada exportación queda en la bitácora.' : 'Para la revisión periódica de accesos y para auditoría. Cada exportación queda en la bitácora.'">
      <label class="flex items-center gap-2 text-[13px] text-tenue"><app-icono n="calendario" [tam]="16" />
        <app-selector class="w-48" [compacto]="true" [requerido]="true" [opciones]="PERIODOS" placeholder="Periodo" etiqueta="Periodo del reporte" [valor]="'' + dias()" (valorChange)="$event && dias.set(+$event)" />
      </label>
    </app-encabezado>

    <div class="escalonar mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
      <app-cifra etiqueta="Ingresos" [valor]="kpi().ingresos" icono="entrar" tono="ok" url="/admin/reportes" [nota]="periodoTexto()" />
      <app-cifra etiqueta="Intentos fallidos" [valor]="kpi().fallidos" icono="alerta" tono="aviso" url="/admin/reportes" [nota]="kpi().bloqueos + ' ' + (kpi().bloqueos === 1 ? 'bloqueo' : 'bloqueos') + ' en el periodo'" />
      <app-cifra etiqueta="Accesos negados" [valor]="kpi().negados" icono="prohibido" tono="peligro" url="/admin/reportes" nota="Autorización y credenciales" />
      <app-cifra etiqueta="Cambios de accesos" [valor]="kpi().cambios" icono="historial" tono="info" url="/admin/reportes" nota="Altas, perfiles, políticas y más" />
    </div>

    <div class="mt-5 grid gap-4 xl:grid-cols-[300px_minmax(0,1fr)]">
      <nav class="tarjeta p-2" aria-label="Reportes">
<div class="xl:sticky xl:top-20">
        <p class="ey px-2 pt-1.5 pb-2">Reportes</p>
        <div class="flex gap-1.5 overflow-x-auto xl:flex-col xl:overflow-visible">
          @for (r of reportes(); track r.id) {
            <button type="button" class="flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors xl:w-full" [class]="sel() === r.id ? 'bg-marca-50 text-marca-800' : 'text-tinta-2 hover:bg-slate-50'" [attr.aria-current]="sel() === r.id ? 'true' : null" (click)="sel.set(r.id)">
              <app-icono [n]="r.icono" [tam]="17" />
              <span class="min-w-0 flex-1 text-[13.5px]" [class.font-semibold]="sel() === r.id">{{ r.t }}</span>
              <span class="contador-rep">{{ r.filas.length }}</span>
            </button>
          }
        </div>
      </div>
</nav>

      @for (r of [actual()]; track r.id) {
        <section class="columna min-w-0 space-y-3" [attr.aria-label]="r.t">
          <div class="tarjeta tarjeta-cuerpo flex flex-wrap items-center gap-3">
            <span class="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-marca-50 text-marca-700"><app-icono [n]="r.icono" [tam]="20" /></span>
            <div class="min-w-0 flex-1">
              <h2 class="text-[15.5px] font-semibold">{{ r.t }}</h2>
              <p class="text-[13px] text-tinta-2">{{ r.desc }}</p>
            </div>
            <span class="i-neutra">{{ r.periodo ? periodoTexto() : 'Situación al ' + hoy() }}</span>
            <button type="button" class="btn" (click)="exportar(r)" [disabled]="!r.filas.length"><app-icono n="descargar" [tam]="16" /> Exportar CSV</button>
          </div>
          <app-tabla [filas]="r.filas" [columnas]="columnasDe(r)" [idFila]="idFila" buscador="Buscar en el reporte" [exportar]="null" [ordenInicial]="r.orden" [descendente]="r.periodo" [porPagina]="15" vacio="No hay datos para este reporte en el periodo." />
        </section>
      }
    </div>
  `,
})
export class ReportesPagina implements OnInit {
  private readonly idp = inject(Idp);
  private readonly seg = inject(SegApi);
  private readonly vig = inject(Vigilante);
  private readonly bitacora = inject(Bitacora);
  private readonly exportador = inject(Exportador);
  private readonly ui = inject(Interfaz);
  private readonly reloj = inject(Reloj);
  protected readonly dias = signal(30);
  protected readonly PERIODOS: OpcionSelector[] = [
    { valor: '7', etiqueta: 'Últimos 7 días' },
    { valor: '30', etiqueta: 'Últimos 30 días' },
    { valor: '90', etiqueta: 'Últimos 90 días' },
    { valor: '3650', etiqueta: 'Todo el historial' },
  ];
  protected readonly sel = signal('vigentes');
  protected readonly esOrg = computed(() => this.vig.contexto().rol === 'organizador');
  protected readonly unidad = computed(() => this.vig.contexto().unidad ?? '');
  protected readonly idFila = (f: Fila) => f.id;
  protected readonly periodoTexto = computed(() => (this.dias() > 365 ? 'Todo el historial' : `Últimos ${this.dias()} días`));
  protected readonly hoy = computed(() => fecha(this.reloj.ahora()));

  private readonly yo = computed(() => this.idp.personaActual()?.sub ?? '');
  /** Personas dentro del alcance de quien mira (su unidad si es responsable de accesos). */
  private readonly personas = computed(() => this.seg.visiblesPara(this.yo()));
  private readonly subs = computed(() => new Set(this.personas().map((i) => i.sub)));
  private readonly eventos = computed(() => {
    const desde = this.reloj.ahora() - this.dias() * DIA;
    const e = this.bitacora.eventos().filter((x) => x.t >= desde && x.tipo !== 'reporte');
    return this.esOrg() ? e.filter((x) => x.unidad === this.unidad()) : e;
  });
  protected readonly kpi = computed(() => {
    const e = this.eventos();
    return {
      ingresos: e.filter((x) => x.tipo === 'ingreso').length,
      fallidos: e.filter((x) => x.tipo === 'intento_fallido').length,
      bloqueos: e.filter((x) => x.tipo === 'bloqueo').length,
      negados: e.filter((x) => x.resultado === 'denegado').length,
      cambios: e.filter((x) => CAMBIOS.includes(x.tipo)).length,
    };
  });

  private app(id: string): string {
    return id === 'consola' ? 'Consola de seguridad' : (this.idp.cliente(id)?.nombre ?? id);
  }

  protected readonly reportes = computed<Reporte[]>(() => {
    const ahora = this.reloj.ahora();
    const subs = this.subs();
    const personas = this.personas();
    const asign = this.seg.estado().asignaciones.filter((a) => subs.has(a.sub));

    const vigentes: Fila[] = asign.map((a) => {
      const i = this.idp.identidad(a.sub)!;
      const p = this.seg.perfil(a.perfil);
      return {
        id: a.id,
        v: { persona: i.nombre, app: this.app(p?.app ?? ''), perfil: p?.nombre ?? a.perfil, nivel: p?.privilegiado ? 'Seguridad' : 'Normal', ambito: a.ambito, desde: fecha(a.desde), por: a.otorgadoPor },
        sub: { persona: `${nombreTipo(i.tipo)} · ${i.unidad}` },
        tono: { nivel: p?.privilegiado ? 'peligro' : 'neutra' },
        ord: { desde: a.desde },
      };
    });

    const privilegiadas: Fila[] = personas
      .filter((i) => this.seg.esPrivilegiada(i.sub))
      .map((i) => {
        const perfiles = this.seg.asignacionesDe(i.sub).map((a) => this.seg.perfil(a.perfil)).filter((p) => p?.privilegiado).map((p) => p!.nombre);
        const factor = i.factor === 'app' ? 'Aplicación autenticadora' : i.factor === 'correo' ? 'Código al correo' : 'Sin configurar';
        return {
          id: i.sub,
          v: { persona: i.nombre, perfiles: perfiles.join(', '), exige: i.exigeAutenticador ? 'Exigida' : 'No exigida', factor, ingreso: i.ultimoIngreso ? fechaHora(i.ultimoIngreso) : 'Nunca', estado: estadoTexto(i) },
          sub: { persona: i.unidad },
          tono: { exige: i.exigeAutenticador ? 'ok' : 'aviso', factor: i.factor === 'app' ? 'ok' : 'aviso', estado: estadoTono(i) },
          ord: { ingreso: i.ultimoIngreso ?? 0 },
        };
      });

    const inactivas: Fila[] = personas
      .filter((i) => i.estado === 'activa')
      .map((i) => ({ i, lim: this.idp.politica(i.tipo).diasSinIngreso, d: i.ultimoIngreso ? Math.floor((ahora - i.ultimoIngreso) / DIA) : null }))
      .filter((x) => x.d === null || x.d > x.lim)
      .map(({ i, lim, d }) => ({
        id: i.sub,
        v: { persona: i.nombre, tipo: nombreTipo(i.tipo), unidad: i.unidad, ingreso: i.ultimoIngreso ? fecha(i.ultimoIngreso) : 'Nunca', dias: d === null ? 'Nunca ingresó' : `${d} días`, limite: `${lim} días`, sugerido: 'Suspender' },
        sub: { persona: i.cargo },
        tono: { sugerido: 'aviso' },
        ord: { dias: d ?? 99999 },
      }));

    const porPersona = new Map<string, { nombre: string; unidad: string; f: number; b: number; ultimo: number; ip: string }>();
    for (const e of this.eventos().filter((x) => x.tipo === 'intento_fallido' || x.tipo === 'bloqueo')) {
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
    const fallidos: Fila[] = [...porPersona.entries()].map(([k, x]) => {
      const i = this.idp.identidad(k);
      return {
        id: k,
        v: { persona: x.nombre, fallidos: String(x.f), bloqueos: String(x.b), ultimo: fechaHora(x.ultimo), ip: x.ip || '—', ahora: i?.bloqueada ? 'Bloqueada' : 'Puede ingresar' },
        sub: { persona: x.unidad },
        tono: { ahora: i?.bloqueada ? 'peligro' : 'ok', bloqueos: x.b ? 'peligro' : 'neutra' },
        ord: { fallidos: x.f, bloqueos: x.b, ultimo: x.ultimo },
      };
    });

    const filaEvento = (e: Evento): Fila => ({
      id: e.id,
      v: { fecha: fechaHora(e.t), evento: ETIQUETA_EVENTO[e.tipo], quien: e.actor, sobre: e.sujeto ?? '—', app: e.aplicativo ? this.app(e.aplicativo) : '—', detalle: e.detalle, cambio: e.antes || e.despues ? `${e.antes ?? '—'} → ${e.despues ?? '—'}` : '—' },
      sub: { sobre: e.unidad ?? '' },
      tono: { evento: e.resultado === 'denegado' ? 'peligro' : (TONO_EVENTO[e.tipo] as Tono) },
      ord: { fecha: e.t },
    });
    const cambios = this.eventos().filter((x) => CAMBIOS.includes(x.tipo)).map(filaEvento);
    const negados = this.eventos().filter((x) => x.resultado === 'denegado').map(filaEvento);

    const desde = ahora - this.dias() * DIA;
    const solicitudes: Fila[] = this.seg
      .solicitudesVisibles(this.yo())
      .filter((s) => s.creada >= desde || (s.decidida ?? 0) >= desde)
      .map((s) => {
        const p = this.seg.perfil(s.perfil);
        const horas = s.decidida ? Math.max(1, Math.round((s.decidida - s.creada) / 3_600_000)) : null;
        return {
          id: s.id,
          v: { fecha: fechaHora(s.creada), persona: this.idp.identidad(s.sub)?.nombre ?? '—', perfil: p?.nombre ?? s.perfil, ambito: s.ambito, estado: ESTADO_SOLICITUD[s.estado][0], decidio: s.decididaPor ?? '—', tiempo: horas === null ? `Esperando ${Math.max(1, Math.round((ahora - s.creada) / 3_600_000))} h` : `${horas} h` },
          sub: { perfil: this.app(p?.app ?? '') },
          tono: { estado: ESTADO_SOLICITUD[s.estado][1] },
          ord: { fecha: s.creada },
        };
      });

    const delegaciones: Fila[] = this.seg
      .delegaciones()
      .filter((d) => d.estado === 'vigente' && d.hasta > ahora && (!this.esOrg() || d.sub === this.yo()))
      .map((d) => {
        const i = this.idp.identidad(d.sub);
        const puede = (Object.keys(d.permisos) as (keyof PermisosDelegados)[]).filter((k) => d.permisos[k]).map((k) => NOMBRE_PERMISO_DELEGADO[k]);
        const perfiles = d.apps.map((a) => {
          const l = this.seg.perfilesDelegables(d).filter((p) => p.app === a).map((p) => p.nombre);
          return `${this.app(a)}: ${l.join(', ')}`;
        });
        return {
          id: d.id,
          v: { persona: i?.nombre ?? '—', unidad: d.unidad, puede: puede.join(', ') || 'Solo ver', perfiles: perfiles.join(' · ') || '—', tipos: d.tipos.map(nombreTipo).join(', '), vence: fecha(d.hasta), por: d.otorgadoPor },
          sub: { persona: i?.cargo ?? '' },
          tono: { vence: d.hasta - ahora < 30 * DIA ? 'aviso' : 'neutra' },
          ord: { vence: d.hasta },
        };
      });

    return [
      { id: 'vigentes', t: 'Accesos vigentes', icono: 'llave', desc: 'Quién tiene qué perfil, en qué aplicativo y con qué ámbito. Base de la revisión periódica de accesos.', periodo: false, orden: 'persona', filas: vigentes, cols: [{ id: 'persona', t: 'Persona', movil: true }, { id: 'app', t: 'Aplicativo', movil: true }, { id: 'perfil', t: 'Perfil' }, { id: 'nivel', t: 'Nivel', movil: true }, { id: 'ambito', t: 'Ámbito' }, { id: 'desde', t: 'Desde' }, { id: 'por', t: 'Otorgado por' }] },
      { id: 'privilegiadas', t: 'Cuentas privilegiadas', icono: 'escudo', desc: 'Personas con perfiles del sistema de seguridad. Deben usar aplicación autenticadora.', periodo: false, orden: 'persona', filas: privilegiadas, cols: [{ id: 'persona', t: 'Persona', movil: true }, { id: 'perfiles', t: 'Perfiles de seguridad', movil: true }, { id: 'exige', t: 'Autenticador' }, { id: 'factor', t: 'Segundo factor', movil: true }, { id: 'ingreso', t: 'Último ingreso' }, { id: 'estado', t: 'Estado' }] },
      { id: 'inactivas', t: 'Cuentas inactivas', icono: 'reloj', desc: 'Cuentas activas que pasaron el límite de días sin ingresar de su política. Candidatas a suspender.', periodo: false, orden: 'dias', filas: inactivas, cols: [{ id: 'persona', t: 'Persona', movil: true }, { id: 'tipo', t: 'Tipo' }, { id: 'unidad', t: 'Unidad' }, { id: 'ingreso', t: 'Último ingreso' }, { id: 'dias', t: 'Sin ingresar', movil: true }, { id: 'limite', t: 'Límite' }, { id: 'sugerido', t: 'Sugerido', movil: true }] },
      { id: 'fallidos', t: 'Fallidos y bloqueos', icono: 'candado', desc: 'Intentos de ingreso fallidos y bloqueos por persona en el periodo.', periodo: true, orden: 'ultimo', filas: fallidos, cols: [{ id: 'persona', t: 'Persona', movil: true }, { id: 'fallidos', t: 'Fallidos', movil: true }, { id: 'bloqueos', t: 'Bloqueos' }, { id: 'ultimo', t: 'Último intento' }, { id: 'ip', t: 'Último origen' }, { id: 'ahora', t: 'Ahora', movil: true }] },
      { id: 'cambios', t: 'Cambios de accesos', icono: 'historial', desc: 'Altas, bajas, suspensiones, perfiles dados o quitados, responsables de accesos, estructura y políticas.', periodo: true, orden: 'fecha', filas: cambios, cols: [{ id: 'fecha', t: 'Fecha', movil: true }, { id: 'evento', t: 'Evento', movil: true }, { id: 'quien', t: 'Quién' }, { id: 'sobre', t: 'Sobre', movil: true }, { id: 'detalle', t: 'Detalle' }, { id: 'cambio', t: 'Antes → después' }] },
      { id: 'negados', t: 'Accesos negados', icono: 'prohibido', desc: 'Acciones que la autorización negó y credenciales rechazadas por el seg-api.', periodo: true, orden: 'fecha', filas: negados, cols: [{ id: 'fecha', t: 'Fecha', movil: true }, { id: 'evento', t: 'Evento', movil: true }, { id: 'quien', t: 'Quién', movil: true }, { id: 'app', t: 'Aplicativo' }, { id: 'detalle', t: 'Detalle' }] },
      { id: 'solicitudes', t: 'Solicitudes de acceso', icono: 'enviar', desc: 'Pedidos de acceso, cómo se resolvieron, quién decidió y cuánto tardó.', periodo: true, orden: 'fecha', filas: solicitudes, cols: [{ id: 'fecha', t: 'Pedida', movil: true }, { id: 'persona', t: 'Para', movil: true }, { id: 'perfil', t: 'Perfil' }, { id: 'ambito', t: 'Ámbito' }, { id: 'estado', t: 'Resultado', movil: true }, { id: 'decidio', t: 'Decidió' }, { id: 'tiempo', t: 'Tiempo' }] },
      { id: 'organizadores', t: 'Responsables de accesos vigentes', icono: 'edificio', desc: 'Administración delegada: qué unidad, qué puede hacer, qué perfiles puede dar y hasta cuándo.', periodo: false, orden: 'vence', filas: delegaciones, cols: [{ id: 'persona', t: 'Organizador', movil: true }, { id: 'unidad', t: 'Oficina', movil: true }, { id: 'puede', t: 'Puede' }, { id: 'perfiles', t: 'Perfiles que puede dar' }, { id: 'tipos', t: 'Tipos' }, { id: 'vence', t: 'Vence', movil: true }, { id: 'por', t: 'Nombrado por' }] },
    ];
  });
  protected readonly actual = computed(() => this.reportes().find((r) => r.id === this.sel()) ?? this.reportes()[0]);

  private readonly cacheCols = new Map<string, Columna<Fila>[]>();
  protected columnasDe(r: Reporte): Columna<Fila>[] {
    let c = this.cacheCols.get(r.id);
    if (!c) {
      c = r.cols.map((d) => ({ id: d.id, titulo: d.t, movil: d.movil, valor: (f: Fila) => f.v[d.id] ?? '—', sub: (f: Fila) => f.sub?.[d.id] ?? '', tono: (f: Fila) => f.tono?.[d.id] ?? null, orden: (f: Fila) => f.ord?.[d.id] ?? f.v[d.id] ?? '' }));
      this.cacheCols.set(r.id, c);
    }
    return c;
  }

  ngOnInit(): void {
    this.ui.fijar('Reportes de auditoría', [MIGA_ADMIN, { t: 'Reportes de auditoría' }]);
  }

  protected exportar(r: Reporte): void {
    const filas = r.filas.map((f) => r.cols.map((c) => [f.v[c.id] ?? '', f.sub?.[c.id]].filter(Boolean).join(' · ')));
    this.exportador.csv(r.t, r.cols.map((c) => c.t), filas, {
      archivo: `reporte-${r.id}-sgi-pae`,
      unidad: this.esOrg() ? this.unidad() : undefined,
      detalle: `Exportó el reporte ${r.t} (${r.filas.length} filas${r.periodo ? `, ${this.periodoTexto().toLowerCase()}` : ''}).`,
      aviso: `Se exportó ${r.t} con ${r.filas.length} filas.`,
    });
  }
}
