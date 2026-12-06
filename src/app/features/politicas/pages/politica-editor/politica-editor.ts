import { ChangeDetectionStrategy, Component, inject, input, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { MIGA_TIPOS_USUARIO } from '@features/catalogos/data/migas.data';
import { AvisoSoloLectura } from './aviso-solo-lectura/aviso-solo-lectura';
import { CabeceraTipo } from './cabecera-tipo/cabecera-tipo';
import { CambiosPolitica } from './cambios-politica/cambios-politica';
import { CompararVersiones } from './comparar-versiones/comparar-versiones';
import { DatosTipo } from './datos-tipo/datos-tipo';
import { FormularioPolitica } from './formulario-politica/formulario-politica';
import { HistorialPolitica } from './historial-politica/historial-politica';
import { PoliticaEditorStore } from './politica-editor.store';

@Component({
  selector: 'app-politica-editor',
  imports: [AvisoSoloLectura, CabeceraTipo, CambiosPolitica, CompararVersiones, DatosTipo, FormularioPolitica, HistorialPolitica],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './politica-editor.html',
  providers: [PoliticaEditorStore],
})
export class PoliticaEditor implements OnInit {
  private readonly router = inject(Router);
  protected readonly editor = inject(PoliticaEditorStore);

  readonly tipo = input.required<string>();

  constructor() {
    this.editor.conectar(this.tipo);
  }

  ngOnInit(): void {
    const a = this.editor.actual();
    if (!a) {
      void this.router.navigateByUrl(MIGA_TIPOS_USUARIO.url);
      return;
    }
    this.editor.b.set({ ...structuredClone(a), primeraClave: a.primeraClave ?? 'enlace' });
    const vs = this.editor.versiones();
    this.editor.hasta.set(a.version);
    this.editor.desde.set(vs[1]?.version ?? a.version);
    this.editor.fijarTitulo();
  }
}
