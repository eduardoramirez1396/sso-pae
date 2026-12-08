import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { sinTildes } from '../../utils/texto.util';
import { Icono } from '../icono/icono';

// Con más que esto, se busca.
const CON_BUSCADOR = 10;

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
        class="animar-aparecer fixed z-[61] flex max-h-[calc(100dvh-16px)] w-64 flex-col rounded-xl border border-linea bg-white p-1.5"
        [style.left.px]="pos().x"
        [style.top.px]="pos().y"
        (keydown)="teclas($event)">
        @if (m.titulo) {
          <p class="truncate px-2.5 pt-1 pb-1.5 text-[12px] font-semibold text-tenue">{{ m.titulo }}</p>
        }
        @if (m.items.length > CON_BUSCADOR) {
          <label class="relative mb-1.5 block">
            <app-icono n="buscar" [tam]="14" class="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-tenue" />
            <input
              #buscador
              class="campo !h-9 !min-h-9 !pl-8 !text-[13px]"
              type="search"
              aria-label="Buscar en el menú"
              placeholder="Buscar"
              autocomplete="off"
              [value]="texto()"
              (input)="texto.set(buscador.value)" />
          </label>
        }
        <div class="min-h-0 overflow-y-auto overscroll-contain" [class.max-h-80]="m.items.length > CON_BUSCADOR">
          @for (it of visibles(); track it.id; let primero = $first) {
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
      </div>
    }
  `,
})
export class MenuContextual {
  protected readonly interfazService = inject(InterfazService);

  private readonly caja = viewChild<ElementRef<HTMLElement>>('caja');

  protected readonly CON_BUSCADOR = CON_BUSCADOR;
  protected readonly texto = linkedSignal({ source: this.interfazService.menu, computation: () => '' });
  protected readonly visibles = computed(() => {
    const t = sinTildes(this.texto().trim());
    const l = this.interfazService.menu()?.items ?? [];
    return t ? l.filter((i) => i.siempre || sinTildes(`${i.etiqueta} ${i.tambien ?? ''}`).includes(t)) : l;
  });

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
      // Con el dedo no se entra al buscador solo: saldría el teclado y taparía el menú.
      const donde = matchMedia('(pointer: fine)').matches ? 'input, button:not(:disabled)' : 'button:not(:disabled)';
      c.nativeElement.querySelector<HTMLElement>(donde)?.focus({ preventScroll: true });
    });
    const dentro = (x: EventTarget | null) => x instanceof Node && !!this.caja()?.nativeElement.contains(x);
    const seFue = (e: Event) => !dentro(e.target) && this.interfazService.menu() && this.interfazService.cerrarMenu();
    window.addEventListener('scroll', seFue, { passive: true, capture: true });
    // El teclado del celular cambia el alto de la ventana: mientras se busca, el menú sigue abierto.
    const buscando = () => document.activeElement instanceof HTMLInputElement && dentro(document.activeElement);
    window.addEventListener('resize', () => this.interfazService.menu() && !buscando() && this.interfazService.cerrarMenu());
  }

  protected elegir(id: string): void {
    const m = this.interfazService.menu();
    const escrito = this.texto().trim();
    this.interfazService.menu.set(null);
    m?.elegir(id, escrito);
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
      botones.at(Math.max(i, 0) - 1)?.focus();
    } else if (e.key === 'Enter' && i < 0) {
      e.preventDefault();
      botones[0]?.click();
    } else if (e.key === 'Tab') this.interfazService.cerrarMenu();
  }
}
