import { ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, input, output, signal } from '@angular/core';
import { Icono } from '../icono/icono';

@Component({
  selector: 'app-area-texto',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'relative block' },
  templateUrl: './area-texto.html',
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
  protected readonly anterior = signal<string | null>(null);
  private temporizador: ReturnType<typeof setInterval> | undefined;
  protected readonly largo = computed(() => (this.valor() ?? '').trim().length);
  private readonly lista = computed(() => this.textos().slice(0, 9));
  protected readonly total = computed(() => this.lista().length);
  protected readonly mostrando = computed(
    () =>
      this.indice() >= 0 &&
      (this.escribiendo() || this.anterior() !== null || (this.valor() ?? '').trim() === (this.lista()[this.indice()] ?? '').trim()),
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => clearInterval(this.temporizador));
  }

  protected sugerir(): void {
    const l = this.lista();
    if (!l.length) return;
    const actual = (this.valor() ?? '').trim();
    if (this.indice() < 0 && actual && !l.includes(actual)) this.anterior.set(this.valor() ?? '');
    let i = (this.indice() + 1) % l.length;
    if (l[i] === actual && l.length > 1) i = (i + 1) % l.length;
    this.indice.set(i);
    this.escribir(l[i].slice(0, this.max()));
  }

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
