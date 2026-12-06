import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { Icono } from '@shared/ui/icono/icono';
import { PoliticasService } from '../../services/politicas.service';

@Component({
  selector: 'app-tipos-usuario',
  imports: [Icono, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tipos-usuario.html',
  host: { class: 'block min-w-0' },
})
export class TiposUsuario {
  private readonly tiposUsuarioService = inject(TiposUsuarioService);
  private readonly politicasService = inject(PoliticasService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly vigilanteService = inject(VigilanteService);

  protected readonly puede = computed(() => this.vigilanteService.contexto().permisos.has('politicas.publicar'));
  protected readonly filas = computed(() => {
    const personas = this.consultaUsuariosService.identidades().filter((i) => i.estado !== 'baja');
    return this.tiposUsuarioService
      .tipos()
      .map((tipo) => ({
        tipo,
        politica: this.politicasService.politica(tipo.id),
        personas: personas.filter((i) => i.tipo === tipo.id).length,
      }))
      .sort((a, b) => Number(!!a.tipo.inactivo) - Number(!!b.tipo.inactivo));
  });
}
