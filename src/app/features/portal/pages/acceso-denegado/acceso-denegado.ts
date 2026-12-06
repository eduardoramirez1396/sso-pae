import { ChangeDetectionStrategy, Component, inject, input, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { Icono } from '@shared/ui/icono/icono';

@Component({
  selector: 'app-acceso-denegado',
  imports: [RouterLink, Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto mt-10 max-w-md text-center">
      <span class="mx-auto inline-flex size-14 items-center justify-center rounded-2xl bg-red-50 text-red-700"
        ><app-icono n="prohibido" [tam]="28"
      /></span>
      <h1 class="mt-4 text-[22px] font-semibold">No puedes entrar aquí</h1>
      <p class="mt-2 text-tinta-2">
        {{
          motivo() === 'referencia'
            ? 'La dirección tiene una referencia que no es válida o que no es de esta pestaña. Por seguridad, no mostramos nada.'
            : 'No tienes permiso para ver esta pantalla o actuar sobre esa cuenta.'
        }}
      </p>
      <p class="mt-1 text-[12.5px] text-tenue">El intento quedó registrado en la bitácora.</p>
      <div class="mt-5 flex flex-wrap justify-center gap-2">
        <a routerLink="/sistemas" class="btn">Volver a los sistemas</a>
        @if (vigilanteService.contexto().permisos.has('consola')) {
          <a routerLink="/admin" class="btn-primario">Ir al Resumen</a>
        }
      </div>
    </div>
  `,
})
export class AccesoDenegado implements OnInit {
  private readonly interfazService = inject(InterfazService);
  protected readonly vigilanteService = inject(VigilanteService);

  readonly motivo = input<string>();

  ngOnInit(): void {
    this.interfazService.fijar('Acceso denegado', [{ t: 'Sistemas', url: '/sistemas' }, { t: 'Acceso denegado' }]);
  }
}
