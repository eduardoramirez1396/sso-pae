import { afterNextRender, ChangeDetectionStrategy, Component, ElementRef, inject, input, output, signal } from '@angular/core';
import { abrirExcel, HojaExcel } from '@shared/utils/excel.util';
import { leerHoja } from '@shared/utils/hoja.util';
import { mensajeError } from '@shared/utils/mensaje-error.util';
import { Icono } from '../icono/icono';

const PESO = 80_000_000;
const miles = (n: number) => n.toLocaleString('es-PE');

// Donde se pega lo copiado en Excel, o se elige el archivo.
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
      <label class="btn btn-sm cursor-pointer" [class.btn-cargando]="leyendo() !== null">
        <app-icono n="adjuntar" [tam]="15" /> <span>Elegir un archivo de Excel</span>
        <input #archivo type="file" class="solo-lector" accept=".xlsx,.xlsm,.csv,.tsv,.txt" (change)="abrir(archivo)" />
      </label>
      <ng-content />
      @if (leyendo(); as n) {
        <p class="text-[13.5px] text-tinta-2" role="status">Leyendo {{ miles(n) }} filas…</p>
      }
      @if (error()) {
        <p class="error-campo mt-0">{{ error() }}</p>
      }
    </div>
    @if (hojas().length) {
      <div class="mt-3 flex flex-wrap items-center gap-1.5" role="group" aria-label="Qué hoja usar">
        <span class="mr-1 text-[13.5px] text-tinta-2">¿Qué hoja?</span>
        @for (h of hojas(); track h.nombre) {
          <button type="button" class="chip-filtro" [disabled]="leyendo() !== null" (click)="usar(h)">{{ h.nombre }}</button>
        }
      </div>
    }
  `,
})
export class PegaHoja {
  readonly texto = input('Copia las celdas en Excel, con sus títulos, y pégalas aquí');
  readonly maximo = input(5000);
  readonly filas = output<string[][]>();

  protected readonly miles = miles;
  protected readonly error = signal('');
  // Cuántas filas lleva.
  protected readonly leyendo = signal<number | null>(null);
  protected readonly hojas = signal<HojaExcel[]>([]);

  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterNextRender(() => el.querySelector('textarea')?.focus());
  }

  protected leer(t: string): void {
    this.error.set('');
    if (t.trim()) this.entregar(leerHoja(t));
  }

  private entregar(l: string[][]): void {
    if (l.length < 2) this.error.set('Faltan los títulos y al menos una fila.');
    else if (l.length - 1 > this.maximo()) this.error.set(`Son más de ${miles(this.maximo())} filas.`);
    else this.filas.emit(l);
  }

  protected async abrir(x: HTMLInputElement): Promise<void> {
    const f = x.files?.[0];
    x.value = '';
    this.hojas.set([]);
    this.error.set('');
    if (!f) return;
    if (/\.xlsb?$/i.test(f.name)) return this.error.set('Ábrelo en Excel y guárdalo como .xlsx.');
    if (f.size > PESO) return this.error.set('El archivo pesa más de 80 MB.');
    if (!/\.xls[xm]$/i.test(f.name)) return this.leer(await textoDe(f));
    await this.cargando(async () => {
      const l = await abrirExcel(f);
      if (l.length === 1) this.entregar(await this.filasDe(l[0]));
      else this.hojas.set(l);
    });
  }

  protected async usar(h: HojaExcel): Promise<void> {
    this.error.set('');
    await this.cargando(async () => this.entregar(await this.filasDe(h)));
  }

  private filasDe(h: HojaExcel): Promise<string[][]> {
    return h.leer(this.maximo(), (n) => this.leyendo.set(n));
  }

  private async cargando(hacer: () => Promise<void>): Promise<void> {
    this.leyendo.set(0);
    try {
      await hacer();
    } catch (e) {
      this.error.set(mensajeError(e));
    } finally {
      this.leyendo.set(null);
    }
  }
}

// Excel suele guardar el CSV con las tildes de Windows.
async function textoDe(f: File): Promise<string> {
  const bytes = await f.arrayBuffer();
  const t = new TextDecoder().decode(bytes);
  return t.includes('�') ? new TextDecoder('windows-1252').decode(bytes) : t;
}
