import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { Router } from '@angular/router';
import { ItemMenu } from '@core/interfaz/interfaz.model';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { TIPOS_REGLA } from '@features/reglas/data/tipos-regla.data';
import { TipoRegla } from '@features/reglas/models/regla.model';
import { ReglasService } from '@features/reglas/services/reglas.service';
import { alcanceDe } from '@features/situaciones/data/alcances.data';
import { SituacionesService } from '@features/situaciones/services/situaciones.service';
import { Icono } from '@shared/ui/icono/icono';
import { Pieza } from '@shared/ui/jalar/pieza.directive';
import { Menu } from '@shared/ui/menu-contextual/menu.directive';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { ProcesosService } from '../../services/procesos.service';

// Lo que se jala al lienzo. También basta con tocarlo.
@Component({
  selector: 'app-paleta-reglas',
  imports: [Icono, Menu, Pieza, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    @if (crea()) {
      <h3 class="seccion-titulo">Regla nueva</h3>
      <p class="mt-0.5 text-[12.5px] text-tenue">Jálala al lienzo y ponle nombre.</p>
      <div class="mt-2 grid auto-rows-fr gap-1.5 max-md:grid-cols-3 max-sm:grid-cols-1">
        @for (t of TIPOS; track t.id) {
          <button
            type="button"
            class="pieza"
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
    <h3 class="seccion-titulo mt-4">¿Y si pasa…?</h3>
    <div class="mt-2 grid auto-rows-fr gap-1.5 max-md:grid-cols-3 max-sm:grid-cols-2">
      @for (s of situaciones(); track s.id) {
        <button
          type="button"
          class="pieza"
          [class.elegida]="situacion() === s.nombre"
          [attr.aria-pressed]="situacion() === s.nombre"
          [title]="s.descripcion"
          [appPieza]="{ tipo: 'situacion', id: s.nombre, t: s.nombre }"
          [appMenu]="menu"
          [menuDe]="s.nombre"
          [menuTitulo]="s.nombre"
          (menuElegido)="hacer($event, s)"
          (click)="pasa.emit(situacion() === s.nombre ? '' : s.nombre)">
          <app-icono [n]="s.icono" [tam]="17" class="text-sky-700" /> <span class="min-w-0 flex-1">{{ s.nombre }}</span>
        </button>
      }
      <button type="button" class="pieza !cursor-pointer border-dashed !text-marca-700" (click)="otra.emit()">
        <app-icono n="mas" [tam]="17" /> <span class="min-w-0 flex-1">Otra situación</span>
      </button>
    </div>
    <h3 class="seccion-titulo mt-4 mb-2">Regla que ya existe</h3>
    <app-selector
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
  readonly otra = output<void>();
  readonly traer = output<string>();

  protected readonly TIPOS = TIPOS_REGLA;
  protected readonly situaciones = computed(() =>
    this.situacionesService.lista().map((s) => ({ ...s, icono: alcanceDe(s.alcance).icono })),
  );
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

  protected hacer(id: string, s: { id: string; nombre: string }): void {
    if (id === 'ver') this.pasa.emit(s.nombre);
    else void this.router.navigate(['/situaciones', s.id, ...(id === 'activar' ? ['activar'] : [])]);
  }
}
