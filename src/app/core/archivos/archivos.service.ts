import { inject, Injectable } from '@angular/core';
import { InterfazService } from '../interfaz/interfaz.service';
import { Archivo, ArchivoElegido } from './archivo.model';
import { FORMATOS } from './formatos.data';

const BASE = 'motor-reglas';
const TABLA = 'archivos';

// Los archivos no caben en localStorage: van en la base del navegador. Solo se agregan: ninguno se borra.
@Injectable({ providedIn: 'root' })
export class ArchivosService {
  private readonly interfazService = inject(InterfazService);
  private base?: Promise<IDBDatabase>;
  private readonly urls = new Map<string, string>();

  async guardar({ archivo, contenido }: ArchivoElegido): Promise<void> {
    const base = await this.abrirBase();
    await new Promise<void>((listo, falla) => {
      const t = base.transaction(TABLA, 'readwrite');
      t.objectStore(TABLA).put(contenido, archivo.id);
      t.oncomplete = () => listo();
      t.onabort = () => falla(new Error('No hay espacio en este navegador para guardar el archivo.'));
    });
  }

  async abrir(a: Archivo): Promise<void> {
    const { seVe } = FORMATOS[a.formato];
    // La pestaña se abre antes de leer el archivo: si no, el navegador la bloquea.
    const pestana = seVe ? window.open('', '_blank') : null;
    const url = await this.url(a.id).catch(() => '');
    if (!url) {
      pestana?.close();
      this.interfazService.avisar('Ese archivo no está en este navegador.', 'peligro');
    } else if (pestana) pestana.location.replace(url);
    else {
      const enlace = document.createElement('a');
      enlace.href = url;
      enlace.download = a.nombre;
      enlace.click();
    }
  }

  private async url(id: string): Promise<string> {
    const ya = this.urls.get(id);
    if (ya) return ya;
    const base = await this.abrirBase();
    const contenido = await new Promise<Blob | undefined>((listo, falla) => {
      const p = base.transaction(TABLA).objectStore(TABLA).get(id);
      p.onsuccess = () => listo(p.result as Blob | undefined);
      p.onerror = () => falla(p.error);
    });
    if (!contenido) return '';
    const url = URL.createObjectURL(contenido);
    this.urls.set(id, url);
    return url;
  }

  private abrirBase(): Promise<IDBDatabase> {
    this.base ??= new Promise<IDBDatabase>((listo, falla) => {
      const p = indexedDB.open(BASE, 1);
      p.onupgradeneeded = () => p.result.createObjectStore(TABLA);
      p.onsuccess = () => listo(p.result);
      p.onerror = () => {
        this.base = undefined;
        falla(new Error('Este navegador no deja guardar archivos.'));
      };
    });
    return this.base;
  }
}
