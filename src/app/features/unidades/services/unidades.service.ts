import { computed, inject, Injectable } from '@angular/core';
import { Actor } from '@core/auditoria/actor.model';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { IP_LOCAL } from '@core/config/sistema.config';
import { SeguridadStore } from '@core/estado/seguridad.store';
import { RelojService } from '@core/tiempo/reloj.service';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { exigirMotivo } from '@shared/utils/motivo.util';
import { Unidad } from '../models/unidad.model';
import { ubicacionTexto } from '../utils/ubigeo.util';
import { siglaUnidad } from '../utils/unidad.util';
import { TiposUnidadService } from './tipos-unidad.service';

@Injectable({ providedIn: 'root' })
export class UnidadesService {
  private readonly seguridadStore = inject(SeguridadStore);
  private readonly relojService = inject(RelojService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly tiposUnidadService = inject(TiposUnidadService);
  private readonly bitacoraService = inject(BitacoraService);

  readonly unidades = computed(() => this.seguridadStore.valor().unidades ?? []);
  readonly unidadesActivas = computed(() => this.unidades().filter((u) => u.estado === 'activa'));
  readonly ambitos = computed(() =>
    this.unidadesActivas()
      .filter((u) => u.tipo !== 'oficina')
      .map((u) => u.nombre),
  );

  unidad(nombre: string): Unidad | undefined {
    return this.unidades().find((u) => u.nombre === nombre);
  }

  unidadPorId(id: string): Unidad | undefined {
    return this.unidades().find((u) => u.id === id);
  }

  usoDe(nombre: string): { personas: number; accesos: number; organizadores: string[]; hijas: number } {
    const ahora = this.relojService.ahora();
    return {
      personas: this.consultaUsuariosService.identidades().filter((i) => i.unidad === nombre && i.estado !== 'baja').length,
      accesos: this.seguridadStore.valor().asignaciones.filter((a) => a.ambito === nombre).length,
      organizadores: this.seguridadStore
        .valor()
        .delegaciones.filter(
          (d) => (d.unidades?.length ? d.unidades : [d.unidad]).includes(nombre) && d.estado === 'vigente' && d.hasta > ahora,
        )
        .map((d) => d.sub),
      hijas: this.unidades().filter((u) => u.padre === nombre).length,
    };
  }

  problemaUnidad(d: {
    id?: string;
    nombre: string;
    abreviatura?: string;
    tipo: Unidad['tipo'];
    padre?: string;
    codigo: string;
  }): string | null {
    const otras = this.unidades().filter((u) => u.id !== d.id);
    const nombre = d.nombre.trim();
    const def = this.tiposUnidadService.tipoUnidad(d.tipo);
    if (!def) return 'Ese tipo de unidad no existe.';
    if (nombre.length < 3) return 'Escribe el nombre de la unidad.';
    if (otras.some((u) => u.nombre.toLowerCase() === nombre.toLowerCase())) return 'Ya existe una unidad con ese nombre.';
    if (def.padre.length) {
      const p = d.padre ? this.unidad(d.padre) : undefined;
      if (!p) return 'Elige de qué unidad depende.';
      if (!def.padre.includes(p.tipo)) return `${def.nombre} no puede depender de ${p.nombre}.`;
    }
    const c = d.codigo.trim().toUpperCase();
    if (!c) return 'Escribe el código.';
    if (otras.some((u) => u.codigo === c)) return `El código ${c} ya lo usa otra unidad.`;
    const a = d.abreviatura?.trim().toUpperCase();
    if (a && !/^[A-Z0-9-]{2,12}$/.test(a)) return 'La abreviatura usa de 2 a 12 letras, números o guiones.';
    if (a && otras.some((u) => u.abreviatura === a)) return `La abreviatura ${a} ya la usa otra unidad.`;
    return null;
  }

  guardarUnidad(
    d: {
      id?: string;
      nombre: string;
      abreviatura?: string;
      tipo: Unidad['tipo'];
      padre?: string;
      codigo: string;
      region?: string;
      provincia?: string;
      distrito?: string;
    },
    actor: Actor,
  ): Unidad {
    const problema = this.problemaUnidad(d);
    if (problema) throw new Error(problema);
    const previa = d.id ? this.unidadPorId(d.id) : undefined;
    const n = this.unidades().length + 1;
    const u: Unidad = {
      ...(previa ?? { estado: 'activa', creada: this.relojService.ahora(), creadaPor: actor.nombre }),
      id: previa?.id ?? `UN-${String(n).padStart(2, '0')}`,
      nombre: d.nombre.trim(),
      abreviatura: d.abreviatura?.trim().toUpperCase() || this.sugerirAbreviatura(d.tipo, d.nombre, previa?.id),
      tipo: d.tipo,
      padre: d.padre || undefined,
      codigo: d.codigo.trim().toUpperCase(),
      region: d.region || undefined,
      provincia: (d.region && d.provincia) || undefined,
      distrito: (d.region && d.provincia && d.distrito?.trim()) || undefined,
    } as Unidad;
    this.seguridadStore.mutar((e) => {
      const l = e.unidades ?? [];
      const i = l.findIndex((x) => x.id === u.id);
      if (i >= 0) l[i] = u;
      else l.push(u);
      e.unidades = l;
    });
    const txt = (x: Unidad) =>
      `${x.nombre}${x.abreviatura ? ` (${x.abreviatura})` : ''} · ${this.tiposUnidadService.nombreTipo(x.tipo)}${x.padre ? ` · depende de ${x.padre}` : ''} · código ${x.codigo}${x.region ? ` · ${ubicacionTexto(x)}` : ''}`;
    this.bitacoraService.registrar({
      tipo: 'unidad',
      actor: actor.nombre,
      actorSub: actor.sub,
      unidad: u.nombre,
      ip: IP_LOCAL,
      detalle: previa
        ? `Actualizó la unidad ${u.nombre}.`
        : `Creó la unidad ${u.nombre} (${this.tiposUnidadService.nombreTipo(u.tipo)}${u.padre ? `, depende de ${u.padre}` : ''}).`,
      antes: previa ? txt(previa) : '—',
      despues: txt(u),
      resultado: 'ok',
    });
    return u;
  }

  sugerirAbreviatura(tipo: Unidad['tipo'], nombre: string, excluirId?: string): string {
    return siglaUnidad(
      tipo,
      nombre,
      new Set(
        this.unidades()
          .filter((u) => u.id !== excluirId && u.abreviatura)
          .map((u) => u.abreviatura!),
      ),
      this.tiposUnidadService.tiposUnidad(),
    );
  }

  sugerirCodigo(tipo: Unidad['tipo'], d: { nombre?: string; padre?: string; excluirId?: string } = {}): string {
    const usados = new Set(
      this.unidades()
        .filter((u) => u.id !== d.excluirId)
        .map((u) => u.codigo),
    );
    const conNumero = (base: string, desde = 1): string => {
      let n = desde;
      while (usados.has(`${base}${String(n).padStart(2, '0')}`)) n++;
      return `${base}${String(n).padStart(2, '0')}`;
    };
    const siguiente = (p: string): string => {
      const n = Math.max(0, ...[...usados].map((c) => new RegExp(`^${p}-(\\d+)$`).exec(c)).map((m) => (m ? Number(m[1]) : 0)));
      return conNumero(`${p}-`, n + 1);
    };
    const nombre = (d.nombre ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (tipo === 'sede') return usados.has('SC') ? siguiente('SC') : 'SC';
    if (tipo === 'oficina') {
      const palabras = nombre
        .replace(/^sede central\s*·?\s*/i, '')
        .split(/[^A-Za-z0-9]+/)
        .filter((w) => w && !['de', 'del', 'la', 'las', 'los', 'y', 'e', 'el'].includes(w.toLowerCase()));
      const sigla = (
        palabras.length > 1
          ? palabras
              .map((w) => w[0])
              .join('')
              .slice(0, 4)
          : (palabras[0] ?? '').slice(0, 3)
      ).toUpperCase();
      return !sigla ? siguiente('SC') : usados.has(`SC-${sigla}`) ? conNumero(`SC-${sigla}-`, 2) : `SC-${sigla}`;
    }
    if (tipo === 'cgc') {
      const num = /-(\d+)$/.exec(this.unidad(d.padre ?? '')?.codigo ?? '')?.[1];
      if (num) {
        let n = 1;
        while (usados.has(`CGC-${num}-${n}`)) n++;
        return `CGC-${num}-${n}`;
      }
    }
    if (tipo === 'empresa') {
      const ruc = /(\d{4})\D*$/.exec(nombre)?.[1];
      if (ruc && !usados.has(`PRV-${ruc}`)) return `PRV-${ruc}`;
    }
    return siguiente(this.tiposUnidadService.tipoUnidad(tipo)?.codigo || 'UN');
  }

  alternarUnidad(id: string, motivo: string, actor: Actor): void {
    const u = this.unidadPorId(id)!;
    const m = exigirMotivo(motivo);
    const nuevo = u.estado === 'activa' ? 'inactiva' : 'activa';
    this.seguridadStore.mutar((e) => (e.unidades!.find((x) => x.id === id)!.estado = nuevo));
    this.bitacoraService.registrar({
      tipo: 'unidad',
      actor: actor.nombre,
      actorSub: actor.sub,
      unidad: u.nombre,
      ip: IP_LOCAL,
      detalle: `${nuevo === 'inactiva' ? 'Desactivó' : 'Volvió a activar'} la unidad ${u.nombre}. Motivo: ${m}.`,
      antes: u.estado,
      despues: nuevo,
      resultado: 'ok',
    });
  }
}
