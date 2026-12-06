import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { MotivoEstado } from '@shared/ui/motivo-estado/motivo-estado';
import { EdicionTiposUsuarioService } from '../../../services/edicion-tipos-usuario.service';
import { motivosEstadoTipo } from '../../../utils/motivos-estado.util';
import { PoliticaEditorStore } from '../politica-editor.store';

@Component({
  selector: 'app-cabecera-tipo',
  imports: [Encabezado, MotivoEstado],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cabecera-tipo.html',
  host: { class: 'contents' },
})
export class CabeceraTipo {
  private readonly edicionTiposUsuarioService = inject(EdicionTiposUsuarioService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);
  private readonly vigilanteService = inject(VigilanteService);
  private readonly interfazService = inject(InterfazService);
  protected readonly editor = inject(PoliticaEditorStore);

  protected readonly nombreNuevo = signal<string | null>(null);
  protected readonly cambiando = signal(false);
  protected readonly motivos = computed(() =>
    motivosEstadoTipo(!!this.editor.def()?.inactivo, this.tiposUsuarioService.nombre(this.editor.tipoId())),
  );
  protected readonly problemaNombre = computed(() => {
    const nombre = this.nombreNuevo();
    return nombre === null ? '' : this.tiposUsuarioService.problemaNombre(nombre, this.editor.tipoId());
  });

  protected empezarRenombre(nombre: string): void {
    this.cambiando.set(false);
    this.nombreNuevo.set(nombre);
  }

  protected pedirMotivo(): void {
    this.nombreNuevo.set(null);
    this.cambiando.set(true);
  }

  protected renombrar(): void {
    try {
      const t = this.edicionTiposUsuarioService.renombrar(this.editor.tipoId(), this.nombreNuevo() ?? '', this.vigilanteService.actor()!);
      this.nombreNuevo.set(null);
      this.editor.fijarTitulo();
      this.interfazService.avisar(`Ahora se llama ${t.nombre}.`, 'ok');
    } catch (e) {
      this.interfazService.avisar((e as Error).message, 'peligro');
    }
  }

  protected alternar(motivo: string): void {
    try {
      const nombre = this.tiposUsuarioService.nombre(this.editor.tipoId());
      const activo = this.edicionTiposUsuarioService.alternar(this.editor.tipoId(), motivo, this.vigilanteService.actor()!);
      this.cambiando.set(false);
      const conservan = this.editor.personas() ? ' Quienes lo tienen lo conservan.' : '';
      this.interfazService.avisar(
        activo ? `${nombre} vuelve a ofrecerse.` : `${nombre} ya no se ofrece a usuarios nuevos.${conservan}`,
        activo ? 'ok' : 'info',
      );
    } catch (e) {
      this.interfazService.avisar((e as Error).message, 'peligro');
    }
  }
}
