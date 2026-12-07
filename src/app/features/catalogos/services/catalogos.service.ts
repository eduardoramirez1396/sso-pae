import { computed, inject, Injectable } from '@angular/core';
import { Almacen } from '@core/almacenamiento/almacen';
import { Actor } from '@core/auditoria/actor.model';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { IP_LOCAL } from '@core/config/sistema.config';
import { RelojService } from '@core/tiempo/reloj.service';
import { exigirMotivo } from '@shared/utils/motivo.util';
import { sinTildes, textoCatalogo } from '@shared/utils/texto.util';
import { CATALOGOS, CATALOGOS_SEMILLA } from '../data/catalogos.semilla';
import { DefCatalogo, ItemCatalogo, TipoCatalogo } from '../models/catalogo.model';

@Injectable({ providedIn: 'root' })
export class CatalogosService {
  private readonly relojService = inject(RelojService);
  private readonly bitacoraService = inject(BitacoraService);

  private readonly almacen = new Almacen<Partial<Record<TipoCatalogo, ItemCatalogo[]>>>('catalogos', () => ({
    documento: this.semilla('documento'),
    modalidad: this.semilla('modalidad'),
  }));
  // Un catálogo que aún no estaba guardado (p. ej. tipos de documento) arranca con su carga inicial.
  readonly estado = computed(() => {
    const e = this.almacen.valor();
    return Object.fromEntries(CATALOGOS.map((d) => [d.id, e[d.id] ?? this.semilla(d.id)])) as Record<TipoCatalogo, ItemCatalogo[]>;
  });

  private semilla(t: TipoCatalogo): ItemCatalogo[] {
    const ahora = this.relojService.ahora() - 300 * 86_400_000;
    return CATALOGOS_SEMILLA[t].map(([id, nombre]) => ({ id, nombre, activo: true, creado: ahora, creadoPor: 'Carga inicial' }));
  }

  private mutar(t: TipoCatalogo, f: (l: ItemCatalogo[]) => ItemCatalogo[]): void {
    const l = f(structuredClone(this.items(t)));
    this.almacen.mutar((e) => (e[t] = l));
  }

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

  opciones(t: TipoCatalogo, actual?: string): { valor: string; etiqueta: string; detalle?: string }[] {
    return this.items(t)
      .filter((i) => i.activo || i.id === actual)
      .map((i) => ({ valor: i.id, etiqueta: i.nombre, detalle: i.activo ? undefined : 'Desactivada en el catálogo' }));
  }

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
    if (igual)
      return igual.activo
        ? `Ya existe: ${igual.nombre}.`
        : `Ya existe y está desactivada: ${igual.nombre}. Actívala en lugar de crear otra.`;
    return '';
  }

  agregar(t: TipoCatalogo, nombre: string, actor: Actor): ItemCatalogo {
    const p = this.problemaNombre(t, nombre);
    if (p) throw new Error(p);
    const v = textoCatalogo(nombre);
    const base =
      sinTildes(v)
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'opcion';
    const raiz = t === 'documento' ? base.toUpperCase() : base;
    let id = raiz;
    for (let n = 2; this.items(t).some((i) => i.id === id); n++) id = `${raiz}-${n}`;
    const item: ItemCatalogo = { id, nombre: v, activo: true, creado: this.relojService.ahora(), creadoPor: actor.nombre };
    this.mutar(t, (l) => [...l, item]);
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
    this.mutar(t, (l) => l.map((i) => (i.id === id ? { ...i, nombre: v } : i)));
    this.registrar(actor, `Cambió ${it.nombre} por ${v} en ${this.def(t).nombre}. Quienes la tenían ven el nombre nuevo.`);
  }

  alternar(t: TipoCatalogo, id: string, motivo: string, actor: Actor): boolean {
    const it = this.items(t).find((i) => i.id === id);
    if (!it) throw new Error('Esa opción ya no existe.');
    if (it.activo && this.activos(t).length <= 1) throw new Error('Debe quedar al menos una opción activa.');
    const m = exigirMotivo(motivo);
    this.mutar(t, (l) => l.map((i) => (i.id === id ? { ...i, activo: !it.activo } : i)));
    this.registrar(actor, `${it.activo ? 'Desactivó' : 'Activó'} ${it.nombre} en ${this.def(t).nombre}. Motivo: ${m}.`);
    return !it.activo;
  }

  private registrar(actor: Actor, detalle: string): void {
    this.bitacoraService.registrar({ tipo: 'catalogo', actor: actor.nombre, actorSub: actor.sub, ip: IP_LOCAL, detalle, resultado: 'ok' });
  }

  exigirVigentes(modalidad: string | undefined, actual?: string): void {
    if (!this.valido('modalidad', modalidad || undefined, actual))
      throw new Error('La modalidad de trabajo elegida ya no está en el catálogo.');
  }
}
