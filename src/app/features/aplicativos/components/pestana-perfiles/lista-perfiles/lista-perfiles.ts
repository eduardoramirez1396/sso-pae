import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Icono } from '@shared/ui/icono/icono';
import { PerfilEditorStore } from '../perfil-editor.store';

@Component({
  selector: 'app-lista-perfiles',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './lista-perfiles.html',
  host: { class: 'contents' },
})
export class ListaPerfiles {
  protected readonly editor = inject(PerfilEditorStore);
}
