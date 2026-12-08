import { Directive, output, signal } from '@angular/core';

const QUIETO = 1000;
const trae = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');

// Recibe los archivos que se sueltan en cualquier parte de la pantalla. Sin esto, el navegador los abriría.
@Directive({
  selector: '[appSuelta]',
  exportAs: 'suelta',
  host: {
    '(window:dragover)': 'sobre($event)',
    '(window:dragleave)': '$event.relatedTarget || encima.set(false)',
    '(window:drop)': 'soltar($event)',
  },
})
export class Suelta {
  readonly soltado = output<File[]>();
  readonly encima = signal(false);
  private espera?: ReturnType<typeof setTimeout>;

  protected sobre(e: DragEvent): void {
    if (!trae(e)) return;
    e.preventDefault();
    e.dataTransfer!.dropEffect = 'copy';
    this.encima.set(true);
    // Al cancelar no siempre avisa: mientras se arrastra, esto se repite sin parar.
    clearTimeout(this.espera);
    this.espera = setTimeout(() => this.encima.set(false), QUIETO);
  }

  protected soltar(e: DragEvent): void {
    this.encima.set(false);
    if (!trae(e)) return;
    e.preventDefault();
    this.soltado.emit([...e.dataTransfer!.files]);
  }
}
