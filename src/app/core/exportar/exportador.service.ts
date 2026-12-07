import { inject, Injectable } from '@angular/core';
import { BitacoraService } from '../auditoria/bitacora.service';
import { InterfazService } from '../interfaz/interfaz.service';
import { neutralizar, nombreArchivo } from './archivo.util';

const filasDe = (n: number) => `${n} ${n === 1 ? 'fila' : 'filas'}`;

@Injectable({ providedIn: 'root' })
export class ExportadorService {
  private readonly bitacoraService = inject(BitacoraService);
  private readonly interfazService = inject(InterfazService);

  csv(nombre: string, encabezados: string[], filas: string[][]): void {
    const esc = (v: string) => `"${neutralizar(v ?? '').replaceAll('"', '""')}"`;
    const texto = [encabezados, ...filas].map((f) => f.map(esc).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + texto], { type: 'text/csv;charset=utf-8' }));
    a.download = `${nombreArchivo(nombre)}-motor-de-reglas.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
    this.registrar('Descargó', nombre, filas.length);
    this.interfazService.avisar(`Se descargó ${nombre} con ${filasDe(filas.length)}.`, 'ok');
  }

  async copiar(nombre: string, encabezados: string[], filas: string[][]): Promise<void> {
    const limpio = (v: string) => neutralizar((v ?? '').replace(/[\t\r\n]+/g, ' '));
    const texto = [encabezados, ...filas].map((f) => f.map(limpio).join('\t')).join('\n');
    try {
      await navigator.clipboard.writeText(texto);
    } catch {
      this.interfazService.avisar('No se pudo copiar. Prueba con Descargar para Excel.', 'peligro');
      return;
    }
    this.registrar('Copió', nombre, filas.length);
    this.interfazService.avisar(`Se copiaron ${filasDe(filas.length)} de ${nombre}. Ya puedes pegarlas.`, 'ok');
  }

  private registrar(verbo: string, nombre: string, n: number): void {
    this.bitacoraService.registrar({ accion: 'exportar', objeto: nombre, detalle: `${verbo} ${filasDe(n)}.` });
  }
}
