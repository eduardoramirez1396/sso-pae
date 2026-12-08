import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, model } from '@angular/core';
import { Icono } from '@shared/ui/icono/icono';
import { CategoriaEditada, errorCategoria } from '../../utils/categorias.util';

// Las categorías con las que se agrupan las reglas del proceso.
@Component({
  selector: 'app-categorias-proceso',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <ul class="grid gap-1.5">
      @for (c of filas(); track $index; let k = $index) {
        <li>
          <div class="flex items-center gap-1">
            <input
              #caja
              class="campo"
              maxlength="40"
              autocomplete="off"
              placeholder="Por ejemplo, Calidad"
              [attr.aria-label]="'Categoría ' + (k + 1)"
              [attr.aria-invalid]="!!c.error && !!c.nombre"
              [value]="c.nombre"
              (input)="nombrar(k, caja.value)"
              (keydown.enter)="$event.preventDefault(); agregar()" />
            <span class="w-16 shrink-0 text-right text-[12.5px] text-tenue">{{ c.cuantas }}</span>
            <button
              type="button"
              class="btn-icono disabled:opacity-30"
              [disabled]="!!c.usos.length"
              [title]="c.usos.length ? 'La usa ' + c.usos.join(', ') : 'Quitar'"
              [attr.aria-label]="'Quitar la categoría ' + c.nombre"
              (click)="quitar(k)">
              <app-icono n="papelera" [tam]="15" />
            </button>
          </div>
          <p class="error-campo" aria-live="polite">{{ c.nombre ? c.error : '' }}</p>
        </li>
      }
    </ul>
    <button type="button" class="btn-fantasma btn-sm mt-1 !text-marca-700" [disabled]="hayVacia()" (click)="agregar()">
      <app-icono n="mas" [tam]="15" /> Categoría
    </button>
  `,
})
export class CategoriasProceso {
  private readonly anfitrion = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly valor = model.required<CategoriaEditada[]>();
  // Códigos de las reglas que usan cada una.
  readonly usos = input<Record<string, string[]>>({});

  protected readonly filas = computed(() =>
    this.valor().map((c, k) => {
      const usos = this.usos()[c.de ?? ''] ?? [];
      const cuantas = usos.length ? `${usos.length} ${usos.length === 1 ? 'regla' : 'reglas'}` : '';
      return { ...c, usos, cuantas, error: errorCategoria(this.valor(), k) };
    }),
  );
  protected readonly hayVacia = computed(() => this.valor().some((c) => !c.nombre.trim()));

  protected nombrar(k: number, nombre: string): void {
    this.valor.update((l) => l.map((c, i) => (i === k ? { ...c, nombre } : c)));
  }

  protected agregar(): void {
    if (!this.hayVacia()) this.valor.update((l) => [...l, { nombre: '' }]);
    setTimeout(() => [...this.anfitrion.nativeElement.querySelectorAll('input')].find((i) => !i.value)?.focus());
  }

  protected quitar(k: number): void {
    this.valor.update((l) => l.filter((_, i) => i !== k));
  }
}
