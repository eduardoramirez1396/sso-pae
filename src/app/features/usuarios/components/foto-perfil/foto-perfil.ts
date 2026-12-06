import { ChangeDetectionStrategy, Component, input, model, signal } from '@angular/core';
import { Avatar } from '@shared/ui/avatar/avatar';
import { Icono } from '@shared/ui/icono/icono';

const LADO = 256;

const PESO_MAX = 5 * 1024 * 1024;

@Component({
  selector: 'app-foto-perfil',
  imports: [Avatar, Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './foto-perfil.html',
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
