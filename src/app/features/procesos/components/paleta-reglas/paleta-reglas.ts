import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ItemMenu } from '@core/interfaz/interfaz.model';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { TIPOS_REGLA } from '@features/reglas/data/tipos-regla.data';
import { TipoRegla } from '@features/reglas/models/regla.model';
import { ReglasService } from '@features/reglas/services/reglas.service';
import { limpio } from '@features/reglas/utils/valor.util';
import { ALCANCES, alcanceDe } from '@features/situaciones/data/alcances.data';
import { SituacionesService } from '@features/situaciones/services/situaciones.service';
import { buscarSituaciones } from '@features/situaciones/utils/situacion.util';
import { Icono } from '@shared/ui/icono/icono';
import { Pieza } from '@shared/ui/jalar/pieza.directive';
import { Menu } from '@shared/ui/menu-contextual/menu.directive';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { ProcesosService } from '../../services/procesos.service';

const CON_BUSCADOR = 6;

// Lo que se jala al lienzo. También basta con tocarlo.
@Component({
  selector: 'app-paleta-reglas',
  imports: [Icono, Menu, Pieza, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col' },
  template: `
    @if (crea()) {
      <h3 class="seccion-titulo">Regla nueva</h3>
      <div class="mt-2 grid auto-rows-fr gap-1.5 max-md:grid-cols-3 max-sm:grid-cols-1">
        @for (t of TIPOS; track t.id) {
          <button
            type="button"
            class="pieza !py-1.5"
            [title]="t.ejemplo"
            [appPieza]="{ tipo: 'nueva', id: t.id, t: t.t }"
            (click)="nueva.emit(t.id)">
            <app-icono [n]="t.icono" [tam]="17" class="text-marca-700" />
            <span class="min-w-0 flex-1"
              >{{ t.t }}<small class="mt-0.5 block text-[12px] text-tenue">{{ t.uno }}</small></span
            >
          </button>
        }
      </div>
    }
    <h3 class="seccion-titulo" [class.mt-4]="crea()">¿Y si pasa…?</h3>
    <div
      class="mt-2 flex flex-col overflow-hidden rounded-xl border border-linea"
      [class]="cuantas() > CON_BUSCADOR ? 'md:max-h-[46rem] md:min-h-52 md:flex-1' : 'shrink-0'">
      @if (cuantas() > CON_BUSCADOR) {
        <label class="flex h-10 shrink-0 items-center gap-2 border-b border-linea px-3 focus-within:bg-marca-50/60">
          <app-icono n="buscar" [tam]="14" class="shrink-0 text-tenue" />
          <input
            #caja
            class="h-full min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-tenue"
            type="search"
            aria-label="Buscar una situación"
            placeholder="Buscar"
            autocomplete="off"
            [value]="texto()"
            (input)="texto.set(caja.value)" />
        </label>
      }
      <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-1.5 pb-1.5 max-md:max-h-72">
        @for (g of grupos(); track g.id) {
          <h4 class="sticky top-0 z-1 flex items-center gap-2 bg-white px-1.5 pt-2.5 pb-1 text-[12px] font-medium text-tenue">
            <app-icono [n]="g.icono" [tam]="14" class="text-sky-700" /> {{ g.t }}
          </h4>
          <div class="grid max-md:grid-cols-2">
            @for (s of g.l; track s.id) {
              <button
                type="button"
                class="pieza-fila !touch-pan-y"
                [class.elegida]="situacion() === s.nombre"
                [attr.aria-pressed]="situacion() === s.nombre"
                [title]="s.descripcion"
                [appPieza]="{ tipo: 'situacion', id: s.nombre, t: s.nombre }"
                [appMenu]="menu"
                [menuDe]="s.nombre"
                [menuTitulo]="s.nombre"
                (menuElegido)="hacer($event, s)"
                (click)="pasa.emit(situacion() === s.nombre ? '' : s.nombre)">
                <span class="min-w-0 flex-1 break-words">{{ s.nombre }}</span>
                @if (situacion() === s.nombre) {
                  <app-icono n="check" [tam]="14" class="shrink-0" />
                }
              </button>
            }
          </div>
        } @empty {
          <p class="px-1.5 pt-2.5 text-[13px] text-tenue">{{ texto() ? 'No hay ninguna así.' : 'Todavía no hay ninguna.' }}</p>
        }
      </div>
      @if (!yaExiste()) {
        <button
          type="button"
          class="flex min-h-10 shrink-0 items-center gap-2 border-t border-linea px-3 py-2 text-left text-[13px] font-medium text-marca-700 hover:bg-marca-50"
          (click)="crearOtra()">
          <app-icono n="mas" [tam]="15" class="shrink-0" />
          <span class="min-w-0 flex-1 break-words">{{ texto().trim() ? 'Crear ' + texto().trim() : 'Otra situación' }}</span>
        </button>
      }
    </div>
    <h3 class="seccion-titulo mt-4 mb-2">Regla que ya existe</h3>
    <app-selector
      class="shrink-0"
      [compacto]="true"
      etiqueta="Traer una regla de otro proceso"
      placeholder="Traer de otro proceso"
      [opciones]="otras()"
      valor=""
      (valorChange)="$event && traer.emit($event)" />
  `,
})
export class PaletaReglas {
  private readonly reglasService = inject(ReglasService);
  private readonly procesosService = inject(ProcesosService);
  private readonly situacionesService = inject(SituacionesService);
  private readonly sesionService = inject(SesionService);
  private readonly router = inject(Router);

  readonly proceso = input.required<string>();
  // Las que ya están en el lienzo.
  readonly puestas = input.required<string[]>();
  readonly crea = input(false);
  readonly situacion = input('');

  readonly nueva = output<TipoRegla>();
  readonly pasa = output<string>();
  // Con el nombre que se estaba buscando.
  readonly otra = output<string>();
  readonly traer = output<string>();

  protected readonly TIPOS = TIPOS_REGLA;
  protected readonly CON_BUSCADOR = CON_BUSCADOR;
  protected readonly texto = signal('');
  protected readonly cuantas = computed(() => this.situacionesService.lista().length);
  private readonly halladas = computed(() => buscarSituaciones(this.situacionesService.lista(), this.texto()));
  protected readonly grupos = computed(() =>
    ALCANCES.map((a) => ({ ...a, l: this.halladas().filter((s) => alcanceDe(s.alcance) === a) })).filter((g) => g.l.length),
  );
  protected readonly yaExiste = computed(() => this.halladas().some((s) => limpio(s.nombre) === limpio(this.texto())));
  protected readonly otras = computed<OpcionSelector[]>(() =>
    this.reglasService
      .lista()
      .filter((r) => r.activa && r.proceso !== this.proceso() && !this.puestas().includes(r.codigo))
      .map((r) => ({
        valor: r.codigo,
        etiqueta: this.reglasService.nombre(r),
        detalle: r.codigo,
        grupo: this.procesosService.proceso(r.proceso)?.nombre,
      })),
  );

  protected readonly menu = (nombre: string): ItemMenu[] => [
    { id: 'ver', etiqueta: 'Ver qué cambia aquí', icono: 'ojo', deshabilitado: this.situacion() === nombre },
    { id: 'abrir', etiqueta: 'Abrir', icono: 'entrar' },
    ...(this.sesionService.puede('REG/REG/PUB') ? [{ id: 'activar', etiqueta: 'Activar', icono: 'play' }] : []),
  ];

  protected crearOtra(): void {
    this.otra.emit(this.texto().trim());
    this.texto.set('');
  }

  protected hacer(id: string, s: { id: string; nombre: string }): void {
    if (id === 'ver') this.pasa.emit(s.nombre);
    else void this.router.navigate(['/situaciones', s.id, ...(id === 'activar' ? ['activar'] : [])]);
  }
}
