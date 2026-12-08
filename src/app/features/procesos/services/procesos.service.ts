import { computed, inject, Injectable } from '@angular/core';
import { Almacen } from '@core/almacenamiento/almacen';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { cambiosDe } from '@core/auditoria/cambios.util';
import { AccionEvento, Cambio } from '@core/auditoria/evento.model';
import { CatalogosService } from '@features/catalogos/services/catalogos.service';
import { CategoriasService } from '@features/categorias/services/categorias.service';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { exigirMotivo } from '@shared/utils/motivo.util';
import { sinTildes, textoCatalogo } from '@shared/utils/texto.util';
import { DatosProceso, Proceso } from '../models/proceso.model';

@Injectable({ providedIn: 'root' })
export class ProcesosService {
  private readonly sesionService = inject(SesionService);
  private readonly bitacoraService = inject(BitacoraService);
  private readonly catalogosService = inject(CatalogosService);
  private readonly categoriasService = inject(CategoriasService);
  private readonly almacen = new Almacen<Proceso[]>('procesos', () => []);

  readonly lista = computed(() =>
    this.almacen
      .valor()
      // Los guardados antes no tenían categorías propias.
      .map((p) => ({ ...p, categorias: p.categorias ?? [] }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
  );

  proceso(codigo: string): Proceso | undefined {
    return this.lista().find((p) => p.codigo === codigo);
  }

  errorNombre(nombre: string, propio = ''): string {
    const n = sinTildes(textoCatalogo(nombre));
    if (n.length < 3) return 'Escribe al menos 3 letras.';
    const otro = this.lista().find((p) => p.codigo !== propio && sinTildes(p.nombre) === n);
    return otro ? `Ya existe el proceso ${otro.nombre}${otro.activo ? '' : ', está desactivado'}.` : '';
  }

  crear(d: DatosProceso): Proceso {
    this.sesionService.exigir('REG/PRO/REG');
    const p: Proceso = { codigo: this.codigoPara(d.nombre), ...this.revisados(d), activo: true };
    this.almacen.fijar([...this.almacen.valor(), p]);
    this.registrar('crear', p, 'Creó el proceso.');
    return p;
  }

  cambiar(codigo: string, d: DatosProceso): void {
    this.sesionService.exigir('REG/PRO/MOD');
    const antes = this.proceso(codigo);
    if (!antes) throw new Error('Ese proceso no existe.');
    const nuevo = this.revisados(d, codigo);
    const sistemas = (p: DatosProceso) => p.sistemas.map(this.catalogosService.nombreSistema).join(', ');
    const cambios = cambiosDe([
      ['Nombre', antes.nombre, nuevo.nombre],
      ['Descripción', antes.descripcion, nuevo.descripcion],
      ['Ícono', antes.icono, nuevo.icono],
      ['Unidad responsable', antes.dueno, nuevo.dueno],
      ['Sistemas', sistemas(antes), sistemas(nuevo)],
      ['Sustento', antes.sustento, nuevo.sustento],
      ['Categorías', antes.categorias.join(', '), nuevo.categorias.join(', ')],
    ]);
    if (!cambios.length) return;
    this.mutar(codigo, (p) => Object.assign(p, nuevo));
    this.registrar('cambiar', { ...antes, ...nuevo }, '', cambios);
  }

  // La que se escribe al crear una regla queda también en el proceso.
  sumarCategoria(codigo: string, categoria: string): void {
    const p = this.proceso(codigo);
    if (!p || !categoria || p.categorias.includes(categoria)) return;
    this.mutar(codigo, (x) => (x.categorias = [...(x.categorias ?? []), categoria]));
  }

  renombrarCategorias(nuevas: Map<string, string>): void {
    if (!this.lista().some((p) => p.categorias.some((c) => nuevas.has(c)))) return;
    this.almacen.mutar((l) => l.forEach((p) => (p.categorias = [...new Set((p.categorias ?? []).map((c) => nuevas.get(c) ?? c))])));
  }

  corregirSustentos(alDia: (s: string) => string): void {
    if (this.lista().some((p) => alDia(p.sustento) !== p.sustento))
      this.almacen.mutar((l) => l.forEach((p) => (p.sustento = alDia(p.sustento))));
  }

  cambiarEstado(codigo: string, activo: boolean, motivo: string, reglasActivas: number): void {
    this.sesionService.exigir('REG/PRO/MOD');
    const m = exigirMotivo(motivo);
    const p = this.proceso(codigo);
    if (!p || p.activo === activo) return;
    if (!activo && reglasActivas) throw new Error('Primero desactiva sus reglas.');
    this.mutar(codigo, (x) => (x.activo = activo));
    this.registrar(activo ? 'activar' : 'desactivar', p, `${activo ? 'Activó' : 'Desactivó'} el proceso. Motivo: ${m}.`);
  }

  cargar(l: Proceso[]): void {
    this.almacen.fijar(l);
  }

  private revisados(d: DatosProceso, propio = ''): DatosProceso {
    const error = this.errorNombre(d.nombre, propio);
    if (error) throw new Error(error);
    return {
      ...d,
      nombre: textoCatalogo(d.nombre).slice(0, 60),
      descripcion: textoCatalogo(d.descripcion).slice(0, 160),
      sustento: d.sustento.trim(),
      categorias: this.categoriasService.asegurar(d.categorias),
    };
  }

  // El código sale del nombre (Compras → COM) y encabeza el de sus reglas (COM-01).
  codigoPara(nombre: string): string {
    const letras = sinTildes(nombre)
      .toUpperCase()
      .replace(/[^A-Z]/g, '')
      .padEnd(3, 'X');
    const usados = new Set(this.lista().map((p) => p.codigo));
    for (let i = 2; i < letras.length; i++) {
      const c = letras.slice(0, 2) + letras[i];
      if (!usados.has(c)) return c;
    }
    let n = 2;
    while (usados.has(letras.slice(0, 3) + n)) n++;
    return letras.slice(0, 3) + n;
  }

  private mutar(codigo: string, fn: (p: Proceso) => void): void {
    this.almacen.mutar((l) => {
      const p = l.find((x) => x.codigo === codigo);
      if (p) fn(p);
    });
  }

  private registrar(accion: AccionEvento, p: Proceso, detalle: string, cambios?: Cambio[]): void {
    this.bitacoraService.registrar({ accion, objeto: p.nombre, url: `/procesos/${p.codigo}`, detalle, ...(cambios ? { cambios } : {}) });
  }
}
