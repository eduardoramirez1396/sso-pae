import { inject, Injectable } from '@angular/core';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { uuid } from '@core/cripto/aleatorio.util';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { Proceso } from '@features/procesos/models/proceso.model';
import { ProcesosService } from '@features/procesos/services/procesos.service';
import { Regla } from '@features/reglas/models/regla.model';
import { ReglasService } from '@features/reglas/services/reglas.service';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { textoCatalogo } from '@shared/utils/texto.util';
import { Categoria } from '../models/categoria.model';
import { CategoriasService } from './categorias.service';

// Dónde se usa cada categoría, y lo que hay que mover cuando cambia de nombre.
@Injectable({ providedIn: 'root' })
export class UsoCategoriasService {
  private readonly categoriasService = inject(CategoriasService);
  private readonly procesosService = inject(ProcesosService);
  private readonly reglasService = inject(ReglasService);
  private readonly bitacoraService = inject(BitacoraService);
  private readonly sesionService = inject(SesionService);

  // Las que se escribieron antes de que hubiera catálogo. Las repetidas con otra tilde o mayúscula quedan en una.
  completar(): void {
    const escritas = [
      ...this.procesosService.lista().flatMap((p) => p.categorias),
      ...this.reglasService.lista().flatMap((r) => r.versiones.map((v) => v.contenido.categoria)),
    ].filter((c) => c.trim());
    const faltan = [...new Set(escritas)].filter((c) => !this.categoriasService.llamada(c));
    for (const nombre of faltan)
      if (!this.categoriasService.llamada(nombre))
        this.categoriasService.fijar([...this.categoriasService.lista(), { id: uuid(), nombre: textoCatalogo(nombre) }]);
    this.mover(new Map(escritas.map((c) => [c, this.categoriasService.llamada(c)!.nombre])));
  }

  procesos(nombre: string): Proceso[] {
    return this.procesosService.lista().filter((p) => p.categorias.includes(nombre));
  }

  reglas(nombre: string): Regla[] {
    return this.reglasService.lista().filter((r) => r.versiones.some((v) => v.contenido.categoria === nombre));
  }

  // Primero las del proceso; las demás también se pueden elegir.
  opciones(proceso = ''): OpcionSelector[] {
    const suyas = proceso ? this.reglasService.categorias(proceso) : [];
    const todas = this.categoriasService.lista().map((c) => c.nombre);
    const grupo = (t: string, l: string[]) => l.map((c) => ({ valor: c, etiqueta: c, ...(suyas.length ? { grupo: t } : {}) }));
    return [
      ...grupo('De este proceso', suyas),
      ...grupo(
        'De otros procesos',
        todas.filter((c) => !suyas.includes(c)),
      ),
    ];
  }

  error(nombre: string): string {
    return nombre.trim().length < 3 ? 'Escribe al menos 3 letras.' : '';
  }

  // Solo agrupa: cambiarle el nombre no cambia lo que una regla decide, así que no crea otra versión.
  // Si ya hay otra con ese nombre, las dos quedan en una.
  renombrar(id: string, nombre: string): Categoria {
    this.sesionService.exigir('REG/REG/MOD');
    const antes = this.categoriasService.categoria(id);
    if (!antes) throw new Error('Esa categoría ya no existe.');
    const error = this.error(nombre);
    if (error) throw new Error(error);
    const otra = this.categoriasService.llamada(nombre);
    const nueva = otra && otra.id !== id ? otra : { id, nombre: textoCatalogo(nombre) };
    if (nueva.nombre === antes.nombre) return antes;
    this.categoriasService.fijar([...this.categoriasService.lista().filter((c) => c.id !== id && c.id !== nueva.id), nueva]);
    this.mover(new Map([[antes.nombre, nueva.nombre]]));
    this.bitacoraService.registrar({
      accion: 'cambiar',
      objeto: nueva.nombre,
      url: `/categorias/${nueva.id}`,
      detalle: nueva.id === id ? '' : `Unió ${antes.nombre} con esta.`,
      ...(nueva.id === id ? { cambios: [{ campo: 'Nombre', antes: antes.nombre, ahora: nueva.nombre }] } : {}),
    });
    return nueva;
  }

  crear(nombre: string): void {
    this.sesionService.exigir('REG/REG/MOD');
    const error = this.error(nombre) || (this.categoriasService.llamada(nombre) ? 'Esa categoría ya existe.' : '');
    if (error) throw new Error(error);
    this.categoriasService.asegurar([nombre]);
  }

  quitar(id: string): void {
    this.sesionService.exigir('REG/REG/MOD');
    const c = this.categoriasService.categoria(id);
    if (!c) return;
    if (this.reglas(c.nombre).length || this.procesos(c.nombre).length) throw new Error('Todavía se usa.');
    this.categoriasService.fijar(this.categoriasService.lista().filter((x) => x.id !== id));
    this.bitacoraService.registrar({ accion: 'descartar', objeto: c.nombre, detalle: 'Quitó la categoría del catálogo.' });
  }

  private mover(nombres: Map<string, string>): void {
    const cambian = new Map([...nombres].filter(([a, b]) => a !== b));
    if (!cambian.size) return;
    this.procesosService.renombrarCategorias(cambian);
    this.reglasService.renombrarCategorias(cambian);
  }
}
