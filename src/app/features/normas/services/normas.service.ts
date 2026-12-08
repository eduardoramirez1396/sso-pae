import { computed, inject, Injectable } from '@angular/core';
import { Almacen } from '@core/almacenamiento/almacen';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { cambiosDe } from '@core/auditoria/cambios.util';
import { uuid } from '@core/cripto/aleatorio.util';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { estadoNorma } from '../data/estados-norma.data';
import { NORMAS } from '../data/normas.data';
import { TIPOS_NORMA } from '../data/tipos-norma.data';
import { DatosNorma, Norma } from '../models/norma.model';
import { cita, corta, errorNorma, ordenada, palabrasDe } from '../utils/cita.util';

// El catálogo de normas. Empieza con algunas públicas; las demás las agrega quien arma las reglas.
@Injectable({ providedIn: 'root' })
export class NormasService {
  private readonly sesionService = inject(SesionService);
  private readonly bitacoraService = inject(BitacoraService);
  private readonly almacen = new Almacen<Norma[]>('normas', () => NORMAS);

  readonly lista = this.almacen.valor.asReadonly();
  readonly tipos = computed(() => [...new Set([...TIPOS_NORMA.map((t) => t.t), ...this.lista().map((n) => n.tipo)])]);

  norma(id: string): Norma | undefined {
    return this.lista().find((n) => n.id === id);
  }

  error(d: Pick<DatosNorma, 'tipo' | 'numero' | 'nombre'> & { enlace?: string }, propia = ''): string {
    const error = errorNorma(
      d,
      this.lista().filter((n) => n.id !== propia),
    );
    return (
      error || (d.enlace?.trim() && !/^https?:\/\/[^\s]+\.[^\s]+$/i.test(d.enlace.trim()) ? 'El enlace debe empezar con https://' : '')
    );
  }

  crear(d: Pick<DatosNorma, 'tipo' | 'numero' | 'nombre'> & Partial<DatosNorma>): Norma {
    this.sesionService.exigir('REG/REG/MOD');
    const n: Norma = {
      id: uuid(),
      ...this.revisada({ enlace: '', palabras: palabrasDe(d.nombre), estado: 'vigente', reemplazo: '', ...d }),
    };
    this.almacen.fijar([...this.almacen.valor(), n]);
    this.bitacoraService.registrar({ accion: 'crear', objeto: corta(n), url: `/normas/${n.id}`, detalle: `Creó la norma: ${n.nombre}.` });
    return n;
  }

  // Devuelve cómo quedó, para poner al día lo que todavía no se publica.
  corregir(id: string, d: DatosNorma): Norma {
    this.sesionService.exigir('REG/REG/MOD');
    const antes = this.norma(id);
    if (!antes) throw new Error('Esa norma ya no está en el catálogo.');
    const r = this.revisada(d, id);
    const distinta = cita(antes) !== cita(r);
    const nueva: Norma = { ...antes, ...r, ...(distinta ? { antes: [...new Set([...(antes.antes ?? []), cita(antes)])] } : {}) };
    const nombre = (x: string) => (this.norma(x) ? corta(this.norma(x)!) : '');
    const cambios = cambiosDe([
      ['Norma', cita(antes), cita(nueva)],
      ['Estado', estadoNorma(antes.estado).t, estadoNorma(nueva.estado).t],
      ['La reemplaza', nombre(antes.reemplazo), nombre(nueva.reemplazo)],
      ['Palabras', antes.palabras.join(', '), nueva.palabras.join(', ')],
      ['Enlace', antes.enlace, nueva.enlace],
    ]);
    if (!cambios.length) return antes;
    this.almacen.fijar(this.almacen.valor().map((n) => (n.id === id ? nueva : n)));
    this.bitacoraService.registrar({ accion: 'cambiar', objeto: corta(nueva), url: `/normas/${id}`, detalle: '', cambios });
    return nueva;
  }

  quitar(id: string): void {
    this.sesionService.exigir('REG/REG/MOD');
    const n = this.norma(id);
    if (!n) return;
    this.almacen.fijar(
      this.almacen
        .valor()
        .filter((x) => x.id !== id)
        .map((x) => (x.reemplazo === id ? { ...x, reemplazo: '' } : x)),
    );
    this.bitacoraService.registrar({ accion: 'descartar', objeto: corta(n), detalle: 'Quitó la norma del catálogo.' });
  }

  private revisada(d: DatosNorma, propia = ''): DatosNorma {
    const error = this.error(d, propia);
    if (error) throw new Error(error);
    return {
      ...ordenada({ tipo: d.tipo, numero: d.numero, nombre: d.nombre }),
      enlace: d.enlace.trim(),
      palabras: [...new Set(d.palabras.map((p) => p.trim().toLocaleLowerCase('es')).filter(Boolean))],
      estado: d.estado,
      reemplazo: d.estado === 'derogada' ? d.reemplazo : '',
    };
  }
}
