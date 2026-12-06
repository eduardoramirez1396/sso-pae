import { inject, Injectable } from '@angular/core';
import { Bitacora } from './externos';
import { IP_LOCAL } from './idp';
import { Interfaz } from './ui-estado';
import { Vigilante } from './vigilante';

/** Evita que una celda se lea como fórmula al abrirla en una hoja de cálculo. */
function neutralizar(v: string): string {
  return /^[=+\-@]/.test(v) ? `'${v}` : v;
}

/** Nombre de archivo sencillo: Sesiones activas → sesiones-activas. */
export function nombreArchivo(t: string): string {
  return (
    t
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'tabla'
  );
}

/**
 * Exporta datos de una tabla o reporte: archivo CSV (se abre en Excel) o copia al portapapeles.
 * Cada exportación queda en la bitácora.
 */
@Injectable({ providedIn: 'root' })
export class Exportador {
  private readonly bitacora = inject(Bitacora);
  private readonly vig = inject(Vigilante);
  private readonly ui = inject(Interfaz);

  /**
   * Descarga un CSV con BOM (para que Excel lea bien las tildes).
   * @param archivo nombre del archivo sin extensión
   * @param detalle texto para la bitácora; si falta, se usa Exportó la tabla nombre (N filas).
   */
  csv(nombre: string, encabezados: string[], filas: string[][], opciones: { archivo?: string; detalle?: string; unidad?: string; aviso?: string } = {}): void {
    const esc = (v: string) => `"${neutralizar(v ?? '').replaceAll('"', '""')}"`;
    const texto = [encabezados, ...filas].map((f) => f.map(esc).join(',')).join('\n');
    const blob = new Blob(['﻿' + texto], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${opciones.archivo ?? nombreArchivo(nombre) + '-sgi-pae'}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
    this.registrar(opciones.detalle ?? `Exportó la tabla ${nombre} (${filas.length} ${filas.length === 1 ? 'fila' : 'filas'}).`, opciones.unidad);
    this.ui.avisar(opciones.aviso ?? `Se descargó ${nombre} con ${filas.length} ${filas.length === 1 ? 'fila' : 'filas'}.`, 'ok');
  }

  /** Copia las filas separadas por tabulaciones: se pegan tal cual en Excel o en un documento. */
  async copiar(nombre: string, encabezados: string[], filas: string[][], opciones: { detalle?: string; unidad?: string } = {}): Promise<void> {
    const limpio = (v: string) => neutralizar((v ?? '').replace(/[\t\r\n]+/g, ' '));
    const texto = [encabezados, ...filas].map((f) => f.map(limpio).join('\t')).join('\n');
    try {
      await navigator.clipboard.writeText(texto);
    } catch {
      this.ui.avisar('No se pudo copiar. Prueba con Descargar para Excel.', 'peligro');
      return;
    }
    this.registrar(opciones.detalle ?? `Copió la tabla ${nombre} (${filas.length} ${filas.length === 1 ? 'fila' : 'filas'}).`, opciones.unidad);
    this.ui.avisar(`Se copiaron ${filas.length} ${filas.length === 1 ? 'fila' : 'filas'} de ${nombre}. Ya puedes pegarlas.`, 'ok');
  }

  private registrar(detalle: string, unidad?: string): void {
    const actor = this.vig.actor();
    if (!actor) return;
    this.bitacora.registrar({ tipo: 'reporte', actor: actor.nombre, actorSub: actor.sub, unidad: unidad ?? actor.comoOrganizador, ip: IP_LOCAL, detalle, resultado: 'ok' });
  }
}
