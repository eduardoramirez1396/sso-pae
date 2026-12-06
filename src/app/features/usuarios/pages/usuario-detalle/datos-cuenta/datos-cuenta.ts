import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { fecha } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { CatalogosService } from '@features/catalogos/services/catalogos.service';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { Avatar } from '@shared/ui/avatar/avatar';
import { Ayuda } from '@shared/ui/ayuda/ayuda';
import { AYUDA } from '@shared/ui/ayuda/textos-ayuda.data';
import { Icono } from '@shared/ui/icono/icono';
import { Identidad } from '../../../models/identidad.model';
import { TiposUsuarioService } from '../../../services/tipos-usuario.service';
import { estadoTexto, estadoTono } from '../../../utils/estado-cuenta.util';
import { celularTexto, documentoTexto, textoSexo } from '../../../utils/nombre.util';
import { edad } from '../../../utils/persona.util';
import { UsuarioDetalleStore } from '../usuario-detalle.store';

@Component({
  selector: 'app-datos-cuenta',
  imports: [Avatar, Ayuda, Icono, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './datos-cuenta.html',
  host: { class: 'contents' },
})
export class DatosCuenta {
  private readonly permisosService = inject(PermisosService);
  private readonly vigilanteService = inject(VigilanteService);
  private readonly relojService = inject(RelojService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);
  protected readonly catalogosService = inject(CatalogosService);
  protected readonly ficha = inject(UsuarioDetalleStore);

  protected readonly AYUDA = AYUDA;
  protected readonly tipoNombre = this.tiposUsuarioService.nombre;
  protected readonly esExterno = this.tiposUsuarioService.esExterno;
  protected readonly fecha = fecha;
  protected readonly puedeEditar = computed(
    () =>
      !!this.ficha.persona() &&
      this.ficha.persona()!.estado !== 'baja' &&
      this.permisosService.puede(this.ficha.actor(), 'identidades.editar', this.ficha.persona()!),
  );
  protected readonly puedePolitica = computed(() => this.vigilanteService.contexto().permisos.has('politicas.ver'));
  protected readonly documento = documentoTexto;
  protected readonly celular = celularTexto;
  protected readonly estado = estadoTexto;
  protected readonly tono = estadoTono;

  protected sexoEdad(i: Identidad): string {
    const e = edad(i.nacimiento, this.relojService.ahora());
    return [textoSexo(i.sexo), e !== null ? `${e} años` : ''].filter(Boolean).join(' · ');
  }
}
