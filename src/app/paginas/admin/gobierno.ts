import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Icono } from '../../ui/icono';
import { Avatar, Cifra, Encabezado } from '../../ui/comunes';
import { Columna, Tabla } from '../../ui/tabla';
import { OpcionSelector, Selector } from '../../ui/selector';
import { AreaTexto } from '../../ui/area-texto';
import { CampoFecha } from '../../ui/fecha';
import { Idp } from '../../nucleo/idp';
import { EVENTOS_AVISO, SegApi } from '../../nucleo/seg-api';
import { Vigilante } from '../../nucleo/vigilante';
import { Acciones } from '../../nucleo/acciones';
import { Interfaz, ItemMenu, Refs } from '../../nucleo/ui-estado';
import { Bitacora } from '../../nucleo/externos';
import { DIA, fecha, Reloj } from '../../nucleo/reloj';
import { nombreTipo } from '../../nucleo/semilla';
import { Asignacion, CanalAviso, EventoAviso, PerfilCatalogo, TipoUsuarioId } from '../../nucleo/modelo';

const MIGA_ADMIN = { t: 'Administración', url: '/admin' };
const mensaje = (e: unknown) => (e instanceof Error ? e.message : 'No se pudo completar la acción.');

/** Ayudas comunes de estas pantallas: nombres de sistemas, perfiles y personas. */
abstract class Base {
  protected readonly seg = inject(SegApi);
  protected readonly idp = inject(Idp);
  protected readonly vig = inject(Vigilante);
  protected readonly ui = inject(Interfaz);
  protected readonly router = inject(Router);
  protected readonly refs = inject(Refs);
  protected readonly acc = inject(Acciones);
  protected readonly reloj = inject(Reloj);
  protected readonly fecha = fecha;
  protected readonly yo = computed(() => this.idp.personaActual()?.sub ?? '');
  protected readonly permisos = computed(() => this.vig.contexto().permisos);

  protected sistema(app: string): string {
    return app === 'consola' ? 'Consola del SSO' : (this.idp.cliente(app)?.nombre ?? app);
  }
  protected perfilNombre(id: string): string {
    return this.seg.perfil(id)?.nombre ?? id;
  }
  protected sistemaDe(perfil: string): string {
    const p = this.seg.perfil(perfil);
    return p ? this.sistema(p.app) : '';
  }
  protected nombre(sub: string): string {
    return this.idp.identidad(sub)?.nombre ?? '—';
  }
  protected cargoUnidad(sub: string): string {
    const i = this.idp.identidad(sub);
    return i ? [i.cargo, i.unidad].filter(Boolean).join(' · ') : '';
  }
  protected tiposTexto(t: TipoUsuarioId[]): string {
    return t.length ? t.map(nombreTipo).join(', ') : 'Todos los tipos';
  }
  /** Perfiles para un selector, agrupados por sistema. */
  protected opcionesPerfil(filtro: (p: PerfilCatalogo) => boolean = () => true): OpcionSelector[] {
    return this.seg
      .catalogo()
      .filter(filtro)
      .map((p) => ({ valor: p.id, etiqueta: p.nombre, detalle: `Para: ${this.tiposTexto(p.tipos)}${p.privilegiado ? ' · del sistema de seguridad' : ''}`, grupo: this.sistema(p.app) }))
      .sort((a, b) => (a.grupo ?? '').localeCompare(b.grupo ?? '', 'es') || a.etiqueta.localeCompare(b.etiqueta, 'es'));
  }
  protected verPersona(sub: string): void {
    void this.router.navigate(['/admin/identidades', this.refs.de('identidad', sub)]);
  }
  protected ir(accion: string, id: string): void {
    void this.router.navigateByUrl(this.acc.url(accion, id));
  }
}

// =====================================================================
// Perfiles de acceso: el catálogo completo, de todos los sistemas
// =====================================================================
type FilaPerfil = PerfilCatalogo & { personas: number; cargos: string[]; prohibidos: number };

@Component({
  selector: 'app-perfiles',
  imports: [Encabezado, Tabla, Icono, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado titulo="Perfiles de acceso" sub="Todos los perfiles de todos los sistemas: para quién son, cuántas personas los tienen, qué cargos los reciben y con cuáles no se pueden juntar.">
      <a routerLink="/admin/aplicativos" class="btn"><app-icono n="capas" [tam]="16" /> Ver sistemas</a>
    </app-encabezado>
    <p class="mt-3 max-w-3xl text-[13px] text-tenue">Los perfiles se crean dentro de cada sistema, con sus permisos. Aquí los ves todos juntos para decidir rápido.</p>
    <div class="mt-4">
      <app-tabla [filas]="filas()" [columnas]="columnas" [idFila]="idFila" [acciones]="acciones" buscador="Buscar por perfil, sistema o cargo" ordenInicial="sistema" vacio="No hay perfiles." (accion)="alAccion($event)" (abrir)="abrir($event)" />
    </div>
  `,
})
export class PerfilesPagina extends Base implements OnInit {
  protected readonly filas = computed<FilaPerfil[]>(() => {
    const accesos = this.seg.accesosConEstado().filter((a) => a.vigencia !== 'vencido');
    const reglas = this.seg.reglasCargo().filter((r) => r.estado === 'vigente');
    const prohibidas = this.seg.restriccionesVigentes();
    return this.seg.catalogo().map((p) => ({
      ...p,
      personas: new Set(accesos.filter((a) => a.perfil === p.id).map((a) => a.sub)).size,
      cargos: [...new Set(reglas.filter((r) => r.perfil === p.id).flatMap((r) => r.cargos ?? []))],
      prohibidos: prohibidas.filter((r) => r.perfiles.includes(p.id)).length,
    }));
  });
  protected readonly idFila = (f: FilaPerfil) => f.id;
  protected readonly columnas: Columna<FilaPerfil>[] = [
    { id: 'perfil', titulo: 'Perfil', valor: (f) => f.nombre, sub: (f) => f.descripcion, movil: true },
    { id: 'sistema', titulo: 'Sistema', valor: (f) => this.sistema(f.app), movil: true },
    { id: 'para', titulo: 'Para', valor: (f) => this.tiposTexto(f.tipos) },
    { id: 'personas', titulo: 'Personas', valor: (f) => String(f.personas), orden: (f) => f.personas, movil: true },
    { id: 'cargos', titulo: 'Lo reciben por cargo', valor: (f) => f.cargos.join(', ') || '—' },
    { id: 'prohibidos', titulo: 'No se junta con', valor: (f) => (f.prohibidos ? this.noSeJunta(f.id) : '—'), tono: (f) => (f.prohibidos ? 'peligro' : null), orden: (f) => f.prohibidos },
    { id: 'nivel', titulo: 'Nivel', valor: (f) => (f.privilegiado ? 'Sistema de seguridad' : 'Normal'), tono: (f) => (f.privilegiado ? 'aviso' : null) },
  ];
  protected readonly acciones = (f: FilaPerfil): ItemMenu[] => [
    ...(f.app !== 'consola' ? [{ id: 'sistema', etiqueta: 'Ver el sistema y sus permisos', icono: 'capas' }] : []),
    { id: 'cargo', etiqueta: 'Darlo por cargo', icono: 'credencial', deshabilitado: !this.permisos().has('cargos') || !!f.privilegiado, ayuda: f.privilegiado ? 'Los perfiles del sistema de seguridad se dan uno por uno' : undefined },
    { id: 'prohibir', etiqueta: 'Prohibir combinarlo con otro', icono: 'prohibido', deshabilitado: !this.permisos().has('restricciones'), ayuda: this.permisos().has('restricciones') ? undefined : 'Lo define el oficial de seguridad' },
  ];

  ngOnInit(): void {
    this.ui.fijar('Perfiles de acceso', [MIGA_ADMIN, { t: 'Perfiles de acceso' }]);
  }
  private noSeJunta(id: string): string {
    return this.seg
      .restriccionesVigentes()
      .filter((r) => r.perfiles.includes(id))
      .map((r) => this.perfilNombre(r.perfiles.find((x) => x !== id)!))
      .join(', ');
  }
  protected abrir(f: FilaPerfil): void {
    if (f.app !== 'consola') void this.router.navigate(['/admin/aplicativos', this.refs.de('cliente', f.app)]);
  }
  protected alAccion(e: { id: string; fila: FilaPerfil }): void {
    if (e.id === 'sistema') return this.abrir(e.fila);
    if (e.id === 'cargo') void this.router.navigate(['/admin/perfiles-cargo'], { queryParams: { perfil: e.fila.id } });
    if (e.id === 'prohibir') void this.router.navigate(['/admin/restricciones'], { queryParams: { a: e.fila.id } });
  }
}

// =====================================================================
// Perfiles por cargo: quien tiene tal cargo recibe tales perfiles
// =====================================================================
@Component({
  selector: 'app-perfiles-cargo',
  imports: [Encabezado, Icono, Selector, AreaTexto, Avatar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado titulo="Perfiles por cargo" sub="Define qué perfiles corresponden a cada cargo. Quien llegue con ese cargo los recibe solo, sin pedirlos." />

    <div class="mt-5 grid items-start gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
      <!-- Cargos -->
      <section class="tarjeta tarjeta-cuerpo lg:sticky lg:top-20" aria-label="Cargos">
        <label class="etiqueta" for="pc-cargo">Cargo</label>
        <app-selector idCampo="pc-cargo" placeholder="Busca o escribe un cargo" crear="el cargo" verboCrear="Usar" [opciones]="opcionesCargo()" [valor]="cargo()" (valorChange)="elegirCargo($event)" />
        <ul class="mt-3 max-h-[60vh] space-y-1 overflow-y-auto pr-1">
          @for (c of cargos(); track c.cargo) {
            <li>
              <button type="button" class="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13.5px] transition-colors" [class.bg-marca-50]="cargo() === c.cargo" [class.text-marca-800]="cargo() === c.cargo" [class.hover:bg-slate-50]="cargo() !== c.cargo" (click)="elegirCargo(c.cargo)">
                <span class="min-w-0 flex-1"><b class="block truncate font-medium">{{ c.cargo }}</b><small class="text-tenue">{{ c.personas }} {{ c.personas === 1 ? 'persona' : 'personas' }}</small></span>
                @if (c.perfiles) {
                  <span class="i-marca shrink-0">{{ c.perfiles }} {{ c.perfiles === 1 ? 'perfil' : 'perfiles' }}</span>
                }
              </button>
            </li>
          }
        </ul>
      </section>

      <!-- Detalle del cargo -->
      @if (!cargo()) {
        <section class="tarjeta tarjeta-cuerpo py-12 text-center">
          <span class="mx-auto inline-flex size-12 items-center justify-center rounded-2xl bg-marca-50 text-marca-700"><app-icono n="credencial" [tam]="22" /></span>
          <p class="mt-2 font-medium">Elige un cargo</p>
          <p class="mx-auto mt-1 max-w-sm text-[13px] text-tenue">A la izquierda están los cargos registrados. También puedes escribir uno nuevo.</p>
        </section>
      } @else {
        <div class="min-w-0 space-y-4">
          <section class="tarjeta tarjeta-cuerpo animar-aparecer">
            <p class="ey">Cargo</p>
            <h2 class="mt-1 text-[18px] font-semibold">{{ cargo() }}</h2>
            <div class="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-tinta-2">
              <div class="flex -space-x-2">
                @for (p of personas().slice(0, 5); track p.sub) {
                  <app-avatar [nombre]="p.nombre" [tam]="26" class="rounded-full ring-2 ring-white" />
                }
              </div>
              <span>{{ personas().length ? personas().length + (personas().length === 1 ? ' persona tiene' : ' personas tienen') + ' este cargo.' : 'Nadie tiene este cargo todavía.' }}</span>
            </div>
          </section>

          <section class="tarjeta tarjeta-cuerpo">
            <h2 class="seccion-titulo">Perfiles que recibe</h2>
            <ul class="mt-3 space-y-2">
              @for (r of reglas(); track r.id) {
                <li class="flex flex-wrap items-center gap-3 rounded-xl border border-linea p-3">
                  <span class="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-marca-50 text-marca-700"><app-icono n="llave" [tam]="17" /></span>
                  <span class="min-w-0 flex-1">
                    <b class="block text-[14px]">{{ perfilNombre(r.perfil) }}</b>
                    <small class="block text-tenue">{{ sistemaDe(r.perfil) }} · {{ r.ambito === 'propia' ? 'en la unidad de cada persona' : 'en ' + r.ambito }} · {{ seg.accesosDeRegla(r.id).length }} lo recibieron · {{ r.id }}</small>
                  </span>
                  @if (puedeEditar()) {
                    <span class="flex gap-2">
                      <button type="button" class="btn btn-sm" (click)="ir('retirar-regla', r.id)"><app-icono n="pausa" [tam]="15" /> Dejar de dar</button>
                      <button type="button" class="btn-peligro-suave btn-sm" (click)="ir('retirar-regla-quitar', r.id)"><app-icono n="prohibido" [tam]="15" /> Quitar a todos</button>
                    </span>
                  }
                </li>
              } @empty {
                <li class="rounded-xl border border-dashed border-linea px-3 py-5 text-center text-[13px] text-tenue">Este cargo aún no recibe perfiles por sí solo.</li>
              }
            </ul>
          </section>

          @if (puedeEditar()) {
            <section class="tarjeta tarjeta-cuerpo">
              <h2 class="seccion-titulo">Agregar un perfil a este cargo</h2>
              <div class="mt-3 grid gap-4 md:grid-cols-2">
                <div class="md:col-span-2">
                  <label class="etiqueta requerido" for="pc-perfil">Perfil</label>
                  <app-selector idCampo="pc-perfil" placeholder="Busca el perfil o el sistema" [opciones]="opcionesPerfilCargo()" [(valor)]="perfil" />
                </div>
                <div class="md:col-span-2">
                  <span class="etiqueta requerido">¿De qué unidad verá los datos?</span>
                  <div class="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Ámbito">
                    @for (m of MODOS; track m.id) {
                      <button type="button" role="radio" [attr.aria-checked]="modo() === m.id" class="rounded-xl border p-3 text-left transition-colors" [class.border-marca-400]="modo() === m.id" [class.bg-marca-50]="modo() === m.id" [class.border-linea]="modo() !== m.id" (click)="modo.set(m.id)">
                        <b class="block text-[13.5px]">{{ m.t }}</b><span class="block text-[12px] text-tenue">{{ m.d }}</span>
                      </button>
                    }
                  </div>
                  @if (modo() === 'fijo') {
                    <div class="animar-aparecer mt-2">
                      <app-selector idCampo="pc-ambito" placeholder="Ej.: UT XYZ" [opciones]="opcionesAmbito()" [(valor)]="ambitoFijo" />
                    </div>
                  }
                </div>
                @if (activos().length) {
                  <label class="flex items-start gap-2.5 rounded-xl border border-linea p-3 text-[13.5px] md:col-span-2">
                    <input type="checkbox" class="mt-0.5 size-4 accent-marca-600" [checked]="actuales()" (change)="actuales.set($any($event.target).checked)" />
                    <span>Dárselo ya a {{ activos().length === 1 ? 'la persona activa' : 'las ' + activos().length + ' personas activas' }} con este cargo
                      @if (actuales() && perfil() && !problema()) {
                        <small class="mt-0.5 block text-tenue">Lo recibirán {{ resumen().dar }} · ya lo tienen {{ resumen().ya }}@if (resumen().no.length) { · no se puede a {{ resumen().no.length }} ({{ resumen().no.join('; ') }})}</small>
                      }
                    </span>
                  </label>
                }
                <div class="md:col-span-2">
                  <label class="etiqueta requerido" for="pc-motivo">Motivo</label>
                  <app-area-texto [valor]="motivo()" [min]="10" [max]="300" [textos]="IDEAS" (elegido)="motivo.set($event)">
                    <textarea id="pc-motivo" class="campo min-h-20" placeholder="Ej.: manual de perfiles de puesto aprobado por la jefatura" [value]="motivo()" (input)="motivo.set($any($event.target).value)"></textarea>
                  </app-area-texto>
                </div>
              </div>
              @if (perfil() && problema()) {
                <p class="error-campo mt-2" role="alert">{{ problema() }}</p>
              }
              <div class="mt-4 flex flex-wrap items-center justify-end gap-3">
                @if (pendiente()) {
                  <p class="text-[12px] text-tenue sm:mr-auto">{{ pendiente() }}</p>
                }
                <button type="button" class="btn-primario" [disabled]="!!pendiente()" (click)="guardar()"><app-icono n="check" [tam]="16" /> Agregar al cargo</button>
              </div>
            </section>
          }
        </div>
      }
    </div>
  `,
})
export class PerfilesCargoPagina extends Base implements OnInit {
  readonly cargoQ = input<string>(undefined, { alias: 'cargo' });
  readonly perfilQ = input<string>(undefined, { alias: 'perfil' });
  protected readonly MODOS = [
    { id: 'propia' as const, t: 'La unidad de cada persona', d: 'Cada uno ve lo de su propia unidad. Es lo más común.' },
    { id: 'fijo' as const, t: 'Una unidad fija', d: 'Todos los de este cargo ven la misma unidad.' },
  ];
  protected readonly IDEAS = [
    'Funciones del cargo según el manual de perfiles de puesto.',
    'Acuerdo con la jefatura: todo el personal con este cargo usa este sistema a diario.',
    'Nuevo sistema: acceso inicial para quienes cumplen esta función.',
    'Estandarizar accesos: hoy se daban a mano, uno por uno.',
  ];
  protected readonly cargo = signal('');
  protected readonly perfil = signal('');
  protected readonly modo = signal<'propia' | 'fijo'>('propia');
  protected readonly ambitoFijo = signal('');
  protected readonly actuales = signal(true);
  protected readonly motivo = signal('');
  protected readonly puedeEditar = computed(() => this.permisos().has('cargos'));
  protected readonly cargos = computed(() => this.seg.cargos());
  protected readonly opcionesCargo = computed<OpcionSelector[]>(() => this.cargos().map((c) => ({ valor: c.cargo, etiqueta: c.cargo, detalle: `${c.personas} ${c.personas === 1 ? 'persona' : 'personas'}` })));
  protected readonly opcionesAmbito = computed<OpcionSelector[]>(() => this.seg.ambitos().map((a) => ({ valor: a, etiqueta: a })));
  protected readonly opcionesPerfilCargo = computed(() => this.opcionesPerfil((p) => !p.privilegiado));
  protected readonly personas = computed(() => this.seg.personasConCargo(this.cargo()));
  protected readonly activos = computed(() => this.personas().filter((i) => i.estado === 'activa'));
  protected readonly reglas = computed(() => this.seg.reglasCargo().filter((r) => r.estado === 'vigente' && r.cargos!.includes(this.cargo())));
  private readonly ambito = computed(() => (this.modo() === 'propia' ? 'propia' : this.ambitoFijo()));
  protected readonly problema = computed(() => this.seg.problemaPerfilCargo({ cargo: this.cargo(), perfil: this.perfil(), ambito: this.ambito() }));
  protected readonly resumen = computed(() => {
    const d = this.seg.revisarDestinos(this.perfil(), this.activos().map((i) => i.sub), this.ambito(), this.yo());
    return { dar: d.filter((x) => x.estado === 'dar').length, ya: d.filter((x) => x.estado === 'ya').length, no: d.filter((x) => x.estado === 'no').map((x) => `${this.nombre(x.sub)}: ${x.motivo}`) };
  });
  protected readonly pendiente = computed(() => {
    if (!this.perfil()) return 'Para continuar, elige el perfil.';
    if (this.modo() === 'fijo' && !this.ambitoFijo()) return 'Para continuar, elige la unidad fija.';
    if (this.problema()) return 'Para continuar, corrige lo marcado en rojo.';
    if (this.motivo().trim().length < 10) return 'Para continuar, explica el motivo (al menos 10 caracteres).';
    return '';
  });

  ngOnInit(): void {
    this.ui.fijar('Perfiles por cargo', [MIGA_ADMIN, { t: 'Perfiles por cargo' }]);
    const inicial = this.cargoQ() ?? this.cargos().find((c) => c.perfiles)?.cargo ?? this.cargos()[0]?.cargo ?? '';
    this.cargo.set(inicial);
    if (this.perfilQ() && this.seg.perfil(this.perfilQ()!)) this.perfil.set(this.perfilQ()!);
  }
  protected elegirCargo(c: string): void {
    this.cargo.set(c.trim().replace(/\s+/g, ' '));
  }
  protected guardar(): void {
    const actor = this.vig.actor();
    if (!actor || this.pendiente()) return;
    try {
      const r = this.seg.darPerfilACargo({ cargo: this.cargo(), perfil: this.perfil(), ambito: this.ambito(), motivo: this.motivo(), actuales: this.actuales() }, actor);
      const dados = r.dados ? ` Se dio ya a ${r.dados} ${r.dados === 1 ? 'persona' : 'personas'}.` : '';
      this.ui.avisar(`Listo: quien sea ${this.cargo()} recibe ${this.perfilNombre(this.perfil())}.${dados}`, 'ok');
      this.perfil.set('');
      this.motivo.set('');
    } catch (e) {
      this.ui.avisar(mensaje(e), 'peligro');
    }
  }
}

// =====================================================================
// Controles y seguridad: combinaciones de perfiles prohibidas
// =====================================================================
@Component({
  selector: 'app-restricciones',
  imports: [Encabezado, Icono, Selector, AreaTexto, Avatar, Cifra],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado titulo="Combinaciones prohibidas" sub="Perfiles que una misma persona no puede tener juntos. Estas reglas mandan sobre cualquier acceso: nadie puede darlos juntos, ni a mano, ni por cargo, grupo, solicitud o delegación." />

    <div class="escalonar mt-5 grid grid-cols-2 gap-3 lg:grid-cols-3">
      <app-cifra etiqueta="Reglas vigentes" [valor]="vigentes().length" icono="prohibido" url="/admin/restricciones" nota="Prevalecen sobre los accesos" />
      <app-cifra etiqueta="Casos por corregir" [valor]="casos().length" icono="alerta" [tono]="casos().length ? 'peligro' : 'ok'" url="/admin/restricciones" nota="Personas que ya tienen los dos" />
      <app-cifra etiqueta="Intentos frenados" [valor]="frenados()" icono="escudo-check" tono="info" url="/admin/bitacora" nota="Accesos que se negaron por estas reglas" />
    </div>

    @if (casos().length) {
      <section class="tarjeta tarjeta-cuerpo mt-4 border-red-200">
        <h2 class="seccion-titulo flex items-center gap-2 text-red-800"><app-icono n="alerta" [tam]="17" /> Casos por corregir</h2>
        <p class="mt-1 text-[13px] text-tenue">Recibieron los dos perfiles antes de que existiera la regla. Quita uno de los dos.</p>
        <ul class="mt-3 space-y-2">
          @for (c of casos(); track c.sub + c.restriccion.id) {
            <li class="flex flex-wrap items-center gap-3 rounded-xl border border-linea p-3">
              <app-avatar [nombre]="nombre(c.sub)" [tam]="36" />
              <span class="min-w-0 flex-1">
                <button type="button" class="block truncate text-left font-semibold hover:underline" (click)="verPersona(c.sub)">{{ nombre(c.sub) }}</button>
                <small class="block truncate text-tenue">{{ cargoUnidad(c.sub) }} · regla {{ c.restriccion.id }}</small>
              </span>
              <span class="flex flex-wrap gap-2">
                @for (a of c.accesos; track a.id) {
                  <button type="button" class="btn-peligro-suave btn-sm" [disabled]="!puedeQuitar(c.sub)" [title]="puedeQuitar(c.sub) ? '' : 'Fuera de tu alcance'" (click)="ir('quitar-acceso', a.id)"><app-icono n="prohibido" [tam]="14" /> Quitar {{ perfilNombre(a.perfil) }} <span class="text-tenue">({{ a.ambito }})</span></button>
                }
              </span>
            </li>
          }
        </ul>
      </section>
    }

    <div class="mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_400px]">
      <section class="tarjeta tarjeta-cuerpo">
        <h2 class="seccion-titulo">Reglas</h2>
        <ul class="mt-3 space-y-2">
          @for (r of reglas(); track r.id) {
            <li class="rounded-xl border border-linea p-3" [class.opacity-60]="r.estado !== 'vigente'">
              <div class="flex flex-wrap items-center gap-2">
                <span class="i-peligro">{{ perfilNombre(r.perfiles[0]) }}</span>
                <app-icono n="prohibido" [tam]="15" class="text-red-600" />
                <span class="i-peligro">{{ perfilNombre(r.perfiles[1]) }}</span>
                <span class="ml-auto text-[12px] text-tenue">{{ r.id }} · {{ r.estado === 'vigente' ? 'Vigente' : 'Retirada' }}</span>
              </div>
              <p class="mt-2 text-[13px]">{{ r.motivo }}</p>
              <p class="mt-1 text-[12px] text-tenue">{{ sistemaDe(r.perfiles[0]) }}{{ sistemaDe(r.perfiles[0]) !== sistemaDe(r.perfiles[1]) ? ' y ' + sistemaDe(r.perfiles[1]) : '' }} · creada por {{ r.creadaPor }} el {{ fecha(r.creada) }}@if (r.retirada) { · retirada por {{ r.retiradaPor }} el {{ fecha(r.retirada) }}}</p>
              @if (r.estado === 'vigente' && puedeEditar()) {
                <div class="mt-2 flex justify-end"><button type="button" class="btn btn-sm" (click)="ir('retirar-restriccion', r.id)"><app-icono n="pausa" [tam]="14" /> Retirar la regla</button></div>
              }
            </li>
          } @empty {
            <li class="rounded-xl border border-dashed border-linea px-3 py-6 text-center text-[13px] text-tenue">Aún no hay combinaciones prohibidas.</li>
          }
        </ul>
      </section>

      @if (puedeEditar()) {
        <section class="tarjeta tarjeta-cuerpo xl:sticky xl:top-20">
          <h2 class="seccion-titulo">Nueva combinación prohibida</h2>
          <p class="mt-1 text-[12.5px] text-tenue">Ejemplo: quien registra una compra no puede aprobarla.</p>
          <div class="mt-3 space-y-3">
            <div>
              <label class="etiqueta requerido" for="cp-a">Primer perfil</label>
              <app-selector idCampo="cp-a" placeholder="Busca el perfil o el sistema" [opciones]="opcionesA()" [(valor)]="a" />
            </div>
            <div>
              <label class="etiqueta requerido" for="cp-b">No puede tenerse junto con</label>
              <app-selector idCampo="cp-b" placeholder="Elige primero el primer perfil" [deshabilitado]="!a()" [opciones]="opcionesB()" [(valor)]="b" [invalido]="!!problemaPar()" />
              @if (problemaPar()) {
                <p class="error-campo" role="alert">{{ problemaPar() }}</p>
              } @else if (afectados().length) {
                <p class="mt-1.5 flex gap-1.5 text-[12.5px] text-amber-800"><app-icono n="alerta" [tam]="14" class="mt-0.5 shrink-0" />Hoy {{ afectados().length }} {{ afectados().length === 1 ? 'persona tiene' : 'personas tienen' }} los dos: {{ afectadosTexto() }}. Quedarán en casos por corregir.</p>
              }
            </div>
            <div>
              <label class="etiqueta requerido" for="cp-motivo">Motivo</label>
              <app-area-texto [valor]="motivo()" [min]="10" [max]="300" [textos]="IDEAS" (elegido)="motivo.set($event)">
                <textarea id="cp-motivo" class="campo min-h-20" placeholder="Por qué no pueden ir juntos" [value]="motivo()" (input)="motivo.set($any($event.target).value)"></textarea>
              </app-area-texto>
            </div>
          </div>
          <div class="mt-4 flex flex-wrap items-center justify-end gap-3">
            @if (pendiente()) {
              <p class="text-[12px] text-tenue sm:mr-auto">{{ pendiente() }}</p>
            }
            <button type="button" class="btn-primario" [disabled]="!!pendiente()" (click)="crear()"><app-icono n="prohibido" [tam]="16" /> Prohibir</button>
          </div>
        </section>
      } @else {
        <section class="tarjeta tarjeta-cuerpo text-[13px] text-tinta-2">
          <p class="flex gap-2"><app-icono n="candado" [tam]="16" class="mt-0.5 shrink-0 text-tenue" />Las combinaciones prohibidas las define el oficial de seguridad. Tú puedes verlas y corregir los casos de tu alcance.</p>
        </section>
      }
    </div>
  `,
})
export class RestriccionesPagina extends Base implements OnInit {
  readonly aQ = input<string>(undefined, { alias: 'a' });
  private readonly bitacora = inject(Bitacora);
  protected readonly IDEAS = [
    'Quien registra un proceso no puede aprobarlo: separación de funciones.',
    'Quien evalúa no puede ser evaluado: conflicto de intereses.',
    'Quien paga no puede dar conformidad a lo que paga.',
    'Recomendación de la auditoría interna.',
  ];
  protected readonly a = signal('');
  protected readonly b = signal('');
  protected readonly motivo = signal('');
  protected readonly puedeEditar = computed(() => this.permisos().has('restricciones'));
  protected readonly reglas = computed(() => [...this.seg.restricciones()].sort((x, y) => Number(x.estado !== 'vigente') - Number(y.estado !== 'vigente')));
  protected readonly vigentes = computed(() => this.seg.restriccionesVigentes());
  protected readonly casos = computed(() => {
    const visibles = new Set(this.seg.visiblesPara(this.yo()).map((i) => i.sub));
    return this.seg.casosPorCorregir().filter((c) => visibles.has(c.sub));
  });
  protected readonly frenados = computed(() => this.bitacora.eventos().filter((e) => e.tipo === 'restriccion' && e.resultado === 'denegado').length);
  protected readonly opcionesA = computed(() => this.opcionesPerfil());
  protected readonly opcionesB = computed(() => this.opcionesPerfil((p) => p.id !== this.a()));
  protected readonly problemaPar = computed(() => (this.a() && this.b() ? this.seg.problemaRestriccion(this.a(), this.b()) : null));
  protected readonly afectados = computed(() => (this.a() && this.b() && !this.problemaPar() ? this.seg.personasConAmbos(this.a(), this.b()) : []));
  protected readonly pendiente = computed(() => {
    if (!this.a() || !this.b()) return 'Para continuar, elige los dos perfiles.';
    if (this.problemaPar()) return 'Para continuar, corrige lo marcado en rojo.';
    if (this.motivo().trim().length < 10) return 'Para continuar, explica el motivo (al menos 10 caracteres).';
    return '';
  });

  ngOnInit(): void {
    this.ui.fijar('Combinaciones prohibidas', [MIGA_ADMIN, { t: 'Combinaciones prohibidas' }]);
    if (this.aQ() && this.seg.perfil(this.aQ()!)) this.a.set(this.aQ()!);
  }
  protected afectadosTexto(): string {
    const l = this.afectados().map((s) => this.nombre(s));
    return l.length > 3 ? `${l.slice(0, 3).join(', ')} y ${l.length - 3} más` : l.join(', ');
  }
  protected puedeQuitar(sub: string): boolean {
    const i = this.idp.identidad(sub);
    return !!i && this.seg.puede(this.yo(), 'accesos.asignar', i);
  }
  protected crear(): void {
    const actor = this.vig.actor();
    if (!actor || this.pendiente()) return;
    try {
      const r = this.seg.crearRestriccion({ a: this.a(), b: this.b(), motivo: this.motivo() }, actor);
      this.ui.avisar(`Listo: ${this.perfilNombre(this.a())} y ${this.perfilNombre(this.b())} ya no se pueden tener juntos.${r.casos ? ` Hay ${r.casos} ${r.casos === 1 ? 'caso' : 'casos'} por corregir.` : ''}`, r.casos ? 'aviso' : 'ok');
      this.a.set('');
      this.b.set('');
      this.motivo.set('');
    } catch (e) {
      this.ui.avisar(mensaje(e), 'peligro');
    }
  }
}

// =====================================================================
// Delegaciones temporales: prestar accesos por vacaciones o licencia
// =====================================================================
type FilaReemplazo = Asignacion & { vigencia: 'vigente' | 'por_vencer' | 'vencido' };

@Component({
  selector: 'app-reemplazos',
  imports: [Encabezado, Icono, Selector, AreaTexto, Tabla, RouterLink, CampoFecha],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado titulo="Delegaciones temporales" sub="Cuando alguien sale de vacaciones o con licencia, presta sus accesos a otra persona por un tiempo. Vencen solos en la fecha elegida.">
      @if (puedeCrear() && !abierto()) {
        <button type="button" class="btn-primario" (click)="abierto.set(true)"><app-icono n="mas" [tam]="16" /> Nueva delegación</button>
      }
    </app-encabezado>

    @if (abierto()) {
      <section class="tarjeta tarjeta-cuerpo animar-aparecer mt-5">
        <div class="flex items-center gap-2">
          <h2 class="seccion-titulo flex-1">Nueva delegación temporal</h2>
          <button type="button" class="btn-icono" aria-label="Cerrar" (click)="cerrar()"><app-icono n="x" [tam]="18" /></button>
        </div>
        <div class="mt-3 grid gap-5 lg:grid-cols-2">
          <div class="space-y-4">
            <div>
              <label class="etiqueta requerido" for="rz-titular"><span class="paso-num">1</span>¿A quién se reemplaza?</label>
              <app-selector idCampo="rz-titular" placeholder="Busca a la persona que se ausenta" [opciones]="opcionesTitular()" [valor]="titular()" (valorChange)="elegirTitular($event)" />
            </div>
            <div>
              <span class="etiqueta requerido"><span class="paso-num" [class.apagado]="!titular()">2</span>¿Qué accesos presta?</span>
              @if (!titular()) {
                <p class="rounded-xl border border-dashed border-linea px-3 py-4 text-center text-[13px] text-tenue">Elige primero a quién se reemplaza.</p>
              } @else {
                <ul class="space-y-1.5">
                  @for (a of prestables(); track a.id) {
                    @let r = estadoDe(a.id);
                    <li>
                      <label class="flex cursor-pointer items-start gap-2.5 rounded-xl border p-2.5 text-[13.5px]" [class]="aids().includes(a.id) ? 'border-marca-300 bg-marca-50/50' : 'border-linea'">
                        <input type="checkbox" class="mt-0.5 size-4 accent-marca-600" [checked]="aids().includes(a.id)" (change)="alternar(a.id)" />
                        <span class="min-w-0 flex-1"><b class="block font-medium">{{ perfilNombre(a.perfil) }}</b><small class="text-tenue">{{ sistemaDe(a.perfil) }} · {{ a.ambito }}{{ a.hasta ? ' · vence el ' + fecha(a.hasta) : '' }}</small></span>
                        @if (r && aids().includes(a.id)) {
                          <span [class]="r.estado === 'dar' ? 'i-ok' : r.estado === 'ya' ? 'i-neutra' : 'i-peligro'">{{ r.estado === 'dar' ? 'Se presta' : r.motivo }}</span>
                        }
                      </label>
                    </li>
                  }
                </ul>
              }
            </div>
          </div>
          <div class="space-y-4">
            <div>
              <label class="etiqueta requerido" for="rz-suplente"><span class="paso-num" [class.apagado]="!titular()">3</span>¿Quién lo reemplaza?</label>
              <app-selector idCampo="rz-suplente" placeholder="Busca a quien lo reemplaza" [deshabilitado]="!titular()" [opciones]="opcionesSuplente()" [(valor)]="suplente" />
            </div>
            <div>
              <span class="etiqueta requerido"><span class="paso-num" [class.apagado]="!titular()">4</span>¿Hasta cuándo?</span>
              <div class="flex flex-wrap items-center gap-2">
                @for (d of PLAZOS; track d) {
                  <button type="button" class="chip-filtro" [class.chip-sel]="plazo() === d" (click)="elegirPlazo(d)">{{ d }} días</button>
                }
                <app-fecha class="w-full sm:w-44" etiqueta="Fecha de fin del reemplazo" placeholder="u otra fecha" [min]="minFecha()" [max]="maxFecha()" [valor]="fechaTexto()" (valorChange)="fijarFecha($event)" />
              </div>
              <p class="mt-1 text-[12px] text-tenue">Máximo {{ seg.maxDiasReemplazo }} días. El acceso prestado se quita solo ese día.</p>
            </div>
            <div>
              <label class="etiqueta requerido" for="rz-motivo">Motivo</label>
              <app-area-texto [valor]="motivo()" [min]="10" [max]="300" [textos]="IDEAS" (elegido)="motivo.set($event)">
                <textarea id="rz-motivo" class="campo min-h-20" placeholder="Ej.: vacaciones del titular" [value]="motivo()" (input)="motivo.set($any($event.target).value)"></textarea>
              </app-area-texto>
            </div>
          </div>
        </div>
        <div class="mt-4 flex flex-wrap items-center justify-end gap-3">
          @if (pendiente()) {
            <p class="text-[12px] text-tenue sm:mr-auto">{{ pendiente() }}</p>
          }
          <button type="button" class="btn" (click)="cerrar()">Cancelar</button>
          <button type="button" class="btn-primario" [disabled]="!!pendiente()" (click)="crear()"><app-icono n="check" [tam]="16" /> Delegar</button>
        </div>
      </section>
    }

    <div class="pestanas mt-6" role="tablist" aria-label="Delegaciones">
      @for (t of pestanas(); track t.id) {
        <button type="button" role="tab" class="pestana" [class.activa]="vista() === t.id" [attr.aria-selected]="vista() === t.id" (click)="vista.set(t.id)"><app-icono [n]="t.icono" [tam]="16" />{{ t.t }}<span class="contador">{{ t.n }}</span></button>
      }
    </div>
    <div class="mt-4">
      <app-tabla [filas]="filas()" [columnas]="columnas" [idFila]="idFila" [acciones]="acciones" buscador="Buscar por persona, titular o perfil" ordenInicial="vigencia" [vacio]="vista() === 'vigentes' ? 'No hay delegaciones vigentes.' : 'No hay delegaciones vencidas.'" (accion)="alAccion($event)" (abrir)="verPersona($event.sub)" />
    </div>
    <p class="mt-4 flex gap-2 text-[13px] text-tenue"><app-icono n="info" [tam]="15" class="mt-0.5 shrink-0" /><span>¿Quieres que alguien administre a la gente de una unidad? Eso es un <a routerLink="/admin/organizadores" class="enlace">organizador de unidad</a>.</span></p>
  `,
})
export class ReemplazosPagina extends Base implements OnInit {
  protected readonly PLAZOS = [7, 15, 30];
  protected readonly IDEAS = ['Vacaciones del titular.', 'Licencia por salud del titular.', 'Comisión de servicio fuera de la unidad.', 'Capacitación del titular durante la semana.', 'Encargatura de funciones por memorando de la jefatura.'];
  protected readonly vista = signal<'vigentes' | 'vencidas'>('vigentes');
  protected readonly abierto = signal(false);
  protected readonly titular = signal('');
  protected readonly suplente = signal('');
  protected readonly aids = signal<string[]>([]);
  protected readonly plazo = signal<number | null>(null);
  protected readonly hasta = signal<number | null>(null);
  protected readonly motivo = signal('');
  protected readonly puedeCrear = computed(() => this.permisos().has('reemplazos'));
  private readonly todas = computed(() => this.seg.reemplazos());
  protected readonly pestanas = computed(() => [
    { id: 'vigentes' as const, t: 'Vigentes', icono: 'reloj', n: this.todas().filter((a) => a.vigencia !== 'vencido').length },
    { id: 'vencidas' as const, t: 'Vencidas', icono: 'historial', n: this.todas().filter((a) => a.vigencia === 'vencido').length },
  ]);
  protected readonly filas = computed(() => this.todas().filter((a) => (this.vista() === 'vigentes' ? a.vigencia !== 'vencido' : a.vigencia === 'vencido')));
  protected readonly idFila = (a: FilaReemplazo) => a.id;
  protected readonly columnas: Columna<FilaReemplazo>[] = [
    { id: 'persona', titulo: 'Quién reemplaza', valor: (a) => this.nombre(a.sub), sub: (a) => this.cargoUnidad(a.sub), movil: true },
    { id: 'titular', titulo: 'A quién', valor: (a) => this.nombre(a.reemplazo!.titular), sub: (a) => a.reemplazo!.motivo },
    { id: 'perfil', titulo: 'Perfil prestado', valor: (a) => this.perfilNombre(a.perfil), sub: (a) => this.sistemaDe(a.perfil), movil: true },
    { id: 'ambito', titulo: 'Ámbito', valor: (a) => a.ambito },
    { id: 'vigencia', titulo: 'Hasta', valor: (a) => this.venceTexto(a), tono: (a) => (a.vigencia === 'vencido' ? 'neutra' : a.vigencia === 'por_vencer' ? 'aviso' : null), orden: (a) => a.hasta ?? 0, movil: true },
  ];
  protected readonly acciones = (a: FilaReemplazo): ItemMenu[] => {
    const i = this.idp.identidad(a.sub);
    const puede = a.vigencia !== 'vencido' && !!i && this.seg.puede(this.yo(), 'accesos.asignar', i);
    return [
      { id: 'quitar-acceso', etiqueta: 'Terminar ya', icono: 'prohibido', tono: 'peligro', deshabilitado: !puede, ayuda: puede ? undefined : a.vigencia === 'vencido' ? 'Ya venció' : 'Fuera de tu alcance' },
      { id: 'persona', etiqueta: 'Ver a quien reemplaza', icono: 'usuario' },
      { id: 'titular', etiqueta: 'Ver al titular', icono: 'usuario' },
    ];
  };
  protected readonly prestables = computed(() => (this.titular() ? this.seg.prestables(this.titular()) : []));
  private readonly revision = computed(() => (this.titular() && this.suplente() ? this.seg.revisarPrestamo(this.titular(), this.suplente(), this.aids()) : []));
  protected readonly opcionesTitular = computed<OpcionSelector[]>(() =>
    this.seg
      .visiblesPara(this.yo())
      .filter((i) => i.estado === 'activa' && this.seg.prestables(i.sub).length)
      .map((i) => ({ valor: i.sub, etiqueta: i.nombre, detalle: [i.cargo, i.unidad].filter(Boolean).join(' · ') })),
  );
  protected readonly opcionesSuplente = computed<OpcionSelector[]>(() => {
    const t = this.idp.identidad(this.titular());
    return this.seg
      .visiblesPara(this.yo())
      .filter((i) => i.estado === 'activa' && i.sub !== this.titular() && i.sub !== this.yo())
      .map((i) => ({ valor: i.sub, etiqueta: i.nombre, detalle: [i.cargo, i.unidad].filter(Boolean).join(' · '), grupo: t && i.unidad === t.unidad ? `De ${t.unidad}` : 'Otras unidades' }))
      .sort((x, y) => Number(x.grupo === 'Otras unidades') - Number(y.grupo === 'Otras unidades'));
  });
  protected readonly minFecha = computed(() => this.iso(this.reloj.ahora() + DIA));
  protected readonly maxFecha = computed(() => this.iso(this.reloj.ahora() + this.seg.maxDiasReemplazo * DIA));
  protected readonly fechaTexto = computed(() => (this.hasta() ? this.iso(this.hasta()!) : ''));
  protected readonly pendiente = computed(() => this.seg.problemaReemplazo({ titular: this.titular(), suplente: this.suplente(), aids: this.aids(), hasta: this.hasta(), motivo: this.motivo() }) ?? '');

  ngOnInit(): void {
    this.ui.fijar('Delegaciones temporales', [MIGA_ADMIN, { t: 'Delegaciones temporales' }]);
  }
  protected estadoDe(aid: string) {
    return this.revision().find((x) => x.aid === aid);
  }
  protected elegirTitular(sub: string): void {
    this.titular.set(sub);
    this.aids.set(sub ? this.seg.prestables(sub).map((a) => a.id) : []);
    if (this.suplente() === sub) this.suplente.set('');
  }
  protected alternar(aid: string): void {
    this.aids.update((l) => (l.includes(aid) ? l.filter((x) => x !== aid) : [...l, aid]));
  }
  protected elegirPlazo(dias: number): void {
    this.plazo.set(dias);
    this.hasta.set(this.finDelDia(this.reloj.ahora() + dias * DIA));
  }
  protected fijarFecha(v: string): void {
    this.plazo.set(null);
    const [y, m, d] = v.split('-').map(Number);
    this.hasta.set(y && m && d ? new Date(y, m - 1, d, 23, 59).getTime() : null);
  }
  private finDelDia(t: number): number {
    const d = new Date(t);
    d.setHours(23, 59, 0, 0);
    return d.getTime();
  }
  private iso(t: number): string {
    const d = new Date(t);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  private venceTexto(a: FilaReemplazo): string {
    if (!a.hasta) return '—';
    // Días de calendario: del 5 al 20 son 15 días, aunque falten horas.
    const dia = (t: number) => new Date(t).setHours(0, 0, 0, 0);
    const d = Math.round((dia(a.hasta) - dia(this.reloj.ahora())) / DIA);
    if (d < 0) return `Venció el ${fecha(a.hasta)}`;
    return `${fecha(a.hasta)} · ${d === 0 ? 'hoy' : d === 1 ? 'mañana' : `en ${d} días`}`;
  }
  protected cerrar(): void {
    this.abierto.set(false);
    this.titular.set('');
    this.suplente.set('');
    this.aids.set([]);
    this.plazo.set(null);
    this.hasta.set(null);
    this.motivo.set('');
  }
  protected crear(): void {
    const actor = this.vig.actor();
    if (!actor || this.pendiente()) return;
    try {
      const n = this.seg.crearReemplazo({ titular: this.titular(), suplente: this.suplente(), aids: this.aids(), hasta: this.hasta()!, motivo: this.motivo() }, actor);
      this.ui.avisar(`Listo: ${this.nombre(this.suplente())} reemplaza a ${this.nombre(this.titular())} hasta el ${fecha(this.hasta()!)} con ${n} ${n === 1 ? 'acceso' : 'accesos'}.`, 'ok');
      this.cerrar();
      this.vista.set('vigentes');
    } catch (e) {
      this.ui.avisar(mensaje(e), 'peligro');
    }
  }
  protected alAccion(e: { id: string; fila: FilaReemplazo }): void {
    if (e.id === 'persona') return this.verPersona(e.fila.sub);
    if (e.id === 'titular') return this.verPersona(e.fila.reemplazo!.titular);
    this.ir(e.id, e.fila.id);
  }
}

// =====================================================================
// Notificaciones: qué avisa el sistema y por dónde
// =====================================================================
@Component({
  selector: 'app-avisos',
  imports: [Encabezado, Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado titulo="Notificaciones" sub="Qué avisa el sistema, a quién y por dónde. Los avisos en el sistema llegan a la campana de arriba; los correos, a la bandeja de cada persona." />

    <section class="tarjeta mt-5 overflow-hidden">
      <div class="hidden grid-cols-[minmax(0,1fr)_120px_120px] gap-3 border-b border-linea bg-slate-50 px-4 py-2.5 text-[12px] font-semibold text-tinta-2 md:grid">
        <span>Aviso</span><span class="text-center">En el sistema</span><span class="text-center">Por correo</span>
      </div>
      <ul>
        @for (e of EVENTOS; track e.id) {
          @let c = cfg()[e.id];
          <li class="grid gap-3 border-b border-linea px-4 py-3 last:border-b-0 md:grid-cols-[minmax(0,1fr)_120px_120px] md:items-center">
            <span class="min-w-0">
              <b class="block text-[14px]">{{ e.nombre }}</b>
              <small class="block text-tenue">A: {{ e.quien }}. {{ e.descripcion }}</small>
              @if (!c.sistema && !c.correo) {
                <small class="mt-0.5 flex items-center gap-1 text-amber-800"><app-icono n="alerta" [tam]="13" /> Nadie recibirá este aviso.</small>
              }
            </span>
            <label class="flex items-center gap-2 text-[13px] md:justify-center"><input type="checkbox" class="size-4 accent-marca-600" [checked]="c.sistema" [disabled]="!puedeEditar()" (change)="cambiar(e.id, 'sistema', $any($event.target).checked)" /><span class="md:sr-only">En el sistema</span></label>
            <label class="flex items-center gap-2 text-[13px] md:justify-center"><input type="checkbox" class="size-4 accent-marca-600" [checked]="c.correo" [disabled]="!puedeEditar()" (change)="cambiar(e.id, 'correo', $any($event.target).checked)" /><span class="md:sr-only">Por correo</span></label>
          </li>
        }
      </ul>
    </section>
    <p class="mt-3 flex gap-2 text-[12.5px] text-tenue"><app-icono n="candado" [tam]="14" class="mt-0.5 shrink-0" />Los códigos de ingreso y los avisos de bloqueo de cuenta salen siempre por correo: son parte de la autenticación y no se pueden apagar.</p>

    @if (cambios()) {
      <div class="barra-guardar animar-aparecer" role="region" aria-label="Cambios sin guardar">
        <span class="text-[13.5px]">{{ cambios() }} {{ cambios() === 1 ? 'cambio sin guardar' : 'cambios sin guardar' }}</span>
        <span class="ml-auto flex gap-2">
          <button type="button" class="btn btn-sm" (click)="deshacer()">Deshacer</button>
          <button type="button" class="btn-primario btn-sm" (click)="guardar()"><app-icono n="check" [tam]="15" /> Guardar</button>
        </span>
      </div>
    }
  `,
})
export class AvisosPagina extends Base implements OnInit {
  protected readonly EVENTOS = EVENTOS_AVISO;
  protected readonly cfg = signal<Record<EventoAviso, CanalAviso>>(this.actual());
  protected readonly puedeEditar = computed(() => this.permisos().has('notificaciones'));
  protected readonly cambios = computed(() => EVENTOS_AVISO.filter((e) => this.cfg()[e.id].sistema !== this.seg.canal(e.id).sistema || this.cfg()[e.id].correo !== this.seg.canal(e.id).correo).length);

  ngOnInit(): void {
    this.ui.fijar('Notificaciones', [MIGA_ADMIN, { t: 'Notificaciones' }]);
  }
  private actual(): Record<EventoAviso, CanalAviso> {
    return Object.fromEntries(EVENTOS_AVISO.map((e) => [e.id, { ...this.seg.canal(e.id) }])) as Record<EventoAviso, CanalAviso>;
  }
  protected cambiar(ev: EventoAviso, canal: keyof CanalAviso, v: boolean): void {
    this.cfg.update((c) => ({ ...c, [ev]: { ...c[ev], [canal]: v } }));
  }
  protected deshacer(): void {
    this.cfg.set(this.actual());
  }
  protected guardar(): void {
    const actor = this.vig.actor();
    if (!actor) return;
    try {
      const n = this.seg.guardarAvisos(this.cfg(), actor);
      this.ui.avisar(n ? 'Notificaciones guardadas.' : 'No había cambios.', 'ok');
      this.cfg.set(this.actual());
    } catch (e) {
      this.ui.avisar(mensaje(e), 'peligro');
    }
  }
}
