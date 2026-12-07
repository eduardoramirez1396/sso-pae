import { computed, inject, Injectable } from '@angular/core';
import { Almacen } from '@core/almacenamiento/almacen';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { AccionEvento } from '@core/auditoria/evento.model';
import { uuid } from '@core/cripto/aleatorio.util';
import { isoLocal } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { Marca } from '@features/reglas/models/regla.model';
import { NORMAL } from '@features/reglas/utils/contexto.util';
import { limpio } from '@features/reglas/utils/valor.util';
import { exigirMotivo } from '@shared/utils/motivo.util';
import { textoCatalogo } from '@shared/utils/texto.util';
import { Activacion, Situacion } from '../models/situacion.model';
import { enCurso, estaActiva, textoAmbitos, textoPeriodo } from '../utils/situacion.util';

export type DatosSituacion = Pick<Situacion, 'nombre' | 'descripcion'>;
export type DatosActivacion = Pick<Activacion, 'ambitos' | 'desde' | 'hasta' | 'sustento'>;

// Al activar una situación no se toca ninguna regla: empiezan a contar los ítems que ya la tenían prevista.
@Injectable({ providedIn: 'root' })
export class SituacionesService {
  private readonly sesionService = inject(SesionService);
  private readonly bitacoraService = inject(BitacoraService);
  private readonly relojService = inject(RelojService);
  private readonly almacen = new Almacen<Situacion[]>('situaciones', () => []);

  readonly hoy = computed(() => isoLocal(this.relojService.ahoraSig()));
  readonly lista = computed(() => [...this.almacen.valor()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')));
  readonly activas = computed(() => this.lista().filter((s) => estaActiva(s, this.hoy())));
  readonly nombres = computed(() => [NORMAL, ...this.lista().map((s) => s.nombre)]);

  situacion = (id: string): Situacion | undefined => this.lista().find((s) => s.id === id);

  errorNombre(nombre: string, propia = ''): string {
    const n = limpio(nombre);
    if (n.length < 4) return 'Escribe al menos 4 letras.';
    if (n === limpio(NORMAL)) return 'Normal es cuando no pasa nada especial.';
    const otra = this.lista().find((s) => s.id !== propia && limpio(s.nombre) === n);
    return otra ? `La situación ${otra.nombre} ya existe.` : '';
  }

  errorActivacion(d: DatosActivacion): string {
    if (!d.ambitos.length) return 'Elige dónde.';
    if (!d.desde) return 'Elige desde cuándo.';
    if (d.desde < this.hoy()) return 'No puede empezar antes de hoy.';
    if (d.hasta && d.hasta < d.desde) return 'Debe terminar después de empezar.';
    return d.sustento.trim().length < 5 ? 'Escribe el sustento.' : '';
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
    if (usada && nuevo.nombre !== antes.nombre) throw new Error('Hay reglas que la usan con ese nombre.');
    const cambios = [
      ...(antes.nombre === nuevo.nombre ? [] : [`Nombre: ${antes.nombre} → ${nuevo.nombre}`]),
      ...(antes.descripcion === nuevo.descripcion
        ? []
        : [`Descripción: ${antes.descripcion || 'vacío'} → ${nuevo.descripcion || 'vacío'}`]),
    ];
    if (!cambios.length) return;
    this.mutar(id, (s) => Object.assign(s, nuevo));
    this.registrar('cambiar', { ...antes, ...nuevo }, `${cambios.join('. ')}.`);
  }

  activar(id: string, d: DatosActivacion, reglas: number): void {
    this.sesionService.exigir('REG/REG/PUB');
    const s = this.existente(id);
    if (enCurso(s, this.hoy())) throw new Error('Ya está activa. Primero termínala.');
    const error = this.errorActivacion(d);
    if (error) throw new Error(error);
    const a: Activacion = { id: uuid(), ...d, sustento: d.sustento.trim(), activada: this.marca() };
    this.mutar(id, (x) => x.activaciones.unshift(a));
    this.registrar(
      'activar',
      s,
      `Activó la situación en ${textoAmbitos(a)}. ${textoPeriodo(a)}. Cambia ${reglas} ${reglas === 1 ? 'regla' : 'reglas'}. Sustento: ${a.sustento}.`,
    );
  }

  terminar(id: string, motivo: string): void {
    this.sesionService.exigir('REG/REG/PUB');
    const m = exigirMotivo(motivo);
    const s = this.existente(id);
    const a = enCurso(s, this.hoy());
    if (!a) throw new Error('La situación ya terminó.');
    this.mutar(id, (x) => (x.activaciones.find((y) => y.id === a.id)!.terminada = { ...this.marca(), motivo: m }));
    this.registrar('desactivar', s, `Terminó la situación en ${textoAmbitos(a)}. Las reglas vuelven a lo normal. Motivo: ${m}.`);
  }

  cargar(l: Situacion[]): void {
    this.almacen.fijar(l);
  }

  private existente(id: string): Situacion {
    const s = this.situacion(id);
    if (!s) throw new Error('Esa situación no existe.');
    return s;
  }

  private revisados(d: DatosSituacion, propia = ''): DatosSituacion {
    const error = this.errorNombre(d.nombre, propia);
    if (error) throw new Error(error);
    return { nombre: textoCatalogo(d.nombre), descripcion: textoCatalogo(d.descripcion) };
  }

  private marca(): Marca {
    const s = this.sesionService.actual();
    return { por: s?.nombre ?? '', sub: s?.sub ?? '', t: this.relojService.ahora() };
  }

  private mutar(id: string, fn: (s: Situacion) => void): void {
    this.almacen.mutar((l) => fn(l.find((x) => x.id === id)!));
  }

  private registrar(accion: AccionEvento, s: Situacion, detalle: string): void {
    this.bitacoraService.registrar({ accion, objeto: s.nombre, url: `/situaciones/${s.id}`, detalle });
  }
}
