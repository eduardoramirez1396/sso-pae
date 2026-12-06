import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TIPOS_DOCUMENTO } from '@features/usuarios/data/persona.data';
import { TipoDocumento } from '@features/usuarios/models/identidad.model';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';

@Component({
  selector: 'app-tipos-documento',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tipos-documento.html',
  host: { class: 'contents' },
})
export class TiposDocumento {
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);

  protected readonly TIPOS_DOCUMENTO = TIPOS_DOCUMENTO;

  protected personas(id: TipoDocumento): number {
    return this.consultaUsuariosService.identidades().filter((i) => i.estado !== 'baja' && i.tipoDocumento === id).length;
  }
}
