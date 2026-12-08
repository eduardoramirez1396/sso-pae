import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icono } from '@shared/ui/icono/icono';
import { MarcoStore } from '../marco.store';
import { guardarMenuOculto } from '../menu-oculto.util';

@Component({
  selector: 'app-menu-lateral',
  imports: [Icono, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './menu-lateral.html',
  styleUrl: './menu-lateral.css',
  host: { class: 'contents' },
})
export class MenuLateral {
  protected readonly marco = inject(MarcoStore);

  protected readonly menuAbierto = signal(false);
  protected readonly guardado = computed(() => this.marco.amplio() && !this.marco.menu());
  protected readonly plegado = computed(() => !this.marco.amplio() && this.marco.menuOculto() && !this.menuAbierto());
  protected readonly flotando = computed(() => (this.marco.amplio() ? this.marco.menu() : this.marco.menuOculto() && this.menuAbierto()));
  private temporizadorMenu?: ReturnType<typeof setTimeout>;

  protected alternarMenu(): void {
    const oculto = !this.marco.menuOculto();
    this.marco.menuOculto.set(oculto);
    this.menuAbierto.set(false);
    guardarMenuOculto(oculto);
  }

  protected entrarMenu(ya = false): void {
    if (!this.marco.menuOculto() || this.marco.amplio()) return;
    clearTimeout(this.temporizadorMenu);
    if (ya) this.menuAbierto.set(true);
    else this.temporizadorMenu = setTimeout(() => this.menuAbierto.set(true), 90);
  }

  protected salirMenu(): void {
    clearTimeout(this.temporizadorMenu);
    if (!this.menuAbierto()) return;
    this.temporizadorMenu = setTimeout(() => this.menuAbierto.set(false), 220);
  }

  protected salirFoco(e: FocusEvent): void {
    const dentro = e.relatedTarget instanceof Node && (e.currentTarget as HTMLElement).contains(e.relatedTarget);
    if (!dentro) this.salirMenu();
  }
}
