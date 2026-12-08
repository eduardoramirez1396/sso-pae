import { computed, inject, Injectable } from '@angular/core';
import { Almacen } from '@core/almacenamiento/almacen';
import { ArchivosService } from '@core/archivos/archivos.service';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { cambiosDe } from '@core/auditoria/cambios.util';
import { Cambio } from '@core/auditoria/evento.model';
import { uuid } from '@core/cripto/aleatorio.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { limpio } from '@features/reglas/utils/valor.util';
import { exigirMotivo, MINIMO_MOTIVO, motivoLimpio } from '@shared/utils/motivo.util';
import { estadoNorma } from '../data/estados-norma.data';
import { NORMAS } from '../data/normas.data';
import { TIPOS_NORMA } from '../data/tipos-norma.data';
import { ArchivoNorma, ArchivoNuevo, DatosNorma, Norma } from '../models/norma.model';
import { nombreVersion, vigente } from '../utils/archivo-norma.util';
import { cita, corta, errorNorma, ordenada, palabrasDe } from '../utils/cita.util';

// El catálogo de normas. Empieza con algunas públicas; las demás las agrega quien arma las reglas.
@Injectable({ providedIn: 'root' })
export class NormasService {
  private readonly sesionService = inject(SesionService);
  private readonly bitacoraService = inject(BitacoraService);
  private readonly archivosService = inject(ArchivosService);
  private readonly relojService = inject(RelojService);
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

  errorArchivo(x: ArchivoNuevo, propia = ''): string {
    const actual = vigente(this.norma(propia));
    if (!actual) return '';
    if (actual.huella === x.archivo.huella) return 'Es el mismo archivo que ya está.';
    return motivoLimpio(x.motivo).length < MINIMO_MOTIVO ? 'Escribe por qué cambia el archivo.' : '';
  }

  // Dónde está ya ese mismo archivo: no impide subirlo, pero conviene saberlo.
  yaEsta(x: ArchivoNuevo, propia = ''): string {
    const igual = (a?: ArchivoNorma) => a?.huella === x.archivo.huella;
    const version = this.norma(propia)?.archivos?.find(igual)?.version;
    if (version) return `Es igual a la versión ${version}.`;
    const otra = this.lista().find((n) => n.id !== propia && igual(vigente(n)));
    return otra ? `También está en ${corta(otra)}.` : '';
  }

  async crear(d: Pick<DatosNorma, 'tipo' | 'numero' | 'nombre'> & Partial<DatosNorma>, nuevo?: ArchivoNuevo | null): Promise<Norma> {
    this.sesionService.exigir('REG/REG/MOD');
    const datos: DatosNorma = { enlace: '', palabras: palabrasDe(d.nombre), estado: 'vigente', reemplazo: '', ...d };
    this.revisada(datos);
    if (nuevo) await this.archivosService.guardar(nuevo);
    const n: Norma = { id: uuid(), ...this.revisada(datos), ...(nuevo ? { archivos: [this.version(nuevo)] } : {}) };
    this.almacen.fijar([...this.almacen.valor(), n]);
    this.bitacoraService.registrar({
      accion: 'crear',
      objeto: corta(n),
      url: `/normas/${n.id}`,
      detalle: `Creó la norma: ${n.nombre}.`,
      cambios: this.cambioArchivo(undefined, n),
    });
    return n;
  }

  // Devuelve cómo quedó, para poner al día lo que todavía no se publica.
  async corregir(id: string, d: DatosNorma, nuevo?: ArchivoNuevo | null): Promise<Norma> {
    this.sesionService.exigir('REG/REG/MOD');
    this.revisada(d, id);
    if (nuevo) {
      const error = this.errorArchivo(nuevo, id);
      if (error) throw new Error(error);
      await this.archivosService.guardar(nuevo);
    }
    const antes = this.norma(id);
    if (!antes) throw new Error('Esa norma ya no está en el catálogo.');
    const r = this.revisada(d, id);
    const distinta = cita(antes) !== cita(r);
    const nueva: Norma = {
      ...antes,
      ...r,
      ...(distinta ? { antes: [...new Set([...(antes.antes ?? []), cita(antes)])] } : {}),
      ...(nuevo ? { archivos: [...(antes.archivos ?? []), this.version(nuevo, antes)] } : {}),
    };
    const nombre = (x: string) => (this.norma(x) ? corta(this.norma(x)!) : '');
    const cambios = [
      ...this.cambioArchivo(antes, nueva),
      ...cambiosDe([
        ['Norma', cita(antes), cita(nueva)],
        ['Estado', estadoNorma(antes.estado).t, estadoNorma(nueva.estado).t],
        ['La reemplaza', nombre(antes.reemplazo), nombre(nueva.reemplazo)],
        ['Palabras', antes.palabras.join(', '), nueva.palabras.join(', ')],
        ['Enlace', antes.enlace, nueva.enlace],
      ]),
    ];
    if (!cambios.length) return antes;
    this.almacen.fijar(this.almacen.valor().map((n) => (n.id === id ? nueva : n)));
    const motivo = vigente(nueva)?.motivo;
    this.bitacoraService.registrar({
      accion: nuevo && !motivo ? 'adjuntar' : 'cambiar',
      objeto: corta(nueva),
      url: `/normas/${id}`,
      detalle: !nuevo ? '' : motivo ? `Cambió el archivo. Motivo: ${motivo}.` : 'Subió el archivo.',
      cambios,
    });
    return nueva;
  }

  // Las que todavía no están en el catálogo.
  sumar(l: Norma[]): void {
    const nuevas = l.filter((n) => !this.lista().some((x) => limpio(corta(x)) === limpio(corta(n))));
    if (nuevas.length) this.almacen.fijar([...this.lista(), ...nuevas]);
  }

  quitar(id: string): void {
    this.sesionService.exigir('REG/REG/MOD');
    const n = this.norma(id);
    if (!n) return;
    if (n.archivos?.length) throw new Error('Tiene archivos. Si no sirve, márcala como Ya no rige.');
    this.almacen.fijar(
      this.almacen
        .valor()
        .filter((x) => x.id !== id)
        .map((x) => (x.reemplazo === id ? { ...x, reemplazo: '' } : x)),
    );
    this.bitacoraService.registrar({ accion: 'descartar', objeto: corta(n), detalle: 'Quitó la norma del catálogo.' });
  }

  private version(x: ArchivoNuevo, n?: Norma): ArchivoNorma {
    const s = this.sesionService.actual();
    return {
      ...x.archivo,
      version: (vigente(n)?.version ?? 0) + 1,
      subido: { por: s?.nombre ?? '', sub: s?.sub ?? '', t: this.relojService.ahora() },
      motivo: vigente(n) ? exigirMotivo(x.motivo) : '',
    };
  }

  private cambioArchivo(antes: Norma | undefined, ahora: Norma): Cambio[] {
    const [a, b] = [vigente(antes), vigente(ahora)];
    if (!b || a?.id === b.id) return [];
    return [{ campo: 'Archivo', antes: a ? nombreVersion(a) : '', ahora: nombreVersion(b), archivos: { antes: a, ahora: b } }];
  }

  cargar(l: Norma[]): void {
    this.almacen.fijar(l);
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
