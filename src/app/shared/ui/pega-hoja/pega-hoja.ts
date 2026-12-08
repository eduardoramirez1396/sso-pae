import { afterNextRender, ChangeDetectionStrategy, Component, ElementRef, inject, input, model, output, signal } from '@angular/core';
import { abrirExcel, HojaExcel } from '@shared/utils/excel.util';
import { leerHoja } from '@shared/utils/hoja.util';
import { mensajeError } from '@shared/utils/mensaje-error.util';
import { Icono } from '../icono/icono';
import { Suelta } from '../suelta/suelta';

const PESO = 80_000_000;
const EXTENSIONES = ['.xlsx', '.xlsm', '.csv', '.tsv', '.txt'];
const miles = (n: number) => n.toLocaleString('es-PE');

// Donde se suelta o se elige un Excel, o se pega lo copiado.
@Component({
  selector: 'app-pega-hoja',
  imports: [Icono, Suelta],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <label
      appSuelta
      #suelta="suelta"
      class="relative flex min-h-32 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-5 text-center transition-colors focus-within:ring-2 focus-within:ring-marca-300 hover:border-marca-400 hover:bg-marca-50/50"
      [class]="suelta.encima() ? 'border-marca-500 bg-marca-50' : 'border-slate-300'"
      [class.pointer-events-none]="leyendo() !== null"
      (soltado)="abrir($event)">
      <input #archivo type="file" class="solo-lector" [accept]="EXTENSIONES" (change)="elegir(archivo)" />
      <app-icono n="adjuntar" [tam]="24" class="text-marca-700" />
      <span class="mt-2 font-semibold" role="status">
        @if (leyendo() !== null) {
          Leyendo {{ leyendo() ? miles(leyendo()!) + ' filas' : '' }}…
        } @else {
          {{ suelta.encima() ? 'Suéltalo' : 'Arrastra aquí tu Excel' }}
        }
      </span>
      <small class="text-[13.5px] text-tinta-2" [class.invisible]="suelta.encima() || leyendo() !== null">o haz clic para elegirlo</small>
    </label>
    @if (error()) {
      <p class="error-campo" role="alert">{{ error() }}</p>
    }
    <textarea
      #caja
      rows="2"
      class="campo mt-3 resize-y"
      spellcheck="false"
      [attr.aria-label]="PEGAR"
      [placeholder]="PEGAR"
      (input)="leer(caja.value)"></textarea>
    <div class="mt-2 flex flex-wrap items-center gap-3 empty:hidden"><ng-content /></div>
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
  // Los que ya se soltaron antes de llegar aquí. Se abren una sola vez.
  readonly soltados = model<File[]>([]);
  readonly maximo = input(5000);
  readonly filas = output<string[][]>();

  protected readonly EXTENSIONES = EXTENSIONES.join(',');
  protected readonly PEGAR = 'O pega aquí las celdas copiadas, con sus títulos';
  protected readonly miles = miles;
  protected readonly error = signal('');
  // Cuántas filas lleva.
  protected readonly leyendo = signal<number | null>(null);
  protected readonly hojas = signal<HojaExcel[]>([]);

  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterNextRender(() => {
      el.querySelector('textarea')?.focus();
      const l = this.soltados();
      this.soltados.set([]);
      void this.abrir(l);
    });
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

  protected elegir(x: HTMLInputElement): void {
    const l = [...(x.files ?? [])];
    x.value = '';
    void this.abrir(l);
  }

  protected async abrir([f, ...otros]: File[]): Promise<void> {
    if (!f || this.leyendo() !== null) return;
    this.hojas.set([]);
    this.error.set('');
    if (otros.length) return this.error.set('Trae un solo archivo.');
    if (/\.xlsb?$/i.test(f.name)) return this.error.set('Ábrelo en Excel y guárdalo como .xlsx.');
    if (!EXTENSIONES.some((x) => f.name.toLowerCase().endsWith(x))) return this.error.set('Tiene que ser un archivo de Excel o CSV.');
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
