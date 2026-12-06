import { afterNextRender, ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Icono } from '../../ui/icono';
import { Encabezado, LineaTiempo, esperar } from '../../ui/comunes';
import { OpcionSelector, Selector } from '../../ui/selector';
import { APP_CONSOLA, DatosConexion, EstadoConexion, Idp, PLAZOS_CLAVE } from '../../nucleo/idp';
import { Vigilante } from '../../nucleo/vigilante';
import { Bitacora } from '../../nucleo/externos';
import { Acciones } from '../../nucleo/acciones';
import { Borradores, Interfaz, Refs } from '../../nucleo/ui-estado';
import { DIA, fecha, hace, Reloj } from '../../nucleo/reloj';
import { CuentaServicio } from '../../nucleo/modelo';

const MIGA_ADMIN = { t: 'Administración', url: '/admin' };

/** Sistemas con los que suele conectarse el PAE. Se puede escribir otro. */
const DESTINOS = ['SEACE', 'SIAF', 'Plataforma de firma digital', 'Padrón de matrícula', 'RENIEC (por la PIDE)', 'SUNAT', 'Mesa de partes digital'];
const DATOS = ['Convocatorias', 'Contratos', 'Estado de los pagos', 'Documentos por firmar', 'Matrícula escolar', 'Nombres y apellidos', 'Datos de empresas'];

const CLASE: Record<EstadoConexion['id'], string> = {
  ok: 'i-ok',
  falla: 'i-peligro',
  por_vencer: 'i-aviso',
  sin_probar: 'i-info',
  desactivada: 'i-neutra',
};

// =====================================================================
// Conexiones entre sistemas
// =====================================================================
@Component({
  selector: 'app-conexiones',
  imports: [Icono, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="max-w-3xl text-[13.5px] text-tinta-2">Sistemas que se consultan entre sí, sin que nadie entre. Por ejemplo, cada noche el SGI-PAE le pregunta al SIAF qué pagos ya se hicieron.</p>

    <div class="mt-4 mb-3 flex flex-wrap items-center gap-2">
      <label class="relative min-w-0 flex-1 sm:max-w-sm">
        <span class="solo-lector">Buscar conexión</span>
        <app-icono n="buscar" [tam]="16" class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-tenue" />
        <input class="campo pl-9" type="search" placeholder="Buscar conexión o sistema" [value]="texto()" (input)="texto.set($any($event.target).value)" />
      </label>
      @for (x of filtros(); track x.id) {
        <button type="button" class="chip-filtro" [class.activo]="filtro() === x.id" (click)="filtro.set(x.id)">{{ x.t }} <span class="num text-tenue">{{ x.n }}</span></button>
      }
    </div>

    <div class="escalonar grid gap-3 lg:grid-cols-2">
      @for (x of lista(); track x.c.id) {
        <article class="tarjeta flex flex-col p-4" [class.tarjeta-falla]="x.e.id === 'falla'" [class.tarjeta-apagada]="x.e.id === 'desactivada'">
          <div class="flex items-start gap-2">
            <b class="min-w-0 flex-1 text-[15px] leading-snug">{{ x.c.nombre }}</b>
            <span [class]="CLASE[x.e.id]">{{ x.e.t }}</span>
          </div>
          <p class="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13.5px] font-medium"><span>{{ nombreApp(x.c) }}</span><app-icono [n]="x.e.id === 'desactivada' || x.e.id === 'falla' ? 'prohibido' : 'flecha-der'" [tam]="15" [class]="x.e.id === 'falla' ? 'text-red-600' : 'text-tenue'" /><span>{{ x.c.destino }}</span></p>
          <p class="mt-1 text-[13px] text-tinta-2">{{ x.c.uso }}</p>
          <dl class="mt-3 grid gap-x-4 gap-y-2 text-[13px] sm:grid-cols-2">
            <div><dt class="text-[12px] text-tenue">{{ x.c.envia ? 'Lee y envía' : 'Solo lee' }}</dt><dd>{{ (x.c.datos ?? []).join(', ') }}</dd></div>
            <div><dt class="text-[12px] text-tenue">Clave</dt><dd>{{ vence(x.c) }}</dd></div>
          </dl>
          @if (x.e.detalle) {
            <div class="mt-3 flex flex-wrap items-center gap-2 rounded-lg px-3 py-2 text-[13px]" [class]="x.e.id === 'falla' ? 'bg-red-50 text-red-800' : x.e.id === 'por_vencer' ? 'bg-amber-50 text-amber-900' : 'bg-slate-100 text-tinta-2'">
              <span class="min-w-0 flex-1">{{ x.e.detalle }}</span>
              @if (x.e.arreglo === 'clave') {
                <button type="button" class="font-semibold underline underline-offset-2" (click)="cambiarClave(x.c)">Cambiar clave</button>
              }
            </div>
          } @else {
            <p class="mt-3 text-[12.5px] text-tenue">Última prueba: {{ rel(x.c.prueba!.t) }}, respondió bien.</p>
          }
          <div class="mt-auto flex flex-wrap gap-2 pt-4">
            @if (x.c.estado === 'activa') {
              <button type="button" class="btn btn-sm" [class.btn-cargando]="probando() === x.c.id" [disabled]="!!probando()" (click)="probar(x.c)"><app-icono n="play" [tam]="15" /> Probar</button>
            }
            <a class="btn btn-sm" [routerLink]="['/admin/aplicativos/conexiones', refs.de('cuenta', x.c.id)]"><app-icono n="ajustes" [tam]="15" /> Editar</a>
            @if (x.c.estado === 'activa' && x.e.arreglo !== 'clave') {
              <button type="button" class="btn btn-sm" (click)="cambiarClave(x.c)"><app-icono n="refrescar" [tam]="15" /> Cambiar clave</button>
            }
            <button type="button" class="btn btn-sm" (click)="ir('alternar-cuenta', x.c.id)"><app-icono [n]="x.c.estado === 'activa' ? 'pausa' : 'play'" [tam]="15" /> {{ x.c.estado === 'activa' ? 'Desactivar' : 'Activar' }}</button>
          </div>
        </article>
      } @empty {
        <p class="tarjeta tarjeta-cuerpo text-tenue lg:col-span-2">No hay conexiones con ese filtro.</p>
      }
    </div>
  `,
})
export class Conexiones {
  private readonly idp = inject(Idp);
  private readonly vig = inject(Vigilante);
  private readonly acc = inject(Acciones);
  private readonly router = inject(Router);
  private readonly ui = inject(Interfaz);
  private readonly reloj = inject(Reloj);
  protected readonly refs = inject(Refs);
  protected readonly CLASE = CLASE;
  protected readonly texto = signal('');
  protected readonly filtro = signal<'todas' | 'falla' | 'desactivada'>('todas');
  protected readonly probando = signal<string | null>(null);
  private readonly todas = computed(() => (this.reloj.ahoraSig(), this.idp.cuentas().map((c) => ({ c, e: this.idp.estadoConexion(c) }))));
  protected readonly filtros = computed(() => {
    const n = (id: string) => this.todas().filter((x) => x.e.id === id).length;
    return [
      { id: 'todas' as const, t: 'Todas', n: this.todas().length },
      { id: 'falla' as const, t: 'Con falla', n: n('falla') },
      { id: 'desactivada' as const, t: 'Desactivadas', n: n('desactivada') },
    ];
  });
  protected readonly lista = computed(() => {
    const t = this.texto().trim().toLowerCase();
    return this.todas().filter((x) => (this.filtro() === 'todas' || x.e.id === this.filtro()) && (!t || `${x.c.nombre} ${x.c.destino} ${this.nombreApp(x.c)}`.toLowerCase().includes(t)));
  });

  protected nombreApp(c: CuentaServicio): string {
    return this.idp.nombreApp(c.aplicativo);
  }
  /** Si la clave la da el otro sistema, se escribe en su ficha; si no, el SSO crea una nueva. */
  protected cambiarClave(c: CuentaServicio): void {
    if (c.claveDada) void this.router.navigate(['/admin/aplicativos/conexiones', this.refs.de('cuenta', c.id)], { queryParams: { campo: 'clave' } });
    else this.ir('rotar-secreto', c.id);
  }
  protected vence(c: CuentaServicio): string {
    const t = c.ultimaRotacion + c.rotarDias * DIA;
    return `${t <= this.reloj.ahora() ? 'Venció' : 'Vence'} el ${fecha(t)}`;
  }
  protected rel(t: number): string {
    return hace(t, this.reloj.ahoraSig());
  }
  protected ir(accion: string, id: string): void {
    void this.router.navigateByUrl(this.acc.url(accion, id));
  }
  protected async probar(c: CuentaServicio): Promise<void> {
    this.probando.set(c.id);
    await esperar(700);
    const r = await this.idp.probarConexion(c.id, this.vig.actor()!);
    this.probando.set(null);
    this.ui.avisar(r.ok ? `${c.nombre} respondió bien.` : `${c.nombre} falló. ${r.detalle}`, r.ok ? 'ok' : 'peligro');
  }
}

// =====================================================================
// Crear o editar una conexión
// =====================================================================
@Component({
  selector: 'app-conexion-formulario',
  imports: [Encabezado, Icono, LineaTiempo, RouterLink, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado [titulo]="previa() ? previa()!.nombre : 'Nueva conexión'" />
    <div class="mt-4 grid gap-4" [class.xl:grid-cols-[minmax(0,1fr)_340px]]="!!previa()">
      <form class="tarjeta tarjeta-cuerpo" (submit)="$event.preventDefault(); continuar()" novalidate>
        <div class="grid gap-x-5 gap-y-4 md:grid-cols-2">
          <div class="md:col-span-2">
            <label class="etiqueta requerido" for="c-nom">Nombre</label>
            <input id="c-nom" class="campo" maxlength="60" autocomplete="off" placeholder="Ej.: Consulta de RENIEC" [value]="nombre()" (input)="nombre.set($any($event.target).value)" [attr.aria-invalid]="!!error('nombre')" />
            @if (error('nombre'); as t) {
              <p class="error-campo">{{ t }} @if (problema()?.otra; as o) {<a class="underline underline-offset-2" [routerLink]="['/admin/aplicativos/conexiones', refs.de('cuenta', o.id)]">Ver esa conexión</a>}</p>
            }
          </div>
          <div>
            <label class="etiqueta requerido" for="c-app">Aplicativo que la usa</label>
            <app-selector idCampo="c-app" placeholder="Busca el aplicativo" [requerido]="true" [opciones]="apps()" [(valor)]="app" [invalido]="!!error('aplicativo')" />
            @if (error('aplicativo'); as t) {
              <p class="error-campo">{{ t }}</p>
            }
          </div>
          <div>
            <label class="etiqueta requerido" for="c-des">Se conecta a</label>
            <app-selector idCampo="c-des" crear="sistema" verboCrear="Usar" placeholder="Busca o escribe el sistema" [opciones]="destinos()" [(valor)]="destino" />
          </div>
          <div class="md:col-span-2">
            <label class="etiqueta requerido" for="c-dat">Datos que usa</label>
            <app-selector idCampo="c-dat" [multiple]="true" crear="dato" verboCrear="Usar" placeholder="Busca o escribe un dato" [opciones]="opcionesDatos()" [(valores)]="datos" [invalido]="!!error('datos')" />
            @if (error('datos'); as t) {
              <p class="error-campo">{{ t }} @if (problema()?.otra; as o) {<a class="underline underline-offset-2" [routerLink]="['/admin/aplicativos/conexiones', refs.de('cuenta', o.id)]">Ver esa conexión</a>}</p>
            }
          </div>
          <div>
            <span class="etiqueta requerido" id="c-per">Qué puede hacer con ellos</span>
            <div class="grid grid-cols-2 gap-1 rounded-lg border border-linea bg-slate-50 p-1" role="radiogroup" aria-labelledby="c-per">
              @for (o of PERMISOS; track o.t) {
                <button type="button" role="radio" class="min-h-8 rounded-md text-[13px] transition-colors" [class]="envia() === o.v ? 'bg-white font-semibold text-marca-700 ring-1 ring-linea' : 'text-tinta-2 hover:text-tinta'" [attr.aria-checked]="envia() === o.v" (click)="envia.set(o.v)">{{ o.t }}</button>
              }
            </div>
          </div>
          <div>
            <label class="etiqueta requerido" for="c-rot">Cambiar la clave cada</label>
            <app-selector idCampo="c-rot" [requerido]="true" [opciones]="plazos" [(valor)]="plazo" />
          </div>
          <div>
            <label class="etiqueta" for="c-url">Dirección de la API</label>
            <input id="c-url" class="campo mono" maxlength="200" autocomplete="off" inputmode="url" placeholder="https://" [value]="url()" (input)="url.set($any($event.target).value)" [attr.aria-invalid]="!!error('url')" />
            @if (error('url'); as t) {
              <p class="error-campo">{{ t }}</p>
            }
          </div>
          <div>
            <label class="etiqueta" for="c-cla">Clave (API key)</label>
            <input id="c-cla" type="password" class="campo mono" maxlength="200" autocomplete="new-password" [placeholder]="previa()?.claveDada ? 'Guardada. Escribe otra para cambiarla' : 'La que te dio el otro sistema'" [value]="clave()" (input)="clave.set($any($event.target).value)" />
            @if (!previa()) {
              <p class="mt-1 text-[12px] text-tenue">Si la dejas vacía, se crea una.</p>
            }
          </div>
          <div class="md:col-span-2">
            <label class="etiqueta requerido" for="c-uso">Para qué sirve</label>
            <input id="c-uso" class="campo" maxlength="120" autocomplete="off" placeholder="Ej.: Comprueba el nombre de una persona al registrarla" [value]="uso()" (input)="uso.set($any($event.target).value)" />
          </div>
        </div>
        <div class="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-linea pt-4">
          @if (falta()) {
            <p class="mr-auto text-[12.5px] text-tenue">{{ falta() }}</p>
          }
          <a routerLink="/admin/aplicativos" [queryParams]="{ ver: 'cuentas' }" class="btn">Cancelar</a>
          <button type="submit" class="btn-primario" [disabled]="!!problema() || !cambio()">{{ previa() ? 'Revisar y guardar' : 'Revisar y crear' }} <app-icono n="chevron-der" [tam]="16" /></button>
        </div>
      </form>

      @if (previa()) {
        <section class="tarjeta tarjeta-cuerpo" aria-labelledby="c-his">
          <h2 id="c-his" class="seccion-titulo mb-3">Historial</h2>
          <app-linea-tiempo [eventos]="historial()" [max]="5" />
        </section>
      }
    </div>
  `,
})
export class ConexionFormulario implements OnInit {
  private readonly idp = inject(Idp);
  private readonly vig = inject(Vigilante);
  private readonly acc = inject(Acciones);
  private readonly router = inject(Router);
  private readonly ui = inject(Interfaz);
  private readonly bitacora = inject(Bitacora);
  private readonly borradores = inject(Borradores);
  protected readonly refs = inject(Refs);
  readonly ref = input<string>();
  /** Lo escrito antes de ir a confirmar, para no perderlo al volver. */
  readonly b = input<string>();

  protected readonly PERMISOS = [
    { v: false, t: 'Solo leer' },
    { v: true, t: 'Leer y enviar' },
  ];
  protected readonly plazos: OpcionSelector[] = PLAZOS_CLAVE.map((d) => ({ valor: String(d), etiqueta: `${d} días` }));
  protected readonly previa = computed(() => this.idp.conexion(this.refs.resolver('cuenta', this.ref()) ?? ''));
  protected readonly nombre = signal('');
  protected readonly app = signal('');
  protected readonly destino = signal('');
  protected readonly datos = signal<string[]>([]);
  protected readonly envia = signal(false);
  protected readonly plazo = signal('90');
  protected readonly uso = signal('');
  protected readonly url = signal('');
  protected readonly clave = signal('');
  /** Llega desde Cambiar clave: se empieza en ese campo. */
  readonly campo = input<string>();

  protected readonly apps = computed<OpcionSelector[]>(() => [
    ...this.idp
      .clientes()
      .filter((c) => c.estado === 'activo' || c.clientId === this.previa()?.aplicativo)
      .map((c) => ({ valor: c.clientId, etiqueta: c.nombre, detalle: c.estado === 'activo' ? undefined : 'De baja' })),
    { valor: APP_CONSOLA.clientId, etiqueta: APP_CONSOLA.nombre },
  ]);
  protected readonly destinos = computed(() => this.unir(DESTINOS, this.idp.cuentas().map((c) => c.destino ?? '')));
  protected readonly opcionesDatos = computed(() => this.unir(DATOS, this.idp.cuentas().flatMap((c) => c.datos ?? [])));
  protected readonly borrador = computed<DatosConexion>(() => ({ id: this.previa()?.id, nombre: this.nombre(), aplicativo: this.app(), destino: this.destino(), datos: this.datos(), envia: this.envia(), uso: this.uso(), rotarDias: Number(this.plazo()), url: this.url(), conClave: !!this.clave().trim() }));
  protected readonly problema = computed(() => this.idp.problemaConexion(this.borrador()));
  protected readonly cambio = computed(() => {
    const p = this.previa();
    const b = this.borrador();
    return !p || !!b.conClave || (p.url ?? '') !== b.url.trim() || p.nombre !== b.nombre.trim() || p.aplicativo !== b.aplicativo || p.destino !== b.destino || (p.datos ?? []).join('|') !== b.datos.join('|') || !!p.envia !== b.envia || p.uso !== b.uso.trim() || p.rotarDias !== b.rotarDias;
  });
  protected readonly historial = computed(() => this.bitacora.eventos().filter((e) => e.tipo === 'cuenta_servicio' && e.sujeto?.startsWith(`${this.previa()?.id} ·`)));
  /** Junto al botón apagado: lo que todavía falta llenar. */
  protected readonly falta = computed(() => {
    const l = [this.nombre().trim().length < 3 && 'el nombre', !this.app() && 'el aplicativo', !this.destino() && 'a qué se conecta', !this.datos().length && 'los datos', this.uso().trim().length < 10 && 'para qué sirve'].filter((x): x is string => !!x);
    if (l.length) return `Falta ${l.join(', ').replace(/, ([^,]*)$/, ' y $1')}.`;
    if (this.problema()) return 'Corrige lo marcado en rojo.';
    return this.cambio() ? '' : 'Aún no cambias nada.';
  });

  ngOnInit(): void {
    const p = this.previa();
    if (this.ref() && !p) return this.refs.rechazar(this.ref(), this.vig.actor());
    const d = (this.b() && this.borradores.leer<DatosConexion>(this.b()!, 'conexion')) || (p && { ...p, destino: p.destino ?? '', datos: p.datos ?? [], envia: !!p.envia, url: p.url ?? '' });
    if (d) {
      this.nombre.set(d.nombre);
      this.app.set(d.aplicativo);
      this.destino.set(d.destino);
      this.datos.set([...d.datos]);
      this.envia.set(d.envia);
      this.uso.set(d.uso);
      this.url.set(d.url);
      this.clave.set(this.idp.clavesPorGuardar.get(this.b() ?? '') ?? '');
      this.plazo.set(String(d.rotarDias));
    }
    this.ui.fijar(p ? p.nombre : 'Nueva conexión', [MIGA_ADMIN, { t: 'Aplicativos', url: '/admin/aplicativos' }, { t: 'Conexiones', url: '/admin/aplicativos?ver=cuentas' }, { t: p ? p.nombre : 'Nueva' }]);
  }

  constructor() {
    afterNextRender(() => {
      if (this.campo() === 'clave') document.getElementById('c-cla')?.focus();
    });
  }
  private unir(base: string[], usados: string[]): OpcionSelector[] {
    const vistos = new Set<string>();
    return [...usados, ...base].filter((x) => x && !vistos.has(x.toLowerCase()) && vistos.add(x.toLowerCase())).sort((a, b) => a.localeCompare(b, 'es')).map((x) => ({ valor: x, etiqueta: x }));
  }
  /** Solo lo que ya se escribió mal o está repetido: lo vacío se dice junto al botón. */
  protected error(campo: string): string {
    const p = this.problema();
    if (!p || p.campo !== campo || (!p.otra && campo !== 'aplicativo' && campo !== 'url') || (campo === 'aplicativo' && !this.app())) return '';
    return p.texto;
  }
  protected continuar(): void {
    if (this.problema() || !this.cambio()) return;
    const id = this.borradores.guardar('conexion', this.borrador());
    if (this.clave().trim()) this.idp.clavesPorGuardar.set(id, this.clave().trim());
    void this.router.navigateByUrl(this.acc.url('guardar-conexion', id));
  }
}
