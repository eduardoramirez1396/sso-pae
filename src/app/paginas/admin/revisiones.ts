import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Secciones } from '../../ui/secciones';
import { Icono } from '../../ui/icono';
import { Avatar, Cifra, Encabezado } from '../../ui/comunes';
import { Columna, Tabla } from '../../ui/tabla';
import { OpcionSelector, Selector } from '../../ui/selector';
import { Idp } from '../../nucleo/idp';
import { SegApi } from '../../nucleo/seg-api';
import { Vigilante } from '../../nucleo/vigilante';
import { Acciones, BorradorDecisiones, BorradorRevision } from '../../nucleo/acciones';
import { Borradores, Interfaz, Refs } from '../../nucleo/ui-estado';
import { Exportador } from '../../nucleo/exportar';
import { DIA, fecha, hace, Reloj } from '../../nucleo/reloj';
import { nombreTipoUnidad } from '../../nucleo/semilla';
import { DecisionRevision, ItemRevision, RevisionAccesos } from '../../nucleo/modelo';
import { Origenes } from '../../nucleo/origen';

const MIGA_ADMIN = { t: 'Administración', url: '/admin' };
const MIGA_REV = { t: 'Revisión periódica', url: '/admin/revisiones' };
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** Las marcas de quien revisa se conservan mientras navega (por ejemplo, si vuelve desde la confirmación). */
const MARCAS = new Map<string, Record<string, DecisionRevision>>();

type EstadoItem = DecisionRevision | 'pendiente' | 'ya_no_existe';

/** Texto del plazo de una revisión. */
function plazoTexto(r: RevisionAccesos, ahora: number): { t: string; tono: 'ok' | 'aviso' | 'peligro' | 'neutra' | 'info' } {
  if (r.estado === 'cerrada') return { t: `Cerrada el ${fecha(r.cerrada)}`, tono: 'neutra' };
  const d = Math.ceil((r.limite - ahora) / DIA);
  if (d < 0) return { t: `Plazo vencido el ${fecha(r.limite)}`, tono: 'peligro' };
  if (d <= 3) return { t: `Vence en ${d} ${d === 1 ? 'día' : 'días'}`, tono: 'aviso' };
  return { t: `Vence el ${fecha(r.limite)} (en ${d} días)`, tono: 'info' };
}

// =====================================================================
// Revisión de accesos: lista de revisiones y cómo funciona
// =====================================================================
@Component({
  selector: 'app-revisiones',
  imports: [Encabezado, Icono, RouterLink, Secciones],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado titulo="Por aprobar" sub="Todo lo que espera una decisión, en un solo lugar. Lo que nadie confirma en la revisión, se quita.">
      @if (puedeCrear()) {
        <a routerLink="/admin/revisiones/nueva" class="btn-primario"><app-icono n="mas" [tam]="16" /> Nueva revisión</a>
      }
    </app-encabezado>
    <app-secciones seccion="aprobar" activa="revision" />

    @for (m of mias(); track m.revision.id) {
      <a [routerLink]="['/admin/revisiones', ref(m.revision.id)]" class="tarjeta mt-5 flex flex-wrap items-center gap-4 border-marca-200 bg-marca-50/50 p-4 transition-colors hover:bg-marca-50">
        <span class="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-marca-600 text-white"><app-icono n="escudo-check" [tam]="22" /></span>
        <span class="min-w-0 flex-1">
          <b class="block text-[15px]">Tienes {{ m.items.length }} {{ m.items.length === 1 ? 'acceso' : 'accesos' }} por revisar</b>
          <small class="block text-tinta-2">{{ m.revision.nombre }} · {{ plazo(m.revision).t }}</small>
        </span>
        <span class="btn-primario btn-sm">Revisar ahora <app-icono n="chevron-der" [tam]="15" /></span>
      </a>
    }

    <section class="tarjeta tarjeta-cuerpo mt-5">
      <p class="seccion-titulo flex items-center gap-2"><app-icono n="info" [tam]="17" class="text-marca-700" /> ¿Cómo funciona?</p>
      <ol class="mt-3 grid gap-3 md:grid-cols-3">
        @for (p of pasos; track p.n) {
          <li class="flex gap-3 rounded-xl border border-linea p-3">
            <span class="paso-num shrink-0">{{ p.n }}</span>
            <span class="text-[13px]"><b class="block text-tinta">{{ p.t }}</b><span class="text-tenue">{{ p.d }}</span></span>
          </li>
        }
      </ol>
    </section>

    <div class="mt-5 grid gap-3 lg:grid-cols-2">
      @for (r of lista(); track r.id) {
        <article class="tarjeta tarjeta-cuerpo flex flex-col">
          <div class="flex items-start gap-3">
            <span class="inline-flex size-10 shrink-0 items-center justify-center rounded-xl" [class]="r.estado === 'abierta' ? 'bg-sky-50 text-sky-700' : 'bg-slate-100 text-slate-600'"><app-icono n="escudo-check" [tam]="20" /></span>
            <div class="min-w-0 flex-1">
              <b class="block truncate">{{ r.nombre }}</b>
              <small class="block truncate text-tenue">{{ r.id }} · abierta por {{ r.creadaPor }} el {{ fecha(r.creada) }}</small>
            </div>
            <span [class]="'i-' + plazo(r).tono">{{ r.estado === 'cerrada' ? 'Cerrada' : plazo(r).tono === 'peligro' ? 'Plazo vencido' : 'Abierta' }}</span>
          </div>
          @if (cuentas(r); as c) {
            <div class="mt-4">
              <div class="flex items-baseline justify-between text-[13px]">
                <span class="text-tinta-2"><b class="num text-tinta">{{ c.hechos }}</b> de <b class="num text-tinta">{{ c.total }}</b> revisados{{ c.soloMios ? ' (tuyos)' : '' }}</span>
                <span class="num text-tenue">{{ c.pct }} %</span>
              </div>
              <div class="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100"><div class="h-full rounded-full bg-marca-600 transition-[width] duration-500" [style.width.%]="c.pct"></div></div>
              <div class="mt-3 grid grid-cols-3 gap-2 text-[12.5px]">
                <div class="rounded-xl bg-emerald-50 px-3 py-2 text-emerald-800"><b class="num block text-[16px]">{{ c.mantener }}</b>se mantienen</div>
                <div class="rounded-xl bg-red-50 px-3 py-2 text-red-800"><b class="num block text-[16px]">{{ c.quitar }}</b>se quitan</div>
                <div class="rounded-xl bg-slate-50 px-3 py-2 text-tinta-2"><b class="num block text-[16px]">{{ c.pendientes }}</b>{{ r.estado === 'abierta' ? 'por revisar' : 'sin revisar' }}</div>
              </div>
            </div>
          }
          <dl class="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[12.5px]">
            <dt class="text-tenue">Unidades</dt><dd class="truncate">{{ r.unidades.join(', ') || 'Todas' }}</dd>
            <dt class="text-tenue">Aplicativos</dt><dd class="truncate">{{ appsTexto(r.apps) }}</dd>
            <dt class="text-tenue">Plazo</dt><dd>{{ plazo(r).t }}</dd>
            <dt class="text-tenue">Si nadie responde</dt><dd>{{ r.siNoResponde === 'quitar' ? 'Se quita el acceso' : 'Se mantiene (queda como no revisado)' }}</dd>
          </dl>
          <div class="mt-auto pt-4">
            <a [routerLink]="['/admin/revisiones', ref(r.id)]" class="btn btn-sm w-full justify-center">{{ r.estado === 'abierta' ? 'Abrir' : 'Ver resultado' }} <app-icono n="chevron-der" [tam]="15" /></a>
          </div>
        </article>
      } @empty {
        <div class="tarjeta tarjeta-cuerpo py-10 text-center lg:col-span-2">
          <span class="mx-auto inline-flex size-12 items-center justify-center rounded-2xl bg-marca-50 text-marca-700"><app-icono n="escudo-check" [tam]="22" /></span>
          <p class="mt-2 font-medium">{{ puedeCrear() ? 'Aún no hay revisiones' : 'No tienes revisiones asignadas' }}</p>
          <p class="mx-auto mt-1 max-w-md text-[13px] text-tenue">{{ puedeCrear() ? 'Lo recomendado es una cada 6 meses y una cada 3 meses para los perfiles privilegiados.' : 'Cuando el oficial de seguridad abra una revisión que te toque, la verás aquí y te llegará un aviso.' }}</p>
          @if (puedeCrear()) {
            <a routerLink="/admin/revisiones/nueva" class="btn-primario btn-sm mt-3"><app-icono n="mas" [tam]="15" /> Abrir la primera revisión</a>
          }
        </div>
      }
    </div>
  `,
})
export class RevisionesPagina implements OnInit {
  private readonly seg = inject(SegApi);
  private readonly idp = inject(Idp);
  private readonly vig = inject(Vigilante);
  private readonly refs = inject(Refs);
  private readonly ui = inject(Interfaz);
  private readonly reloj = inject(Reloj);
  protected readonly fecha = fecha;
  protected readonly pasos = [
    { n: 1, t: 'El oficial abre la revisión', d: 'Elige qué unidades y aplicativos entran y el plazo. El sistema reparte cada acceso a su responsable.' },
    { n: 2, t: 'Cada responsable decide', d: 'Mantener o quitar, con sugerencias (por ejemplo, quien no ingresa hace 90 días). Nadie revisa sus propios accesos.' },
    { n: 3, t: 'Se cierra y queda la evidencia', d: 'Lo que nadie revisó se mantiene o se quita, según se eligió. El resultado se descarga para auditoría.' },
  ];
  private readonly yo = computed(() => this.idp.personaActual()?.sub ?? '');
  protected readonly puedeCrear = computed(() => this.vig.contexto().permisos.has('revisiones'));
  protected readonly mias = computed(() => this.seg.porRevisarDe(this.yo()));
  protected readonly lista = computed(() => (this.puedeCrear() ? this.seg.revisiones() : this.seg.revisiones().filter((r) => r.items.some((it) => it.revisor === this.yo()))));

  ngOnInit(): void {
    this.ui.fijar('Por aprobar · Revisión periódica', [MIGA_ADMIN, { t: 'Por aprobar' }, { t: 'Revisión periódica' }]);
  }
  protected ref(id: string): string {
    return this.refs.de('revision', id);
  }
  protected plazo(r: RevisionAccesos) {
    return plazoTexto(r, this.reloj.ahora());
  }
  protected appsTexto(apps: string[]): string {
    return apps.length ? apps.map((a) => this.idp.cliente(a)?.nombre ?? 'Consola de seguridad').join(', ') : 'Todos';
  }
  protected cuentas(r: RevisionAccesos) {
    const soloMios = !this.puedeCrear();
    const items = soloMios ? r.items.filter((it) => it.revisor === this.yo()) : r.items;
    const est = items.map((it) => this.seg.estadoItem(it));
    const total = est.length;
    const pendientes = est.filter((e) => e === 'pendiente').length;
    const mantener = est.filter((e) => e === 'mantener').length;
    const quitar = est.filter((e) => e === 'quitar').length;
    const hechos = total - pendientes;
    return { total, hechos, pendientes, mantener, quitar, pct: total ? Math.round((hechos / total) * 100) : 100, soloMios };
  }
}

// =====================================================================
// Nueva revisión: qué entra, plazo y qué pasa si nadie responde
// =====================================================================
@Component({
  selector: 'app-revision-nueva',
  imports: [Encabezado, Icono, FormsModule, Selector, Avatar, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado titulo="Nueva revisión periódica" sub="Elige qué se revisa y hasta cuándo. A la derecha ves cuántos accesos entran y a quién le toca revisar cada grupo." />

    <form class="mt-5 grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]" (ngSubmit)="continuar()" novalidate>
      <div class="columna space-y-4">
        <section class="tarjeta tarjeta-cuerpo">
          <h2 class="seccion-titulo flex items-center gap-2"><span class="paso-num">1</span> ¿Qué se revisa?</h2>
          <div class="mt-3 space-y-4">
            <div>
              <label class="etiqueta requerido" for="rv-nombre">Nombre</label>
              <input id="rv-nombre" class="campo" [ngModel]="nombre()" (ngModelChange)="nombre.set($event)" name="nombre" maxlength="80" [attr.aria-invalid]="intento() && !nombre().trim()" />
            </div>
            <div>
              <span class="etiqueta">Unidades</span>
              <div class="flex flex-wrap gap-2">
                @for (r of rapidos; track r.id) {
                  <button type="button" class="chip-filtro" [class.activo]="rapidoActivo(r.id)" (click)="aplicarRapido(r.id)">{{ r.t }}</button>
                }
              </div>
              <div class="mt-2"><app-selector idCampo="rv-unidades" [multiple]="true" placeholder="O elige unidades una por una" [opciones]="unidadesOpc()" [valores]="unidades()" (valoresChange)="unidades.set($event)" /></div>
            </div>
            <div>
              <span class="etiqueta">Aplicativos</span>
              <app-selector idCampo="rv-apps" [multiple]="true" placeholder="Todos los aplicativos (o elige algunos)" [opciones]="appsOpc()" [valores]="apps()" (valoresChange)="apps.set($event)" />
              <p class="mt-1 text-[12px] text-tenue">Déjalo vacío para revisar todo. Incluye la consola de seguridad: sus perfiles privilegiados los revisa el oficial de seguridad.</p>
            </div>
          </div>
        </section>

        <section class="tarjeta tarjeta-cuerpo">
          <h2 class="seccion-titulo flex items-center gap-2"><span class="paso-num">2</span> Plazo y qué pasa si alguien no responde</h2>
          <div class="mt-3 grid gap-4 md:grid-cols-2">
            <div>
              <span class="etiqueta">Plazo para responder</span>
              <div class="flex flex-wrap gap-2">
                @for (d of [7, 15, 30]; track d) {
                  <button type="button" class="chip-filtro" [class.activo]="dias() === d" (click)="dias.set(d)">{{ d }} días</button>
                }
              </div>
              <p class="mt-1.5 text-[12px] text-tenue">Vence el {{ fecha(limite()) }}.</p>
            </div>
            <div>
              <span class="etiqueta">Al cerrar, lo que nadie revisó…</span>
              <label class="flex items-start gap-2 py-1 text-[13.5px]"><input type="radio" name="sinresp" class="mt-0.5 size-4 accent-marca-600" value="mantener" [ngModel]="siNoResponde()" (ngModelChange)="siNoResponde.set($event)" /><span><b>Se mantiene</b><span class="block text-[12px] text-tenue">Queda anotado como no revisado en el resultado. No corta el trabajo de nadie.</span></span></label>
              <label class="flex items-start gap-2 py-1 text-[13.5px]"><input type="radio" name="sinresp" class="mt-0.5 size-4 accent-marca-600" value="quitar" [ngModel]="siNoResponde()" (ngModelChange)="siNoResponde.set($event)" /><span><b>Se quita</b> <span class="i-aviso ml-1">Más estricto</span><span class="block text-[12px] text-tenue">Si nadie confirma que lo necesita, el acceso se quita al cerrar.</span></span></label>
            </div>
          </div>
        </section>

      </div>

      <aside class="tarjeta tarjeta-cuerpo" aria-label="Qué entra en la revisión" aria-live="polite">
<div class="space-y-4 xl:sticky xl:top-20">
        <p class="ey">Así quedará</p>
        <div class="rounded-2xl bg-marca-50 p-4">
          <p class="text-[34px] leading-none font-semibold text-marca-800 num">{{ plan().length }}</p>
          <p class="mt-1 text-[13.5px] text-marca-900">{{ plan().length === 1 ? 'acceso por revisar' : 'accesos por revisar' }}, a cargo de <b>{{ responsables().length }}</b> {{ responsables().length === 1 ? 'responsable' : 'responsables' }}</p>
        </div>
        <div class="grid grid-cols-2 gap-2 text-[12.5px]">
          <div class="rounded-xl border border-linea p-2.5"><b class="num block text-[16px]">{{ alertas().privilegiados }}</b><span class="text-tenue">privilegiados</span></div>
          <div class="rounded-xl border border-linea p-2.5"><b class="num block text-[16px]">{{ alertas().inactivos }}</b><span class="text-tenue">de personas sin ingresar hace 90 días o más</span></div>
        </div>
        @if (responsables().length) {
          <div>
            <p class="mb-1.5 text-[12.5px] font-medium text-tinta-2">Quién revisa qué</p>
            <ul class="divide-y divide-linea rounded-xl border border-linea">
              @for (x of responsables(); track x.sub) {
                <li class="flex items-center gap-2.5 px-3 py-2">
                  <app-avatar [nombre]="x.nombre" [tam]="28" />
                  <span class="min-w-0 flex-1"><b class="block truncate text-[13px]">{{ x.nombre }}</b><small class="block truncate text-tenue">{{ x.papel }}</small></span>
                  <span class="i-neutra num">{{ x.n }}</span>
                </li>
              }
            </ul>
          </div>
        } @else {
          <p class="rounded-xl border border-dashed border-linea px-3 py-6 text-center text-[13px] text-tenue">No hay accesos vigentes con estos filtros.</p>
        }
        <p class="flex gap-2 border-t border-linea pt-3 text-[12px] text-tenue"><app-icono n="escudo" [tam]="15" class="shrink-0" /> El acceso de cada responsable de accesos lo revisa un administrador, y los privilegiados, el oficial de seguridad. Nadie se revisa a sí mismo.</p>
      </div>
</aside>

      <div class="space-y-3 xl:col-span-2">
        @if (intento() && error()) {
          <p class="aviso-peligro animar-aparecer"><app-icono n="alerta" />{{ error() }}</p>
        }
        <div class="flex flex-wrap justify-end gap-2">
          <a routerLink="/admin/revisiones" class="btn">Cancelar</a>
          <button type="submit" class="btn-primario">Revisar y abrir <app-icono n="chevron-der" [tam]="16" /></button>
        </div>
      </div>
    </form>
  `,
})
export class RevisionNueva implements OnInit {
  private readonly seg = inject(SegApi);
  private readonly idp = inject(Idp);
  private readonly acc = inject(Acciones);
  private readonly borradores = inject(Borradores);
  private readonly router = inject(Router);
  private readonly ui = inject(Interfaz);
  private readonly reloj = inject(Reloj);
  protected readonly fecha = fecha;
  private readonly hoy = new Date(this.reloj.ahora());
  protected readonly nombre = signal(`Revisión periódica · ${MESES[this.hoy.getMonth()]} ${this.hoy.getFullYear()}`);
  protected readonly unidades = signal<string[]>([]);
  protected readonly apps = signal<string[]>([]);
  protected readonly dias = signal(15);
  protected readonly siNoResponde = signal<DecisionRevision>('mantener');
  protected readonly intento = signal(false);
  protected readonly limite = computed(() => this.reloj.ahora() + this.dias() * DIA);
  protected readonly rapidos = [
    { id: 'todas', t: 'Todas' },
    { id: 'ut', t: 'Todas las UT' },
    { id: 'sede', t: 'Sede central' },
    { id: 'externos', t: 'Comités y empresas' },
  ];
  protected readonly unidadesOpc = computed<OpcionSelector[]>(() => this.seg.unidadesActivas().filter((u) => u.tipo !== 'oficina').map((u) => ({ valor: u.nombre, etiqueta: u.nombre, detalle: nombreTipoUnidad(u.tipo), grupo: nombreTipoUnidad(u.tipo) })));
  protected readonly appsOpc = computed<OpcionSelector[]>(() => [...new Set(this.seg.catalogo().map((p) => p.app))].map((a) => ({ valor: a, etiqueta: this.idp.cliente(a)?.nombre ?? 'Consola de seguridad', detalle: a === 'consola' ? 'Perfiles privilegiados' : undefined })));
  private readonly yo = computed(() => this.idp.personaActual()?.sub ?? '');
  protected readonly plan = computed(() => this.seg.planRevision(this.unidades(), this.apps(), this.yo()));
  protected readonly responsables = computed(() => {
    const m = new Map<string, number>();
    for (const it of this.plan()) m.set(it.revisor, (m.get(it.revisor) ?? 0) + 1);
    return [...m].map(([sub, n]) => ({ sub, n, nombre: this.idp.identidad(sub)?.nombre ?? sub, papel: this.seg.papelDe(sub) })).sort((a, b) => b.n - a.n);
  });
  protected readonly alertas = computed(() => {
    const ahora = this.reloj.ahora();
    const l = this.plan();
    return {
      privilegiados: l.filter((it) => this.seg.perfil(it.perfil)?.privilegiado).length,
      inactivos: l.filter((it) => {
        const u = this.idp.identidad(it.sub)?.ultimoIngreso;
        return !u || ahora - u > 90 * DIA;
      }).length,
    };
  });
  protected readonly error = computed(() => (!this.nombre().trim() ? 'Ponle un nombre a la revisión.' : !this.plan().length ? 'Con estos filtros no hay accesos que revisar.' : ''));

  ngOnInit(): void {
    this.ui.fijar('Nueva revisión periódica', [MIGA_ADMIN, { t: 'Por aprobar' }, MIGA_REV, { t: 'Nueva' }]);
  }
  private grupo(id: string): string[] {
    const u = this.seg.unidadesActivas();
    if (id === 'ut') return u.filter((x) => x.tipo === 'ut').map((x) => x.nombre);
    if (id === 'sede') return u.filter((x) => x.tipo === 'sede').map((x) => x.nombre);
    if (id === 'externos') return u.filter((x) => this.seg.esExterna(x)).map((x) => x.nombre);
    return [];
  }
  protected rapidoActivo(id: string): boolean {
    const sel = [...this.unidades()].sort().join('|');
    return sel === [...this.grupo(id)].sort().join('|');
  }
  protected aplicarRapido(id: string): void {
    this.unidades.set(this.grupo(id));
  }
  protected continuar(): void {
    this.intento.set(true);
    if (this.error()) return;
    const b: BorradorRevision = { nombre: this.nombre().trim(), unidades: this.unidades(), apps: this.apps(), dias: this.dias(), siNoResponde: this.siNoResponde() };
    void this.router.navigateByUrl(this.acc.url('iniciar-revision', this.borradores.guardar('revision', b)));
  }
}

// =====================================================================
// Una revisión: revisar mis accesos, ver el avance y cerrarla
// =====================================================================
type Vista = 'mias' | 'hechos' | 'todos' | 'responsables';
type Fila = ItemRevision & { estado: EstadoItem };

@Component({
  selector: 'app-revision-detalle',
  imports: [Encabezado, Cifra, Tabla, Icono, Avatar, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .dec { display: inline-flex; gap: 2px; padding: 2px; border: 1px solid var(--color-linea); border-radius: .5rem; background: #fff; }
    .dec-btn { display: inline-flex; align-items: center; gap: .25rem; height: 1.75rem; padding: 0 .625rem; border-radius: .375rem; font-size: 12.5px; font-weight: 500; color: var(--color-tinta-2); transition: background-color 160ms, color 160ms; }
    .dec-btn:hover:not(.on) { background: var(--color-slate-100); color: var(--color-tinta); }
    .dec-btn:focus-visible { outline: 2px solid var(--color-marca-600); outline-offset: 1px; }
    .dec-btn.on.mantener { background: var(--color-emerald-600); color: #fff; }
    .dec-btn.on.quitar { background: var(--color-red-600); color: #fff; }
  `,
  template: `
    @if (rev(); as r) {
      <app-encabezado [titulo]="r.nombre" [sub]="r.id + ' · abierta por ' + r.creadaPor + ' el ' + fecha(r.creada) + ' · ' + plazo().t">
        @if (esOficial()) {
          <button type="button" class="btn" (click)="descargar()"><app-icono n="descargar" [tam]="16" /> Descargar resultado</button>
          @if (r.estado === 'abierta') {
            <button type="button" class="btn" [disabled]="!cuentas().pendientes" (click)="recordar()"><app-icono n="campana" [tam]="16" /> Recordar a los que faltan</button>
            <a [routerLink]="urlCerrar()" class="btn-peligro-suave"><app-icono n="candado" [tam]="16" /> Cerrar revisión</a>
          }
        }
      </app-encabezado>

      @if (r.estado === 'cerrada') {
        <p class="aviso-info mt-4"><app-icono n="info" />Revisión cerrada el {{ fecha(r.cerrada) }} por {{ r.cerradaPor }}. Ya no se pueden cambiar las decisiones.</p>
      } @else if (plazo().tono === 'peligro') {
        <p class="aviso-peligro mt-4"><app-icono n="alerta" />Venció el plazo. {{ esOficial() ? 'Cierra la revisión para aplicar lo que se eligió con lo no revisado.' : 'Revisa lo que te falta cuanto antes.' }}</p>
      }

      <div class="escalonar mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <app-cifra etiqueta="Revisados" [valor]="cuentas().hechos + ' de ' + cuentas().total" icono="escudo-check" [url]="url()" [q]="{ vista: 'hechos' }" [nota]="cuentas().pct + ' % de avance' + (esOficial() ? '' : ' (tuyos)')" />
        <app-cifra etiqueta="Se mantienen" [valor]="cuentas().mantener" icono="check" tono="ok" [url]="url()" [q]="{ vista: 'hechos' }" nota="Confirmados por su responsable" />
        <app-cifra etiqueta="Se quitan" [valor]="cuentas().quitar" icono="prohibido" tono="peligro" [url]="url()" [q]="{ vista: 'hechos' }" nota="Ya se quitaron" />
        <app-cifra etiqueta="Por revisar" [valor]="cuentas().pendientes" icono="reloj" tono="aviso" [url]="url()" [q]="{ vista: misPendientes().length ? 'mias' : 'todos' }" [nota]="r.siNoResponde === 'quitar' ? 'Al cerrar se quitan' : 'Al cerrar se mantienen'" />
      </div>

      <div class="pestanas mt-6" role="tablist" aria-label="Revisión">
        @for (t of pestanas(); track t.id) {
          <button type="button" role="tab" class="pestana" [class.activa]="vista() === t.id" [attr.aria-selected]="vista() === t.id" (click)="vista.set(t.id)">
            <app-icono [n]="t.icono" [tam]="16" />{{ t.t }}<span class="contador">{{ t.n }}</span>
          </button>
        }
      </div>

      <div class="mt-4">
        @switch (vista()) {
          @case ('mias') {
            @if (misPendientes().length) {
              <div class="tarjeta overflow-hidden">
                <div class="flex flex-wrap items-center gap-2 border-b border-linea px-4 py-3">
                  <label class="relative min-w-56 flex-1">
                    <app-icono n="buscar" [tam]="16" class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-tenue" />
                    <input class="campo pl-9" type="search" placeholder="Buscar persona, perfil o ámbito" [value]="texto()" (input)="texto.set($any($event.target).value)" />
                  </label>
                  <span class="text-[12.5px] text-tenue">Marcar en bloque:</span>
                  <button type="button" class="btn btn-sm" (click)="marcarTodos('mantener')"><app-icono n="check" [tam]="14" /> Mantener todos</button>
                  <button type="button" class="btn btn-sm" [disabled]="!sugeridos()" (click)="aplicarSugerencias()"><app-icono n="chispas" [tam]="14" /> Quitar los sugeridos ({{ sugeridos() }})</button>
                </div>
                <ul class="divide-y divide-linea">
                  @for (it of visibles(); track it.aid) {
                    <li class="grid items-center gap-x-4 gap-y-2 px-4 py-3 transition-colors md:grid-cols-[minmax(0,1.3fr)_minmax(0,1.2fr)_minmax(0,0.8fr)_minmax(0,1fr)_auto]" [class.bg-emerald-50]="marca(it.aid) === 'mantener'" [class.bg-red-50]="marca(it.aid) === 'quitar'">
                      <div class="flex min-w-0 items-center gap-2.5">
                        <app-avatar [nombre]="nombre(it.sub)" [tam]="32" />
                        <span class="min-w-0"><b class="block truncate text-[13.5px]">{{ nombre(it.sub) }}</b><small class="block truncate text-tenue">{{ cargo(it.sub) }}</small></span>
                      </div>
                      <div class="min-w-0"><span class="block truncate text-[13.5px]">{{ perfilNombre(it.perfil) }}</span><small class="block truncate text-tenue">{{ appDe(it.perfil) }} · {{ it.ambito }}</small></div>
                      <div class="text-[12.5px]"><span class="block text-tenue">Último ingreso</span><span>{{ ultimo(it.sub) }}</span></div>
                      <div>
                        @if (sugerencia(it); as s) {
                          <span [class]="s.quitar ? 'i-aviso' : 'i-info'">{{ s.t }}</span>
                        } @else {
                          <span class="text-[12px] text-tenue">Sin observaciones</span>
                        }
                      </div>
                      <div class="dec" role="group" [attr.aria-label]="'Decisión para ' + nombre(it.sub) + ', ' + perfilNombre(it.perfil)">
                        <button type="button" class="dec-btn mantener" [class.on]="marca(it.aid) === 'mantener'" [attr.aria-pressed]="marca(it.aid) === 'mantener'" (click)="marcar(it.aid, 'mantener')"><app-icono n="check" [tam]="14" /> Mantener</button>
                        <button type="button" class="dec-btn quitar" [class.on]="marca(it.aid) === 'quitar'" [attr.aria-pressed]="marca(it.aid) === 'quitar'" (click)="marcar(it.aid, 'quitar')"><app-icono n="x" [tam]="14" /> Quitar</button>
                      </div>
                    </li>
                  } @empty {
                    <li class="px-4 py-10 text-center text-tenue">Nada coincide con tu búsqueda.</li>
                  }
                </ul>
              </div>
              <div class="sticky bottom-[84px] z-20 mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-linea bg-white/95 px-4 py-3 shadow-lg backdrop-blur lg:bottom-4">
                <span class="text-[13.5px]">Marcaste <b class="num">{{ marcadas().total }}</b> de <b class="num">{{ misPendientes().length }}</b></span>
                <span class="i-ok num">{{ marcadas().mantener }} mantener</span>
                <span class="i-peligro num">{{ marcadas().quitar }} quitar</span>
                <span class="flex-1"></span>
                @if (marcadas().total) {
                  <button type="button" class="btn btn-sm" (click)="limpiar()">Limpiar</button>
                }
                <button type="button" class="btn-primario" [disabled]="!marcadas().total" (click)="enviar()"><app-icono n="enviar" [tam]="16" /> Enviar decisiones</button>
              </div>
            } @else {
              <div class="tarjeta tarjeta-cuerpo py-10 text-center">
                <span class="mx-auto inline-flex size-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700"><app-icono n="check" [tam]="22" /></span>
                <p class="mt-2 font-medium">Revisaste todo lo tuyo</p>
                <p class="mt-1 text-[13px] text-tenue">Gracias. Tus decisiones están en la pestaña Revisados.</p>
              </div>
            }
          }
          @case ('responsables') {
            <div class="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
              @for (x of responsables(); track x.sub) {
                <article class="tarjeta tarjeta-cuerpo">
                  <div class="flex items-center gap-3">
                    <app-avatar [nombre]="x.nombre" [tam]="36" />
                    <span class="min-w-0 flex-1"><b class="block truncate">{{ x.nombre }}</b><small class="block truncate text-tenue">{{ x.papel }}</small></span>
                    <span [class]="x.pendientes ? (plazo().tono === 'peligro' ? 'i-peligro' : 'i-aviso') : 'i-ok'">{{ x.pendientes ? (plazo().tono === 'peligro' ? 'Atrasado' : 'Faltan ' + x.pendientes) : 'Al día' }}</span>
                  </div>
                  <div class="mt-3 flex items-baseline justify-between text-[12.5px]"><span class="text-tinta-2"><b class="num">{{ x.hechos }}</b> de <b class="num">{{ x.total }}</b> revisados</span><span class="text-tenue">{{ x.mantener }} mantener · {{ x.quitar }} quitar</span></div>
                  <div class="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100"><div class="h-full rounded-full bg-marca-600" [style.width.%]="x.total ? (x.hechos / x.total) * 100 : 100"></div></div>
                </article>
              }
            </div>
          }
          @default {
            <app-tabla [filas]="filasTabla()" [columnas]="columnas()" [idFila]="idFila" buscador="Buscar persona, perfil, responsable o decisión" [exportar]="null" [vacio]="vista() === 'hechos' ? 'Todavía no hay decisiones.' : 'No hay accesos en esta revisión.'" (abrir)="verPersona($event.sub)" />
          }
        }
      </div>
    } @else {
      <app-encabezado titulo="Revisión no encontrada" sub="La referencia no es válida en esta pestaña. Vuelve a la lista." />
      <a routerLink="/admin/revisiones" class="btn mt-4">Ir a Revisión periódica</a>
    }
  `,
})
export class RevisionDetalle implements OnInit {
  private readonly seg = inject(SegApi);
  private readonly idp = inject(Idp);
  private readonly vig = inject(Vigilante);
  private readonly acc = inject(Acciones);
  private readonly refs = inject(Refs);
  private readonly borradores = inject(Borradores);
  private readonly router = inject(Router);
  private readonly ui = inject(Interfaz);
  private readonly reloj = inject(Reloj);
  private readonly exportador = inject(Exportador);
  readonly ref = input<string>();
  readonly vistaQ = input<string>(undefined, { alias: 'vista' });
  protected readonly fecha = fecha;
  private readonly yo = computed(() => this.idp.personaActual()?.sub ?? '');
  protected readonly esOficial = computed(() => this.vig.contexto().permisos.has('revisiones'));
  protected readonly rev = computed(() => {
    const id = this.refs.resolver('revision', this.ref());
    return id ? this.seg.revision(id) : undefined;
  });
  protected readonly url = computed(() => `/admin/revisiones/${this.ref() ?? ''}`);
  protected readonly urlCerrar = computed(() => (this.rev() ? this.acc.url('cerrar-revision', this.rev()!.id) : '/admin/revisiones'));
  protected readonly plazo = computed(() => (this.rev() ? plazoTexto(this.rev()!, this.reloj.ahora()) : { t: '', tono: 'neutra' as const }));

  private readonly filas = computed<Fila[]>(() => (this.rev()?.items ?? []).map((it) => ({ ...it, estado: this.seg.estadoItem(it) })));
  /** Lo que ve esta persona: todo si es el oficial; si no, solo lo que le toca. */
  private readonly mios = computed(() => this.filas().filter((f) => f.revisor === this.yo()));
  private readonly alcance = computed(() => (this.esOficial() ? this.filas() : this.mios()));
  protected readonly misPendientes = computed(() => (this.rev()?.estado === 'abierta' ? this.mios().filter((f) => f.estado === 'pendiente') : []));

  protected readonly vista = linkedSignal<Vista>(() => {
    const q = this.vistaQ() as Vista | undefined;
    const validas = this.pestanas().map((p) => p.id);
    if (q && validas.includes(q)) return q;
    return this.misPendientes().length ? 'mias' : this.esOficial() ? 'responsables' : 'hechos';
  });
  protected readonly cuentas = computed(() => {
    const l = this.alcance();
    const pendientes = l.filter((f) => f.estado === 'pendiente').length;
    const hechos = l.length - pendientes;
    return { total: l.length, pendientes, hechos, mantener: l.filter((f) => f.estado === 'mantener').length, quitar: l.filter((f) => f.estado === 'quitar').length, pct: l.length ? Math.round((hechos / l.length) * 100) : 100 };
  });
  protected readonly pestanas = computed(() => {
    const l: { id: Vista; t: string; icono: string; n: number }[] = [];
    if (this.mios().length && this.rev()?.estado === 'abierta') l.push({ id: 'mias', t: 'Por revisar', icono: 'escudo-check', n: this.misPendientes().length });
    l.push({ id: 'hechos', t: 'Revisados', icono: 'check', n: this.alcance().filter((f) => f.estado !== 'pendiente').length });
    if (this.esOficial()) {
      l.push({ id: 'todos', t: 'Todos los accesos', icono: 'lista', n: this.filas().length });
      l.push({ id: 'responsables', t: 'Por responsable', icono: 'usuarios', n: this.responsables().length });
    }
    return l;
  });
  protected readonly responsables = computed(() => {
    const m = new Map<string, Fila[]>();
    for (const f of this.filas()) m.set(f.revisor, [...(m.get(f.revisor) ?? []), f]);
    return [...m].map(([sub, l]) => {
      const pendientes = l.filter((f) => f.estado === 'pendiente').length;
      return { sub, nombre: this.nombre(sub), papel: this.seg.papelDe(sub), total: l.length, pendientes, hechos: l.length - pendientes, mantener: l.filter((f) => f.estado === 'mantener').length, quitar: l.filter((f) => f.estado === 'quitar').length };
    }).sort((a, b) => b.pendientes - a.pendientes || b.total - a.total);
  });

  // ----- Marcas de quien revisa -----
  protected readonly texto = signal('');
  private readonly marcas = signal<Record<string, DecisionRevision>>({});
  protected readonly visibles = computed(() => {
    const q = this.texto().trim().toLowerCase();
    const l = this.misPendientes();
    if (!q) return l;
    return l.filter((f) => [this.nombre(f.sub), this.perfilNombre(f.perfil), this.appDe(f.perfil), f.ambito, this.cargo(f.sub)].join(' ').toLowerCase().includes(q));
  });
  protected readonly marcadas = computed(() => {
    const vals = Object.values(this.marcas());
    const quitar = vals.filter((v) => v === 'quitar').length;
    return { total: vals.length, quitar, mantener: vals.length - quitar };
  });
  protected readonly sugeridos = computed(() => this.misPendientes().filter((f) => this.sugerencia(f)?.quitar).length);

  protected readonly idFila = (f: Fila) => f.aid;
  protected readonly columnas = computed<Columna<Fila>[]>(() => [
    { id: 'persona', titulo: 'Persona', valor: (f) => this.nombre(f.sub), sub: (f) => this.cargo(f.sub), movil: true },
    { id: 'perfil', titulo: 'Acceso', valor: (f) => this.perfilNombre(f.perfil), sub: (f) => `${this.appDe(f.perfil)} · ${f.ambito}`, movil: true },
    { id: 'decision', titulo: 'Decisión', valor: (f) => this.decisionTexto(f), tono: (f) => (f.estado === 'mantener' ? 'ok' : f.estado === 'quitar' ? 'peligro' : f.estado === 'pendiente' ? 'aviso' : 'neutra'), movil: true },
    { id: 'quien', titulo: 'Decidió', valor: (f) => f.decididoPor ?? '—', sub: (f) => (f.decidido ? hace(f.decidido, this.reloj.ahora()) : ''), orden: (f) => f.decidido ?? 0 },
    ...(this.esOficial() ? [{ id: 'revisor', titulo: 'Responsable', valor: (f: Fila) => this.nombre(f.revisor), sub: (f: Fila) => this.seg.papelDe(f.revisor) }] : []),
  ]);
  protected readonly filasTabla = computed(() => (this.vista() === 'hechos' ? this.alcance().filter((f) => f.estado !== 'pendiente') : this.alcance()));

  ngOnInit(): void {
    const r = this.rev();
    this.ui.fijar(r ? `${r.id} · ${r.nombre}` : 'Revisión', [MIGA_ADMIN, { t: 'Por aprobar' }, MIGA_REV, { t: r?.id ?? 'Revisión' }]);
    if (r) {
      const pend = new Set(this.misPendientes().map((f) => f.aid));
      const guardadas = Object.entries(MARCAS.get(r.id) ?? {}).filter(([aid]) => pend.has(aid));
      this.marcas.set(Object.fromEntries(guardadas));
    }
  }

  protected nombre(sub: string): string {
    return this.idp.identidad(sub)?.nombre ?? sub;
  }
  protected cargo(sub: string): string {
    const i = this.idp.identidad(sub);
    return i ? `${i.cargo} · ${i.unidad}` : '';
  }
  protected perfilNombre(id: string): string {
    return this.seg.perfil(id)?.nombre ?? id;
  }
  protected appDe(id: string): string {
    const p = this.seg.perfil(id);
    return p ? (this.idp.cliente(p.app)?.nombre ?? 'Consola de seguridad') : '';
  }
  protected ultimo(sub: string): string {
    const u = this.idp.identidad(sub)?.ultimoIngreso;
    return u ? hace(u, this.reloj.ahora()) : 'Nunca';
  }
  private decisionTexto(f: Fila): string {
    if (f.estado === 'pendiente') return 'Por revisar';
    if (f.estado === 'ya_no_existe') return 'Ya no tenía el acceso';
    if (f.sinRespuesta) return f.estado === 'quitar' ? 'Quitado (nadie respondió)' : 'No revisado (se mantuvo)';
    return f.estado === 'quitar' ? 'Quitar' : 'Mantener';
  }
  /** Pista para quien revisa. Solo sugiere: decide la persona. */
  protected sugerencia(f: ItemRevision): { t: string; quitar: boolean } | null {
    const i = this.idp.identidad(f.sub);
    if (!i) return null;
    const ahora = this.reloj.ahora();
    const a = this.seg.asignacion(f.aid);
    if (i.estado === 'baja') return { t: 'Dada de baja', quitar: true };
    if (i.estado === 'suspendida') return { t: 'Cuenta suspendida', quitar: true };
    if (!i.ultimoIngreso && a && ahora - a.desde > 30 * DIA) return { t: 'Nunca ingresó', quitar: true };
    if (i.ultimoIngreso && ahora - i.ultimoIngreso > 90 * DIA) return { t: `No ingresa hace ${Math.floor((ahora - i.ultimoIngreso) / DIA)} días`, quitar: true };
    if (this.seg.perfil(f.perfil)?.privilegiado) return { t: 'Privilegiado: revisa con cuidado', quitar: false };
    return null;
  }
  protected marca(aid: string): DecisionRevision | undefined {
    return this.marcas()[aid];
  }
  private guardarMarcas(m: Record<string, DecisionRevision>): void {
    this.marcas.set(m);
    if (this.rev()) MARCAS.set(this.rev()!.id, m);
  }
  protected marcar(aid: string, d: DecisionRevision): void {
    const m = { ...this.marcas() };
    if (m[aid] === d) delete m[aid];
    else m[aid] = d;
    this.guardarMarcas(m);
  }
  protected marcarTodos(d: DecisionRevision): void {
    const m = { ...this.marcas() };
    for (const f of this.visibles()) m[f.aid] = d;
    this.guardarMarcas(m);
  }
  protected aplicarSugerencias(): void {
    const m = { ...this.marcas() };
    for (const f of this.misPendientes()) if (this.sugerencia(f)?.quitar) m[f.aid] = 'quitar';
    this.guardarMarcas(m);
    this.ui.avisar(`Marcaste para quitar ${this.sugeridos()} ${this.sugeridos() === 1 ? 'acceso sugerido' : 'accesos sugeridos'}. Revisa antes de enviar.`, 'info');
  }
  protected limpiar(): void {
    this.guardarMarcas({});
  }
  protected enviar(): void {
    const r = this.rev();
    if (!r || !this.marcadas().total) return;
    const b: BorradorDecisiones = { rv: r.id, decisiones: this.marcas() };
    MARCAS.delete(r.id);
    void this.router.navigateByUrl(this.acc.url('enviar-revision', this.borradores.guardar('decisiones', b)));
  }
  protected recordar(): void {
    const n = this.seg.recordarRevision(this.rev()!.id);
    this.ui.avisar(n ? `Se envió un recordatorio a ${n} ${n === 1 ? 'responsable' : 'responsables'}.` : 'Nadie tiene pendientes.', n ? 'ok' : 'info');
  }
  protected descargar(): void {
    const r = this.rev()!;
    const filas = this.filas().map((f) => {
      const i = this.idp.identidad(f.sub);
      return [i?.nombre ?? f.sub, i?.usuario ?? '', i?.unidad ?? '', this.perfilNombre(f.perfil), this.appDe(f.perfil), f.ambito, this.nombre(f.revisor), this.seg.papelDe(f.revisor), this.decisionTexto(f), f.decididoPor ?? '', f.decidido ? new Date(f.decidido).toISOString().slice(0, 16).replace('T', ' ') : ''];
    });
    this.exportador.csv(`Revisión de accesos ${r.id}`, ['Persona', 'Usuario', 'Unidad', 'Perfil', 'Aplicativo', 'Ámbito', 'Responsable', 'Papel del responsable', 'Decisión', 'Decidió', 'Fecha'], filas, { detalle: `Descargó el resultado de la revisión ${r.id} (${filas.length} accesos).` });
  }
  private readonly origenes = inject(Origenes);
  protected verPersona(sub: string): void {
    this.origenes.verPersona(sub);
  }
}
