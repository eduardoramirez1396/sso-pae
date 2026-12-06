import { AfterViewInit, ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, linkedSignal, OnInit, output, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Icono } from '../../ui/icono';
import { Cifra, Encabezado } from '../../ui/comunes';
import { Columna, Tabla } from '../../ui/tabla';
import { OpcionSelector, Selector } from '../../ui/selector';
import { Ubicacion } from '../../ui/ubicacion';
import { Idp } from '../../nucleo/idp';
import { SegApi } from '../../nucleo/seg-api';
import { Acciones, BorradorUnidad } from '../../nucleo/acciones';
import { Borradores, Interfaz, ItemMenu, Refs } from '../../nucleo/ui-estado';
import { Vigilante } from '../../nucleo/vigilante';
import { fecha } from '../../nucleo/reloj';
import { nombreTipoUnidad } from '../../nucleo/semilla';
import { TipoUnidad, TipoUnidadDef, Unidad } from '../../nucleo/modelo';
import { DEPARTAMENTOS, ubicacionTexto } from '../../nucleo/ubigeo';

const MIGA_ADMIN = { t: 'Administración', url: '/admin' };
const MIGA_UNI = { t: 'Unidades', url: '/admin/unidades' };
const CORTO: Partial<Record<Unidad['tipo'], string>> = { sede: 'Sede', oficina: 'Oficinas', ut: 'UT', cgc: 'Comités', empresa: 'Empresas' };
/** Prefijo que se antepone al nombre según el tipo. */
const PREFIJO_NOMBRE: Partial<Record<Unidad['tipo'], string>> = { oficina: 'Sede central · ', ut: 'UT ', cgc: 'CGC ' };
/** Ejemplos genéricos para los campos (nunca una unidad real). */
const EJEMPLO: Partial<Record<Unidad['tipo'], string>> = { sede: 'Sede central', oficina: 'XYZ', ut: 'XYZ', cgc: 'XYZ 1', empresa: 'Empresa XYZ · RUC 20•••••0000' };

type Filtro = 'todas' | Unidad['tipo'] | 'inactivas';

/** Nombre en mayúscula con el prefijo de su tipo (UT, CGC, Sede central ·), sin repetirlo si ya lo escribieron. */
function conPrefijo(texto: string, prefijo: string): string {
  let t = texto.trim().replace(/\s+/g, ' ').toUpperCase();
  if (!t) return '';
  const p = prefijo.trim().replace(/\s*·$/, '').toUpperCase();
  if (p && (t === p || t.startsWith(p + ' ') || t.startsWith(p + '·'))) t = t.slice(p.length).replace(/^[\s·]+/, '');
  return t ? prefijo + t : '';
}

/** Texto junto al botón apagado: qué falta o qué corregir. Vacío si se puede continuar. */
function queFalta(falta: (string | false)[], hayErrores: boolean): string {
  const l = falta.filter((x): x is string => !!x);
  if (l.length) return `Para continuar, completa ${l.join(', ').replace(/, ([^,]*)$/, ' y $1')}.`;
  return hayErrores ? 'Para continuar, corrige lo marcado en rojo.' : '';
}

// =====================================================================
// Unidades: la estructura del PAE (paso 1 de la puesta en marcha)
// =====================================================================
@Component({
  selector: 'app-unidades',
  imports: [Encabezado, Cifra, Tabla, Icono, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado titulo="Unidades" sub="Paso 1 de la puesta en marcha. Aquí se crea la estructura del PAE. Toda lista de unidades del sistema sale de aquí: la unidad de cada persona, los ámbitos de los accesos y los grupos.">
      <a routerLink="/admin/unidades/tipos" class="btn"><app-icono n="capas" [tam]="16" /> Tipos de unidad</a>
      <a routerLink="/admin/unidades/nueva" class="btn-primario"><app-icono n="mas" [tam]="16" /> Nueva unidad</a>
    </app-encabezado>

    <div class="escalonar mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
      <app-cifra etiqueta="Unidades activas" [valor]="cifras().activas" icono="edificio" url="/admin/unidades" [q]="{ ver: 'todas' }" [nota]="cifras().inactivas + ' inactivas'" />
      <app-cifra etiqueta="Unidades territoriales" [valor]="cifras().ut" icono="ubicacion" tono="info" url="/admin/unidades" [q]="{ ver: 'ut' }" [nota]="cifras().cgc + ' comités de compra'" />
      <app-cifra etiqueta="Con responsable de accesos" [valor]="cifras().con" icono="usuario-check" tono="ok" url="/admin/organizadores" nota="Administran a su propia gente" />
      <app-cifra etiqueta="Sin responsable de accesos" [valor]="cifras().sin" icono="alerta" tono="aviso" url="/admin/organizadores" nota="Unidades con personas" />
    </div>

    <div class="mt-5">
      <app-tabla [filas]="filas()" [columnas]="columnas" [idFila]="idFila" [acciones]="acciones" buscador="Buscar por nombre, código o ubicación" ordenInicial="unidad" vacio="No hay unidades con este filtro." (accion)="alAccion($event)" (abrir)="editar($event)">
        <div filtros class="flex flex-wrap gap-1.5">
          @for (f of filtros(); track f.id) {
            <button type="button" class="chip-filtro" [class.activo]="filtro() === f.id" (click)="filtro.set(f.id)">{{ f.t }} <span class="num text-tenue">{{ cuenta(f.id) }}</span></button>
          }
        </div>
      </app-tabla>
    </div>
  `,
})
export class UnidadesPagina implements OnInit {
  private readonly seg = inject(SegApi);
  private readonly idp = inject(Idp);
  private readonly acc = inject(Acciones);
  private readonly refs = inject(Refs);
  private readonly router = inject(Router);
  private readonly ui = inject(Interfaz);
  readonly ver = input<string>();
  protected readonly filtro = linkedSignal<Filtro>(() => (this.ver() as Filtro) || 'todas');
  /** Un filtro por tipo; los tipos agregados aparecen cuando alguna unidad los usa. */
  protected readonly filtros = computed<{ id: Filtro; t: string }[]>(() => [
    { id: 'todas', t: 'Todas' },
    ...this.seg
      .tiposUnidad()
      .filter((t) => !t.propio || this.seg.unidades().some((u) => u.tipo === t.id))
      .map((t) => ({ id: t.id as Filtro, t: CORTO[t.id] ?? t.nombre })),
    { id: 'inactivas', t: 'Inactivas' },
  ]);

  private readonly usos = computed(() => new Map(this.seg.unidades().map((u) => [u.nombre, this.seg.usoDe(u.nombre)])));
  protected readonly cifras = computed(() => {
    const act = this.seg.unidadesActivas();
    const conGente = act.filter((u) => !this.seg.esExterna(u) && (this.usos().get(u.nombre)?.personas ?? 0) > 0);
    const con = conGente.filter((u) => (this.usos().get(u.nombre)?.organizadores.length ?? 0) > 0).length;
    return { activas: act.length, inactivas: this.seg.unidades().length - act.length, ut: act.filter((u) => u.tipo === 'ut').length, cgc: act.filter((u) => u.tipo === 'cgc').length, con, sin: conGente.length - con };
  });
  protected readonly filas = computed(() => this.seg.unidades().filter((u) => this.coincide(u, this.filtro())));

  protected readonly idFila = (u: Unidad) => u.id;
  protected readonly columnas: Columna<Unidad>[] = [
    { id: 'unidad', titulo: 'Unidad', valor: (u) => u.nombre.toUpperCase(), sub: (u) => `${u.codigo} · ${nombreTipoUnidad(u.tipo)}`, movil: true, orden: (u) => this.orden(u) },
    { id: 'abrev', titulo: 'Abreviatura', valor: (u) => u.abreviatura ?? '—' },
    { id: 'padre', titulo: 'Depende de', valor: (u) => u.padre?.toUpperCase() ?? 'Ninguna' },
    { id: 'region', titulo: 'Ubicación', valor: (u) => u.region ?? '—', sub: (u) => [u.provincia, u.distrito].filter(Boolean).join(' · ') },
    { id: 'personas', titulo: 'Personas', valor: (u) => String(this.usos().get(u.nombre)?.personas ?? 0), orden: (u) => this.usos().get(u.nombre)?.personas ?? 0, movil: true },
    { id: 'org', titulo: 'Responsable de accesos', valor: (u) => this.organizador(u), tono: (u) => (this.seg.esExterna(u) || this.usos().get(u.nombre)?.organizadores.length || !this.usos().get(u.nombre)?.personas ? null : 'aviso') },
    { id: 'estado', titulo: 'Estado', valor: (u) => (u.estado === 'activa' ? 'Activa' : 'Inactiva'), tono: (u) => (u.estado === 'activa' ? 'ok' : 'neutra'), movil: true },
  ];
  protected readonly acciones = (u: Unidad): ItemMenu[] => [
    { id: 'editar', etiqueta: 'Editar', icono: 'ajustes' },
    { id: 'organizador', etiqueta: 'Nombrar responsable de accesos', icono: 'usuario-mas', deshabilitado: u.estado !== 'activa' || this.seg.esExterna(u), ayuda: this.seg.esExterna(u) ? 'Sus usuarios son de fuera del PAE: los registra el equipo de accesos' : u.estado !== 'activa' ? 'La unidad está inactiva' : undefined },
    { id: 'personas', etiqueta: 'Ver sus personas', icono: 'usuarios' },
    { id: 'alternar-unidad', etiqueta: u.estado === 'activa' ? 'Desactivar' : 'Volver a activar', icono: u.estado === 'activa' ? 'pausa' : 'play', tono: u.estado === 'activa' ? 'peligro' : 'normal' },
  ];

  ngOnInit(): void {
    this.ui.fijar('Unidades', [MIGA_ADMIN, { t: 'Unidades' }]);
  }
  protected cuenta(f: Filtro): number {
    return this.seg.unidades().filter((u) => this.coincide(u, f)).length;
  }
  private coincide(u: Unidad, f: Filtro): boolean {
    if (f === 'inactivas') return u.estado === 'inactiva';
    return f === 'todas' || u.tipo === f;
  }
  /** Orden natural: la sede, las unidades que dependen de ella, cada UT seguida de las suyas. */
  private orden(u: Unidad): string {
    const p = u.padre ? this.seg.unidad(u.padre) : undefined;
    const n = u.nombre.toUpperCase();
    if (u.tipo === 'sede') return `0 ${n}`;
    if (u.tipo === 'oficina') return `1 ${n}`;
    if (u.tipo === 'ut') return `2 ${n}`;
    if (p) return `2 ${p.nombre.toUpperCase()} ${u.tipo === 'cgc' ? 1 : 2} ${n}`;
    return `3 ${nombreTipoUnidad(u.tipo).toUpperCase()} ${n}`;
  }
  private organizador(u: Unidad): string {
    if (this.seg.esExterna(u)) return u.padre ? `Lo administra ${u.padre.toUpperCase()}` : 'Lo administra el equipo de accesos';
    const l = this.usos().get(u.nombre)?.organizadores ?? [];
    return l.length ? l.map((s) => this.idp.identidad(s)?.nombre ?? s).join(', ') : 'Sin responsable de accesos';
  }
  protected editar(u: Unidad): void {
    void this.router.navigate(['/admin/unidades', this.refs.de('unidad', u.id)]);
  }
  protected alAccion(e: { id: string; fila: Unidad }): void {
    if (e.id === 'editar') return this.editar(e.fila);
    if (e.id === 'organizador') return void this.router.navigate(['/admin/organizadores'], { queryParams: { unidad: e.fila.nombre } });
    if (e.id === 'personas') return void this.router.navigate(['/admin/identidades'], { queryParams: { unidad: e.fila.nombre } });
    void this.router.navigateByUrl(this.acc.url(e.id, e.fila.id));
  }
}

// =====================================================================
// Crear o editar un tipo de unidad (ventana)
// =====================================================================
const ICONOS_TIPO = ['edificio', 'inicio', 'ubicacion', 'usuarios', 'capas', 'servidor', 'red', 'documento'];
const SIN_SIGLA = ['de', 'del', 'la', 'las', 'los', 'y', 'e', 'el', 'para'];

@Component({
  selector: 'app-tipo-unidad-ventana',
  imports: [FormsModule, Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'cancelar.emit()' },
  template: `
    <div class="modal-fondo" (click)="cancelar.emit()"></div>
    <div class="modal-caja" role="dialog" aria-modal="true" aria-labelledby="tu-titulo">
      <form class="modal-panel" (ngSubmit)="guardar()" novalidate>
        <div class="flex items-start gap-3">
          <span class="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-marca-50 text-marca-700"><app-icono [n]="icono()" [tam]="20" /></span>
          <div class="min-w-0 flex-1">
            <h2 id="tu-titulo" class="text-[16px] font-semibold">{{ previo() ? 'Editar tipo de unidad' : 'Nuevo tipo de unidad' }}</h2>
            <p class="text-[12.5px] text-tenue">Después podrás crear unidades de este tipo.</p>
          </div>
          <button type="button" class="btn-fantasma -mt-1 -mr-1 !p-1.5" aria-label="Cerrar" (click)="cancelar.emit()"><app-icono n="x" [tam]="18" /></button>
        </div>

        <div class="mt-4 space-y-4">
          <div>
            <label class="etiqueta requerido" for="tu-nombre">Nombre del tipo</label>
            <input id="tu-nombre" name="nombre" class="campo" [ngModel]="nombre()" (ngModelChange)="nombre.set($event)" placeholder="Ej.: Almacén regional" maxlength="40" [attr.aria-invalid]="!!nombre().trim() && !!errores().nombre" />
            @if (nombre().trim() && errores().nombre) {
              <p class="mt-1 text-[12px] text-red-700">{{ errores().nombre }}</p>
            }
          </div>
          <div>
            <label class="etiqueta" for="tu-desc">¿Para qué sirve? <span class="font-normal text-tenue">(opcional)</span></label>
            <input id="tu-desc" name="descripcion" class="campo" [ngModel]="descripcion()" (ngModelChange)="descripcion.set($event)" placeholder="Ej.: Guarda los alimentos antes de repartirlos." maxlength="90" />
          </div>

          <fieldset>
            <legend class="etiqueta requerido">¿Depende de otra unidad?</legend>
            <div class="grid gap-2 sm:grid-cols-2">
              <button type="button" role="radio" [attr.aria-checked]="!depende()" class="opcion-tipo" [class.activa]="!depende()" (click)="depende.set(false)">
                <b>No, es independiente</b><span>Como una unidad territorial o una empresa proveedora.</span>
              </button>
              <button type="button" role="radio" [attr.aria-checked]="depende()" class="opcion-tipo" [class.activa]="depende()" (click)="depende.set(true)">
                <b>Sí, depende de otra</b><span>Como un comité de compra, que depende de una UT.</span>
              </button>
            </div>
            @if (depende()) {
              <p class="mt-3 text-[12.5px] font-medium text-tinta-2">¿De qué tipo de unidad depende?</p>
              <div class="mt-1.5 flex flex-wrap gap-1.5">
                @for (t of opcionesPadre(); track t.id) {
                  <button type="button" class="chip-filtro" [class.activo]="padres().includes(t.id)" [attr.aria-pressed]="padres().includes(t.id)" (click)="alternarPadre(t.id)">{{ t.nombre }}</button>
                }
              </div>
              @if (errores().padre) {
                <p class="mt-1 text-[12px] text-red-700">{{ errores().padre }}</p>
              }
            }
          </fieldset>

          <fieldset>
            <legend class="etiqueta">¿Quiénes trabajan ahí?</legend>
            <div class="grid gap-2 sm:grid-cols-2">
              <button type="button" role="radio" [attr.aria-checked]="!externos()" class="opcion-tipo" [class.activa]="!externos()" (click)="externos.set(false)">
                <b>Personal del PAE</b><span>Puede tener su propio responsable de accesos.</span>
              </button>
              <button type="button" role="radio" [attr.aria-checked]="externos()" class="opcion-tipo" [class.activa]="externos()" (click)="externos.set(true)">
                <b>Personas de fuera del PAE</b><span>Como proveedores. Los registra el equipo de accesos.</span>
              </button>
            </div>
          </fieldset>

          <div class="grid gap-4 sm:grid-cols-[1fr_112px]">
            <div>
              <span class="etiqueta">Ícono</span>
              <div class="flex flex-wrap gap-1" role="radiogroup" aria-label="Ícono">
                @for (i of ICONOS; track i) {
                  <button type="button" role="radio" [attr.aria-checked]="icono() === i" [attr.aria-label]="'Ícono ' + i" class="inline-flex size-8 items-center justify-center rounded-lg border transition-colors" [class.border-marca-400]="icono() === i" [class.bg-marca-50]="icono() === i" [class.text-marca-700]="icono() === i" [class.border-linea]="icono() !== i" [class.text-tinta-2]="icono() !== i" (click)="icono.set(i)"><app-icono [n]="i" [tam]="17" /></button>
                }
              </div>
            </div>
            <div>
              <label class="etiqueta requerido" for="tu-codigo">Inicio del código</label>
              <input id="tu-codigo" name="codigo" class="campo mono uppercase" [ngModel]="codigoTocado() ? codigo() : sugerido()" (ngModelChange)="escribirCodigo($event)" [placeholder]="sugerido()" maxlength="5" [attr.aria-invalid]="!!codigoFinal() && !!errores().codigo" />
            </div>
          </div>
          @if (codigoFinal() && errores().codigo) {
            <p class="-mt-2 text-[12px] text-red-700">{{ errores().codigo }}</p>
          } @else {
            <p class="-mt-2 text-[12px] text-tenue">Sus unidades tendrán códigos <b class="mono text-tinta">{{ codigoFinal() || 'AR' }}-01</b>, <b class="mono text-tinta">{{ codigoFinal() || 'AR' }}-02</b>… Lo sugerimos según el nombre.</p>
          }
        </div>

        @if (pendiente()) {
          <p class="mt-4 text-right text-[12px] text-tenue">{{ pendiente() }}</p>
        }
        <div class="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" class="btn" (click)="cancelar.emit()">Cancelar</button>
          <button type="submit" class="btn-primario" [disabled]="!!pendiente()"><app-icono n="check" [tam]="16" /> {{ previo() ? 'Guardar cambios' : 'Crear tipo' }}</button>
        </div>
        <p class="mt-3 text-center text-[11.5px] text-tenue">Queda en la bitácora. Los tipos del sistema no se cambian.</p>
      </form>
    </div>
  `,
})
export class TipoUnidadVentana implements AfterViewInit {
  private readonly seg = inject(SegApi);
  private readonly vig = inject(Vigilante);
  private readonly ui = inject(Interfaz);
  private readonly el = inject(ElementRef<HTMLElement>);
  /** Tipo a editar; si falta, se crea uno nuevo. */
  readonly tipo = input<TipoUnidad>();
  readonly guardado = output<TipoUnidadDef>();
  readonly cancelar = output<void>();
  protected readonly ICONOS = ICONOS_TIPO;
  protected readonly previo = computed(() => (this.tipo() ? this.seg.tipoUnidad(this.tipo()!) : undefined));
  protected readonly nombre = linkedSignal(() => this.previo()?.nombre ?? '');
  protected readonly descripcion = linkedSignal(() => this.previo()?.descripcion ?? '');
  protected readonly depende = linkedSignal(() => !!this.previo()?.padre.length);
  protected readonly padres = linkedSignal<TipoUnidad[]>(() => [...(this.previo()?.padre ?? [])]);
  protected readonly externos = linkedSignal(() => this.previo()?.externos ?? false);
  protected readonly icono = linkedSignal(() => this.previo()?.icono ?? 'edificio');
  protected readonly codigo = linkedSignal(() => this.previo()?.codigo ?? '');
  protected readonly codigoTocado = linkedSignal(() => !!this.previo());
  protected readonly intento = signal(false);
  protected readonly opcionesPadre = computed(() => this.seg.tiposUnidad().filter((t) => t.id !== this.tipo()));
  private readonly codigosUsados = computed(() => new Set(this.seg.tiposUnidad().filter((t) => t.id !== this.tipo()).map((t) => t.codigo)));
  /** Sigla libre a partir del nombre: Almacén regional da AR. */
  protected readonly sugerido = computed(() => {
    const palabras = this.nombre().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/[^A-Za-z0-9]+/).filter((w) => w && !SIN_SIGLA.includes(w.toLowerCase()));
    const base = (palabras.length > 1 ? palabras.map((w) => w[0]).join('').slice(0, 3) : (palabras[0] ?? '').slice(0, 3)).toUpperCase();
    if (!base) return '';
    let c = base;
    for (let n = 2; this.codigosUsados().has(c); n++) c = `${base.slice(0, 4)}${n}`;
    return c;
  });
  protected readonly codigoFinal = computed(() => (this.codigoTocado() ? this.codigo() : this.sugerido()).trim().toUpperCase());
  protected readonly errores = computed(() => {
    const e: { nombre?: string; padre?: string; codigo?: string } = {};
    const n = this.nombre().trim().toLowerCase();
    if (n.length < 3) e.nombre = 'Escribe el nombre del tipo.';
    else if (this.seg.tiposUnidad().some((t) => t.id !== this.tipo() && t.nombre.toLowerCase() === n)) e.nombre = 'Ya existe un tipo con ese nombre.';
    if (this.depende() && !this.padres().length) e.padre = 'Elige de qué tipo de unidad depende.';
    const c = this.codigoFinal();
    if (!/^[A-Z0-9]{2,5}$/.test(c)) e.codigo = 'Usa de 2 a 5 letras o números.';
    else if (this.codigosUsados().has(c)) e.codigo = 'Ese inicio de código ya lo usa otro tipo.';
    return e;
  });
  protected readonly pendiente = computed(() => queFalta([this.nombre().trim().length < 3 && 'el nombre', !this.codigoFinal() && 'el inicio del código'], Object.keys(this.errores()).length > 0));

  ngAfterViewInit(): void {
    setTimeout(() => (this.el.nativeElement.querySelector('#tu-nombre') as HTMLInputElement | null)?.focus(), 60);
  }
  protected alternarPadre(id: TipoUnidad): void {
    this.padres.update((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  }
  protected escribirCodigo(v: string): void {
    this.codigo.set(v);
    this.codigoTocado.set(!!v.trim());
  }
  protected guardar(): void {
    this.intento.set(true);
    if (Object.keys(this.errores()).length) return;
    let t: TipoUnidadDef;
    try {
      t = this.seg.guardarTipoUnidad({ id: this.previo()?.id, nombre: this.nombre(), descripcion: this.descripcion(), padre: this.depende() ? this.padres() : [], icono: this.icono(), codigo: this.codigoFinal(), externos: this.externos() }, this.vig.actor()!);
    } catch (e) {
      return this.ui.avisar(e instanceof Error ? e.message : 'No se pudo guardar.', 'peligro');
    }
    this.ui.avisar(this.previo() ? `Tipo ${t.nombre} actualizado.` : `Tipo ${t.nombre} creado.`, 'ok');
    this.guardado.emit(t);
  }
}

// =====================================================================
// Tipos de unidad: los del sistema y los agregados
// =====================================================================
@Component({
  selector: 'app-tipos-unidad',
  imports: [Encabezado, Icono, RouterLink, TipoUnidadVentana],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado titulo="Tipos de unidad" sub="Ordenan la estructura del PAE. Los del sistema no se cambian; los que agregues puedes editarlos, o eliminarlos si ninguna unidad los usa.">
      <button type="button" class="btn-primario" (click)="ventana.set({})"><app-icono n="mas" [tam]="16" /> Nuevo tipo</button>
    </app-encabezado>

    <div class="escalonar mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      @for (t of tipos(); track t.id) {
        <article class="tarjeta tarjeta-cuerpo flex flex-col">
          <div class="flex items-start gap-3">
            <span class="inline-flex size-10 shrink-0 items-center justify-center rounded-xl" [class.bg-marca-50]="t.propio" [class.text-marca-700]="t.propio" [class.bg-slate-100]="!t.propio" [class.text-tinta-2]="!t.propio"><app-icono [n]="t.icono" [tam]="19" /></span>
            <div class="min-w-0 flex-1">
              <h2 class="text-[14.5px] leading-snug font-semibold">{{ t.nombre }}</h2>
              <p class="mt-0.5 text-[12.5px] leading-snug text-tenue">{{ t.descripcion }}</p>
            </div>
            <span [class]="t.propio ? 'i-marca' : 'i-neutra'">{{ t.propio ? 'Agregado' : 'Del sistema' }}</span>
          </div>
          <dl class="datos-franja mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-[12.5px]">
            <dt class="text-tenue">Depende de</dt><dd>{{ dependencia(t) }}</dd>
            <dt class="text-tenue">Trabajan ahí</dt><dd>{{ t.externos ? 'Personas de fuera del PAE' : 'Personal del PAE' }}</dd>
            <dt class="text-tenue">Códigos</dt><dd class="mono">{{ ejemploCodigo(t) }}</dd>
            <dt class="text-tenue">Unidades</dt><dd class="num">{{ cuantas(t.id) }}</dd>
          </dl>
          <div class="mt-auto flex flex-wrap gap-2 pt-4">
            <a routerLink="/admin/unidades" [queryParams]="{ ver: t.id }" class="btn btn-sm">Ver sus unidades</a>
            @if (t.propio) {
              <button type="button" class="btn btn-sm" (click)="ventana.set({ id: t.id })"><app-icono n="ajustes" [tam]="14" /> Editar</button>
              @if (confirmando() === t.id) {
                <button type="button" class="btn btn-sm border-red-200 text-red-700 hover:bg-red-50" (click)="eliminar(t)">Sí, eliminar</button>
              } @else {
                <button type="button" class="btn btn-sm text-red-700" [disabled]="!!motivoNoEliminar(t)" [attr.title]="motivoNoEliminar(t) || null" (click)="confirmando.set(t.id)"><app-icono n="papelera" [tam]="14" /> Eliminar</button>
              }
            }
          </div>
        </article>
      }
      <button type="button" class="flex min-h-40 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-marca-300 p-5 text-center transition-colors hover:bg-marca-50" (click)="ventana.set({})">
        <span class="inline-flex size-10 items-center justify-center rounded-xl bg-marca-50 text-marca-700"><app-icono n="mas" [tam]="20" /></span>
        <b class="text-[14px] text-marca-800">Nuevo tipo de unidad</b>
        <span class="text-[12.5px] text-tenue">Por ejemplo, un almacén regional.</span>
      </button>
    </div>

    @if (ventana(); as v) {
      <app-tipo-unidad-ventana [tipo]="v.id" (guardado)="ventana.set(null)" (cancelar)="ventana.set(null)" />
    }
  `,
})
export class TiposUnidadPagina implements OnInit {
  private readonly seg = inject(SegApi);
  private readonly vig = inject(Vigilante);
  private readonly ui = inject(Interfaz);
  protected readonly tipos = this.seg.tiposUnidad;
  protected readonly ventana = signal<{ id?: TipoUnidad } | null>(null);
  protected readonly confirmando = signal<TipoUnidad | null>(null);

  ngOnInit(): void {
    this.ui.fijar('Tipos de unidad', [MIGA_ADMIN, MIGA_UNI, { t: 'Tipos de unidad' }]);
  }
  protected dependencia(t: TipoUnidadDef): string {
    return t.padre.length ? t.padre.map(nombreTipoUnidad).join(' o ') : 'De ninguna (independiente)';
  }
  protected ejemploCodigo(t: TipoUnidadDef): string {
    return ({ sede: 'SC', oficina: 'SC-LOG', cgc: 'CGC-01-1', empresa: 'PRV-4512' } as Partial<Record<TipoUnidad, string>>)[t.id] ?? `${t.codigo}-01`;
  }
  protected cuantas(t: TipoUnidad): number {
    return this.seg.unidades().filter((u) => u.tipo === t).length;
  }
  protected motivoNoEliminar(t: TipoUnidadDef): string {
    if (this.cuantas(t.id)) return 'Hay unidades de este tipo';
    if (this.seg.tiposUnidad().some((x) => x.padre.includes(t.id))) return 'Otro tipo depende de este';
    return '';
  }
  protected eliminar(t: TipoUnidadDef): void {
    this.confirmando.set(null);
    if (this.seg.eliminarTipoUnidad(t.id, this.vig.actor()!)) this.ui.avisar(`Tipo ${t.nombre} eliminado.`, 'ok');
  }
}

// =====================================================================
// Nueva unidad / editar unidad
// =====================================================================
@Component({
  selector: 'app-unidad-formulario',
  imports: [Encabezado, Icono, FormsModule, Selector, RouterLink, TipoUnidadVentana, Ubicacion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado [titulo]="previa() ? 'Editar ' + previa()!.nombre : 'Nueva unidad'" [sub]="previa() ? 'Creada el ' + fecha(previa()!.creada) + ' por ' + previa()!.creadaPor + '.' : 'Elige qué tipo de unidad es y, si corresponde, de cuál depende. Después podrás nombrar a su responsable de accesos.'" />

    <form class="mt-5 grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]" (ngSubmit)="continuar()" novalidate>
      <div class="columna space-y-4">
        <section class="tarjeta tarjeta-cuerpo">
          <div class="flex flex-wrap items-baseline justify-between gap-2">
            <h2 class="seccion-titulo">¿Qué tipo de unidad es?</h2>
            <a routerLink="/admin/unidades/tipos" class="text-[12.5px] font-medium text-marca-700 hover:underline">Ver y editar los tipos</a>
          </div>
          <div class="mt-3 grid gap-2 sm:grid-cols-2 2xl:grid-cols-3" role="radiogroup" aria-label="Tipo de unidad">
            @for (t of tipos(); track t.id) {
              <button type="button" role="radio" [attr.aria-checked]="tipo() === t.id" class="flex items-start gap-3 rounded-xl border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50" [class.border-marca-400]="tipo() === t.id" [class.bg-marca-50]="tipo() === t.id" [class.ring-2]="tipo() === t.id" [class.ring-marca-100]="tipo() === t.id" [class.border-linea]="tipo() !== t.id" [class.hover:bg-slate-50]="tipo() !== t.id" [disabled]="enUso()" (click)="cambiarTipo(t.id)">
                <span class="inline-flex size-9 shrink-0 items-center justify-center rounded-lg" [class.bg-marca-600]="tipo() === t.id" [class.text-white]="tipo() === t.id" [class.bg-slate-100]="tipo() !== t.id" [class.text-tinta-2]="tipo() !== t.id"><app-icono [n]="t.icono" [tam]="18" /></span>
                <span class="min-w-0"><b class="block text-[13.5px]">{{ t.nombre }}</b><span class="block text-[12px] leading-snug text-tenue">{{ t.descripcion }}</span><span class="mt-1 flex items-center gap-1 text-[11.5px] font-medium text-tinta-2"><app-icono [n]="t.padre.length ? 'arbol' : 'check'" [tam]="12" class="shrink-0 text-tenue" />{{ dependencia(t) }}</span></span>
              </button>
            }
            <button type="button" class="flex items-start gap-3 rounded-xl border border-dashed border-marca-300 p-3 text-left transition-colors hover:bg-marca-50 disabled:cursor-not-allowed disabled:opacity-50" [disabled]="enUso()" (click)="ventanaTipo.set(true)">
              <span class="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-marca-50 text-marca-700"><app-icono n="mas" [tam]="18" /></span>
              <span class="min-w-0"><b class="block text-[13.5px] text-marca-800">Otro tipo de unidad</b><span class="block text-[12px] leading-snug text-tenue">¿No está en la lista? Créalo aquí y queda elegido.</span></span>
            </button>
          </div>
          @if (enUso()) {
            <p class="mt-2 text-[12.5px] text-tenue">El tipo y el nombre no se cambian porque la unidad ya tiene personas, accesos o responsable de accesos.</p>
          }
        </section>

        <section class="tarjeta tarjeta-cuerpo">
          <h2 class="seccion-titulo">Datos de la unidad</h2>
          <div class="mt-3 grid gap-4 md:grid-cols-2">
            <div class="md:col-span-2">
              <label class="etiqueta requerido" for="u-nombre">Nombre</label>
              <div class="flex items-stretch">
                @if (prefijo()) {
                  <span class="inline-flex items-center rounded-l-lg border border-r-0 border-linea bg-slate-50 px-3 text-[13.5px] whitespace-nowrap text-tenue">{{ prefijo() }}</span>
                }
                <input id="u-nombre" name="nombre" class="campo uppercase" [class.rounded-l-none]="!!prefijo()" [ngModel]="nombre()" (ngModelChange)="nombre.set($event)" [disabled]="enUso()" [placeholder]="ejemplo()" maxlength="80" [attr.aria-invalid]="!!nombre().trim() && !!errores().nombre" />
              </div>
              @if (nombreRepetido(); as u) {
                <p class="error-campo">Ya existe {{ u.nombre }}. <a class="font-semibold underline underline-offset-2" [routerLink]="['/admin/unidades', refDe(u.id)]">Ver esa unidad</a></p>
              } @else if (nombre().trim() && errores().nombre) {
                <p class="error-campo">{{ errores().nombre }}</p>
              }
            </div>
            <div>
              <label class="etiqueta requerido" for="u-abrev">Abreviatura</label>
              <input id="u-abrev" name="abreviatura" class="campo mono uppercase" [ngModel]="abrevTocada() ? abreviatura() : abrevSugerida()" (ngModelChange)="escribirAbrev($event)" [placeholder]="abrevSugerida() || 'UT-XYZ'" maxlength="12" [attr.aria-invalid]="!!abrevFinal() && !!errores().abreviatura" />
              @if (abrevRepetida(); as r) {
                <p class="error-campo">Esa abreviatura ya la usa {{ r }}. <button type="button" class="font-semibold underline underline-offset-2" (click)="abrevTocada.set(false)">Usar {{ abrevSugerida() }}</button></p>
              } @else if (abrevFinal() && errores().abreviatura) {
                <p class="error-campo">{{ errores().abreviatura }}</p>
              } @else if (!abrevTocada()) {
                <p class="mt-1 text-[12px] text-tenue">Sale del nombre. Es el nombre corto para tablas y reportes.</p>
              } @else {
                <p class="mt-1 text-[12px] text-tenue">El nombre corto para tablas y reportes.</p>
              }
            </div>
            <div>
              <label class="etiqueta requerido" for="u-codigo">Código</label>
              <input id="u-codigo" name="codigo" class="campo mono uppercase" [ngModel]="codigoTocado() ? codigo() : sugerido()" (ngModelChange)="escribirCodigo($event)" [placeholder]="sugerido()" maxlength="16" [attr.aria-invalid]="!!repetido()" />
              @if (repetido(); as r) {
                <p class="error-campo">Ese código ya lo usa {{ r }}. <button type="button" class="font-semibold underline underline-offset-2" (click)="codigoTocado.set(false)">Usar {{ sugerido() }}</button></p>
              } @else if (intento() && errores().codigo) {
                <p class="error-campo">{{ errores().codigo }}</p>
              } @else if (!codigoTocado()) {
                <p class="mt-1 text-[12px] text-tenue">Sugerido y libre. Puedes cambiarlo si el PAE usa otro.</p>
              } @else {
                <p class="mt-1 text-[12px] text-tenue">El código interno del PAE. Sirve para importar y para los reportes.</p>
              }
            </div>
            @if (necesitaPadre()) {
              <div class="md:col-span-2">
                <label class="etiqueta requerido" for="u-padre">¿De qué unidad depende?</label>
                <app-selector idCampo="u-padre" placeholder="Elige la unidad" [opciones]="padres()" [(valor)]="padre" />
                @if (!padres().length) {
                  <p class="error-campo">Aún no hay ninguna unidad de tipo {{ padresTexto() }}. Créala primero.</p>
                } @else {
                  <p class="mt-1 text-[12px] text-tenue">La unidad que está por encima de esta ({{ padresTexto() }}).</p>
                }
              </div>
            } @else {
              <div class="md:col-span-2">
                <span class="etiqueta">¿De qué unidad depende?</span>
                <p class="flex min-h-[42px] items-center gap-2 rounded-lg bg-slate-50 px-3 text-[13px] text-tinta-2"><app-icono n="check" [tam]="15" class="shrink-0 text-emerald-600" />De ninguna. {{ nombreTipo(tipo()) }} es independiente.</p>
              </div>
            }
            <div class="md:col-span-2">
              <app-ubicacion idBase="u" [(departamento)]="region" [(provincia)]="provincia" [(distrito)]="distrito" />
            </div>
          </div>
        </section>

      </div>

      <aside class="tarjeta tarjeta-cuerpo" aria-label="Así quedará la unidad">
<div class="space-y-4 xl:sticky xl:top-20">
        <p class="ey">Así quedará</p>
        <div class="rounded-xl bg-slate-50 p-3 text-[13px]">
          @for (n of camino(); track n; let ultimo = $last; let i = $index) {
            <div class="flex items-center gap-2" [style.padding-left.px]="i * 16">
              @if (i > 0) {
                <span class="text-tenue">└</span>
              }
              <app-icono [n]="ultimo ? icono(tipo()) : 'edificio'" [tam]="15" [class.text-marca-700]="ultimo" [class.text-tenue]="!ultimo" />
              <span [class.font-semibold]="ultimo" [class.text-marca-800]="ultimo">{{ n }}</span>
            </div>
          }
        </div>
        <dl class="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-[13px]">
          <dt class="text-tenue">Tipo</dt><dd>{{ nombreTipo(tipo()) }}</dd>
          <dt class="text-tenue">Abreviatura</dt><dd class="mono">{{ abrevFinal() || '—' }}</dd>
          <dt class="text-tenue">Código</dt><dd class="mono">{{ codigoFinal() || '—' }}</dd>
          <dt class="text-tenue">Ubicación</dt><dd>{{ ubicacion() || '—' }}</dd>
          @if (uso(); as x) {
            <dt class="text-tenue">Personas</dt><dd class="num">{{ x.personas }}</dd>
            <dt class="text-tenue">Accesos</dt><dd class="num">{{ x.accesos }} con este ámbito</dd>
          }
        </dl>
        <div class="border-t border-linea pt-3">
          <p class="text-[12.5px] font-semibold">Después de crearla</p>
          <ul class="mt-1.5 space-y-1.5 text-[12.5px] text-tinta-2">
            @if (externa()) {
              <li class="flex gap-2"><app-icono n="check" [tam]="14" class="mt-0.5 shrink-0 text-emerald-600" />Sus usuarios son de fuera del PAE: los registra {{ necesitaPadre() && padre() ? 'el responsable de accesos de ' + padre() : 'el equipo de accesos' }}.</li>
            } @else {
              <li class="flex gap-2"><app-icono n="check" [tam]="14" class="mt-0.5 shrink-0 text-emerald-600" />Nombra a su responsable de accesos para que registre a su propia gente.</li>
            }
            <li class="flex gap-2"><app-icono n="check" [tam]="14" class="mt-0.5 shrink-0 text-emerald-600" />Úsala como ámbito o como grupo al dar accesos.</li>
            <li class="flex gap-2"><app-icono n="check" [tam]="14" class="mt-0.5 shrink-0 text-emerald-600" />Todo cambio queda en la bitácora.</li>
          </ul>
        </div>
      </div>
</aside>

      <div class="space-y-3 xl:col-span-2">
        <div class="flex flex-wrap items-center justify-end gap-2">
          @if (pendiente()) {
            <p class="mr-auto text-[12px] text-tenue">{{ pendiente() }}</p>
          }
          <a routerLink="/admin/unidades" class="btn">Cancelar</a>
          <button type="submit" class="btn-primario" [disabled]="!!pendiente()">Revisar y guardar <app-icono n="chevron-der" [tam]="16" /></button>
        </div>
      </div>
    </form>

    @if (ventanaTipo()) {
      <app-tipo-unidad-ventana (guardado)="alCrearTipo($event)" (cancelar)="ventanaTipo.set(false)" />
    }
  `,
})
export class UnidadFormulario implements OnInit {
  private readonly seg = inject(SegApi);
  private readonly acc = inject(Acciones);
  private readonly refs = inject(Refs);
  private readonly borradores = inject(Borradores);
  private readonly router = inject(Router);
  private readonly ui = inject(Interfaz);
  readonly ref = input<string>();
  protected readonly tipos = this.seg.tiposUnidad;
  protected readonly fecha = fecha;
  protected readonly nombreTipo = nombreTipoUnidad;
  protected readonly ventanaTipo = signal(false);

  protected readonly previa = computed(() => {
    const id = this.refs.resolver('unidad', this.ref());
    return id ? this.seg.unidadPorId(id) : undefined;
  });
  protected readonly uso = computed(() => (this.previa() ? this.seg.usoDe(this.previa()!.nombre) : null));
  protected readonly enUso = computed(() => {
    const u = this.uso();
    return !!u && (u.personas > 0 || u.accesos > 0 || u.organizadores.length > 0 || u.hijas > 0);
  });
  protected readonly tipo = signal<Unidad['tipo']>('ut');
  protected readonly padre = signal('');
  protected readonly region = signal('');
  protected readonly provincia = signal('');
  protected readonly distrito = signal('');
  protected readonly ubicacion = computed(() => ubicacionTexto({ region: this.region(), provincia: this.provincia(), distrito: this.distrito() }));
  protected readonly nombre = signal('');
  protected readonly codigo = signal('');
  /** La persona escribió su propio código; si no, se muestra el sugerido. */
  protected readonly codigoTocado = signal(false);
  protected readonly abreviatura = signal('');
  protected readonly abrevTocada = signal(false);
  protected readonly intento = signal(false);

  protected readonly necesitaPadre = computed(() => (this.seg.tipoUnidad(this.tipo())?.padre.length ?? 0) > 0);
  protected readonly externa = computed(() => this.seg.esExterna(this.tipo()));
  protected readonly padresTexto = computed(() => (this.seg.tipoUnidad(this.tipo())?.padre ?? []).map(nombreTipoUnidad).join(' o '));
  protected readonly prefijo = computed(() => PREFIJO_NOMBRE[this.tipo()] ?? '');
  protected readonly ejemplo = computed(() => EJEMPLO[this.tipo()] ?? 'Nombre de la unidad');
  protected readonly padres = computed<OpcionSelector[]>(() => {
    const permitidos = this.seg.tipoUnidad(this.tipo())?.padre ?? [];
    return this.seg
      .unidadesActivas()
      .filter((u) => permitidos.includes(u.tipo) && u.id !== this.previa()?.id)
      .map((u) => ({ valor: u.nombre, etiqueta: u.nombre, detalle: `${u.codigo} · ${nombreTipoUnidad(u.tipo)}` }));
  });
  /** Nombre completo, en mayúscula y con el prefijo de su tipo. */
  private readonly nombreFinal = computed(() => conPrefijo(this.nombre(), this.prefijo()));
  protected readonly camino = computed(() => {
    const l: string[] = [];
    let p = this.necesitaPadre() ? this.padre() : '';
    while (p && l.length < 4) {
      l.unshift(p);
      p = this.seg.unidad(p)?.padre ?? '';
    }
    return [...l, this.nombreFinal() || 'Nueva unidad'];
  });
  protected readonly errores = computed(() => {
    const e: { nombre?: string; padre?: string; codigo?: string; abreviatura?: string } = {};
    const n = this.nombreFinal();
    if (n.length < 3) e.nombre = 'Escribe el nombre de la unidad.';
    else if (this.seg.unidades().some((u) => u.id !== this.previa()?.id && u.nombre.toLowerCase() === n.toLowerCase())) e.nombre = 'Ya existe una unidad con ese nombre.';
    const a = this.abrevFinal();
    if (!a) e.abreviatura = 'Escribe la abreviatura.';
    else if (!/^[A-Z0-9-]{2,12}$/.test(a)) e.abreviatura = 'Usa de 2 a 12 letras, números o guiones.';
    else if (this.abrevRepetida()) e.abreviatura = 'Esa abreviatura ya la usa otra unidad.';
    if (this.necesitaPadre() && !this.padre()) e.padre = 'Elige de qué unidad depende.';
    const c = this.codigoFinal();
    if (!c) e.codigo = 'Escribe el código.';
    else if (this.repetido()) e.codigo = 'Ese código ya lo usa otra unidad.';
    return e;
  });
  /** Unidad que ya tiene el nombre escrito: se avisa al escribir, sin esperar a guardar. */
  protected readonly nombreRepetido = computed(() => {
    const n = this.nombreFinal().toLowerCase();
    return n && !this.enUso() ? this.seg.unidades().find((u) => u.id !== this.previa()?.id && u.nombre.toLowerCase() === n) : undefined;
  });
  protected readonly pendiente = computed(() => queFalta([!this.nombreFinal() && 'el nombre', !this.abrevFinal() && 'la abreviatura', !this.codigoFinal() && 'el código', this.necesitaPadre() && !this.padre() && 'de qué unidad depende'], Object.keys(this.errores()).length > 0));
  protected readonly sugerido = computed(() => this.seg.sugerirCodigo(this.tipo(), { nombre: this.nombreFinal(), padre: this.necesitaPadre() ? this.padre() : undefined, excluirId: this.previa()?.id }));
  protected readonly abrevSugerida = computed(() => this.seg.sugerirAbreviatura(this.tipo(), this.nombreFinal(), this.previa()?.id));
  protected readonly abrevFinal = computed(() => (this.abrevTocada() ? this.abreviatura() : this.abrevSugerida()).trim().toUpperCase());
  /** Nombre de la unidad que ya usa la abreviatura escrita. */
  protected readonly abrevRepetida = computed(() => {
    const a = this.abrevFinal();
    return a ? this.seg.unidades().find((u) => u.id !== this.previa()?.id && u.abreviatura === a)?.nombre ?? '' : '';
  });
  protected readonly codigoFinal = computed(() => (this.codigoTocado() ? this.codigo() : this.sugerido()).trim().toUpperCase());
  /** Nombre de la unidad que ya usa el código escrito. */
  protected readonly repetido = computed(() => {
    const c = this.codigoFinal();
    return c ? this.seg.unidades().find((u) => u.id !== this.previa()?.id && u.codigo === c)?.nombre ?? '' : '';
  });

  ngOnInit(): void {
    const u = this.previa();
    if (this.ref() && !u) return this.refs.rechazar(this.ref(), null);
    if (u) {
      this.tipo.set(u.tipo);
      this.padre.set(u.padre ?? '');
      this.region.set(u.region ?? '');
      this.provincia.set(u.provincia ?? '');
      this.distrito.set(u.distrito ?? '');
      const p = this.prefijo();
      this.nombre.set(p && u.nombre.startsWith(p) ? u.nombre.slice(p.length) : u.nombre);
      this.codigo.set(u.codigo);
      this.codigoTocado.set(true);
      this.abreviatura.set(u.abreviatura ?? '');
      this.abrevTocada.set(!!u.abreviatura);
    } else this.cambiarTipo(this.tipo());
    this.ui.fijar(u ? `Editar ${u.nombre}` : 'Nueva unidad', [MIGA_ADMIN, MIGA_UNI, { t: u ? u.nombre : 'Nueva' }]);
  }
  protected icono(t: Unidad['tipo']): string {
    return this.seg.tipoUnidad(t)?.icono ?? 'edificio';
  }
  protected dependencia(t: TipoUnidadDef): string {
    return t.padre.length ? `Depende de: ${t.padre.map(nombreTipoUnidad).join(' o ')}` : 'No depende de otra unidad';
  }
  protected refDe(id: string): string {
    return this.refs.de('unidad', id);
  }
  protected cambiarTipo(t: Unidad['tipo']): void {
    this.tipo.set(t);
    const permitidos = this.seg.tipoUnidad(t)?.padre ?? [];
    const actual = this.seg.unidad(this.padre());
    if (!actual || !permitidos.includes(actual.tipo)) this.padre.set('');
    // Si solo hay una unidad posible, queda elegida.
    if (!this.padre() && this.padres().length === 1) this.padre.set(this.padres()[0].valor);
  }
  protected escribirCodigo(v: string): void {
    this.codigo.set(v);
    this.codigoTocado.set(!!v.trim());
  }
  protected escribirAbrev(v: string): void {
    this.abreviatura.set(v);
    this.abrevTocada.set(!!v.trim());
  }
  protected alCrearTipo(t: TipoUnidadDef): void {
    this.ventanaTipo.set(false);
    this.cambiarTipo(t.id);
  }
  protected continuar(): void {
    this.intento.set(true);
    if (Object.keys(this.errores()).length) return;
    const b: BorradorUnidad = { id: this.previa()?.id, nombre: this.enUso() ? this.previa()!.nombre : this.nombreFinal(), abreviatura: this.abrevFinal(), tipo: this.enUso() ? this.previa()!.tipo : this.tipo(), padre: this.necesitaPadre() ? this.padre() : undefined, codigo: this.codigoFinal(), region: this.region() || undefined, provincia: this.provincia() || undefined, distrito: this.distrito() || undefined };
    const id = this.borradores.guardar('unidad', b);
    void this.router.navigateByUrl(this.acc.url('guardar-unidad', id));
  }
}

// =====================================================================
// Crear una unidad sin salir del formulario (ventana rápida)
// =====================================================================

@Component({
  selector: 'app-unidad-rapida',
  imports: [FormsModule, Icono, Selector, Ubicacion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'cancelar.emit()' },
  template: `
    <div class="modal-fondo" (click)="cancelar.emit()"></div>
    <div class="modal-caja" role="dialog" aria-modal="true" aria-labelledby="ur-titulo">
      <form class="modal-panel" (ngSubmit)="crear()" novalidate>
        <div class="flex items-start gap-3">
          <span class="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-marca-50 text-marca-700"><app-icono n="edificio" [tam]="20" /></span>
          <div class="min-w-0 flex-1">
            <h2 id="ur-titulo" class="text-[16px] font-semibold">Crear unidad</h2>
            <p class="text-[12.5px] text-tenue">Se agrega al catálogo y queda elegida. No pierdes lo que ya escribiste.</p>
          </div>
          <button type="button" class="btn-fantasma -mt-1 -mr-1 !p-1.5" aria-label="Cerrar" (click)="cancelar.emit()"><app-icono n="x" [tam]="18" /></button>
        </div>

        <div class="mt-4 space-y-3.5">
          <div>
            <span class="etiqueta">Tipo</span>
            <div class="flex flex-wrap gap-2">
              @for (t of tipos(); track t) {
                <button type="button" class="chip-filtro" [class.activo]="tipo() === t" (click)="cambiarTipo(t)">{{ nombreTipo(t) }}</button>
              }
            </div>
          </div>
          <div>
            <label class="etiqueta requerido" for="ur-nombre">Nombre</label>
            <input #campo id="ur-nombre" name="nombre" class="campo uppercase" [ngModel]="nombre()" (ngModelChange)="nombre.set($event)" [attr.aria-invalid]="!!existente()" />
            @if (existente(); as u) {
              <p class="mt-1 text-[12px] text-red-700">Ya existe {{ u.nombre }}. <button type="button" class="font-semibold underline underline-offset-2" (click)="usarExistente(u.nombre)">Usar esa unidad</button></p>
            } @else {
              <p class="mt-1 text-[12px] text-tenue">Quedará como <b class="text-tinta">{{ nombreFinal() || '…' }}</b></p>
            }
          </div>
          @if (necesitaPadre()) {
            <div>
              <label class="etiqueta requerido" for="ur-padre">¿De qué unidad depende?</label>
              <app-selector idCampo="ur-padre" placeholder="Elige" [opciones]="padres()" [valor]="padre()" (valorChange)="padre.set($event)" />
            </div>
          }
          <div class="grid gap-3 sm:grid-cols-2">
            <div>
              <label class="etiqueta requerido" for="ur-abrev">Abreviatura</label>
              <input id="ur-abrev" name="abreviatura" class="campo mono uppercase" [ngModel]="abrevTocada() ? abreviatura() : abrevSugerida()" (ngModelChange)="escribirAbrev($event)" [placeholder]="abrevSugerida()" maxlength="12" [attr.aria-invalid]="!!abrevFinal() && !!errores().abreviatura" />
              @if (abrevRepetida(); as r) {
                <p class="mt-1 text-[12px] text-red-700">Ya la usa {{ r }}. <button type="button" class="font-semibold underline underline-offset-2" (click)="abrevTocada.set(false)">Usar {{ abrevSugerida() }}</button></p>
              } @else if (abrevFinal() && errores().abreviatura) {
                <p class="mt-1 text-[12px] text-red-700">{{ errores().abreviatura }}</p>
              } @else if (!abrevTocada()) {
                <p class="mt-1 text-[12px] text-tenue">Sale del nombre.</p>
              }
            </div>
            <div>
              <label class="etiqueta requerido" for="ur-codigo">Código</label>
              <input id="ur-codigo" name="codigo" class="campo mono uppercase" [ngModel]="codigoTocado() ? codigo() : sugerido()" (ngModelChange)="escribirCodigo($event)" [placeholder]="sugerido()" maxlength="16" [attr.aria-invalid]="!!repetido()" />
              @if (repetido(); as r) {
                <p class="mt-1 text-[12px] text-red-700">Ya lo usa {{ r }}. <button type="button" class="font-semibold underline underline-offset-2" (click)="codigoTocado.set(false)">Usar {{ sugerido() }}</button></p>
              } @else if (intento() && errores().codigo) {
                <p class="mt-1 text-[12px] text-red-700">{{ errores().codigo }}</p>
              } @else if (!codigoTocado()) {
                <p class="mt-1 text-[12px] text-tenue">Sugerido y libre. Puedes cambiarlo.</p>
              }
            </div>
          </div>
          <app-ubicacion idBase="ur" [(departamento)]="region" [(provincia)]="provincia" [(distrito)]="distrito" />
        </div>

        @if (pendiente()) {
          <p class="mt-4 text-right text-[12px] text-tenue">{{ pendiente() }}</p>
        }
        <div class="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" class="btn" (click)="cancelar.emit()">Cancelar</button>
          <button type="submit" class="btn-primario" [disabled]="!!pendiente()"><app-icono n="check" [tam]="16" /> Crear y usar</button>
        </div>
        <p class="mt-3 text-center text-[11.5px] text-tenue">Queda en la bitácora. Para cambiarla después, entra a Configuración › Unidades.</p>
      </form>
    </div>
  `,
})
export class UnidadRapida implements OnInit, AfterViewInit {
  private readonly seg = inject(SegApi);
  private readonly vig = inject(Vigilante);
  private readonly ui = inject(Interfaz);
  private readonly el = inject(ElementRef<HTMLElement>);
  /** Lo que la persona escribió en el buscador. */
  readonly texto = input('');
  readonly creada = output<string>();
  readonly cancelar = output<void>();
  /** Todos menos la sede, que es una sola. */
  protected readonly tipos = computed(() => this.seg.tiposUnidad().filter((t) => t.id !== 'sede').map((t) => t.id));
  protected readonly nombreTipo = nombreTipoUnidad;
  protected readonly tipo = signal<Unidad['tipo']>('ut');
  protected readonly nombre = signal('');
  protected readonly padre = signal('');
  protected readonly codigo = signal('');
  protected readonly codigoTocado = signal(false);
  protected readonly abreviatura = signal('');
  protected readonly abrevTocada = signal(false);
  protected readonly region = signal('');
  protected readonly provincia = signal('');
  protected readonly distrito = signal('');
  protected readonly intento = signal(false);
  private readonly prefijo = computed(() => PREFIJO_NOMBRE[this.tipo()] ?? '');
  protected readonly necesitaPadre = computed(() => (this.seg.tipoUnidad(this.tipo())?.padre.length ?? 0) > 0);
  protected readonly nombreFinal = computed(() => conPrefijo(this.nombre(), this.prefijo()));
  protected readonly padres = computed<OpcionSelector[]>(() => {
    const permitidos = this.seg.tipoUnidad(this.tipo())?.padre ?? [];
    return this.seg
      .unidadesActivas()
      .filter((u) => permitidos.includes(u.tipo))
      .map((u) => ({ valor: u.nombre, etiqueta: u.nombre, detalle: nombreTipoUnidad(u.tipo) }));
  });
  protected readonly sugerido = computed(() => this.seg.sugerirCodigo(this.tipo(), { nombre: this.nombreFinal(), padre: this.necesitaPadre() ? this.padre() : undefined }));
  private readonly codigoFinal = computed(() => (this.codigoTocado() ? this.codigo() : this.sugerido()).trim().toUpperCase());
  protected readonly abrevSugerida = computed(() => this.seg.sugerirAbreviatura(this.tipo(), this.nombreFinal()));
  private readonly abrevFinal = computed(() => (this.abrevTocada() ? this.abreviatura() : this.abrevSugerida()).trim().toUpperCase());
  protected readonly abrevRepetida = computed(() => {
    const a = this.abrevFinal();
    return a ? this.seg.unidades().find((u) => u.abreviatura === a)?.nombre ?? '' : '';
  });
  protected readonly repetido = computed(() => {
    const c = this.codigoFinal();
    return c ? this.seg.unidades().find((u) => u.codigo === c)?.nombre ?? '' : '';
  });
  protected readonly errores = computed(() => {
    const e: { nombre?: string; padre?: string; codigo?: string; abreviatura?: string } = {};
    const n = this.nombreFinal();
    if (n.length < 3) e.nombre = 'Escribe el nombre de la unidad.';
    else if (this.seg.unidades().some((u) => u.nombre.toLowerCase() === n.toLowerCase())) e.nombre = 'Ya existe una unidad con ese nombre.';
    if (this.necesitaPadre() && !this.padre()) e.padre = 'Elige de qué unidad depende.';
    const c = this.codigoFinal();
    if (!c) e.codigo = 'Escribe el código.';
    else if (this.repetido()) e.codigo = 'Ese código ya lo usa otra unidad.';
    const a = this.abrevFinal();
    if (!a) e.abreviatura = 'Escribe la abreviatura.';
    else if (!/^[A-Z0-9-]{2,12}$/.test(a)) e.abreviatura = 'Usa de 2 a 12 letras, números o guiones.';
    else if (this.abrevRepetida()) e.abreviatura = 'Ya la usa otra unidad.';
    return e;
  });
  /** Si ya existe una unidad con ese nombre, se ofrece usarla en vez de crear otra. */
  protected readonly existente = computed(() => {
    const n = this.nombreFinal().toLowerCase();
    return n ? this.seg.unidades().find((u) => u.nombre.toLowerCase() === n) : undefined;
  });
  protected readonly pendiente = computed(() => queFalta([!this.nombreFinal() && 'el nombre', this.necesitaPadre() && !this.padre() && 'de qué unidad depende', !this.abrevFinal() && 'la abreviatura', !this.codigoFinal() && 'el código'], Object.keys(this.errores()).length > 0));

  ngOnInit(): void {
    const t = this.texto().trim();
    const l = t.toLowerCase();
    const tipo: Unidad['tipo'] = l.startsWith('cgc') || l.startsWith('comit') ? 'cgc' : l.startsWith('empresa') || l.includes('ruc') ? 'empresa' : l.startsWith('sede') || l.startsWith('oficina') ? 'oficina' : 'ut';
    this.cambiarTipo(tipo);
    const sinPrefijo = t.replace(/^(ut|cgc|sede central\s*·?|oficina)\s+/i, '');
    this.nombre.set(sinPrefijo || t);
    const reg = DEPARTAMENTOS.find((r) => r.toLowerCase() === sinPrefijo.toLowerCase());
    if (reg) this.region.set(reg);
  }
  ngAfterViewInit(): void {
    setTimeout(() => (this.el.nativeElement.querySelector('#ur-nombre') as HTMLInputElement | null)?.focus(), 60);
  }
  protected cambiarTipo(t: Unidad['tipo']): void {
    this.tipo.set(t);
    const permitidos = this.seg.tipoUnidad(t)?.padre ?? [];
    const actual = this.seg.unidad(this.padre());
    if (!actual || !permitidos.includes(actual.tipo)) this.padre.set('');
    if (!this.padre() && this.padres().length === 1) this.padre.set(this.padres()[0].valor);
  }
  protected escribirCodigo(v: string): void {
    this.codigo.set(v);
    this.codigoTocado.set(!!v.trim());
  }
  protected escribirAbrev(v: string): void {
    this.abreviatura.set(v);
    this.abrevTocada.set(!!v.trim());
  }
  protected usarExistente(nombre: string): void {
    this.ui.avisar(`Elegiste ${nombre}, que ya existía.`, 'ok');
    this.creada.emit(nombre);
  }
  protected crear(): void {
    this.intento.set(true);
    if (Object.keys(this.errores()).length) return;
    let u: Unidad;
    try {
      u = this.seg.guardarUnidad({ nombre: this.nombreFinal(), abreviatura: this.abrevFinal(), tipo: this.tipo(), padre: this.necesitaPadre() ? this.padre() : undefined, codigo: this.codigoFinal(), region: this.region() || undefined, provincia: this.provincia() || undefined, distrito: this.distrito() || undefined }, this.vig.actor()!);
    } catch (e) {
      return this.ui.avisar(e instanceof Error ? e.message : 'No se pudo crear la unidad.', 'peligro');
    }
    this.ui.avisar(`Unidad ${u.nombre} creada y elegida.`, 'ok');
    this.creada.emit(u.nombre);
  }
}
