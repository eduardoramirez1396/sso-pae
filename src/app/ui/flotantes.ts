import { afterRenderEffect, ChangeDetectionStrategy, Component, computed, ElementRef, inject, viewChild } from '@angular/core';
import { Icono } from './icono';
import { Interfaz } from '../nucleo/ui-estado';

/** Menú contextual único (lo usan el botón ⋮ y el clic derecho). */
@Component({
  selector: 'app-menu-contextual',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (ui.menu(); as m) {
      <div class="fixed inset-0 z-[60]" (click)="ui.cerrarMenu()" (contextmenu)="$event.preventDefault(); ui.cerrarMenu()"></div>
      <div #caja role="menu" [attr.aria-label]="m.titulo ?? 'Acciones'" class="animar-aparecer fixed z-[61] w-64 rounded-xl border border-linea bg-white p-1.5" [style.left.px]="pos().x" [style.top.px]="pos().y" (keydown)="teclas($event)">
        @if (m.titulo) {
          <p class="truncate px-2.5 pt-1 pb-1.5 text-[12px] font-semibold text-tenue">{{ m.titulo }}</p>
        }
        @for (it of m.items; track it.id) {
          <button type="button" role="menuitem" class="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13.5px] hover:bg-slate-100 focus:bg-slate-100 focus:outline-none disabled:opacity-45" [class.text-red-700]="it.tono === 'peligro'" [disabled]="it.deshabilitado" [attr.title]="it.ayuda ?? null" (click)="elegir(it.id)">
            <app-icono [n]="it.icono ?? 'chevron-der'" [tam]="16" />
            <span class="flex-1">{{ it.etiqueta }}</span>
            @if (it.deshabilitado && it.ayuda) {
              <app-icono n="candado" [tam]="13" class="text-tenue" />
            }
          </button>
        }
      </div>
    }
  `,
})
export class MenuContextual {
  protected readonly ui = inject(Interfaz);
  private readonly caja = viewChild<ElementRef<HTMLElement>>('caja');

  protected readonly pos = computed(() => {
    const m = this.ui.menu();
    if (!m) return { x: 0, y: 0 };
    const ancho = 256;
    const alto = 48 + m.items.length * 40;
    const x = Math.max(8, Math.min(m.x - (m.x > window.innerWidth - ancho ? ancho : 0), window.innerWidth - ancho - 8));
    const y = Math.max(8, Math.min(m.y, window.innerHeight - alto - 8));
    return { x, y };
  });

  constructor() {
    afterRenderEffect(() => {
      const c = this.caja();
      if (c) c.nativeElement.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
    });
    window.addEventListener('scroll', () => this.ui.menu() && this.ui.cerrarMenu(), { passive: true, capture: true });
    window.addEventListener('resize', () => this.ui.menu() && this.ui.cerrarMenu());
  }

  protected elegir(id: string): void {
    const m = this.ui.menu();
    this.ui.menu.set(null);
    m?.elegir(id);
  }

  protected teclas(e: KeyboardEvent): void {
    const botones = Array.from(this.caja()?.nativeElement.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? []);
    const i = botones.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'Escape') {
      e.preventDefault();
      this.ui.cerrarMenu();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      botones[(i + 1) % botones.length]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      botones[(i - 1 + botones.length) % botones.length]?.focus();
    } else if (e.key === 'Tab') this.ui.cerrarMenu();
  }
}

/** Avisos emergentes (no bloquean la pantalla). */
@Component({
  selector: 'app-avisos',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pointer-events-none fixed inset-x-3 top-3 z-[70] flex flex-col items-end gap-2 sm:inset-x-auto sm:right-4 sm:w-96" aria-live="polite" role="status">
      @for (a of ui.avisos(); track a.id) {
        <div class="animar-aparecer pointer-events-auto flex w-full items-start gap-3 rounded-xl border bg-white p-3" [class]="borde(a.tono)">
          <span class="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-full" [class]="fondo(a.tono)"><app-icono [n]="icono(a.tono)" [tam]="16" /></span>
          <div class="min-w-0 flex-1">
            <p class="font-medium text-tinta">{{ a.texto }}</p>
            @if (a.detalle) {
              <p class="text-[12.5px] text-tenue">{{ a.detalle }}</p>
            }
          </div>
          <button type="button" class="btn-icono size-7" aria-label="Cerrar aviso" (click)="ui.cerrarAviso(a.id)"><app-icono n="x" [tam]="15" /></button>
        </div>
      }
    </div>
  `,
})
export class Avisos {
  protected readonly ui = inject(Interfaz);
  protected icono(t: string): string {
    return t === 'peligro' ? 'alerta' : t === 'aviso' ? 'alerta' : t === 'ok' ? 'check' : 'info';
  }
  protected borde(t: string): string {
    return t === 'peligro' ? 'border-red-200' : t === 'aviso' ? 'border-amber-200' : t === 'ok' ? 'border-emerald-200' : 'border-sky-200';
  }
  protected fondo(t: string): string {
    return t === 'peligro' ? 'bg-red-50 text-red-700' : t === 'aviso' ? 'bg-amber-50 text-amber-700' : t === 'ok' ? 'bg-emerald-50 text-emerald-700' : 'bg-sky-50 text-sky-700';
  }
}
