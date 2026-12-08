import { inject, Injectable } from '@angular/core';
import { Proceso } from '@features/procesos/models/proceso.model';
import { ProcesosService } from '@features/procesos/services/procesos.service';
import { Regla } from '@features/reglas/models/regla.model';
import { ReglasService } from '@features/reglas/services/reglas.service';
import { limpio } from '@features/reglas/utils/valor.util';
import { principal, ultima } from '@features/reglas/utils/version.util';
import { coincide, porque } from '@shared/utils/palabras.util';
import { ArchivoNuevo, DatosNorma, Recomendada, Respaldo } from '../models/norma.model';
import { cita } from '../utils/cita.util';
import { escribirSustento, leerSustento } from '../utils/sustento.util';
import { NormasService } from './normas.service';

const MAXIMO = 3;
const PROPIAS = 2;
const DEL_PROCESO = 2;

// Dónde se usa cada norma y cuáles conviene recomendar.
@Injectable({ providedIn: 'root' })
export class UsoNormasService {
  private readonly normasService = inject(NormasService);
  private readonly reglasService = inject(ReglasService);
  private readonly procesosService = inject(ProcesosService);

  // Primero las que hablan de lo mismo que la regla, después lo que ya usa el proceso y al final las de su tema.
  recomendar(tema: string, proceso: string, puestas: Respaldo[], regla = ''): Recomendada[] {
    const nombre = this.procesosService.proceso(proceso)?.nombre ?? '';
    const clave = (r: Respaldo) => r.norma ?? limpio(r.texto);
    const ya = new Set(puestas.map(clave));
    const normas = this.normasService
      .lista()
      .filter((n) => n.estado !== 'derogada')
      .map((n) => ({ n, suyo: coincide(tema, n.palabras), comun: coincide(nombre, n.palabras) }))
      .filter((x) => x.suyo.puntos + x.comun.puntos && !ya.has(x.n.id))
      .sort(
        (a, b) =>
          b.suyo.puntos - a.suyo.puntos ||
          b.comun.puntos - a.comun.puntos ||
          Number(b.n.estado === 'vigente') - Number(a.n.estado === 'vigente'),
      )
      .map((x) => ({
        norma: x.n.id,
        texto: cita(x.n),
        parte: '',
        propia: x.suyo.puntos > 0,
        porque: x.suyo.puntos ? porque(x.suyo.dichas) : porque(x.comun.dichas, 'el proceso'),
      }));
    const suyas = this.delProceso(proceso, regla).filter((r) => !ya.has(clave(r)));
    const l: Recomendada[] = [...normas.filter((x) => x.propia).slice(0, PROPIAS), ...suyas.slice(0, DEL_PROCESO), ...normas];
    return l.filter((r, i) => l.findIndex((x) => clave(x) === clave(r)) === i).slice(0, MAXIMO);
  }

  reglas(norma: string): Regla[] {
    const usa = (s: string) => this.leer(s).some((r) => r.norma === norma);
    return this.reglasService
      .lista()
      .filter((r) => [ultima(r), principal(r, this.reglasService.hoy())].some((v) => usa(v.contenido.sustento)));
  }

  procesos(norma: string): Proceso[] {
    return this.procesosService.lista().filter((p) => this.leer(p.sustento).some((r) => r.norma === norma));
  }

  // En qué reglas saldría como sugerencia con esas palabras.
  saldria(palabras: string[]): string[] {
    return this.reglasService
      .lista()
      .filter((r) => coincide(this.tema(r), palabras).puntos)
      .map((r) => r.codigo);
  }

  // Los procesos y los borradores toman la cita corregida; lo publicado no se toca.
  async corregir(id: string, d: DatosNorma, nuevo?: ArchivoNuevo | null): Promise<void> {
    await this.normasService.corregir(id, d, nuevo);
    const alDia = (s: string) => {
      const l = this.leer(s);
      return l.some((r) => r.norma === id) ? escribirSustento(l, this.normasService.lista()) : s;
    };
    this.procesosService.corregirSustentos(alDia);
    this.reglasService.corregirSustentos(alDia);
  }

  quitar(id: string): void {
    if (this.reglas(id).length || this.procesos(id).length) throw new Error('Todavía se usa.');
    this.normasService.quitar(id);
  }

  leer(sustento: string): Respaldo[] {
    return leerSustento(sustento, this.normasService.lista());
  }

  private tema(r: Regla): string {
    const c = ultima(r).contenido;
    return [this.procesosService.proceso(r.proceso)?.nombre, c.nombre, c.descripcion, c.categoria].join(' ');
  }

  private delProceso(proceso: string, regla: string): Recomendada[] {
    const propias = this.leer(this.procesosService.proceso(proceso)?.sustento ?? '').map((r) => ({ ...r, porque: 'Es del proceso' }));
    const usos = new Map<string, { r: Respaldo; n: number }>();
    this.reglasService
      .deProceso(proceso)
      .filter((r) => r.codigo !== regla)
      .flatMap((r) => this.leer(ultima(r).contenido.sustento))
      .forEach((r) => {
        const k = r.norma ?? limpio(r.texto);
        usos.set(k, { r: { ...r, parte: '' }, n: (usos.get(k)?.n ?? 0) + 1 });
      });
    const deReglas = [...usos.values()]
      .sort((a, b) => b.n - a.n)
      .map(({ r, n }) => ({ ...r, porque: n === 1 ? 'La usa otra regla del proceso' : `La usan ${n} reglas del proceso` }));
    return [...propias, ...deReglas].filter((r) => this.normasService.norma(r.norma ?? '')?.estado !== 'derogada');
  }
}
