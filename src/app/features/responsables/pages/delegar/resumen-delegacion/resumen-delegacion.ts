import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { Icono } from '@shared/ui/icono/icono';
import { NOMBRE_PERMISO_DELEGADO } from '../../../data/permisos-delegados.data';
import { BorradorDelegacion } from '../../../models/borrador-delegacion.model';
import { PermisosDelegados } from '../../../models/delegacion.model';

@Component({
  selector: 'app-resumen-delegacion',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './resumen-delegacion.html',
  host: { class: 'contents' },
})
export class ResumenDelegacion {
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  readonly borrador = input.required<BorradorDelegacion>();
  readonly hasta = input.required<string>();
  readonly accesos = input.required<{ app: string; nombre: string; perfiles: string }[]>();

  protected readonly PERMISOS = Object.keys(NOMBRE_PERMISO_DELEGADO) as (keyof PermisosDelegados)[];
  protected readonly NOMBRES = NOMBRE_PERMISO_DELEGADO;
  protected readonly tipos = computed(() =>
    this.borrador()
      .tipos.map((t) => this.tiposUsuarioService.nombre(t))
      .join(', '),
  );
}
