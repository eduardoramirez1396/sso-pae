import { computed, inject, Injectable } from '@angular/core';
import { Actor } from '@core/auditoria/actor.model';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { IP_LOCAL } from '@core/config/sistema.config';
import { SeguridadStore } from '@core/estado/seguridad.store';
import { RelojService } from '@core/tiempo/reloj.service';
import { TIPOS_UNIDAD } from '../data/tipos-unidad.data';
import { TipoUnidad, TipoUnidadDef } from '../models/tipo-unidad.model';
import { Unidad } from '../models/unidad.model';

@Injectable({ providedIn: 'root' })
export class TiposUnidadService {
  private readonly seguridadStore = inject(SeguridadStore);
  private readonly relojService = inject(RelojService);
  private readonly bitacoraService = inject(BitacoraService);

  readonly tiposUnidad = computed<TipoUnidadDef[]>(() => [...TIPOS_UNIDAD, ...(this.seguridadStore.valor().tiposUnidad ?? [])]);

  tipoUnidad(t: Unidad['tipo']): TipoUnidadDef | undefined {
    return this.tiposUnidad().find((x) => x.id === t);
  }

  nombreTipo(t: TipoUnidad): string {
    return this.tipoUnidad(t)?.nombre ?? t;
  }

  esExterna(u: Unidad | Unidad['tipo']): boolean {
    return !!this.tipoUnidad(typeof u === 'string' ? u : u.tipo)?.externos;
  }

  guardarTipoUnidad(
    d: { id?: TipoUnidad; nombre: string; descripcion: string; padre: TipoUnidad[]; icono: string; codigo: string; externos: boolean },
    actor: Actor,
  ): TipoUnidadDef {
    const previo = d.id ? this.tipoUnidad(d.id) : undefined;
    const nombre = d.nombre.trim().replace(/\s+/g, ' ');
    const otros = this.tiposUnidad().filter((t) => t.id !== d.id);
    if (d.id && !previo?.propio) throw new Error('Los tipos del sistema no se cambian.');
    if (nombre.length < 3) throw new Error('Escribe el nombre del tipo.');
    if (otros.some((t) => t.nombre.toLowerCase() === nombre.toLowerCase())) throw new Error('Ya existe un tipo con ese nombre.');
    const cod = d.codigo.trim().toUpperCase();
    if (!/^[A-Z0-9]{2,5}$/.test(cod)) throw new Error('El inicio del código usa de 2 a 5 letras o números.');
    if (otros.some((t) => t.codigo === cod)) throw new Error('Ese inicio de código ya lo usa otro tipo.');
    if (d.padre.some((x) => x === d.id || !this.tipoUnidad(x))) throw new Error('Revisa de qué tipo de unidad depende.');
    let id = previo?.id;
    if (!id) {
      const base =
        nombre
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') || 'tipo';
      let n = 1;
      while (this.tipoUnidad(`t-${base}${n > 1 ? '-' + n : ''}`)) n++;
      id = `t-${base}${n > 1 ? '-' + n : ''}` as TipoUnidad;
    }
    const t: TipoUnidadDef = {
      ...(previo ?? { creado: this.relojService.ahora(), creadoPor: actor.nombre }),
      id,
      nombre,
      plural: nombre,
      descripcion: d.descripcion.trim() || (d.externos ? 'Sus usuarios son de fuera del PAE.' : 'Unidad del PAE.'),
      padre: d.padre,
      icono: d.icono,
      codigo: d.codigo.trim().toUpperCase(),
      externos: d.externos,
      propio: true,
    };
    this.seguridadStore.mutar((e) => {
      const l = e.tiposUnidad ?? [];
      const i = l.findIndex((x) => x.id === t.id);
      if (i >= 0) l[i] = t;
      else l.push(t);
      e.tiposUnidad = l;
    });
    const dep = t.padre.length ? `depende de ${t.padre.map((p) => this.nombreTipo(p)).join(' o ')}` : 'no depende de otra unidad';
    const txt = (x: TipoUnidadDef) =>
      `${x.nombre} · ${x.padre.length ? 'depende de ' + x.padre.map((p) => this.nombreTipo(p)).join(' o ') : 'no depende'} · ${x.externos ? 'usuarios externos' : 'personal del PAE'} · códigos ${x.codigo}-01`;
    this.bitacoraService.registrar({
      tipo: 'unidad',
      actor: actor.nombre,
      actorSub: actor.sub,
      ip: IP_LOCAL,
      detalle: previo ? `Cambió el tipo de unidad ${t.nombre}.` : `Creó el tipo de unidad ${t.nombre} (${dep}).`,
      antes: previo ? txt(previo) : '—',
      despues: txt(t),
      resultado: 'ok',
    });
    return t;
  }

  eliminarTipoUnidad(id: TipoUnidad, actor: Actor): boolean {
    const t = this.tipoUnidad(id);
    if (
      !t?.propio ||
      (this.seguridadStore.valor().unidades ?? []).some((u) => u.tipo === id) ||
      this.tiposUnidad().some((x) => x.padre.includes(id))
    )
      return false;
    this.seguridadStore.mutar((e) => (e.tiposUnidad = (e.tiposUnidad ?? []).filter((x) => x.id !== id)));
    this.bitacoraService.registrar({
      tipo: 'unidad',
      actor: actor.nombre,
      actorSub: actor.sub,
      ip: IP_LOCAL,
      detalle: `Eliminó el tipo de unidad ${t.nombre}. Ninguna unidad lo usaba.`,
      antes: t.nombre,
      despues: '—',
      resultado: 'ok',
    });
    return true;
  }
}
