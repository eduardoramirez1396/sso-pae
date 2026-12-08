import { ChangeDetectionStrategy, Component, computed, inject, input, model, signal } from '@angular/core';
import { leerArchivo } from '@core/archivos/archivo.util';
import { ArchivosService } from '@core/archivos/archivos.service';
import { EXTENSIONES } from '@core/archivos/formatos.data';
import { Icono } from '@shared/ui/icono/icono';
import { mensajeError } from '@shared/utils/mensaje-error.util';
import { ArchivoNorma, ArchivoNuevo, Norma } from '../../models/norma.model';
import { NormasService } from '../../services/normas.service';
import { subido, tipoYPeso, vigente } from '../../utils/archivo-norma.util';

// Dónde está el texto de la norma: su archivo y su enlace.
@Component({
  selector: 'app-documento-norma',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'contents',
    // Si se suelta el archivo fuera del recuadro, el navegador lo abriría y se perdería lo escrito.
    '(window:dragover)': '$event.preventDefault()',
    '(window:drop)': '$event.preventDefault()',
  },
  templateUrl: './documento-norma.html',
})
export class DocumentoNorma {
  private readonly normasService = inject(NormasService);
  private readonly archivosService = inject(ArchivosService);

  readonly norma = input<Norma>();
  readonly edita = input(false);
  readonly enlace = model.required<string>();
  readonly nuevo = model.required<ArchivoNuevo | null>();

  protected readonly EXTENSIONES = EXTENSIONES;
  protected readonly fallo = signal('');
  protected readonly leyendo = signal(false);
  protected readonly encima = signal(false);

  protected readonly actual = computed(() => {
    const a = vigente(this.norma());
    return a && subido(a);
  });
  protected readonly elegido = computed(() => {
    const x = this.nuevo();
    return x && { nombre: x.archivo.nombre, detalle: tipoYPeso(x.archivo), ya: this.normasService.yaEsta(x, this.norma()?.id) };
  });

  protected abrir(a: ArchivoNorma): void {
    void this.archivosService.abrir(a);
  }

  protected soltar(e: DragEvent): void {
    e.preventDefault();
    this.encima.set(false);
    void this.elegir(e.dataTransfer?.files);
  }

  protected async elegir(l: FileList | null | undefined): Promise<void> {
    const f = l?.[0];
    if (!f) return;
    this.fallo.set('');
    this.leyendo.set(true);
    try {
      this.nuevo.set({ ...(await leerArchivo(f)), motivo: this.nuevo()?.motivo ?? '' });
    } catch (e) {
      this.fallo.set(mensajeError(e));
    } finally {
      this.leyendo.set(false);
    }
  }

  protected ponerMotivo(motivo: string): void {
    this.nuevo.update((x) => x && { ...x, motivo });
  }
}
