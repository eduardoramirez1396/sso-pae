import { inject, Injectable } from '@angular/core';
import { ACTOR_ACTUAL } from '../auditoria/actor-actual.token';
import { BitacoraService } from '../auditoria/bitacora.service';
import { IP_LOCAL } from '../config/sistema.config';
import { InterfazService } from '../interfaz/interfaz.service';
import { neutralizar, nombreArchivo } from './archivo.util';

@Injectable({ providedIn: 'root' })
export class ExportadorService {
  private readonly bitacoraService = inject(BitacoraService);
  private readonly actorActual = inject(ACTOR_ACTUAL);
  private readonly interfazService = inject(InterfazService);

  csv(
    nombre: string,
    encabezados: string[],
    filas: string[][],
    opciones: { archivo?: string; detalle?: string; unidad?: string; aviso?: string } = {},
  ): void {
    const esc = (v: string) => `"${neutralizar(v ?? '').replaceAll('"', '""')}"`;
    const texto = [encabezados, ...filas].map((f) => f.map(esc).join(',')).join('\n');
    const blob = new Blob(['﻿' + texto], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${opciones.archivo ?? nombreArchivo(nombre) + '-sgi-pae'}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
    this.registrar(
      opciones.detalle ?? `Exportó la tabla ${nombre} (${filas.length} ${filas.length === 1 ? 'fila' : 'filas'}).`,
      opciones.unidad,
    );
    this.interfazService.avisar(
      opciones.aviso ?? `Se descargó ${nombre} con ${filas.length} ${filas.length === 1 ? 'fila' : 'filas'}.`,
      'ok',
    );
  }

  async copiar(
    nombre: string,
    encabezados: string[],
    filas: string[][],
    opciones: { detalle?: string; unidad?: string } = {},
  ): Promise<void> {
    const limpio = (v: string) => neutralizar((v ?? '').replace(/[\t\r\n]+/g, ' '));
    const texto = [encabezados, ...filas].map((f) => f.map(limpio).join('\t')).join('\n');
    try {
      await navigator.clipboard.writeText(texto);
    } catch {
      this.interfazService.avisar('No se pudo copiar. Prueba con Descargar para Excel.', 'peligro');
      return;
    }
    this.registrar(
      opciones.detalle ?? `Copió la tabla ${nombre} (${filas.length} ${filas.length === 1 ? 'fila' : 'filas'}).`,
      opciones.unidad,
    );
    this.interfazService.avisar(
      `Se copiaron ${filas.length} ${filas.length === 1 ? 'fila' : 'filas'} de ${nombre}. Ya puedes pegarlas.`,
      'ok',
    );
  }

  private registrar(detalle: string, unidad?: string): void {
    const actor = this.actorActual();
    if (!actor) return;
    this.bitacoraService.registrar({
      tipo: 'reporte',
      actor: actor.nombre,
      actorSub: actor.sub,
      unidad: unidad ?? actor.comoOrganizador,
      ip: IP_LOCAL,
      detalle,
      resultado: 'ok',
    });
  }
}
