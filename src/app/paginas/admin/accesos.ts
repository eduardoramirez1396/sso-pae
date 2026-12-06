import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Icono } from '../../ui/icono';
import { Avatar, Cifra, Encabezado } from '../../ui/comunes';
import { Columna, Tabla } from '../../ui/tabla';
import { OpcionSelector, Selector } from '../../ui/selector';
import { AreaTexto } from '../../ui/area-texto';
import { CampoFecha } from '../../ui/fecha';
import { Ayuda, AYUDA } from '../../ui/ayuda';
import { Secciones } from '../../ui/secciones';
import { Idp } from '../../nucleo/idp';
import { SegApi } from '../../nucleo/seg-api';
import { Vigilante } from '../../nucleo/vigilante';
import { Acciones, BorradorAccesos, BorradorRenovacion } from '../../nucleo/acciones';
import { PasosAlta } from '../../ui/pasos-alta';
import { Borradores, Interfaz, ItemMenu, Refs } from '../../nucleo/ui-estado';
import { DIA, fecha, isoLocal, Reloj } from '../../nucleo/reloj';
import { nombreTipo, nombreTipoUnidad, TIPOS_USUARIO } from '../../nucleo/semilla';
import { Asignacion, Identidad, ReglaAcceso, TipoUsuarioId } from '../../nucleo/modelo';
import { Origenes } from '../../nucleo/origen';

const MIGA_ADMIN = { t: 'Administración', url: '/admin' };
const MIGA_ACC = { t: 'Accesos', url: '/admin/accesos' };
type Vista = 'todos' | 'por_vencer' | 'vencidos';
type FilaAcceso = Asignacion & { vigencia: 'vigente' | 'por_vencer' | 'vencido' };

// =====================================================================
// Accesos por persona: quién tiene qué, dónde y hasta cuándo
// =====================================================================
@Component({
  selector: 'app-accesos',
  imports: [Encabezado, Cifra, Tabla, Icono, RouterLink, Secciones],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado titulo="Accesos" [sub]="esOrg() ? 'Los accesos de ' + unidad() + ': quién puede hacer qué, dónde y hasta cuándo.' : 'Quién puede hacer qué, dónde y hasta cuándo. Elige abajo cómo quieres verlo.'">
      <a routerLink="/admin/accesos/dar" class="btn-primario"><app-icono n="llave" [tam]="16" /> Dar acceso</a>
    </app-encabezado>
    <app-secciones seccion="accesos" activa="persona" />

    <div class="escalonar mt-5 grid grid-cols-2 gap-3 lg:grid-cols-3">
      <app-cifra etiqueta="Accesos vigentes" [valor]="cifras().vigentes" icono="llave" url="/admin/accesos" [q]="{ vista: 'todos' }" [nota]="cifras().personas + ' personas con algún acceso'" />
      <app-cifra etiqueta="Por vencer" [valor]="cifras().porVencer" icono="reloj" tono="aviso" url="/admin/accesos" [q]="{ vista: 'por_vencer' }" nota="En los próximos 15 días" />
      <app-cifra etiqueta="Vencidos" [valor]="cifras().vencidos" icono="alerta" tono="peligro" url="/admin/accesos" [q]="{ vista: 'vencidos' }" nota="Ya no valen: renueva o quita" />
    </div>

    <div class="pestanas mt-6" role="tablist" aria-label="Vigencia">
      @for (t of pestanas(); track t.id) {
        <button type="button" role="tab" class="pestana" [class.activa]="vista() === t.id" [attr.aria-selected]="vista() === t.id" (click)="vista.set(t.id)">
          <app-icono [n]="t.icono" [tam]="16" />{{ t.t }}<span class="contador">{{ t.n }}</span>
        </button>
      }
    </div>

    <div class="mt-4">
      <app-tabla [filas]="filas()" [columnas]="columnas" [idFila]="idFila" [acciones]="acciones" buscador="Buscar por persona, cargo, perfil, sistema, ámbito u origen" [ordenInicial]="vista() === 'todos' ? 'desde' : 'vence'" [descendente]="vista() === 'todos'" [vacio]="vacio()" (accion)="alAccion($event)" (abrir)="verPersona($event.sub)" />
    </div>
  `,
})
export class AccesosPagina implements OnInit {
  private readonly seg = inject(SegApi);
  private readonly idp = inject(Idp);
  private readonly vig = inject(Vigilante);
  private readonly acc = inject(Acciones);
  private readonly refs = inject(Refs);
  private readonly borradores = inject(Borradores);
  private readonly router = inject(Router);
  private readonly ui = inject(Interfaz);
  private readonly reloj = inject(Reloj);
  readonly vistaQ = input<string>(undefined, { alias: 'vista' });
  protected readonly vista = linkedSignal<Vista>(() => (['todos', 'por_vencer', 'vencidos'].includes(this.vistaQ() ?? '') ? (this.vistaQ() as Vista) : 'todos'));
  protected readonly fecha = fecha;
  protected readonly esOrg = computed(() => this.vig.contexto().rol === 'organizador');
  protected readonly unidad = computed(() => this.vig.contexto().unidad ?? '');
  private readonly yo = computed(() => this.idp.personaActual()?.sub ?? '');

  /** Los accesos que este administrador puede ver (el responsable de accesos, solo los de su unidad). */
  private readonly todos = computed<FilaAcceso[]>(() => {
    const l = this.seg.accesosConEstado();
    if (!this.esOrg()) return l;
    const visibles = new Set(this.seg.visiblesPara(this.yo()).map((i) => i.sub));
    return l.filter((a) => visibles.has(a.sub));
  });
  protected readonly cifras = computed(() => {
    const l = this.todos();
    const vig = l.filter((a) => a.vigencia !== 'vencido');
    return { vigentes: vig.length, personas: new Set(vig.map((a) => a.sub)).size, porVencer: l.filter((a) => a.vigencia === 'por_vencer').length, vencidos: l.filter((a) => a.vigencia === 'vencido').length };
  });
  protected readonly pestanas = computed(() => {
    const c = this.cifras();
    return [
      { id: 'todos' as const, t: 'Vigentes', icono: 'llave', n: c.vigentes },
      { id: 'por_vencer' as const, t: 'Por vencer', icono: 'reloj', n: c.porVencer },
      { id: 'vencidos' as const, t: 'Vencidos', icono: 'alerta', n: c.vencidos },
    ];
  });
  protected readonly filas = computed(() => {
    const v = this.vista();
    const l = this.todos();
    if (v === 'por_vencer') return l.filter((a) => a.vigencia === 'por_vencer');
    if (v === 'vencidos') return l.filter((a) => a.vigencia === 'vencido');
    return l.filter((a) => a.vigencia !== 'vencido');
  });
  protected readonly vacio = computed(() => ({ todos: 'No hay accesos.', por_vencer: 'Ningún acceso vence en los próximos 15 días.', vencidos: 'No hay accesos vencidos.' })[this.vista()]);

  protected readonly idFila = (a: FilaAcceso) => a.id;
  protected readonly columnas: Columna<FilaAcceso>[] = [
    { id: 'persona', titulo: 'Persona', valor: (a) => this.idp.identidad(a.sub)?.nombre ?? a.sub, sub: (a) => { const i = this.idp.identidad(a.sub); return i ? nombreTipo(i.tipo) : ''; }, movil: true, orden: (a) => this.idp.identidad(a.sub)?.nombre ?? '' },
    { id: 'cargo', titulo: 'Cargo', valor: (a) => this.idp.identidad(a.sub)?.cargo || 'Sin cargo', sub: (a) => this.idp.identidad(a.sub)?.unidad ?? '' },
    { id: 'perfil', titulo: 'Perfil', valor: (a) => this.perfilNombre(a.perfil), movil: true },
    { id: 'sistema', titulo: 'Sistema', valor: (a) => this.appDe(a.perfil) },
    { id: 'ambito', titulo: 'Ámbito', valor: (a) => a.ambito },
    { id: 'vence', titulo: 'Vigencia', valor: (a) => this.venceTexto(a), sub: (a) => `Desde ${fecha(a.desde)}`, tono: (a) => (a.vigencia === 'vencido' ? 'peligro' : a.vigencia === 'por_vencer' ? 'aviso' : a.hasta ? 'neutra' : null), orden: (a) => a.hasta ?? Number.MAX_SAFE_INTEGER, movil: true },
    { id: 'origen', titulo: 'Origen', valor: (a) => this.seg.origenDe(a).texto, sub: (a) => this.seg.origenDe(a).detalle, tono: (a) => (a.reemplazo ? 'info' : null) },
  ];
  protected readonly acciones = (a: FilaAcceso): ItemMenu[] => {
    const i = this.idp.identidad(a.sub);
    const puede = !!i && this.seg.puede(this.yo(), 'accesos.asignar', i);
    const ayuda = puede ? undefined : a.sub === this.yo() ? 'Es tu propio acceso: lo cambia otro administrador' : 'Fuera de tu alcance';
    return [
      { id: 'r30', etiqueta: 'Renovar 30 días', icono: 'reloj', deshabilitado: !puede, ayuda },
      { id: 'r90', etiqueta: 'Renovar 90 días', icono: 'reloj', deshabilitado: !puede, ayuda },
      { id: 'r365', etiqueta: 'Renovar 1 año', icono: 'calendario', deshabilitado: !puede, ayuda },
      ...(a.hasta ? [{ id: 'r0', etiqueta: 'Quitar la fecha de fin', icono: 'check', deshabilitado: !puede || !!this.seg.perfil(a.perfil)?.privilegiado, ayuda: this.seg.perfil(a.perfil)?.privilegiado ? 'Un perfil privilegiado debe tener fecha de fin' : ayuda }] : []),
      { id: 'quitar-acceso', etiqueta: 'Quitar acceso', icono: 'prohibido', tono: 'peligro', deshabilitado: !puede, ayuda },
      { id: 'persona', etiqueta: 'Ver persona', icono: 'usuario' },
    ];
  };

  ngOnInit(): void {
    // Los accesos a grupos ahora viven en Automáticos.
    if (this.vistaQ() === 'grupos') void this.router.navigateByUrl('/admin/accesos/automaticos', { replaceUrl: true });
    this.ui.fijar('Accesos · Por persona', [MIGA_ADMIN, { t: 'Accesos' }]);
  }
  protected perfilNombre(id: string): string {
    return this.seg.perfil(id)?.nombre ?? id;
  }
  protected appDe(id: string): string {
    const p = this.seg.perfil(id);
    return p ? (this.idp.cliente(p.app)?.nombre ?? 'Consola del SSO') : '';
  }
  private venceTexto(a: FilaAcceso): string {
    if (!a.hasta) return 'Indefinida';
    const d = Math.ceil((a.hasta - this.reloj.ahora()) / DIA);
    if (d < 0) return `Venció hace ${-d} ${-d === 1 ? 'día' : 'días'}`;
    if (d <= 15) return `En ${d} ${d === 1 ? 'día' : 'días'}`;
    return fecha(a.hasta);
  }
  private readonly origenes = inject(Origenes);
  protected verPersona(sub: string): void {
    this.origenes.verPersona(sub);
  }
  protected ir(accion: string, id: string): void {
    void this.router.navigateByUrl(this.origenes.conVolver(this.acc.url(accion, id)));
  }
  protected alAccion(e: { id: string; fila: FilaAcceso }): void {
    if (e.id === 'persona') return this.verPersona(e.fila.sub);
    if (e.id.startsWith('r') && /^r\d+$/.test(e.id)) {
      const dias = Number(e.id.slice(1));
      const base = Math.max(this.reloj.ahora(), e.fila.hasta ?? 0);
      const b: BorradorRenovacion = { aid: e.fila.id, hasta: dias ? base + dias * DIA : undefined };
      return this.ir('renovar-acceso', this.borradores.guardar('renovacion', b));
    }
    this.ir(e.id, e.fila.id);
  }
}

// =====================================================================
// Accesos automáticos: llegan solos a un grupo o a quien ocupe un cargo
// =====================================================================
type FiltroAuto = 'todos' | 'grupo' | 'cargo' | 'retirados';

@Component({
  selector: 'app-accesos-automaticos',
  imports: [Encabezado, Icono, RouterLink, Secciones],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado titulo="Accesos" sub="Quién puede hacer qué, dónde y hasta cuándo. Elige abajo cómo quieres verlo.">
      @if (veCargos()) {
        <a routerLink="/admin/accesos/cargo" class="btn"><app-icono n="credencial" [tam]="16" /> Por cargo</a>
      }
      <a routerLink="/admin/accesos/dar" [queryParams]="{ modo: 'grupo' }" class="btn-primario"><app-icono n="usuarios" [tam]="16" /> Para un grupo</a>
    </app-encabezado>
    <app-secciones seccion="accesos" activa="automaticos" />

    <p class="mt-4 flex max-w-3xl gap-2 text-[13px] text-tinta-2"><app-icono n="info" [tam]="15" class="mt-0.5 shrink-0 text-tenue" /><span>Es la misma idea con dos formas de elegir a quién: <b>un grupo</b> (por ejemplo, todo el personal de las UT) o <b>un cargo</b> (por ejemplo, quien sea Supervisor de plantas). Quien entre después a ese grupo o cargo también lo recibe, sin pedirlo.</span></p>

    <div class="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Filtrar automáticos">
      @for (f of filtros(); track f.id) {
        <button type="button" role="tab" class="chip-filtro" [class.chip-sel]="filtro() === f.id" [attr.aria-selected]="filtro() === f.id" (click)="filtro.set(f.id)">{{ f.t }} <span class="text-tenue">{{ f.n }}</span></button>
      }
    </div>

    <div class="escalonar mt-4 grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
      @for (r of lista(); track r.id) {
        <article class="tarjeta tarjeta-cuerpo flex flex-col" [class.opacity-70]="r.estado !== 'vigente'">
          <div class="flex items-start gap-3">
            <span class="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-marca-50 text-marca-700"><app-icono [n]="r.cargos?.length ? 'credencial' : 'usuarios'" [tam]="20" /></span>
            <div class="min-w-0 flex-1">
              <b class="block truncate">{{ perfilNombre(r.perfil) }}</b>
              <small class="block truncate text-tenue">{{ appDe(r.perfil) }} · {{ r.id }}</small>
            </div>
            <span [class]="r.estado === 'vigente' ? 'i-ok' : 'i-neutra'">{{ r.estado === 'vigente' ? 'Vigente' : 'Retirado' }}</span>
          </div>
          <div class="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-[13px]">
            @if (r.cargos?.length) {
              <span class="text-tenue">Para quien sea </span><b>{{ r.cargos!.join(', ') }}</b>
            } @else {
              <span class="text-tenue">Para </span><b>{{ tiposTexto(r.tipos) }}</b><span class="text-tenue"> de </span><b>{{ r.unidades.join(', ') || 'todas las unidades' }}</b>
            }
          </div>
          <dl class="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[12.5px]">
            <dt class="text-tenue">Personas</dt><dd class="num">{{ accesosDe(r.id) }} con este acceso</dd>
            <dt class="text-tenue">Ámbito</dt><dd>{{ r.ambito === 'propia' ? 'La unidad de cada persona' : r.ambito }}</dd>
            <dt class="text-tenue">Vence</dt><dd>{{ r.hasta ? fecha(r.hasta) : 'Sin fecha de fin' }}</dd>
            <dt class="text-tenue">Nuevos</dt><dd>{{ r.automatica ? 'Les llega solo al entrar' : 'No (solo a quienes estaban)' }}</dd>
            <dt class="text-tenue">Motivo</dt><dd class="line-clamp-2">{{ r.motivo }}</dd>
            <dt class="text-tenue">Creado</dt><dd>{{ fecha(r.creada) }} · {{ r.creadaPor }}</dd>
          </dl>
          @if (r.estado === 'vigente') {
            <div class="mt-auto flex flex-wrap gap-2 pt-4">
              @if (r.cargos?.length && veCargos()) {
                <a routerLink="/admin/accesos/cargo" [queryParams]="{ cargo: r.cargos![0] }" class="btn btn-sm flex-1"><app-icono n="credencial" [tam]="15" /> Ver el cargo</a>
              }
              @if (puedeCambiar(r)) {
                <button type="button" class="btn btn-sm flex-1" (click)="ir('retirar-regla', r.id)"><app-icono n="pausa" [tam]="15" /> Dejar de dar</button>
                <button type="button" class="btn-peligro-suave btn-sm flex-1" (click)="ir('retirar-regla-quitar', r.id)"><app-icono n="prohibido" [tam]="15" /> Quitar a todos</button>
              }
            </div>
          }
        </article>
      } @empty {
        <div class="tarjeta tarjeta-cuerpo py-10 text-center lg:col-span-2 2xl:col-span-3">
          <span class="mx-auto inline-flex size-12 items-center justify-center rounded-2xl bg-marca-50 text-marca-700"><app-icono n="usuarios" [tam]="22" /></span>
          <p class="mt-2 font-medium">{{ filtro() === 'retirados' ? 'No hay automáticos retirados' : 'Aún no hay accesos automáticos' }}</p>
          @if (filtro() !== 'retirados') {
            <p class="mx-auto mt-1 max-w-md text-[13px] text-tenue">Con un automático das un perfil a muchas personas de una vez y también a quienes lleguen después.</p>
            <div class="mt-3 flex flex-wrap justify-center gap-2">
              <a routerLink="/admin/accesos/dar" [queryParams]="{ modo: 'grupo' }" class="btn-primario btn-sm"><app-icono n="usuarios" [tam]="15" /> Para un grupo</a>
              @if (veCargos()) {
                <a routerLink="/admin/accesos/cargo" class="btn btn-sm"><app-icono n="credencial" [tam]="15" /> Por cargo</a>
              }
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class AutomaticosPagina implements OnInit {
  private readonly seg = inject(SegApi);
  private readonly idp = inject(Idp);
  private readonly vig = inject(Vigilante);
  private readonly acc = inject(Acciones);
  private readonly router = inject(Router);
  private readonly ui = inject(Interfaz);
  readonly tipoQ = input<string>(undefined, { alias: 'tipo' });
  protected readonly filtro = linkedSignal<FiltroAuto>(() => (['grupo', 'cargo', 'retirados'].includes(this.tipoQ() ?? '') ? (this.tipoQ() as FiltroAuto) : 'todos'));
  protected readonly fecha = fecha;
  private readonly esOrg = computed(() => this.vig.contexto().rol === 'organizador');
  protected readonly veCargos = computed(() => this.vig.contexto().permisos.has('perfiles'));
  /** Las reglas que ve: todas, o solo las de su unidad si es responsable de accesos. */
  private readonly todas = computed(() => {
    const l = this.seg.reglas();
    const u = this.vig.contexto().unidad;
    return this.esOrg() ? l.filter((r) => !r.cargos?.length && r.unidades.length === 1 && r.unidades[0] === u) : l;
  });
  protected readonly filtros = computed(() => {
    const v = this.todas().filter((r) => r.estado === 'vigente');
    return [
      { id: 'todos' as const, t: 'Vigentes', n: v.length },
      { id: 'grupo' as const, t: 'Para un grupo', n: v.filter((r) => !r.cargos?.length).length },
      ...(this.esOrg() ? [] : [{ id: 'cargo' as const, t: 'Por cargo', n: v.filter((r) => r.cargos?.length).length }]),
      { id: 'retirados' as const, t: 'Retirados', n: this.todas().length - v.length },
    ];
  });
  protected readonly lista = computed(() => {
    const f = this.filtro();
    const l = this.todas();
    if (f === 'retirados') return l.filter((r) => r.estado !== 'vigente');
    const v = l.filter((r) => r.estado === 'vigente');
    return f === 'grupo' ? v.filter((r) => !r.cargos?.length) : f === 'cargo' ? v.filter((r) => r.cargos?.length) : v;
  });

  ngOnInit(): void {
    this.ui.fijar('Accesos · Automáticos', [MIGA_ADMIN, { t: 'Accesos', url: '/admin/accesos' }, { t: 'Automáticos' }]);
  }
  protected puedeCambiar(r: ReglaAcceso): boolean {
    return this.vig.contexto().permisos.has(r.cargos?.length ? 'cargos' : 'accesos.asignar');
  }
  protected perfilNombre(id: string): string {
    return this.seg.perfil(id)?.nombre ?? id;
  }
  protected appDe(id: string): string {
    const p = this.seg.perfil(id);
    return p ? (this.idp.cliente(p.app)?.nombre ?? 'Consola del SSO') : '';
  }
  protected tiposTexto(t: TipoUsuarioId[]): string {
    return t.length ? t.map((x) => nombreTipo(x)).join(', ') : 'Todos los tipos';
  }
  protected accesosDe(id: string): number {
    return this.seg.accesosDeRegla(id).length;
  }
  protected ir(accion: string, id: string): void {
    void this.router.navigateByUrl(this.acc.url(accion, id));
  }
}

// =====================================================================
// Dar acceso: a una persona, a varias o a un grupo entero
// =====================================================================
type Modo = 'grupo' | 'varias' | 'una';
type Vence = 'sin' | '30' | '90' | '180' | 'fecha';

const MOTIVOS = [
  'Nuevo aplicativo: acceso inicial para el personal que lo usará en su trabajo diario.',
  'Inicio de la campaña de supervisión: las UT necesitan registrar sus visitas a planta.',
  'Pedido por memorándum de la jefatura de la unidad.',
  'Reemplazo temporal por vacaciones o licencia del titular.',
  'Apoyo temporal por alta carga de trabajo durante el cierre de mes.',
  'Capacitación en el uso del aplicativo antes de su salida a producción.',
  'Cambio de funciones aprobado por su jefatura.',
  'Auditoría o revisión: acceso solo de consulta por un tiempo limitado.',
  'Implementación por etapas: primero las unidades territoriales, luego la sede.',
];

@Component({
  selector: 'app-dar-acceso',
  imports: [Encabezado, Icono, FormsModule, Selector, AreaTexto, Avatar, RouterLink, Ayuda, CampoFecha, PasosAlta],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (paraUna(); as i) {
      @if (recien()) {
        <app-encabezado [titulo]="'Qué podrá usar ' + i.nombre" sub="Su cuenta ya está creada. Elige sus aplicativos y perfiles; a la derecha ves cómo quedará antes de confirmar." />
        <app-pasos-alta class="mt-3 block" [paso]="2" />
      } @else {
        <app-encabezado [titulo]="'Dar acceso a ' + i.nombre" sub="Dos preguntas: qué acceso y hasta cuándo. A la derecha ves cómo quedará antes de confirmar." />
      }
    } @else {
      <app-encabezado titulo="Dar acceso" sub="Tres preguntas: qué acceso, a quién y hasta cuándo. A la derecha ves a quiénes les llegará antes de confirmar." />
    }
    @if (limites(); as l) {
      <p class="mt-3 flex gap-2 rounded-xl border border-marca-200 bg-marca-50/60 px-3 py-2.5 text-[13px] text-tinta-2"><app-icono n="candado" [tam]="15" class="mt-0.5 shrink-0 text-marca-700" /><span>Como responsable de accesos de <b>{{ l.unidad }}</b> puedes dar: {{ l.texto }}. Para otro perfil, pídelo a un administrador.</span></p>
    }

    <form class="mt-5 grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]" (ngSubmit)="continuar()" novalidate>
      <div class="columna space-y-4">
        @if (paraUna(); as i) {
          <section class="tarjeta flex flex-wrap items-center gap-3 p-4 animar-aparecer" aria-label="Persona elegida">
            <app-avatar [nombre]="i.nombre" [foto]="i.foto" [tam]="40" />
            <div class="min-w-0 flex-1">
              <p class="text-[12px] text-tenue">Para</p>
              <b class="block truncate text-[15px]">{{ i.nombre }}</b>
              <small class="block truncate text-tenue">{{ tipoNombre(i.tipo) }} · {{ i.unidad }}@if (i.cargo) { · {{ i.cargo }}} · {{ yaTiene() }} {{ yaTiene() === 1 ? 'acceso' : 'accesos' }} hoy</small>
              @if (puedeCorregir()) {
                <a [routerLink]="['/admin/identidades', refPersona(), 'editar']" [queryParams]="corregirQ()" fragment="ed-cuenta" class="enlace mt-0.5 inline-flex items-center gap-1 text-[12.5px]"><app-icono n="usuario" [tam]="13" /> Corregir tipo, unidad o cargo</a>
              }
            </div>
            @if (recien()) {
              <span class="i-ok inline-flex items-center gap-1"><app-icono n="check" [tam]="13" /> Cuenta creada</span>
            } @else {
              <button type="button" class="btn btn-sm" (click)="soltar.set(true)"><app-icono n="usuarios" [tam]="15" /> Elegir a otra persona</button>
            }
          </section>
          @if (sugeridos(); as sg) {
            <section class="animar-aparecer flex flex-wrap items-center gap-3 rounded-2xl border border-marca-200 bg-marca-50/70 p-4" aria-label="Sugerencias">
              <span class="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-marca-700 ring-1 ring-marca-200"><app-icono n="chispas" [tam]="18" /></span>
              <div class="min-w-0 flex-1 text-[13px]">
                <p class="font-medium text-marca-900">{{ sg.total === 1 ? 'Otra persona' : sg.total + ' personas' }} con {{ sg.base }} {{ sg.total === 1 ? 'usa' : 'suelen usar' }}:</p>
                <p class="mt-0.5 text-tinta-2">@for (x of sg.perfiles; track x.perfil.id; let ultimo = $last) {<b class="font-medium text-tinta">{{ x.perfil.nombre }}</b><span class="text-tenue">&nbsp;({{ nombreApp(x.perfil.app) }})</span>@if (!ultimo) {, }}</p>
              </div>
              @if (sg.listos) {
                <span class="i-ok inline-flex items-center gap-1"><app-icono n="check" [tam]="13" /> Marcados</span>
              } @else {
                <button type="button" class="btn-primario btn-sm" (click)="usarSugeridos()"><app-icono n="check" [tam]="15" /> Marcar lo sugerido</button>
              }
            </section>
          }
        }
        <!-- 1. Qué -->
        <section class="tarjeta tarjeta-cuerpo">
          <h2 class="seccion-titulo flex items-center gap-2"><span class="paso-num">1</span> ¿Qué acceso vas a dar?</h2>
          <div class="mt-3 grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
            <div>
              <label class="etiqueta requerido" for="d-app">Aplicativos</label>
              <app-selector idCampo="d-app" [multiple]="true" placeholder="Elige uno o varios" [opciones]="apps()" [valores]="appsSel()" (valoresChange)="elegirApps($event)" [invalido]="intento() && !appsSel().length" />
              @if (personaUna(); as pu) {
                <p class="mt-2 text-[12px] text-tenue">Solo aparecen los aplicativos con perfiles para <b class="font-medium text-tinta-2">{{ nombreTipo(pu.tipo) }}</b>.@if (otrasApps().length) { {{ otrasApps().join(', ').replace(ultimaComa, ' y ') }} {{ otrasApps().length === 1 ? 'tiene' : 'tienen' }} perfiles para otros tipos de usuario.}</p>
              }
              <p class="mt-2 text-[12px] text-tenue">¿Es un aplicativo nuevo? Primero regístralo en <a routerLink="/admin/aplicativos/nuevo" class="enlace">Aplicativos</a> con sus perfiles.</p>
            </div>
            <div>
              <span class="etiqueta requerido">Perfiles</span>
              @if (!appsSel().length) {
                <p class="rounded-xl border border-dashed border-linea px-3 py-4 text-center text-[13px] text-tenue">Elige primero uno o varios aplicativos.</p>
              } @else {
                <p class="-mt-0.5 mb-2 text-[12px] text-tenue">Marca uno o varios perfiles de cada aplicativo. Todo se da de una vez.</p>
                @for (g of gruposPerfiles(); track g.app) {
                @if (appsSel().length > 1) {
                  <p class="mt-3 mb-1.5 flex items-center gap-1.5 text-[12.5px] font-semibold text-tinta-2 first:mt-0"><app-icono n="capas" [tam]="14" class="text-tenue" />{{ g.nombre }}<span class="font-normal text-tenue">· {{ g.marcados }} de {{ g.perfiles.length }}</span></p>
                }
                <div class="grid gap-2" role="group" [attr.aria-label]="'Perfiles de ' + g.nombre">
                  @for (p of g.perfiles; track p.id) {
                    @let marcado = sel().includes(p.id);
                    <button type="button" role="checkbox" [attr.aria-checked]="marcado" class="flex items-start gap-3 rounded-xl border p-2.5 text-left transition-colors" [class.border-marca-400]="marcado" [class.bg-marca-50]="marcado" [class.border-linea]="!marcado" [class.hover:bg-slate-50]="!marcado" (click)="alternarPerfil(p.id)">
                      <span class="mt-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded border text-white" [class.border-marca-600]="marcado" [class.bg-marca-600]="marcado" [class.border-slate-300]="!marcado">@if (marcado) {<app-icono n="check" [tam]="12" />}</span>
                      <span class="min-w-0"><b class="block text-[13.5px]">{{ p.nombre }}@if (tienePerfil(p.id)) { <span class="i-neutra ml-1 align-[1px] !text-[11px]">Ya lo tiene</span> }</b><span class="block text-[12px] leading-snug text-tenue">{{ p.descripcion }}</span><span class="mt-0.5 block text-[11.5px] text-tenue">Para: {{ tiposTexto(p.tipos) }}</span></span>
                    </button>
                  } @empty {
                    <p class="text-[13px] text-tenue">Este aplicativo no tiene perfiles que puedas dar.</p>
                  }
                </div>
                }
                @if (choque()) {
                  <p class="aviso-peligro mt-2 animar-aparecer"><app-icono n="alerta" /><span>{{ choque() }}</span></p>
                }
                @if (hayPrivilegiados()) {
                  <p class="mt-2 flex gap-1.5 text-[12px] text-tenue"><app-icono n="candado" [tam]="13" class="mt-0.5 shrink-0" />Los perfiles del sistema de seguridad no salen aquí: se dan uno por uno desde la ficha de la persona.</p>
                }
              }
            </div>
          </div>
        </section>

        <!-- 2. A quién -->
        @if (!paraUna()) {
        <section class="tarjeta tarjeta-cuerpo">
          <h2 class="seccion-titulo flex items-center gap-2"><span class="paso-num">2</span> ¿A quién?</h2>
          <div class="mt-3 grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="A quién">
            @for (m of MODOS; track m.id) {
              <button type="button" role="radio" [attr.aria-checked]="modo() === m.id" class="flex items-center gap-3 rounded-xl border p-3 text-left transition-colors" [class.border-marca-400]="modo() === m.id" [class.bg-marca-50]="modo() === m.id" [class.ring-2]="modo() === m.id" [class.ring-marca-100]="modo() === m.id" [class.border-linea]="modo() !== m.id" [class.hover:bg-slate-50]="modo() !== m.id" (click)="modo.set(m.id)">
                <span class="inline-flex size-9 shrink-0 items-center justify-center rounded-lg" [class.bg-marca-600]="modo() === m.id" [class.text-white]="modo() === m.id" [class.bg-slate-100]="modo() !== m.id"><app-icono [n]="m.icono" [tam]="18" /></span>
                <span class="min-w-0"><b class="block text-[13.5px]">{{ m.t }}</b><span class="block text-[12px] leading-snug text-tenue">{{ m.d }}</span></span>
              </button>
            }
          </div>

          @switch (modo()) {
            @case ('grupo') {
              <div class="mt-4 space-y-4">
                <div>
                  <span class="etiqueta">Tipo de usuario</span>
                  <div class="flex flex-wrap gap-1.5">
                    @for (t of tiposDisponibles(); track t.id) {
                      <button type="button" class="permiso-chip" [class.activo]="tipos().includes(t.id)" [attr.aria-pressed]="tipos().includes(t.id)" (click)="alternarTipo(t.id)">
                        @if (tipos().includes(t.id)) {<app-icono n="check" [tam]="13" />}{{ t.nombre }}
                      </button>
                    }
                  </div>
                </div>
                <div>
                  <span class="etiqueta">¿De qué unidades?</span>
                  @if (esOrg()) {
                    <p class="text-[13px]"><app-icono n="edificio" [tam]="14" class="mr-1 align-[-2px] text-marca-700" /> Solo <b>{{ unidadOrg() }}</b> (tu unidad).</p>
                  } @else {
                    <div class="mb-2 flex flex-wrap gap-1.5">
                      @for (r of RAPIDOS; track r.id) {
                        <button type="button" class="chip-filtro" [class.activo]="rapidoActivo(r.id)" (click)="aplicarRapido(r.id)">{{ r.t }}</button>
                      }
                    </div>
                    <app-selector idCampo="d-unidades" [multiple]="true" placeholder="O elige unidades una por una" [opciones]="unidadesOpc()" [valores]="unidades()" (valoresChange)="unidades.set($event)" />
                    <p class="mt-1 text-[12px] text-tenue">Sin unidades elegidas = todas. Elegir Sede central incluye a las unidades que dependen de ella.</p>
                  }
                </div>
                <label class="flex items-start gap-2.5 rounded-xl border border-linea bg-slate-50/60 p-3 text-[13.5px]">
                  <input type="checkbox" name="automatica" class="mt-0.5 size-4 accent-marca-600" [ngModel]="automatica()" (ngModelChange)="automatica.set($event)" />
                  <span><b>Dar también a quienes se registren después en este grupo</b><span class="block text-[12.5px] text-tenue">Así no hay que acordarse: la persona nueva lo recibe al crear su cuenta, con su registro en la bitácora.</span></span>
                </label>
              </div>
            }
            @case ('varias') {
              <div class="mt-4 space-y-3">
                <div>
                  <label class="etiqueta requerido" for="d-varias">Personas</label>
                  <app-selector idCampo="d-varias" [multiple]="true" placeholder="Busca por nombre, usuario o unidad" [opciones]="opcionesPersonas()" [valores]="subs()" (valoresChange)="subs.set($event)" [invalido]="intento() && !subs().length" />
                </div>
                @if (!esOrg()) {
                  <div class="flex flex-wrap items-center gap-2 text-[12.5px]">
                    <span class="text-tenue">Agregar de una vez a todos los de:</span>
                    @for (u of unidadesConGente(); track u) {
                      <button type="button" class="chip-filtro !py-1" (click)="agregarUnidad(u)"><app-icono n="mas" [tam]="12" /> {{ u }}</button>
                    }
                  </div>
                }
              </div>
            }
            @case ('una') {
              <div class="mt-4 max-w-lg">
                <label class="etiqueta requerido" for="d-una">Persona</label>
                <app-selector idCampo="d-una" placeholder="Busca por nombre, usuario o unidad" [opciones]="opcionesPersonas()" [valor]="una()" (valorChange)="una.set($event)" [invalido]="intento() && !una()" [agregar]="puedeRegistrar() ? 'Como usuario nuevo. Luego vuelves aquí con lo que ya elegiste.' : null" (agregado)="registrar($event)" />
              </div>
            }
          }
        </section>
        }

        <!-- 3. Dónde y hasta cuándo -->
        <section class="tarjeta tarjeta-cuerpo">
          <h2 class="seccion-titulo flex items-center gap-2"><span class="paso-num">{{ paraUna() ? 2 : 3 }}</span> ¿Dónde aplica y hasta cuándo?</h2>
          <div class="mt-3 grid gap-4 md:grid-cols-2">
            <div>
              <span class="etiqueta flex items-center gap-1.5">Ámbito <app-ayuda titulo="Ámbito" [texto]="AYUDA.ambito" /></span>
              <label class="flex items-start gap-2 py-1 text-[13.5px]"><input type="radio" name="ambito" class="mt-0.5 size-4 accent-marca-600" value="propia" [ngModel]="ambitoModo()" (ngModelChange)="ambitoModo.set($event)" /><span>@if (personaUna(); as u) {<b>Su unidad: {{ u.unidad }}</b>} @else {<b>La unidad de cada persona</b>} <span class="i-ok ml-1">Recomendado</span><span class="block text-[12px] text-tenue">{{ personaUna() ? 'Verá y trabajará solo con lo de su unidad.' : 'Cada uno ve solo lo de su unidad.' }}</span></span></label>
              @if (!esOrg()) {
                <label class="flex items-start gap-2 py-1 text-[13.5px]"><input type="radio" name="ambito" class="mt-0.5 size-4 accent-marca-600" value="fijo" [ngModel]="ambitoModo()" (ngModelChange)="ambitoModo.set($event)" /><span><b>{{ personaUna() ? 'Otra unidad' : 'Un ámbito fijo para todos' }}</b></span></label>
                @if (ambitoModo() === 'fijo') {
                  <div class="mt-1 pl-6"><app-selector idCampo="d-ambito" placeholder="Elige el ámbito" [opciones]="ambitosOpc()" [valor]="ambitoFijo()" (valorChange)="ambitoFijo.set($event)" [invalido]="intento() && !ambitoFijo()" /></div>
                }
              }
            </div>
            <div>
              <span class="etiqueta">Vence</span>
              <div class="flex flex-wrap gap-1.5">
                @for (v of VENCE; track v.id) {
                  <button type="button" class="chip-filtro" [class.activo]="vence() === v.id" (click)="vence.set(v.id)">{{ v.t }}</button>
                }
              </div>
              @if (vence() === 'fecha') {
                <app-fecha class="mt-2 block max-w-52" etiqueta="Fecha en que vence" [min]="manana" [valor]="fechaFin()" (valorChange)="fechaFin.set($event)" [invalido]="intento() && !hasta()" />
              }
              <p class="mt-2 text-[12px] text-tenue">{{ hasta() ? 'El ' + fecha(hasta()!) + ' deja de valer solo. Te avisamos 15 días antes para renovarlo.' : 'Queda hasta que alguien lo quite. Para accesos temporales, pon una fecha.' }}</p>
            </div>
          </div>
          <div class="mt-4">
            <label class="etiqueta requerido" for="d-motivo">Motivo</label>
            <app-area-texto [valor]="motivo()" [min]="10" [max]="300" [textos]="MOTIVOS" (elegido)="motivo.set($event)">
              <textarea id="d-motivo" name="motivo" class="campo min-h-20" maxlength="300" placeholder="Ej.: nuevo aplicativo de supervisión para las unidades territoriales" [ngModel]="motivo()" (ngModelChange)="motivo.set($event)" [attr.aria-invalid]="intento() && motivo().trim().length < 10"></textarea>
            </app-area-texto>
          </div>
        </section>

      </div>

      <!-- Vista previa -->
      <aside class="tarjeta tarjeta-cuerpo" aria-label="A quiénes les llegará" aria-live="polite">
<div class="space-y-4 xl:sticky xl:top-20">
        <p class="ey">Así quedará</p>
        <div class="rounded-2xl bg-marca-50 p-4">
          <p class="text-[34px] leading-none font-semibold text-marca-800 num">{{ resumen().dar }}</p>
          <p class="mt-1 text-[13.5px] text-marca-900">{{ resumen().dar === 1 ? 'persona recibirá' : 'personas recibirán' }} <b>{{ nombresSel() || 'el perfil' }}</b></p>
          @if (appSel(); as a) {
            <p class="text-[12px] text-marca-800/80">en {{ a }}</p>
          }
          @if (sel().length > 1 && resumen().accesos) {
            <p class="mt-1 text-[12px] text-marca-800/80">{{ resumen().accesos }} {{ resumen().accesos === 1 ? 'acceso' : 'accesos' }} en total</p>
          }
        </div>
        @if (resumen().ya || resumen().no) {
          <div class="grid grid-cols-2 gap-2 text-[12.5px]">
            <div class="rounded-xl border border-linea p-2.5"><b class="num block text-[16px]">{{ resumen().ya }}</b><span class="text-tenue">{{ sel().length > 1 ? 'ya los tienen' : 'ya lo tienen' }} (se omiten)</span></div>
            <div class="rounded-xl border border-linea p-2.5"><b class="num block text-[16px]">{{ resumen().no }}</b><span class="text-tenue">no pueden recibirlo</span></div>
          </div>
        }
        @if (destinos().length) {
          <ul class="divide-y divide-linea rounded-xl border border-linea">
            @for (d of destinos().slice(0, 7); track d.sub) {
              <li class="flex items-center gap-2.5 px-3 py-2">
                <app-avatar [nombre]="nombre(d.sub)" [tam]="28" />
                <span class="min-w-0 flex-1"><b class="block truncate text-[13px]">{{ nombre(d.sub) }}</b><small class="block truncate text-tenue" [title]="d.texto">{{ d.texto }}</small></span>
                <span [class]="d.estado === 'dar' ? 'i-ok' : d.estado === 'ya' ? 'i-neutra' : 'i-aviso'">{{ d.estado === 'dar' ? 'Recibe' : d.estado === 'ya' ? 'Ya tiene' : 'No' }}</span>
              </li>
            }
            @if (destinos().length > 7) {
              <li class="px-3 py-2 text-center text-[12.5px] text-tenue">y {{ destinos().length - 7 }} más</li>
            }
          </ul>
        } @else {
          <p class="rounded-xl border border-dashed border-linea px-3 py-6 text-center text-[13px] text-tenue">{{ choque() ? 'Quita uno de los perfiles que no se pueden dar juntos.' : 'Elige los perfiles y a quién para ver la lista.' }}</p>
        }
        <dl class="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 border-t border-linea pt-3 text-[12.5px]">
          <dt class="text-tenue">Ámbito</dt><dd>{{ ambito() === 'propia' ? (personaUna() ? personaUna()!.unidad : 'La unidad de cada persona') : ambito() || '—' }}</dd>
          <dt class="text-tenue">Vence</dt><dd>{{ hasta() ? fecha(hasta()!) : 'Sin fecha de fin' }}</dd>
          @if (modo() === 'grupo') {
            <dt class="text-tenue">Nuevos</dt><dd>{{ automatica() ? 'Les llega solo' : 'No' }}</dd>
          }
        </dl>
      </div>
</aside>

      <div class="space-y-3 xl:col-span-2">
        @if (intento() && error()) {
          <p class="aviso-peligro animar-aparecer"><app-icono n="alerta" />{{ error() }}</p>
        }
        <div class="flex flex-wrap justify-end gap-2">
          <a [routerLink]="(regreso() ?? '/admin/accesos').split('?')[0]" [queryParams]="consulta(regreso())" class="btn">{{ recien() ? 'Lo haré después' : 'Cancelar' }}</a>
          <button type="submit" class="btn-primario">Revisar y dar acceso <app-icono n="chevron-der" [tam]="16" /></button>
        </div>
      </div>
    </form>
  `,
  styles: `
    .paso-num { display: inline-flex; width: 22px; height: 22px; align-items: center; justify-content: center; border-radius: 9999px; background: var(--color-marca-600); color: #fff; font-size: 12px; font-weight: 600; }
  `,
})
export class DarAcceso implements OnInit {
  private readonly seg = inject(SegApi);
  private readonly idp = inject(Idp);
  private readonly vig = inject(Vigilante);
  private readonly acc = inject(Acciones);
  private readonly borradores = inject(Borradores);
  private readonly router = inject(Router);
  private readonly ui = inject(Interfaz);
  private readonly reloj = inject(Reloj);
  readonly appQ = input<string>(undefined, { alias: 'app' });
  readonly modoQ = input<string>(undefined, { alias: 'modo' });
  /** Llega desde la ficha de una persona: ya viene elegida. */
  readonly personaQ = input<string>(undefined, { alias: 'persona' });
  /** Persona recién registrada desde aquí: vuelve ya elegida. */
  readonly nuevoQ = input<string>(undefined, { alias: 'nuevo' });
  /** Llega desde un perfil: ya viene marcado. */
  readonly perfilQ = input<string>(undefined, { alias: 'perfil' });
  protected readonly refPersona = computed(() => this.personaQ() ?? this.nuevoQ());
  /** Si se abrió desde otro módulo (un aplicativo, la ficha de una persona): Cancelar y el final vuelven ahí. */
  readonly origenQ = input<string>(undefined, { alias: 'origen' });
  private readonly origenesDar = inject(Origenes);
  protected readonly origen = computed(() => this.origenesDar.de(this.origenQ()));
  protected consulta(url: string | null): Record<string, string> | null {
    const q = url?.split('?')[1];
    return q ? Object.fromEntries(new URLSearchParams(q)) : null;
  }
  private readonly refs = inject(Refs);
  protected readonly fecha = fecha;
  protected readonly MOTIVOS = MOTIVOS;
  protected readonly AYUDA = AYUDA;
  protected readonly tipoNombre = nombreTipo;
  protected readonly MODOS: { id: Modo; t: string; d: string; icono: string }[] = [
    { id: 'grupo', t: 'Un grupo', d: 'Ej.: todo el personal de las UT', icono: 'usuarios' },
    { id: 'varias', t: 'Varias personas', d: 'Las eliges de una lista', icono: 'lista' },
    { id: 'una', t: 'Una persona', d: 'Un acceso puntual', icono: 'usuario' },
  ];
  protected readonly RAPIDOS = [
    { id: 'todas', t: 'Todas' },
    { id: 'ut', t: 'Todas las UT' },
    { id: 'sede', t: 'Toda la sede central' },
    { id: 'cgc', t: 'Todos los comités' },
  ];
  protected readonly VENCE: { id: Vence; t: string }[] = [
    { id: 'sin', t: 'Sin fecha de fin' },
    { id: '30', t: '30 días' },
    { id: '90', t: '90 días' },
    { id: '180', t: '6 meses' },
    { id: 'fecha', t: 'Elegir fecha' },
  ];
  protected readonly manana = isoLocal(Date.now() + DIA);

  protected readonly ctx = this.vig.contexto;
  protected readonly esOrg = computed(() => this.ctx().rol === 'organizador');
  protected readonly unidadOrg = computed(() => this.ctx().unidad ?? '');
  private readonly yo = computed(() => this.idp.personaActual()?.sub ?? '');

  /** Persona que viene de su ficha (si se puede administrar). */
  protected readonly fija = computed(() => {
    const sub = this.refs.resolver('identidad', this.refPersona());
    const i = sub ? this.idp.identidad(sub) : undefined;
    return i && i.estado !== 'baja' && i.sub !== this.yo() && this.visibles().some((v) => v.sub === i.sub) ? i : null;
  });
  /** Llega recién creada (paso 2 del alta). */
  protected readonly recien = computed(() => !!this.nuevoQ() && !!this.fija() && !this.soltar());
  /** Lo que suelen tener las personas del mismo tipo y cargo (o, sin cargo, de su unidad): se marca con un toque. */
  protected readonly sugeridos = computed(() => {
    const i = this.paraUna();
    if (!i) return null;
    const pares = this.idp.identidades().filter((x) => x.sub !== i.sub && x.estado === 'activa' && x.tipo === i.tipo && (i.cargo ? x.cargo === i.cargo : x.unidad === i.unidad));
    if (!pares.length) return null;
    const cuenta = new Map<string, number>();
    for (const x of pares) for (const pid of new Set(this.seg.asignacionesDe(x.sub).filter((a) => !a.reemplazo).map((a) => a.perfil))) cuenta.set(pid, (cuenta.get(pid) ?? 0) + 1);
    const dables = new Set(this.dables().map((p) => p.id));
    const perfiles = [...cuenta]
      .filter(([pid, n]) => dables.has(pid) && !this.suyos().has(pid) && n / pares.length >= 0.5)
      .sort((a, b) => b[1] - a[1])
      .map(([pid]) => ({ perfil: this.seg.perfil(pid)! }));
    if (!perfiles.length) return null;
    return { base: i.cargo ? `el cargo ${i.cargo}` : `su tipo en ${i.unidad}`, total: pares.length, perfiles, listos: perfiles.every((x) => this.sel().includes(x.perfil.id)) };
  });
  protected usarSugeridos(): void {
    const ps = (this.sugeridos()?.perfiles ?? []).map((x) => x.perfil);
    if (this.seg.choqueEntre([...new Set([...this.sel(), ...ps.map((p) => p.id)])])) {
      this.ui.avisar('Lo sugerido choca con algo que ya marcaste: revisa los perfiles.', 'aviso');
    }
    this.appsSel.update((l) => [...new Set([...l, ...ps.map((p) => p.app)])]);
    this.sel.update((l) => [...new Set([...l, ...ps.map((p) => p.id)])]);
    this.ajustarTipos();
  }
  /** Elegir a otra persona: vuelve a las tres preguntas. */
  protected readonly soltar = signal(false);
  protected readonly paraUna = computed(() => (this.soltar() ? null : this.fija()));
  protected readonly ficha = computed(() => (this.fija() ? `/admin/identidades/${this.refPersona()}` : null));
  /** A dónde se vuelve: la pantalla de origen o, si se vino de la ficha, la ficha. */
  protected readonly regreso = computed(() => this.origen()?.url ?? this.ficha());
  /** Si se eligió mal el tipo, la unidad o el cargo: se corrige en Editar datos y se vuelve aquí con la misma persona. */
  protected readonly puedeCorregir = computed(() => {
    const i = this.fija();
    return !!i && this.seg.puede(this.yo(), 'identidades.editar', i) && this.ctx().permisos.has('accesos.asignar');
  });
  protected readonly corregirQ = computed(() => {
    const q = new URLSearchParams({ modo: 'una', persona: this.refPersona() ?? '', ...(this.appsSel().length ? { app: this.appsSel().join(',') } : {}) });
    return { volver: `/admin/accesos/dar?${q}` };
  });

  /** Aplicativos elegidos: se pueden dar perfiles de varios a la vez. */
  protected readonly appsSel = linkedSignal<string[]>(() => (this.appQ() ?? '').split(',').filter((a) => a && !this.seg.deBaja(a)));
  /** Perfiles elegidos: pueden ser de varios aplicativos. */
  protected readonly sel = signal<string[]>([]);
  protected readonly modo = linkedSignal<Modo>(() => (this.fija() ? 'una' : ['grupo', 'varias', 'una'].includes(this.modoQ() ?? '') ? (this.modoQ() as Modo) : 'grupo'));
  protected readonly tipos = signal<TipoUsuarioId[]>(['personal_pae']);
  protected readonly unidades = signal<string[]>([]);
  protected readonly automatica = signal(true);
  protected readonly subs = signal<string[]>([]);
  protected readonly una = linkedSignal(() => this.fija()?.sub ?? '');
  protected readonly ambitoModo = signal<'propia' | 'fijo'>('propia');
  protected readonly ambitoFijo = signal('');
  protected readonly vence = signal<Vence>('sin');
  protected readonly fechaFin = signal('');
  protected readonly motivo = signal('');
  protected readonly intento = signal(false);

  /** Perfiles que este administrador puede dar en lote (nunca los privilegiados). */
  private readonly dables = computed(() => {
    const t = this.personaUna()?.tipo;
    return this.seg.catalogo().filter((p) => !p.privilegiado && !this.seg.deBaja(p.app) && (!t || p.tipos.includes(t)) && (!this.esOrg() || this.seg.delegable(this.ctx().delegacion, p.id)));
  });
  /** Lo que un responsable de accesos tiene permitido dar, dicho en una línea. */
  protected readonly limites = computed(() => {
    if (!this.esOrg()) return null;
    const porApp = new Map<string, string[]>();
    for (const p of this.seg.perfilesDelegables(this.ctx().delegacion)) porApp.set(p.app, [...(porApp.get(p.app) ?? []), p.nombre]);
    const texto = [...porApp].map(([app, l]) => `${l.join(', ')} (${this.idp.cliente(app)?.nombre ?? app})`).join('; ');
    return { unidad: this.ctx().unidad ?? '', texto: texto || 'ningún perfil todavía' };
  });
  /** La persona elegida cuando es una persona (sirve para mostrar solo lo que le sirve). */
  protected readonly personaUna = computed(() => (this.modo() === 'una' && this.una() ? (this.idp.identidad(this.una()) ?? null) : null));
  private readonly suyos = computed(() => new Set(this.personaUna() ? this.seg.asignacionesDe(this.personaUna()!.sub).map((a) => a.perfil) : []));
  protected readonly yaTiene = computed(() => this.suyos().size);
  protected readonly apps = computed<OpcionSelector[]>(() => {
    const ids = new Set(this.dables().map((p) => p.app));
    return this.idp
      .clientes()
      .filter((c) => ids.has(c.clientId) && c.estado === 'activo')
      .map((c) => ({ valor: c.clientId, etiqueta: c.nombre, detalle: `${this.dables().filter((p) => p.app === c.clientId).length} perfiles` }));
  });
  protected readonly nombreTipo = nombreTipo;
  protected readonly ultimaComa = /, (?=[^,]*$)/;
  /** Aplicativos activos que no salen en la lista porque sus perfiles son para otros tipos de usuario. */
  protected readonly otrasApps = computed(() => {
    const salen = new Set(this.dables().map((p) => p.app));
    const conPerfiles = new Set(this.seg.catalogo().filter((p) => !p.privilegiado).map((p) => p.app));
    return this.idp.clientes().filter((c) => c.estado === 'activo' && !salen.has(c.clientId) && conPerfiles.has(c.clientId)).map((c) => c.nombre);
  });
  /** Perfiles que se pueden dar, agrupados por cada aplicativo elegido. */
  protected readonly gruposPerfiles = computed(() =>
    this.appsSel().map((app) => {
      const perfiles = this.dables().filter((p) => p.app === app);
      return { app, nombre: this.nombreApp(app), perfiles, marcados: perfiles.filter((p) => this.sel().includes(p.id)).length };
    }),
  );
  protected readonly hayPrivilegiados = computed(() => this.seg.catalogo().some((p) => this.appsSel().includes(p.app) && p.privilegiado));
  protected readonly perfilesSel = computed(() => this.sel().map((id) => this.seg.perfil(id)).filter((p): p is NonNullable<typeof p> => !!p));
  protected readonly nombresSel = computed(() => this.perfilesSel().map((p) => p.nombre).join(', ').replace(this.ultimaComa, ' y '));
  protected readonly appSel = computed(() => [...new Set(this.perfilesSel().map((p) => this.nombreApp(p.app)))].join(', ').replace(this.ultimaComa, ' y '));
  /** Perfiles elegidos que nadie puede tener juntos. */
  protected readonly choque = computed(() => {
    const c = this.seg.choqueEntre(this.sel());
    return c ? `No se pueden dar juntos: ${this.seg.textoCombinacion(c)}` : '';
  });
  /** Tipos que admite al menos uno de los perfiles elegidos. */
  private admite(t: TipoUsuarioId): boolean {
    return !this.perfilesSel().length || this.perfilesSel().some((p) => p.tipos.includes(t));
  }
  protected readonly tiposDisponibles = computed(() => {
    const permit = this.esOrg() ? (this.ctx().delegacion?.tipos ?? []) : TIPOS_USUARIO.map((t) => t.id);
    return TIPOS_USUARIO.filter((t) => permit.includes(t.id) && this.admite(t.id));
  });
  private readonly visibles = computed(() => this.seg.visiblesPara(this.yo()).filter((i) => i.estado !== 'baja'));
  /** Por qué alguien no puede recibir lo elegido; null si puede. Así nadie desaparece de la lista sin explicación. */
  private porQueNoRecibe(i: Identidad): string | null {
    if (i.sub === this.yo()) return 'Eres tú: otro administrador debe darte accesos.';
    if (this.admite(i.tipo) || this.subs().includes(i.sub) || this.una() === i.sub) return null;
    const ps = this.perfilesSel();
    const tipo = nombreTipo(i.tipo).toLowerCase();
    return ps.length === 1 ? `El perfil ${ps[0].nombre} no es para ${tipo}.` : `Ninguno de los perfiles elegidos es para ${tipo}.`;
  }
  /** Todas las personas que puedes ver: quienes pueden recibirlo, por unidad; al final, apagados y con su motivo, quienes no. */
  protected readonly opcionesPersonas = computed<OpcionSelector[]>(() =>
    this.visibles()
      .map((i) => ({ i, no: this.porQueNoRecibe(i) }))
      .sort((a, b) => Number(!!a.no) - Number(!!b.no) || a.i.nombre.localeCompare(b.i.nombre))
      .map(({ i, no }) => ({ valor: i.sub, etiqueta: i.nombre, detalle: `${nombreTipo(i.tipo)} · ${i.unidad}`, grupo: no ? 'No pueden recibirlo' : i.unidad, ...(no ? { bloqueo: no } : {}) })),
  );
  /** Solo quienes sí pueden recibirlo. */
  protected readonly candidatos = computed(() => this.opcionesPersonas().filter((o) => !o.bloqueo));
  protected readonly unidadesOpc = computed<OpcionSelector[]>(() => this.seg.unidadesActivas().filter((u) => u.tipo !== 'oficina').map((u) => ({ valor: u.nombre, etiqueta: u.nombre, detalle: nombreTipoUnidad(u.tipo), grupo: nombreTipoUnidad(u.tipo) })));
  protected readonly ambitosOpc = computed<OpcionSelector[]>(() => this.seg.ambitos().map((a) => ({ valor: a, etiqueta: a })));
  protected readonly unidadesConGente = computed(() => {
    const c = new Map<string, number>();
    for (const o of this.candidatos()) c.set(o.grupo!, (c.get(o.grupo!) ?? 0) + 1);
    return [...c.entries()].filter(([, n]) => n > 1).map(([u]) => u).slice(0, 6);
  });

  protected readonly ambito = computed(() => (this.esOrg() || this.ambitoModo() === 'propia' ? 'propia' : this.ambitoFijo()));
  protected readonly hasta = computed<number | undefined>(() => {
    const v = this.vence();
    if (v === 'sin') return undefined;
    if (v === 'fecha') return this.fechaFin() ? new Date(`${this.fechaFin()}T23:59:00`).getTime() : undefined;
    return this.reloj.ahora() + Number(v) * DIA;
  });
  private readonly unidadesGrupo = computed(() => (this.esOrg() ? [this.unidadOrg()] : this.unidades()));
  /** A quiénes apunta, según el modo elegido. */
  private readonly elegidos = computed<string[]>(() => {
    const m = this.modo();
    if (m === 'una') return this.una() ? [this.una()] : [];
    if (m === 'varias') return this.subs();
    const visibles = new Set(this.visibles().map((i) => i.sub));
    return this.seg.personasDelGrupo(this.tipos(), this.unidadesGrupo()).filter((i) => visibles.has(i.sub)).map((i) => i.sub);
  });
  /** Para cada persona, qué recibe de lo elegido: todo, una parte, nada porque ya lo tiene o nada porque no puede. */
  protected readonly destinos = computed(() => {
    const ps = this.sel();
    if (!ps.length || this.choque() || (this.ambito() !== 'propia' && !this.ambito())) return [];
    const subs = this.elegidos();
    const porPerfil = ps.map((p) => ({ p, d: this.seg.revisarDestinos(p, subs, this.ambito(), this.yo()) }));
    const nombreP = (id: string) => this.seg.perfil(id)?.nombre ?? id;
    const orden = { dar: 0, ya: 1, no: 2 };
    return subs
      .map((sub, k) => {
        const items = porPerfil.map((x) => ({ perfil: x.p, ...x.d[k] }));
        const dar = items.filter((x) => x.estado === 'dar');
        const ya = items.filter((x) => x.estado === 'ya');
        const no = items.filter((x) => x.estado === 'no');
        const estado: 'dar' | 'ya' | 'no' = dar.length ? 'dar' : no.length ? 'no' : 'ya';
        const ambito = items[0]?.ambito ?? '';
        let texto: string;
        if (items.length === 1) texto = estado === 'dar' ? `Ámbito: ${ambito}` : estado === 'ya' ? 'Ya lo tiene' : (no[0].motivo ?? 'No puede recibirlo');
        else if (estado === 'dar') texto = dar.length === items.length ? `Recibe los ${items.length} · ${ambito}` : `Recibe ${dar.map((x) => nombreP(x.perfil)).join(', ')}${no.length ? ` · ${nombreP(no[0].perfil)}: ${no[0].motivo}` : ''}`;
        else if (estado === 'ya') texto = 'Ya los tiene';
        else texto = `${ya.length ? `Ya tiene ${ya.map((x) => nombreP(x.perfil)).join(', ')} · ` : ''}${items.length > 1 ? `${nombreP(no[0].perfil)}: ` : ''}${no[0].motivo}`;
        return { sub, ambito, estado, texto, dar: dar.length };
      })
      .sort((a, b) => orden[a.estado] - orden[b.estado] || this.nombre(a.sub).localeCompare(this.nombre(b.sub)));
  });
  protected readonly resumen = computed(() => {
    const d = this.destinos();
    return { dar: d.filter((x) => x.estado === 'dar').length, ya: d.filter((x) => x.estado === 'ya').length, no: d.filter((x) => x.estado === 'no').length, accesos: d.reduce((n, x) => n + x.dar, 0) };
  });
  protected readonly error = computed(() => {
    if (!this.sel().length) return 'Elige el aplicativo y al menos un perfil.';
    if (this.choque()) return this.choque();
    if (this.modo() === 'grupo' && !this.tipos().length) return 'Elige al menos un tipo de usuario.';
    if (this.modo() === 'varias' && !this.subs().length) return 'Elige al menos una persona.';
    if (this.modo() === 'una' && !this.una()) return 'Elige a la persona.';
    if (this.ambito() !== 'propia' && !this.ambito()) return 'Elige el ámbito.';
    if (this.vence() === 'fecha' && !this.hasta()) return 'Elige la fecha de fin.';
    if (this.motivo().trim().length < 10) return 'Escribe el motivo (al menos 10 caracteres).';
    if (!this.resumen().dar && !(this.modo() === 'grupo' && this.automatica())) return 'Nadie recibiría el acceso con lo que elegiste.';
    return '';
  });

  protected readonly puedeRegistrar = computed(() => this.vig.contexto().permisos.has('identidades.crear'));
  /** Lleva a Nuevo usuario con el nombre puesto; al crear la cuenta vuelve aquí con la persona elegida. */
  protected registrar(nombre: string): void {
    const q = new URLSearchParams({ modo: 'una', ...(this.appsSel().length ? { app: this.appsSel().join(',') } : {}) });
    const id = this.borradores.guardar('identidad-previa', { nombre, volver: `/admin/accesos/dar?${q}` });
    void this.router.navigate(['/admin/identidades/nueva'], { queryParams: { desde: id } });
  }
  ngOnInit(): void {
    const f = this.fija();
    const o = this.origen();
    this.ui.fijar('Dar acceso', o ? [MIGA_ADMIN, ...o.migas, { t: 'Dar acceso' }] : f ? [MIGA_ADMIN, { t: 'Usuarios', url: '/admin/identidades' }, { t: f.nombre, url: this.ficha()! }, { t: 'Dar acceso' }] : [MIGA_ADMIN, MIGA_ACC, { t: 'Dar acceso' }]);
    const pedido = this.refs.resolver('perfil', this.perfilQ());
    if (pedido && this.dables().some((p) => p.id === pedido && this.appsSel().includes(p.app))) {
      this.sel.set([pedido]);
      this.ajustarTipos();
    } else this.sel.set(this.gruposPerfiles().flatMap((g) => (g.perfiles.length === 1 ? [g.perfiles[0].id] : [])));
  }
  protected nombreApp(clientId: string): string {
    return this.idp.cliente(clientId)?.nombre ?? 'Consola del SSO';
  }
  protected alternarPerfil(id: string): void {
    this.sel.update((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
    this.ajustarTipos();
  }
  protected nombre(sub: string): string {
    return this.idp.identidad(sub)?.nombre ?? sub;
  }
  protected tienePerfil(id: string): boolean {
    return this.suyos().has(id);
  }
  protected tiposTexto(t: TipoUsuarioId[]): string {
    return t.map((x) => nombreTipo(x)).join(', ');
  }
  /** Al sumar un aplicativo con un solo perfil, se marca solo; al quitarlo, se desmarcan sus perfiles. */
  protected elegirApps(ids: string[]): void {
    const antes = this.appsSel();
    this.appsSel.set(ids);
    const nuevos = ids.filter((a) => !antes.includes(a));
    const solos = nuevos.flatMap((a) => {
      const l = this.dables().filter((p) => p.app === a);
      return l.length === 1 ? [l[0].id] : [];
    });
    this.sel.update((l) => [...l.filter((id) => ids.includes(this.seg.perfil(id)?.app ?? '')), ...solos.filter((id) => !l.includes(id))]);
    this.ajustarTipos();
  }
  /** Deja solo los tipos de usuario que el perfil admite. */
  protected ajustarTipos(): void {
    const ok = this.tiposDisponibles().map((t) => t.id);
    const l = this.tipos().filter((t) => ok.includes(t));
    this.tipos.set(l.length ? l : ok.slice(0, 1));
  }
  protected alternarTipo(t: TipoUsuarioId): void {
    this.tipos.update((l) => (l.includes(t) ? l.filter((x) => x !== t) : [...l, t]));
  }
  private conjunto(id: string): string[] {
    const act = this.seg.unidadesActivas();
    if (id === 'ut') return act.filter((u) => u.tipo === 'ut').map((u) => u.nombre);
    if (id === 'cgc') return act.filter((u) => u.tipo === 'cgc').map((u) => u.nombre);
    if (id === 'sede') return ['Sede central'];
    return [];
  }
  protected rapidoActivo(id: string): boolean {
    const a = [...this.unidades()].sort().join('|');
    return a === [...this.conjunto(id)].sort().join('|');
  }
  protected aplicarRapido(id: string): void {
    this.unidades.set(this.conjunto(id));
  }
  protected agregarUnidad(u: string): void {
    const nuevos = this.candidatos().filter((o) => o.grupo === u).map((o) => o.valor);
    this.subs.update((l) => [...new Set([...l, ...nuevos])]);
  }
  protected continuar(): void {
    this.intento.set(true);
    if (this.error()) return;
    const b: BorradorAccesos = {
      perfiles: this.sel(),
      subs: this.elegidos(),
      ambito: this.ambito(),
      hasta: this.hasta(),
      motivo: this.motivo().trim(),
      modo: this.modo(),
      ...(this.paraUna() ? { ficha: this.regreso()!, persona: this.refPersona() } : this.origen() ? { ficha: this.origen()!.url } : {}),
      volverA: this.router.url,
      ...(this.modo() === 'grupo' ? { grupo: { tipos: this.tipos(), unidades: this.unidadesGrupo(), automatica: this.automatica() } } : {}),
    };
    const id = this.borradores.guardar('accesos', b);
    void this.router.navigateByUrl(this.acc.url('dar-accesos', id));
  }
}

