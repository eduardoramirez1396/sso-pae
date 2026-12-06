import { ChangeDetectionStrategy, Component, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { BorradoresService } from '@core/navegacion/borradores.service';
import { AccionesService } from '@features/confirmaciones/services/acciones.service';
import { EdicionAplicativoService } from '../../services/edicion-aplicativo.service';
import { ArbolEstructura } from './arbol-estructura/arbol-estructura';
import { DetalleNodo } from './detalle-nodo/detalle-nodo';
import { EstructuraEditorStore } from './estructura-editor.store';
import { FormularioNodo } from './formulario-nodo/formulario-nodo';
import { CORTO_NIVEL, NOMBRE_NIVEL, TONO_NIVEL } from './nivel.data';

@Component({
  selector: 'app-pestana-estructura',
  imports: [ArbolEstructura, DetalleNodo, FormularioNodo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pestana-estructura.html',
  providers: [EstructuraEditorStore],
})
export class PestanaEstructura {
  private readonly edicionAplicativoService = inject(EdicionAplicativoService);
  private readonly borradoresService = inject(BorradoresService);
  private readonly accionesService = inject(AccionesService);
  private readonly router = inject(Router);
  protected readonly editor = inject(EstructuraEditorStore);

  readonly app = input.required<string>();
  private readonly detalle = viewChild<ElementRef<HTMLElement>>('detalle');

  protected readonly TONO_NIVEL = TONO_NIVEL;
  protected readonly CORTO_NIVEL = CORTO_NIVEL;
  protected readonly NOMBRE_NIVEL = NOMBRE_NIVEL;
  protected readonly descartando = signal(false);

  constructor() {
    this.editor.conectar(this.app);
  }

  protected elegir(ruta: string): void {
    this.editor.elegir(ruta);
    if (window.innerWidth < 1024)
      setTimeout(() => this.detalle()?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30);
  }

  protected descartar(): void {
    this.edicionAplicativoService.descartarEstructura(this.editor.app());
    this.descartando.set(false);
    this.editor.sel.set('');
    this.editor.modo.set('ver');
  }

  protected revisar(): void {
    const id = this.borradoresService.guardar('estructura', {
      app: this.editor.app(),
      modulos: this.editor.mods(),
      cambios: this.editor.cambios(),
    });
    void this.router.navigateByUrl(this.accionesService.url('guardar-estructura', id));
  }
}
