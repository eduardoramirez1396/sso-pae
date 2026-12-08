import { afterRenderEffect, ChangeDetectionStrategy, Component, computed, ElementRef, inject, signal, viewChild } from '@angular/core';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { Icono } from '../icono/icono';

@Component({
  selector: 'app-menu-contextual',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (interfazService.menu(); as m) {
      <div
        class="fixed inset-0 z-[60]"
        (click)="interfazService.cerrarMenu()"
        (contextmenu)="$event.preventDefault(); interfazService.cerrarMenu()"></div>
      <div
        #caja
        role="menu"
        [attr.aria-label]="m.titulo ?? 'Acciones'"
        class="animar-aparecer fixed z-[61] max-h-[calc(100dvh-16px)] w-64 overflow-y-auto overscroll-contain rounded-xl border border-linea bg-white p-1.5"
        [style.left.px]="pos().x"
        [style.top.px]="pos().y"
        (keydown)="teclas($event)">
        @if (m.titulo) {
          <p class="truncate px-2.5 pt-1 pb-1.5 text-[12px] font-semibold text-tenue">{{ m.titulo }}</p>
        }
        @for (it of m.items; track it.id; let primero = $first) {
          @if (it.separa && !primero) {
            <hr class="mx-1 my-1 border-linea" />
          }
          <button
            type="button"
            role="menuitem"
            class="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13.5px] hover:bg-slate-100 focus:bg-slate-100 focus:outline-none disabled:hover:bg-transparent"
            [class.text-red-700]="it.tono === 'peligro'"
            [disabled]="it.deshabilitado"
            (click)="elegir(it.id)">
            <app-icono [n]="it.icono ?? 'chevron-der'" [tam]="16" [class.opacity-45]="it.deshabilitado" />
            <span class="min-w-0 flex-1"
              ><span [class.opacity-45]="it.deshabilitado">{{ it.etiqueta }}</span>
              @if (it.ayuda) {
                <small class="block text-[12px] text-tenue">{{ it.ayuda }}</small>
              }
            </span>
            @if (it.hecho) {
              <app-icono n="check" [tam]="15" class="text-marca-700" />
            }
          </button>
        }
      </div>
    }
  `,
})
export class MenuContextual {
  protected readonly interfazService = inject(InterfazService);

  private readonly caja = viewChild<ElementRef<HTMLElement>>('caja');

  private readonly alto = signal(0);
  protected readonly pos = computed(() => {
    const m = this.interfazService.menu();
    if (!m) return { x: 0, y: 0 };
    const ancho = 256;
    const x = Math.max(8, Math.min(m.x - (m.x > window.innerWidth - ancho ? ancho : 0), window.innerWidth - ancho - 8));
    const y = Math.max(8, Math.min(m.y, window.innerHeight - this.alto() - 8));
    return { x, y };
  });

  constructor() {
    afterRenderEffect(() => {
      const c = this.caja();
      if (!c || !this.interfazService.menu()) return;
      this.alto.set(c.nativeElement.offsetHeight);
      c.nativeElement.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true });
    });
    const seFue = (e: Event) => e.target !== this.caja()?.nativeElement && this.interfazService.menu() && this.interfazService.cerrarMenu();
    window.addEventListener('scroll', seFue, { passive: true, capture: true });
    window.addEventListener('resize', () => this.interfazService.menu() && this.interfazService.cerrarMenu());
  }

  protected elegir(id: string): void {
    const m = this.interfazService.menu();
    this.interfazService.menu.set(null);
    m?.elegir(id);
  }

  protected teclas(e: KeyboardEvent): void {
    const botones = Array.from(this.caja()?.nativeElement.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? []);
    const i = botones.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'Escape') {
      e.preventDefault();
      this.interfazService.cerrarMenu();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      botones[(i + 1) % botones.length]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      botones[(i - 1 + botones.length) % botones.length]?.focus();
    } else if (e.key === 'Tab') this.interfazService.cerrarMenu();
  }
}
