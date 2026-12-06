import { ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, input, output, signal } from '@angular/core';
import { Icono } from './icono';

/**
 * Envoltorio para campos de texto largo: contador (mínimo y máximo) y, si se dan textos,
 * un botón de sugerencias (simuladas) que escribe una directamente en el campo, letra a letra.
 * Cada toque escribe otra. Si había un texto propio, se puede deshacer.
 * Uso: <app-area-texto [valor]="texto" [min]="10" [max]="300" [textos]="ideas" (elegido)="texto = $event"><textarea …></textarea></app-area-texto>
 */
@Component({
  selector: 'app-area-texto',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'relative block' },
  template: `
    <div class="relative" [class.con-ia]="textos().length">
      <ng-content />
      @if (textos().length) {
        <button type="button" class="boton-ia" [class.escribiendo]="escribiendo()" (click)="sugerir()" [attr.aria-label]="indice() < 0 ? 'Escribir una sugerencia' : 'Escribir otra sugerencia'" [title]="indice() < 0 ? 'Escribir una sugerencia' : 'Otra sugerencia'">
          <app-icono n="chispas" [tam]="15" />
        </button>
      }
    </div>
    <div class="mt-1 flex min-h-[18px] items-center gap-2 text-[12px]" aria-live="polite">
      @if (mostrando()) {
        <span class="pista-ia">
          <app-icono n="chispas" [tam]="12" />
          {{ escribiendo() ? 'Escribiendo una sugerencia…' : 'Sugerencia ' + (indice() + 1) + ' de ' + total() + ' · ajústala a tu caso o toca ✦ para otra' }}
          @if (anterior() !== null && !escribiendo()) {
            <button type="button" class="ml-1 font-medium text-marca-700 underline-offset-2 hover:underline" (click)="deshacer()">Deshacer</button>
          }
        </span>
      } @else if (min()) {
        @if (largo() >= min()) {
          <span class="flex items-center gap-1 text-emerald-700"><app-icono n="check" [tam]="13" /> Suficiente</span>
        } @else if (largo()) {
          <span class="text-amber-700">Faltan {{ min() - largo() }} {{ min() - largo() === 1 ? 'carácter' : 'caracteres' }} para el mínimo</span>
        } @else {
          <span class="text-tenue">Mínimo {{ min() }} caracteres{{ textos().length ? ' · o toca ✦ para una sugerencia' : '' }}</span>
        }
      }
      <span class="num ml-auto" [class]="largo() > max() * 0.9 ? 'text-red-700 font-medium' : 'text-tenue'">{{ largo() }} / {{ max() }}</span>
    </div>
  `,
})
export class AreaTexto {
  private readonly el = inject(ElementRef<HTMLElement>);
  readonly valor = input<string | null | undefined>('');
  readonly min = input(0);
  readonly max = input(500);
  readonly textos = input<string[]>([]);
  readonly elegido = output<string>();
  protected readonly escribiendo = signal(false);
  protected readonly indice = signal(-1);
  /** Texto propio que había antes de la primera sugerencia, para Deshacer. */
  protected readonly anterior = signal<string | null>(null);
  private temporizador: ReturnType<typeof setInterval> | undefined;
  protected readonly largo = computed(() => (this.valor() ?? '').trim().length);
  private readonly lista = computed(() => this.textos().slice(0, 9));
  protected readonly total = computed(() => this.lista().length);
  /** Muestra la pista mientras el campo tenga la sugerencia tal cual (si la persona la edita, vuelve el contador). */
  protected readonly mostrando = computed(() => this.indice() >= 0 && (this.escribiendo() || this.anterior() !== null || (this.valor() ?? '').trim() === (this.lista()[this.indice()] ?? '').trim()));

  constructor() {
    inject(DestroyRef).onDestroy(() => clearInterval(this.temporizador));
  }

  protected sugerir(): void {
    const l = this.lista();
    if (!l.length) return;
    const actual = (this.valor() ?? '').trim();
    // Guarda lo que escribió la persona (solo si no era otra sugerencia), para poder deshacer.
    if (this.indice() < 0 && actual && !l.includes(actual)) this.anterior.set(this.valor() ?? '');
    let i = (this.indice() + 1) % l.length;
    if (l[i] === actual && l.length > 1) i = (i + 1) % l.length;
    this.indice.set(i);
    this.escribir(l[i].slice(0, this.max()));
  }

  /** Escribe el texto poco a poco (menos de un segundo en total), como si alguien lo tecleara. */
  private escribir(t: string): void {
    clearInterval(this.temporizador);
    const reducido = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducido) return this.terminar(t);
    this.escribiendo.set(true);
    const paso = Math.max(2, Math.ceil(t.length / 40));
    let n = 0;
    this.elegido.emit('');
    this.temporizador = setInterval(() => {
      n = Math.min(t.length, n + paso);
      this.elegido.emit(t.slice(0, n));
      if (n >= t.length) this.terminar(t);
    }, 18);
  }

  private terminar(t: string): void {
    clearInterval(this.temporizador);
    this.elegido.emit(t);
    this.escribiendo.set(false);
    setTimeout(() => {
      const area = this.el.nativeElement.querySelector('textarea') as HTMLTextAreaElement | null;
      area?.focus();
      area?.setSelectionRange(t.length, t.length);
    });
  }

  protected deshacer(): void {
    clearInterval(this.temporizador);
    this.elegido.emit(this.anterior() ?? '');
    this.anterior.set(null);
    this.indice.set(-1);
    this.escribiendo.set(false);
  }
}
