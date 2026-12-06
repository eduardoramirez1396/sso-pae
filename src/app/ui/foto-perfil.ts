import { ChangeDetectionStrategy, Component, input, model, signal } from '@angular/core';
import { Avatar } from './comunes';
import { Icono } from './icono';

/** Lado de la foto guardada: basta para cualquier avatar y pesa poco (unos 15 KB). */
const LADO = 256;
const PESO_MAX = 5 * 1024 * 1024;

/**
 * Foto de la persona: se elige o se arrastra una imagen, se recorta al centro en cuadrado
 * y se reduce antes de guardarla. Sin foto se ven sus iniciales.
 */
@Component({
  selector: 'app-foto-perfil',
  imports: [Avatar, Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex items-center gap-4">
      <div
        class="relative shrink-0 rounded-full transition-shadow"
        [class.ring-4]="sobre()"
        [class.ring-marca-200]="sobre()"
        (dragover)="$event.preventDefault(); sobre.set(true)"
        (dragleave)="sobre.set(false)"
        (drop)="soltar($event)"
      >
        <app-avatar [nombre]="nombre() || '?'" [foto]="foto() || undefined" [tam]="72" />
        <label class="absolute -right-1 -bottom-1 inline-flex size-7 cursor-pointer items-center justify-center rounded-full border border-linea bg-white text-tinta-2 shadow-sm hover:text-marca-700" [for]="idCampo()" title="Elegir foto">
          <app-icono n="camara" [tam]="14" />
        </label>
      </div>
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-2">
          <label class="btn btn-sm cursor-pointer has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-marca-500/50">
            <input type="file" class="sr-only" [id]="idCampo()" accept="image/jpeg,image/png,image/webp" (change)="elegir($event)" />
            <app-icono n="camara" [tam]="14" /> {{ foto() ? 'Cambiar foto' : 'Subir foto' }}
          </label>
          @if (foto()) {
            <button type="button" class="btn btn-sm" (click)="quitar()">Quitar</button>
          }
        </div>
        @if (error()) {
          <p class="error-campo" role="alert">{{ error() }}</p>
        } @else {
          <p class="mt-1 text-[12px] text-tenue">Opcional. JPG, PNG o WEBP de hasta 5 MB. También puedes arrastrarla al círculo. Se recorta en cuadrado.</p>
        }
      </div>
    </div>
  `,
})
export class FotoPerfil {
  readonly foto = model<string>('');
  readonly nombre = input('');
  readonly idCampo = input('foto');
  protected readonly sobre = signal(false);
  protected readonly error = signal('');

  protected elegir(e: Event): void {
    const caja = e.target as HTMLInputElement;
    const f = caja.files?.[0];
    caja.value = '';
    if (f) void this.procesar(f);
  }
  protected soltar(e: DragEvent): void {
    e.preventDefault();
    this.sobre.set(false);
    const f = e.dataTransfer?.files?.[0];
    if (f) void this.procesar(f);
  }
  protected quitar(): void {
    this.error.set('');
    this.foto.set('');
  }

  private async procesar(f: File): Promise<void> {
    this.error.set('');
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return this.error.set('Elige una imagen JPG, PNG o WEBP.');
    if (f.size > PESO_MAX) return this.error.set('La imagen pesa más de 5 MB. Elige una más liviana.');
    try {
      const img = await createImageBitmap(f);
      const lado = Math.min(img.width, img.height);
      if (lado < 64) {
        img.close();
        return this.error.set('La imagen es muy pequeña. Usa una de al menos 64 × 64 píxeles.');
      }
      const lienzo = document.createElement('canvas');
      lienzo.width = lienzo.height = LADO;
      const ctx = lienzo.getContext('2d')!;
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, LADO, LADO);
      ctx.drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, LADO, LADO);
      img.close();
      this.foto.set(lienzo.toDataURL('image/jpeg', 0.85));
    } catch {
      this.error.set('No se pudo leer la imagen. Prueba con otra.');
    }
  }
}
