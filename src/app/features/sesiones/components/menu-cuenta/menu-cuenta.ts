import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { Avatar } from '@shared/ui/avatar/avatar';
import { Cargando } from '@shared/ui/cargando/cargando';
import { Icono } from '@shared/ui/icono/icono';
import { esperar } from '@shared/utils/esperar.util';
import { SesionesService } from '../../services/sesiones.service';
import { VigilanteService } from '../../services/vigilante.service';

@Component({
  selector: 'app-menu-cuenta',
  imports: [Avatar, Cargando, Icono, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'relative shrink-0',
    '(document:pointerdown)': 'fuera($event)',
    '(document:keydown.escape)': 'cerrar()',
  },
  templateUrl: './menu-cuenta.html',
})
export class MenuCuenta {
  protected readonly sesionesService = inject(SesionesService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly vigilanteService = inject(VigilanteService);
  private readonly interfazService = inject(InterfazService);

  readonly rol = input('');

  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly abierto = signal(false);
  protected readonly confirmando = signal(false);
  protected readonly cerrando = signal(false);
  protected readonly abiertos = computed(() =>
    (this.sesionesService.sesionActual()?.clientes ?? []).map((c) => this.consultaAplicativosService.cliente(c)?.nombre ?? c),
  );

  constructor() {
    let visto = this.interfazService.pedirSalida();
    effect(() => {
      const n = this.interfazService.pedirSalida();
      if (n === visto) return;
      visto = n;
      untracked(() => {
        this.abierto.set(true);
        this.confirmando.set(true);
      });
    });
  }

  protected alternar(): void {
    this.confirmando.set(false);
    this.abierto.update((v) => !v);
  }

  protected cerrar(): void {
    if (this.cerrando()) return;
    this.confirmando.set(false);
    this.abierto.set(false);
  }

  protected fuera(e: Event): void {
    if (this.abierto() && !this.elemento.nativeElement.contains(e.target as Node)) this.cerrar();
  }

  protected async salir(): Promise<void> {
    this.cerrando.set(true);
    await esperar(600);
    await this.vigilanteService.cerrarTodo();
    this.cerrando.set(false);
    this.cerrar();
  }
}
