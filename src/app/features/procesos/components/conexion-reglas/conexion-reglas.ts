import { afterNextRender, ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ReglasService } from '@features/reglas/services/reglas.service';
import { buscarEn, idRegla } from '@features/reglas/utils/contexto.util';
import { usosDe } from '@features/reglas/utils/uso.util';
import { ultima } from '@features/reglas/utils/version.util';
import { Icono } from '@shared/ui/icono/icono';

const CABEN = 4;

// Qué hace una regla con el resultado de la otra.
@Component({
  selector: 'app-conexion-reglas',
  imports: [Icono, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'animar-aparecer absolute z-30 block rounded-xl border border-linea bg-white p-3.5 text-[13.5px] shadow-lg outline-none',
    role: 'dialog',
    tabindex: '-1',
    '[attr.aria-label]': "'Cómo usa ' + regla().nombre + ' a ' + nombre()",
    '(keydown.escape)': 'cerrar.emit()',
  },
  template: `
    <div class="flex items-start gap-2">
      <p class="min-w-0 flex-1">
        <b>{{ regla().nombre }}</b> <span class="text-tinta-2"> usa </span><b>{{ nombre() }}</b>
      </p>
      <button type="button" class="btn-icono -mt-1 -mr-1" aria-label="Cerrar" (click)="cerrar.emit()">
        <app-icono n="x" [tam]="15" />
      </button>
    </div>
    <ul class="mt-2 grid gap-1.5">
      @for (u of usos().slice(0, CABEN); track $index) {
        <li class="rounded-lg bg-slate-50 px-2.5 py-1.5">
          <small class="block text-tenue">{{ u.donde }}</small>{{ u.t }}
        </li>
      }
      @if (usos().length > CABEN) {
        <li class="px-2.5 text-tenue">y {{ usos().length - CABEN }} más</li>
      }
    </ul>
    <div class="mt-3 flex justify-end gap-2">
      @if (edita()) {
        <button type="button" class="btn-sm btn-suave" [disabled]="!!error()" [title]="error()" (click)="quitar.emit()">
          <app-icono n="papelera" [tam]="14" /> Quitar
        </button>
      }
      <a class="btn-sm btn-primario" [routerLink]="['/reglas', a()]">{{ pendiente() && edita() ? 'Completar' : 'Abrir la regla' }}</a>
    </div>
    @if (edita() && error()) {
      <p class="mt-2 text-[12.5px] text-tenue">{{ error() }}</p>
    }
  `,
})
export class ConexionReglas {
  private readonly reglasService = inject(ReglasService);

  readonly de = input.required<string>();
  readonly a = input.required<string>();
  readonly pendiente = input(false);
  readonly edita = input(false);
  readonly quitar = output<void>();
  readonly cerrar = output<void>();

  protected readonly CABEN = CABEN;
  protected readonly regla = computed(() => ultima(this.reglasService.regla(this.a())!).contenido);
  protected readonly nombre = computed(() => this.reglasService.nombre(this.reglasService.regla(this.de())!));
  protected readonly error = computed(() => this.reglasService.errorTocar(this.a()));
  protected readonly usos = computed(() =>
    usosDe(this.regla(), idRegla(this.de()), buscarEn(this.regla().formulas, this.reglasService.fuente)),
  );

  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterNextRender(() => {
      el.focus({ preventScroll: true });
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
  }
}
