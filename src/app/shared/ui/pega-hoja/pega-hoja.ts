import { afterNextRender, ChangeDetectionStrategy, Component, ElementRef, inject, input, output, signal } from '@angular/core';
import { leerHoja } from '@shared/utils/hoja.util';
import { Icono } from '../icono/icono';

const MAXIMO = 2_000_000;

// Donde se pega lo copiado en Excel, o se elige un archivo CSV.
@Component({
  selector: 'app-pega-hoja',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <textarea
      #caja
      rows="5"
      class="campo resize-y border-dashed"
      spellcheck="false"
      [attr.aria-label]="texto()"
      [placeholder]="texto()"
      (input)="leer(caja.value)"></textarea>
    <div class="mt-2 flex flex-wrap items-center gap-3">
      <label class="btn btn-sm cursor-pointer">
        <app-icono n="adjuntar" [tam]="15" /> Elegir un archivo CSV
        <input #archivo type="file" class="solo-lector" accept=".csv,.tsv,.txt,text/csv" (change)="abrir(archivo)" />
      </label>
      <ng-content />
      @if (error()) {
        <p class="error-campo mt-0">{{ error() }}</p>
      }
    </div>
  `,
})
export class PegaHoja {
  readonly texto = input('Copia las celdas en Excel, con sus títulos, y pégalas aquí');
  readonly filas = output<string[][]>();

  protected readonly error = signal('');

  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterNextRender(() => el.querySelector('textarea')?.focus());
  }

  protected leer(t: string): void {
    this.error.set('');
    const l = leerHoja(t);
    if (l.length > 1) this.filas.emit(l);
    else if (t.trim()) this.error.set('Pega los títulos y al menos una fila.');
  }

  protected async abrir(x: HTMLInputElement): Promise<void> {
    const f = x.files?.[0];
    x.value = '';
    if (!f) return;
    if (/\.xlsx?$/i.test(f.name)) return this.error.set('Ábrelo en Excel y guárdalo como CSV, o copia y pega las celdas.');
    if (f.size > MAXIMO) return this.error.set('El archivo pesa más de 2 MB.');
    const bytes = await f.arrayBuffer();
    // Excel suele guardar el CSV con las tildes de Windows.
    let t = new TextDecoder().decode(bytes);
    if (t.includes('�')) t = new TextDecoder('windows-1252').decode(bytes);
    this.leer(t);
  }
}
