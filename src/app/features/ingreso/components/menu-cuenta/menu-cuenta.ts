import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';
import { Avatar } from '@shared/ui/avatar/avatar';
import { Icono } from '@shared/ui/icono/icono';
import { IngresoService } from '../../services/ingreso.service';
import { SesionService } from '../../services/sesion.service';

@Component({
  selector: 'app-menu-cuenta',
  imports: [Avatar, Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'relative shrink-0', '(document:pointerdown)': 'fuera($event)', '(document:keydown.escape)': 'abierto.set(false)' },
  templateUrl: './menu-cuenta.html',
})
export class MenuCuenta {
  protected readonly sesionService = inject(SesionService);
  protected readonly ingresoService = inject(IngresoService);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly abierto = signal(false);

  protected fuera(e: Event): void {
    if (!this.elemento.nativeElement.contains(e.target as Node)) this.abierto.set(false);
  }
}
