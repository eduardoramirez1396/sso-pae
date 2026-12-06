import { computed, inject, Injectable } from '@angular/core';
import { Almacen } from './persistencia';
import { Reloj } from './reloj';
import { Bitacora } from './externos';
import { Actor, IP_LOCAL } from './idp';

/**
 * Catálogos generales: listas de opciones que el administrador mantiene sin tocar código
 * (modalidad de trabajo, grado académico…). Una opción no se borra: se desactiva, y quien
 * ya la tiene la conserva.
 */
export type TipoCatalogo = 'modalidad' | 'grado';

export interface ItemCatalogo {
  id: string;
  nombre: string;
  activo: boolean;
  creado: number;
  creadoPor: string;
}

export interface DefCatalogo {
  id: TipoCatalogo;
  nombre: string;
  singular: string;
  articulo: string; // la, el
  descripcion: string;
  donde: string;
  icono: string;
}

export const CATALOGOS: DefCatalogo[] = [
  { id: 'modalidad', nombre: 'Modalidades de trabajo', singular: 'modalidad', articulo: 'la', descripcion: 'Cómo trabaja la persona: en la oficina, desde casa o de las dos formas.', donde: 'Su cuenta, al crear o editar un usuario', icono: 'monitor' },
  { id: 'grado', nombre: 'Grados académicos', singular: 'grado académico', articulo: 'el', descripcion: 'El último grado o título que tiene la persona.', donde: 'Datos de la persona', icono: 'documento' },
];

const SEMILLA: Record<TipoCatalogo, [string, string][]> = {
  modalidad: [
    ['presencial', 'Presencial'],
    ['teletrabajo', 'Teletrabajo'],
    ['virtual', 'Virtual'],
    ['mixta', 'Mixta (presencial y teletrabajo)'],
  ],
  grado: [
    ['secundaria', 'Secundaria completa'],
    ['tecnico', 'Técnico'],
    ['bachiller', 'Bachiller'],
    ['titulado', 'Título profesional'],
    ['maestria', 'Maestría'],
    ['doctorado', 'Doctorado'],
  ],
};

export const sinTildes = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Primera letra en mayúscula y espacios de más fuera. */
export function textoCatalogo(t: string): string {
  const v = (t ?? '').trim().replace(/\s+/g, ' ');
  return v ? v.charAt(0).toLocaleUpperCase('es') + v.slice(1) : '';
}

@Injectable({ providedIn: 'root' })
export class Catalogos {
  private readonly reloj = inject(Reloj);
  private readonly bitacora = inject(Bitacora);
  private readonly almacen = new Almacen<Record<TipoCatalogo, ItemCatalogo[]>>('catalogos', () => {
    const ahora = this.reloj.ahora() - 300 * 86_400_000;
    const crear = (l: [string, string][]) => l.map(([id, nombre]) => ({ id, nombre, activo: true, creado: ahora, creadoPor: 'Carga inicial' }));
    return { modalidad: crear(SEMILLA.modalidad), grado: crear(SEMILLA.grado) };
  });
  readonly estado = computed(() => this.almacen.valor());

  def(t: TipoCatalogo): DefCatalogo {
    return CATALOGOS.find((c) => c.id === t)!;
  }
  items(t: TipoCatalogo): ItemCatalogo[] {
    return this.estado()[t] ?? [];
  }
  activos(t: TipoCatalogo): ItemCatalogo[] {
    return this.items(t).filter((i) => i.activo);
  }
  nombre(t: TipoCatalogo, id?: string): string {
    if (!id) return '';
    return this.items(t).find((i) => i.id === id)?.nombre ?? id;
  }
  /** Las activas, más la que ya tiene la persona aunque esté desactivada (para no perderla al editar). */
  opciones(t: TipoCatalogo, actual?: string): { valor: string; etiqueta: string; detalle?: string }[] {
    return this.items(t)
      .filter((i) => i.activo || i.id === actual)
      .map((i) => ({ valor: i.id, etiqueta: i.nombre, detalle: i.activo ? undefined : 'Desactivada en el catálogo' }));
  }
  /** Vacío o una opción activa: lo que se puede guardar en una cuenta. */
  valido(t: TipoCatalogo, id: string | undefined, actual?: string): boolean {
    return !id || id === actual || this.activos(t).some((i) => i.id === id);
  }

  problemaNombre(t: TipoCatalogo, nombre: string, excluir?: string): string {
    const v = textoCatalogo(nombre);
    if (!v) return 'Escribe el nombre.';
    if (v.length < 3) return 'Usa al menos 3 letras.';
    if (v.length > 50) return 'Usa como máximo 50 caracteres.';
    if (!/^[\p{L}\d][\p{L}\d .,()/-]*$/u.test(v)) return 'Usa solo letras, números, espacios y . , ( ) / -';
    const igual = this.items(t).find((i) => i.id !== excluir && sinTildes(i.nombre) === sinTildes(v));
    if (igual) return igual.activo ? `Ya existe: ${igual.nombre}.` : `Ya existe y está desactivada: ${igual.nombre}. Actívala en lugar de crear otra.`;
    return '';
  }

  agregar(t: TipoCatalogo, nombre: string, actor: Actor): ItemCatalogo {
    const p = this.problemaNombre(t, nombre);
    if (p) throw new Error(p);
    const v = textoCatalogo(nombre);
    const base = sinTildes(v).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'opcion';
    let id = base;
    for (let n = 2; this.items(t).some((i) => i.id === id); n++) id = `${base}-${n}`;
    const item: ItemCatalogo = { id, nombre: v, activo: true, creado: this.reloj.ahora(), creadoPor: actor.nombre };
    this.almacen.mutar((e) => (e[t] = [...(e[t] ?? []), item]));
    this.registrar(actor, `Agregó ${v} a ${this.def(t).nombre}.`);
    return item;
  }

  renombrar(t: TipoCatalogo, id: string, nombre: string, actor: Actor): void {
    const it = this.items(t).find((i) => i.id === id);
    if (!it) throw new Error('Esa opción ya no existe.');
    const p = this.problemaNombre(t, nombre, id);
    if (p) throw new Error(p);
    const v = textoCatalogo(nombre);
    if (v === it.nombre) throw new Error('El nombre es el mismo.');
    this.almacen.mutar((e) => (e[t].find((i) => i.id === id)!.nombre = v));
    this.registrar(actor, `Cambió ${it.nombre} por ${v} en ${this.def(t).nombre}. Quienes la tenían ven el nombre nuevo.`);
  }

  alternar(t: TipoCatalogo, id: string, actor: Actor): boolean {
    const it = this.items(t).find((i) => i.id === id);
    if (!it) throw new Error('Esa opción ya no existe.');
    if (it.activo && this.activos(t).length <= 1) throw new Error('Debe quedar al menos una opción activa.');
    this.almacen.mutar((e) => (e[t].find((i) => i.id === id)!.activo = !it.activo));
    this.registrar(actor, `${it.activo ? 'Desactivó' : 'Activó'} ${it.nombre} en ${this.def(t).nombre}.`);
    return !it.activo;
  }

  private registrar(actor: Actor, detalle: string): void {
    this.bitacora.registrar({ tipo: 'catalogo', actor: actor.nombre, actorSub: actor.sub, ip: IP_LOCAL, detalle, resultado: 'ok' });
  }
}
