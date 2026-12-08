import { computed, inject, Injectable } from '@angular/core';
import { Almacen } from '@core/almacenamiento/almacen';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { cambiosDe, conPunto } from '@core/auditoria/cambios.util';
import { AccionEvento, Cambio } from '@core/auditoria/evento.model';
import { uuid } from '@core/cripto/aleatorio.util';
import { isoLocal } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { LUGAR } from '@features/alcances/data/alcances.data';
import { AlcancesService } from '@features/alcances/services/alcances.service';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { Marca } from '@features/reglas/models/regla.model';
import { NORMAL, UNE } from '@features/reglas/utils/contexto.util';
import { limpio } from '@features/reglas/utils/valor.util';
import { exigirMotivo } from '@shared/utils/motivo.util';
import { palabras, parecidas } from '@shared/utils/palabras.util';
import { textoCatalogo } from '@shared/utils/texto.util';
import { AMBITO_NACIONAL } from '@features/catalogos/data/ambito.data';
import { SITUACIONES } from '../data/situaciones.data';
import { Activacion, Situacion } from '../models/situacion.model';
import { activasDe, buscarSituaciones, cubre, dondeActivas, enCurso, textoPeriodo } from '../utils/situacion.util';

// Dicen a qué le pasa, no qué pasa.
const COMUNES = new Set([
  'lugar',
  'zona',
  'zonas',
  'lote',
  'lotes',
  'proveedor',
  'proveedores',
  'colegio',
  'colegios',
  'dias',
  'emergencia',
  'fenomeno',
]);

export type DatosSituacion = Pick<Situacion, 'nombre' | 'descripcion' | 'alcance'>;
export type DatosActivacion = Pick<Activacion, 'ambitos' | 'desde' | 'hasta' | 'sustento'>;

// Al activar una situación no se toca ninguna regla: empiezan a contar los ítems que ya la tenían prevista.
@Injectable({ providedIn: 'root' })
export class SituacionesService {
  private readonly sesionService = inject(SesionService);
  private readonly bitacoraService = inject(BitacoraService);
  private readonly relojService = inject(RelojService);
  private readonly alcancesService = inject(AlcancesService);
  private readonly almacen = new Almacen<Situacion[]>('situaciones', () => SITUACIONES);

  readonly hoy = computed(() => isoLocal(this.relojService.ahoraSig()));
  readonly lista = computed(() => [...this.almacen.valor()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')));
  readonly activas = computed(() => this.lista().filter((s) => activasDe(s, this.hoy()).length));
  readonly nombres = computed(() => [NORMAL, ...this.lista().map((s) => s.nombre)]);

  situacion = (id: string): Situacion | undefined => this.lista().find((s) => s.id === id);

  // Por su nombre, por lo que explica o por a qué le pasa.
  buscar(texto: string, l = this.lista()): Situacion[] {
    return buscarSituaciones(l, texto, (a) => this.alcancesService.de(a).nombre);
  }

  // Las que hoy le tocan a un caso, por su lugar, su lote, su proveedor o su colegio.
  deCaso(donde: Record<string, string>): string[] {
    return this.activas()
      .filter((s) => activasDe(s, this.hoy()).some((a) => cubre(s.alcance, a.ambitos, donde[s.alcance] ?? '')))
      .map((s) => s.nombre);
  }

  // Códigos que ya se escribieron alguna vez, para no volver a teclearlos.
  conocidos(alcance: string): string[] {
    return [
      ...new Set(
        this.lista()
          .filter((s) => s.alcance === alcance)
          .flatMap((s) => s.activaciones.flatMap((a) => a.ambitos)),
      ),
    ].sort();
  }

  errorNombre(nombre: string, propia = ''): string {
    const n = limpio(nombre);
    if (n.length < 4) return 'Escribe al menos 4 letras.';
    if (nombre.includes(UNE.trim())) return `No uses el signo ${UNE.trim()}.`;
    if (n === limpio(NORMAL)) return 'Normal es cuando no pasa nada especial.';
    const otra = this.lista().find((s) => s.id !== propia && limpio(s.nombre) === n);
    return otra ? `La situación ${otra.nombre} ya existe.` : '';
  }

  // Para no tener dos que digan lo mismo. Es un aviso: pueden ser cosas distintas.
  parecida(nombre: string, propia = ''): string {
    const comunes = new Set([...COMUNES, ...this.alcancesService.lista().flatMap((a) => palabras(a.nombre).map((p) => p.limpia))]);
    for (const s of this.lista().filter((x) => x.id !== propia)) {
      const suyas = palabras(`${s.nombre} ${s.descripcion}`);
      const dicha = palabras(nombre).flatMap((p) => suyas.filter((x) => parecidas(x.limpia, p.limpia) && !comunes.has(p.limpia)))[0];
      if (dicha) return `${s.nombre} ya habla de ${dicha.dicha}. Si es lo mismo, usa esa.`;
    }
    return '';
  }

  errorAmbitos(s: Situacion, ambitos: string[]): string {
    const ya = enCurso(s, this.hoy()).flatMap((a) => a.ambitos);
    if (s.alcance === LUGAR && ya.includes(AMBITO_NACIONAL)) return 'Ya está en todo el país.';
    const repetido = ambitos.find((x) => cubre(s.alcance, ya, x));
    return repetido ? `${repetido} ya está en esta situación.` : '';
  }

  errorActivacion(s: Situacion, d: DatosActivacion): string {
    if (!d.ambitos.length) return `Falta: ${this.alcancesService.de(s.alcance).pregunta.toLowerCase()}.`;
    if (!d.desde) return 'Elige desde cuándo.';
    if (d.desde < this.hoy()) return 'No puede empezar antes de hoy.';
    if (d.hasta && d.hasta < d.desde) return 'Debe terminar después de empezar.';
    return this.errorAmbitos(s, d.ambitos) || (d.sustento.trim().length < 5 ? 'Escribe el sustento.' : '');
  }

  crear(d: DatosSituacion): Situacion {
    this.sesionService.exigir('REG/REG/MOD');
    const s: Situacion = { id: uuid(), ...this.revisados(d), activaciones: [] };
    this.almacen.fijar([...this.almacen.valor(), s]);
    this.registrar('crear', s, 'Creó la situación.');
    return s;
  }

  cambiar(id: string, d: DatosSituacion, usada: boolean): void {
    this.sesionService.exigir('REG/REG/MOD');
    const antes = this.existente(id);
    const nuevo = this.revisados(d, id);
    if (usada && nuevo.nombre !== antes.nombre) throw new Error('Hay reglas publicadas con ese nombre.');
    if (antes.activaciones.length && nuevo.alcance !== antes.alcance) throw new Error('Ya se activó antes: no se cambia a qué le pasa.');
    const cambios = cambiosDe([
      ['Nombre', antes.nombre, nuevo.nombre],
      ['Cuándo se activa', antes.descripcion, nuevo.descripcion],
      ['A qué le pasa', this.alcancesService.de(antes.alcance).nombre, this.alcancesService.de(nuevo.alcance).nombre],
    ]);
    if (!cambios.length) return;
    this.mutar(id, (s) => Object.assign(s, nuevo));
    this.registrar('cambiar', { ...antes, ...nuevo }, '', cambios);
  }

  // Cada lugar o lote lleva su propia activación: así se termina en uno sin tocar los demás.
  activar(id: string, d: DatosActivacion, reglas: number): void {
    this.sesionService.exigir('REG/REG/PUB');
    const s = this.existente(id);
    const error = this.errorActivacion(s, d);
    if (error) throw new Error(error);
    const comun = { desde: d.desde, hasta: d.hasta, sustento: d.sustento.trim(), activada: this.marca() };
    const l = d.ambitos.map((x): Activacion => ({ id: uuid(), ambitos: [textoCatalogo(x)], ...comun }));
    this.mutar(id, (x) => x.activaciones.unshift(...l));
    this.registrar(
      'activar',
      s,
      `Activó la situación ${this.donde(s, l)}. ${textoPeriodo(l[0])}. Cambia ${reglas} ${reglas === 1 ? 'regla' : 'reglas'}. Sustento: ${conPunto(comun.sustento)}`,
    );
  }

  terminar(id: string, cuales: string[], motivo: string): void {
    this.sesionService.exigir('REG/REG/PUB');
    const m = exigirMotivo(motivo);
    const s = this.existente(id);
    const l = enCurso(s, this.hoy()).filter((a) => cuales.includes(a.id));
    if (!l.length) throw new Error('La situación ya terminó ahí.');
    const fin = { ...this.marca(), motivo: m };
    this.mutar(id, (x) => x.activaciones.filter((a) => cuales.includes(a.id)).forEach((a) => (a.terminada = fin)));
    this.registrar('desactivar', s, `Terminó la situación ${this.donde(s, l)}. Las reglas vuelven a lo normal. Motivo: ${m}.`);
  }

  cargar(l: Situacion[]): void {
    this.almacen.fijar(l);
  }

  donde = (s: Situacion, l: Activacion[]): string => dondeActivas(this.alcancesService.de(s.alcance), l);

  private existente(id: string): Situacion {
    const s = this.situacion(id);
    if (!s) throw new Error('Esa situación no existe.');
    return s;
  }

  private revisados(d: DatosSituacion, propia = ''): DatosSituacion {
    const error = this.errorNombre(d.nombre, propia);
    if (error) throw new Error(error);
    if (!this.alcancesService.alcance(d.alcance)) throw new Error('Elige a qué le pasa.');
    return { nombre: textoCatalogo(d.nombre), descripcion: textoCatalogo(d.descripcion), alcance: d.alcance };
  }

  private marca(): Marca {
    const s = this.sesionService.actual();
    return { por: s?.nombre ?? '', sub: s?.sub ?? '', t: this.relojService.ahora() };
  }

  private mutar(id: string, fn: (s: Situacion) => void): void {
    this.almacen.mutar((l) => fn(l.find((x) => x.id === id)!));
  }

  private registrar(accion: AccionEvento, s: Situacion, detalle: string, cambios?: Cambio[]): void {
    this.bitacoraService.registrar({ accion, objeto: s.nombre, url: `/situaciones/${s.id}`, detalle, ...(cambios ? { cambios } : {}) });
  }
}
