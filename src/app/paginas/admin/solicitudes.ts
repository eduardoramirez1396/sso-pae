import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Icono } from '../../ui/icono';
import { Cifra, Encabezado } from '../../ui/comunes';
import { Secciones } from '../../ui/secciones';
import { Columna, Tabla } from '../../ui/tabla';
import { OpcionSelector, Selector } from '../../ui/selector';
import { AreaTexto } from '../../ui/area-texto';
import { Idp } from '../../nucleo/idp';
import { SegApi } from '../../nucleo/seg-api';
import { Vigilante } from '../../nucleo/vigilante';
import { Acciones } from '../../nucleo/acciones';
import { Interfaz, ItemMenu, Refs } from '../../nucleo/ui-estado';
import { DIA, fechaHora, hace, Reloj } from '../../nucleo/reloj';
import { ambitoDe, nombreTipo } from '../../nucleo/semilla';
import { EstadoSolicitud, Identidad, SolicitudAcceso, Tono } from '../../nucleo/modelo';
import { Origenes } from '../../nucleo/origen';

const MIGA_ADMIN = { t: 'Administración', url: '/admin' };
export const ESTADO_SOLICITUD: Record<EstadoSolicitud, [string, Tono]> = {
  pendiente: ['Pendiente', 'info'],
  aprobada: ['Aprobada', 'ok'],
  rechazada: ['Rechazada', 'peligro'],
  cancelada: ['Cancelada', 'neutra'],
};

type Pestana = 'accesos' | 'altas' | 'historial';

// =====================================================================
// Solicitudes de acceso (consola)
// =====================================================================
@Component({
  selector: 'app-solicitudes',
  imports: [Encabezado, Cifra, Tabla, Icono, Secciones],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado titulo="Por aprobar" [sub]="esOrg() ? 'Lo que espera tu decisión en ' + unidad() + '. Quien pide o recibe un acceso nunca puede aprobarlo.' : 'Todo lo que espera una decisión, en un solo lugar. Quien pide o recibe un acceso nunca puede aprobarlo.'" />
    <app-secciones seccion="aprobar" activa="pedidos" />

    <div class="escalonar mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
      <app-cifra etiqueta="Accesos por decidir" [valor]="cifras().porDecidir" icono="llave" tono="info" url="/admin/solicitudes" [q]="{ vista: 'accesos' }" [nota]="cifras().pendientes + ' pendientes en total'" />
      <app-cifra etiqueta="Altas por aprobar" [valor]="cifras().altas" icono="usuario-check" tono="aviso" url="/admin/solicitudes" [q]="{ vista: 'altas' }" nota="Cuentas pedidas por responsables de accesos" />
      <app-cifra etiqueta="Aprobadas" [valor]="cifras().aprobadas" icono="check" tono="ok" url="/admin/solicitudes" [q]="{ vista: 'historial' }" nota="Últimos 30 días" />
      <app-cifra etiqueta="Rechazadas" [valor]="cifras().rechazadas" icono="prohibido" tono="peligro" url="/admin/solicitudes" [q]="{ vista: 'historial' }" nota="Últimos 30 días" />
    </div>

    <div class="pestanas mt-6" role="tablist" aria-label="Tipo de solicitud">
      @for (t of pestanas(); track t.id) {
        <button type="button" role="tab" class="pestana" [class.activa]="pestana() === t.id" [attr.aria-selected]="pestana() === t.id" (click)="pestana.set(t.id)">
          <app-icono [n]="t.icono" [tam]="16" />{{ t.t }}<span class="contador">{{ t.n }}</span>
        </button>
      }
    </div>

    <div class="mt-4">
      @switch (pestana()) {
        @case ('accesos') {
          <app-tabla [filas]="pendientes()" [columnas]="colAccesos" [idFila]="idSol" [acciones]="accAccesos" buscador="Buscar por persona, perfil o ámbito" ordenInicial="fecha" [descendente]="true" vacio="No hay solicitudes pendientes. Todo al día." (accion)="alAccion($event)" (abrir)="verPersona($event.sub)" />
        }
        @case ('altas') {
          <app-tabla [filas]="altas()" [columnas]="colAltas" [idFila]="idIdentidad" [acciones]="accAltas" buscador="Buscar por persona o unidad" ordenInicial="fecha" [descendente]="true" vacio="No hay altas por aprobar." (accion)="alAccionAlta($event)" (abrir)="verPersona($event.sub)" />
        }
        @case ('historial') {
          <app-tabla [filas]="historial()" [columnas]="colHistorial" [idFila]="idSol" buscador="Buscar por persona, perfil o quién decidió" ordenInicial="decidida" [descendente]="true" vacio="Todavía no hay solicitudes decididas." (abrir)="verPersona($event.sub)" />
        }
      }
    </div>
  `,
})
export class SolicitudesPagina implements OnInit {
  private readonly idp = inject(Idp);
  private readonly seg = inject(SegApi);
  private readonly vig = inject(Vigilante);
  private readonly acc = inject(Acciones);
  private readonly refs = inject(Refs);
  private readonly router = inject(Router);
  private readonly ui = inject(Interfaz);
  private readonly reloj = inject(Reloj);
  /** Pestaña pedida por la dirección (?vista=altas). */
  readonly vista = input<string>();
  protected readonly pestana = linkedSignal<Pestana>(() => (this.vista() === 'altas' || this.vista() === 'historial' ? this.vista() : 'accesos') as Pestana);
  private readonly yo = computed(() => this.idp.personaActual()?.sub ?? '');
  protected readonly esOrg = computed(() => this.vig.contexto().rol === 'organizador');
  protected readonly unidad = computed(() => this.vig.contexto().unidad ?? '');
  private readonly visibles = computed(() => this.seg.solicitudesVisibles(this.yo()));
  protected readonly pendientes = computed(() => this.visibles().filter((s) => s.estado === 'pendiente'));
  protected readonly historial = computed(() => this.visibles().filter((s) => s.estado !== 'pendiente'));
  protected readonly altas = computed(() => this.seg.visiblesPara(this.yo()).filter((i) => i.estado === 'pendiente'));
  protected readonly cifras = computed(() => {
    const desde = this.reloj.ahora() - 30 * DIA;
    const h = this.historial().filter((s) => (s.decidida ?? 0) >= desde);
    return {
      porDecidir: this.pendientes().filter((s) => this.seg.puedeDecidir(this.yo(), s)).length,
      pendientes: this.pendientes().length,
      altas: this.altas().length,
      aprobadas: h.filter((s) => s.estado === 'aprobada').length,
      rechazadas: h.filter((s) => s.estado === 'rechazada').length,
    };
  });
  protected readonly pestanas = computed(() => [
    { id: 'accesos' as Pestana, t: 'Accesos pedidos', icono: 'llave', n: this.pendientes().length },
    { id: 'altas' as Pestana, t: 'Altas por aprobar', icono: 'usuario-check', n: this.altas().length },
    { id: 'historial' as Pestana, t: 'Historial', icono: 'historial', n: this.historial().length },
  ]);

  protected readonly idSol = (s: SolicitudAcceso) => s.id;
  protected readonly idIdentidad = (i: Identidad) => i.sub;

  private nombre(sub: string): string {
    return this.idp.identidad(sub)?.nombre ?? '—';
  }
  private perfilNombre(id: string): string {
    return this.seg.perfil(id)?.nombre ?? id;
  }
  private appDe(perfil: string): string {
    const app = this.seg.perfil(perfil)?.app ?? '';
    return this.idp.cliente(app)?.nombre ?? (app === 'consola' ? 'Consola del SSO' : app);
  }
  private quienPidio(s: SolicitudAcceso): string {
    return s.solicitante === s.sub ? 'La misma persona' : this.nombre(s.solicitante);
  }
  /** Por qué no puede decidir (o Puedes decidir). */
  protected motivo(s: SolicitudAcceso): string {
    const yo = this.yo();
    const choque = s.estado === 'pendiente' ? this.seg.combinacionProhibida(s.sub, s.perfil) : null;
    if (choque && this.seg.puedeDecidir(yo, s)) return `No se puede aprobar: ${this.seg.textoCombinacion(choque)} Solo queda rechazarla.`;
    if (this.seg.puedeDecidir(yo, s)) return 'Puedes decidir';
    if (s.sub === yo) return 'Es para ti: la decide otro administrador';
    if (s.solicitante === yo) return 'La pediste tú: la decide otra persona';
    if (this.seg.perfil(s.perfil)?.privilegiado) return 'Solo el Oficial de seguridad';
    return 'Fuera de tu unidad o de tus perfiles';
  }

  /** Versión corta, para la columna Tu decisión. */
  protected decision(s: SolicitudAcceso): string {
    const yo = this.yo();
    if (s.estado === 'pendiente' && this.seg.puedeDecidir(yo, s) && this.seg.combinacionProhibida(s.sub, s.perfil)) return 'Combinación prohibida';
    if (this.seg.puedeDecidir(yo, s)) return 'Puedes decidir';
    if (s.sub === yo) return 'Es para ti';
    if (s.solicitante === yo) return 'La pediste tú';
    if (this.seg.perfil(s.perfil)?.privilegiado) return 'Solo el Oficial';
    return 'Fuera de tu alcance';
  }

  protected readonly colAccesos: Columna<SolicitudAcceso>[] = [
    { id: 'persona', titulo: 'Para', valor: (s) => this.nombre(s.sub), sub: (s) => { const i = this.idp.identidad(s.sub); return i ? `${nombreTipo(i.tipo)} · ${i.unidad}` : ''; }, movil: true, orden: (s) => this.nombre(s.sub) },
    { id: 'decision', titulo: 'Tu decisión', valor: (s) => this.decision(s), tono: (s) => (this.decision(s) === 'Combinación prohibida' ? 'peligro' : this.seg.puedeDecidir(this.yo(), s) ? 'ok' : 'neutra'), movil: true },
    { id: 'perfil', titulo: 'Perfil pedido', valor: (s) => this.perfilNombre(s.perfil), sub: (s) => this.appDe(s.perfil), movil: true },
    { id: 'ambito', titulo: 'Ámbito', valor: (s) => s.ambito },
    { id: 'just', titulo: 'Justificación', valor: (s) => (s.justificacion.length > 64 ? s.justificacion.slice(0, 62) + '…' : s.justificacion) },
    { id: 'fecha', titulo: 'Pedida', valor: (s) => hace(s.creada, this.reloj.ahora()), sub: (s) => `por ${this.quienPidio(s)}`, orden: (s) => s.creada, movil: true },
  ];
  protected readonly accAccesos = (s: SolicitudAcceso): ItemMenu[] => {
    const puede = this.seg.puedeDecidir(this.yo(), s);
    const ayuda = puede ? undefined : this.motivo(s);
    const choque = puede && s.estado === 'pendiente' && !!this.seg.combinacionProhibida(s.sub, s.perfil);
    return [
      { id: 'aprobar-solicitud', etiqueta: 'Aprobar y dar acceso', icono: 'check', deshabilitado: !puede || choque, ayuda: choque ? this.motivo(s) : ayuda },
      { id: 'rechazar-solicitud', etiqueta: 'Rechazar', icono: 'prohibido', tono: 'peligro', deshabilitado: !puede, ayuda },
      { id: 'persona', etiqueta: 'Ver persona', icono: 'usuario' },
    ];
  };

  protected readonly colAltas: Columna<Identidad>[] = [
    { id: 'persona', titulo: 'Persona', valor: (i) => i.nombre, sub: (i) => i.correo, movil: true, orden: (i) => i.nombre },
    { id: 'tipo', titulo: 'Tipo', valor: (i) => nombreTipo(i.tipo), sub: (i) => i.cargo },
    { id: 'unidad', titulo: 'Unidad', valor: (i) => i.unidad, movil: true },
    { id: 'fecha', titulo: 'Pedida', valor: (i) => hace(i.creado, this.reloj.ahora()), sub: (i) => `por ${i.creadoPor}`, orden: (i) => i.creado },
    { id: 'accesos', titulo: 'Accesos pedidos', valor: (i) => this.seg.asignacionesDe(i.sub).map((a) => `${this.perfilNombre(a.perfil)} · ${a.ambito}`).join(', ') || 'Ninguno' },
    { id: 'estado', titulo: 'Estado', valor: () => 'Por aprobar', tono: () => 'info', movil: true },
  ];
  protected readonly accAltas = (_i: Identidad): ItemMenu[] => {
    const puede = this.vig.contexto().permisos.has('identidades.aprobar');
    const ayuda = puede ? undefined : 'Solo un administrador de accesos aprueba altas';
    return [
      { id: 'aprobar-alta', etiqueta: 'Aprobar alta', icono: 'usuario-check', deshabilitado: !puede, ayuda },
      { id: 'rechazar-alta', etiqueta: 'Rechazar alta', icono: 'prohibido', tono: 'peligro', deshabilitado: !puede, ayuda },
      { id: 'persona', etiqueta: 'Ver ficha', icono: 'usuario' },
    ];
  };

  protected readonly colHistorial: Columna<SolicitudAcceso>[] = [
    { id: 'decidida', titulo: 'Decidida', valor: (s) => fechaHora(s.decidida ?? s.creada), orden: (s) => s.decidida ?? s.creada },
    { id: 'persona', titulo: 'Para', valor: (s) => this.nombre(s.sub), sub: (s) => this.idp.identidad(s.sub)?.unidad ?? '', movil: true, orden: (s) => this.nombre(s.sub) },
    { id: 'perfil', titulo: 'Perfil', valor: (s) => this.perfilNombre(s.perfil), sub: (s) => `${this.appDe(s.perfil)} · ${s.ambito}`, movil: true },
    { id: 'estado', titulo: 'Resultado', valor: (s) => ESTADO_SOLICITUD[s.estado][0], tono: (s) => ESTADO_SOLICITUD[s.estado][1], movil: true },
    { id: 'quien', titulo: 'Decidió', valor: (s) => s.decididaPor ?? '—', sub: (s) => (s.decidida ? `en ${Math.max(1, Math.round((s.decidida - s.creada) / 3_600_000))} h` : '') },
    { id: 'comentario', titulo: 'Comentario', valor: (s) => s.comentario || '—' },
  ];

  ngOnInit(): void {
    this.ui.fijar('Por aprobar · Pedidos', [MIGA_ADMIN, { t: 'Por aprobar' }, { t: 'Pedidos' }]);
  }
  private readonly origenes = inject(Origenes);
  protected verPersona(sub: string): void {
    this.origenes.verPersona(sub);
  }
  protected alAccion(e: { id: string; fila: SolicitudAcceso }): void {
    if (e.id === 'persona') return this.verPersona(e.fila.sub);
    void this.router.navigateByUrl(this.origenes.conVolver(this.acc.url(e.id, e.fila.id)));
  }
  protected alAccionAlta(e: { id: string; fila: Identidad }): void {
    if (e.id === 'persona') return this.verPersona(e.fila.sub);
    void this.router.navigateByUrl(this.origenes.conVolver(this.acc.url(e.id, e.fila.sub)));
  }
}

// =====================================================================
// Solicitar acceso (portal: cualquier persona con sesión)
// =====================================================================
@Component({
  selector: 'app-mis-solicitudes',
  imports: [Encabezado, FormsModule, Selector, Icono, RouterLink, AreaTexto],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado titulo="Solicitar acceso" sub="Pide un perfil en un aplicativo. Lo decide un administrador de accesos o el responsable de accesos de tu unidad; te llega un aviso con la respuesta." />
    <div class="mt-5 grid gap-4 xl:grid-cols-2">
      <div class="columna space-y-4">
        <form class="tarjeta tarjeta-cuerpo space-y-4" (ngSubmit)="enviar()" novalidate>
          <h2 class="seccion-titulo flex items-center gap-2"><app-icono n="llave" [tam]="18" class="text-marca-600" /> Pedir un acceso</h2>
          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label class="etiqueta requerido" for="s-app">Aplicativo</label>
              <app-selector idCampo="s-app" placeholder="Elige el aplicativo" [opciones]="opcionesApp()" [valor]="appSel()" (valorChange)="elegirApp($event)" />
            </div>
            <div>
              <label class="etiqueta requerido" for="s-perfil">Perfil</label>
              <app-selector idCampo="s-perfil" [placeholder]="appSel() ? 'Elige el perfil' : 'Primero elige el aplicativo'" [opciones]="opcionesPerfil()" [(valor)]="perfil" [deshabilitado]="!appSel()" />
            </div>
            <div class="sm:col-span-2">
              <label class="etiqueta requerido" for="s-amb">Ámbito</label>
              <app-selector idCampo="s-amb" placeholder="Dónde lo necesitas" [opciones]="opcionesAmbito()" [(valor)]="ambito" [deshabilitado]="externo()" />
            </div>
            <div class="sm:col-span-2">
              <label class="etiqueta requerido" for="s-just">Para qué lo necesitas</label>
              <app-area-texto [valor]="justificacion" [min]="10" [max]="300" [textos]="ideas()" (elegido)="justificacion = $event">
                <textarea id="s-just" name="just" rows="3" maxlength="300" class="campo !h-auto py-2" [(ngModel)]="justificacion" placeholder="Ej.: reemplazo temporal de la coordinación técnica por vacaciones"></textarea>
              </app-area-texto>
            </div>
          </div>
          @if (perfilSel(); as p) {
            <p class="aviso-info"><app-icono n="info" [tam]="16" class="mt-0.5 shrink-0" /><span><b>{{ p.nombre }}:</b> {{ p.descripcion }} Incluye {{ p.permisos?.length ?? 0 }} permisos.</span></p>
          }
          @if (error()) {
            <p class="aviso-peligro"><app-icono n="alerta" />{{ error() }}</p>
          }
          <div class="flex justify-end">
            <button type="submit" class="btn-primario"><app-icono n="enviar" [tam]="16" /> Enviar solicitud</button>
          </div>
        </form>

        <section class="tarjeta tarjeta-cuerpo" aria-labelledby="ya-t">
          <h2 id="ya-t" class="seccion-titulo">Accesos que ya tienes</h2>
          <ul class="mt-3 grid gap-2 sm:grid-cols-2">
            @for (a of misAccesos(); track a.id) {
              <li class="flex h-full items-center gap-3 rounded-lg border border-linea px-3 py-2.5 text-[13px]">
                <span class="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-marca-50 text-marca-700"><app-icono n="check" [tam]="16" /></span>
                <span class="min-w-0"><b class="block truncate">{{ a.perfil }}</b><span class="block truncate text-[12px] text-tenue">{{ a.app }} · {{ a.ambito }}</span></span>
              </li>
            } @empty {
              <li class="text-[13px] text-tenue">Todavía no tienes accesos.</li>
            }
          </ul>
        </section>
      </div>

      <section class="tarjeta tarjeta-cuerpo" aria-labelledby="mis-t">
<div class="xl:sticky xl:top-20">
        <div class="flex items-center justify-between gap-2"><h2 id="mis-t" class="seccion-titulo">Mis solicitudes</h2><span class="i-neutra">{{ mias().length }}</span></div>
        <ul class="mt-3 space-y-2">
          @for (s of mias(); track s.id) {
            <li class="rounded-xl border border-linea p-3">
              <div class="flex flex-wrap items-center gap-2">
                <b class="text-[14px]">{{ perfilNombre(s.perfil) }}</b>
                <span [class]="'i-' + estado(s)[1]">{{ estado(s)[0] }}</span>
                <span class="ml-auto text-[12px] text-tenue">{{ s.id }} · {{ hace(s.creada) }}</span>
              </div>
              <p class="mt-0.5 text-[12.5px] text-tinta-2">{{ appDe(s.perfil) }} · {{ s.ambito }}{{ s.sub !== yo() ? ' · para ' + nombre(s.sub) : '' }}</p>
              <p class="mt-1.5 text-[12.5px] text-tenue">{{ s.justificacion }}</p>
              @if (s.estado !== 'pendiente') {
                <p class="mt-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[12.5px]"><b>{{ s.decididaPor }}</b> · {{ fh(s.decidida!) }}@if (s.comentario) {<br /><span class="text-tinta-2">{{ s.comentario }}</span>}</p>
              } @else {
                <div class="mt-2 flex items-center justify-between gap-2">
                  <span class="flex items-center gap-1.5 text-[12.5px] text-sky-700"><app-icono n="reloj" [tam]="14" /> Esperando decisión</span>
                  <a [routerLink]="cancelarUrl(s.id)" class="btn btn-sm">Cancelar</a>
                </div>
              }
            </li>
          } @empty {
            <li class="rounded-xl border border-dashed border-linea p-6 text-center text-[13px] text-tenue">Aún no pediste ningún acceso.</li>
          }
        </ul>
      </div>
</section>
    </div>
  `,
})
export class MisSolicitudes implements OnInit {
  private readonly idp = inject(Idp);
  private readonly seg = inject(SegApi);
  private readonly vig = inject(Vigilante);
  private readonly acc = inject(Acciones);
  private readonly ui = inject(Interfaz);
  private readonly reloj = inject(Reloj);
  /** Aplicativo que trae la dirección (?app=sgi-web), por ejemplo desde Sin perfil en el aplicativo. */
  readonly app = input<string>();
  protected readonly appSel = linkedSignal(() => this.app() ?? '');
  protected perfil = '';
  protected ambito = '';
  protected justificacion = '';
  protected readonly error = signal('');
  protected readonly yo = computed(() => this.idp.personaActual()?.sub ?? '');
  private readonly persona = computed(() => this.idp.personaActual());
  protected readonly externo = computed(() => this.persona()?.tipo === 'proveedor' || this.persona()?.tipo === 'miembro_cgc');
  protected readonly opcionesApp = computed<OpcionSelector[]>(() => {
    const t = this.persona()?.tipo;
    return this.idp
      .clientes()
      .filter((c) => c.estado === 'activo' && this.seg.catalogo().some((p) => p.app === c.clientId && !p.privilegiado && !!t && p.tipos.includes(t)))
      .map((c) => ({ valor: c.clientId, etiqueta: c.nombre, detalle: c.descripcion }));
  });
  protected readonly opcionesPerfil = computed<OpcionSelector[]>(() => {
    const t = this.persona()?.tipo;
    const ya = new Set(this.seg.asignacionesDe(this.yo()).map((a) => a.perfil));
    return this.seg
      .catalogo()
      .filter((p) => p.app === this.appSel() && !p.privilegiado && !!t && p.tipos.includes(t))
      .map((p) => ({ valor: p.id, etiqueta: p.nombre, detalle: ya.has(p.id) ? 'Ya lo tienes (puedes pedirlo para otro ámbito)' : p.descripcion }));
  });
  protected readonly opcionesAmbito = computed<OpcionSelector[]>(() => {
    const u = this.persona()?.unidad ?? '';
    const l = [...new Set([ambitoDe(u), ...this.seg.ambitos().filter((x) => this.seg.unidad(x)?.tipo !== 'empresa')])];
    return l.map((x) => ({ valor: x, etiqueta: x, detalle: x === ambitoDe(u) ? 'Tu unidad' : undefined }));
  });
  protected readonly mias = computed(() => this.seg.solicitudes().filter((s) => s.sub === this.yo() || s.solicitante === this.yo()));
  protected readonly misAccesos = computed(() =>
    this.seg.asignacionesDe(this.yo()).map((a) => {
      const p = this.seg.perfil(a.perfil);
      return { id: a.id, perfil: p?.nombre ?? a.perfil, app: p?.app === 'consola' ? 'Consola del SSO' : (this.idp.cliente(p?.app ?? '')?.nombre ?? ''), ambito: a.ambito };
    }),
  );

  ngOnInit(): void {
    this.ambito = ambitoDe(this.persona()?.unidad ?? '');
    this.ui.fijar('Solicitar acceso', [{ t: 'Mi espacio', url: '/inicio' }, { t: 'Solicitar acceso' }]);
  }
  protected perfilSel() {
    return this.perfil ? this.seg.perfil(this.perfil) : undefined;
  }
  /** Ideas de justificación según el perfil, el aplicativo y el ámbito elegidos (sugerencias simuladas). */
  protected ideas(): string[] {
    const perfil = this.perfilSel()?.nombre ?? 'este perfil';
    const amb = this.ambito.trim() || 'mi unidad';
    const app = this.idp.cliente(this.appSel())?.nombre ?? 'el aplicativo';
    return [
      `Reemplazo temporal del titular en ${amb} por vacaciones, del 15/12 al 31/12.`,
      `Asumo las funciones de ${perfil} en ${amb} por designación de mi jefatura (memorando).`,
      `Me incorporé hace poco a ${amb} y necesito este perfil para mis tareas diarias.`,
      `Encargatura de funciones mientras dura la licencia del responsable de ${amb}.`,
      `Apoyo temporal a ${amb} por alta carga de trabajo durante el cierre del mes.`,
      `Necesito consultar información de ${app} para elaborar los reportes de mi unidad.`,
      `Cambio de cargo: paso a cumplir las funciones de ${perfil}.`,
      `Debo registrar y dar seguimiento a los procesos que me asignaron en ${amb}.`,
      `Revisión y conformidad de los documentos que llegan a mi bandeja en ${app}.`,
    ];
  }
  protected elegirApp(v: string): void {
    this.appSel.set(v);
    this.perfil = '';
  }
  protected estado(s: SolicitudAcceso): [string, Tono] {
    return ESTADO_SOLICITUD[s.estado];
  }
  protected perfilNombre(id: string): string {
    return this.seg.perfil(id)?.nombre ?? id;
  }
  protected appDe(perfil: string): string {
    const app = this.seg.perfil(perfil)?.app ?? '';
    return this.idp.cliente(app)?.nombre ?? app;
  }
  protected nombre(sub: string): string {
    return this.idp.identidad(sub)?.nombre ?? '—';
  }
  protected hace(t: number): string {
    return hace(t, this.reloj.ahora());
  }
  protected fh(t: number): string {
    return fechaHora(t);
  }
  protected cancelarUrl(id: string): string {
    return this.acc.url('cancelar-solicitud', id, 'cuenta');
  }
  protected enviar(): void {
    this.error.set('');
    const yo = this.yo();
    const actor = this.vig.actor();
    if (!actor) return;
    if (!this.appSel()) return this.error.set('Elige el aplicativo.');
    if (!this.perfil) return this.error.set('Elige el perfil que necesitas.');
    if (!this.ambito.trim()) return this.error.set('Indica el ámbito donde lo necesitas.');
    if (this.justificacion.trim().length < 10) return this.error.set('Cuenta para qué lo necesitas (al menos 10 caracteres).');
    const amb = this.ambito.trim();
    if (this.seg.asignacionesDe(yo).some((a) => a.perfil === this.perfil && a.ambito === amb)) return this.error.set('Ya tienes ese perfil en ese ámbito.');
    if (this.seg.solicitudes().some((s) => s.estado === 'pendiente' && s.sub === yo && s.perfil === this.perfil && s.ambito === amb)) return this.error.set('Ya tienes una solicitud pendiente igual.');
    const choque = this.seg.combinacionProhibida(yo, this.perfil);
    if (choque) return this.error.set(this.seg.textoCombinacion(choque));
    let s;
    try {
      s = this.seg.solicitar({ sub: yo, perfil: this.perfil, ambito: amb, justificacion: this.justificacion.trim() }, actor);
    } catch (e) {
      return this.error.set(e instanceof Error ? e.message : 'No se pudo enviar la solicitud.');
    }
    this.ui.avisar(`Solicitud ${s.id} enviada. Te avisaremos cuando la decidan.`, 'ok');
    this.perfil = '';
    this.justificacion = '';
  }
}
