import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { Icono } from '@shared/ui/icono/icono';
import { MI_ESPACIO } from '../../navegacion/navegacion.data';
import { ItemNav } from '../../navegacion/navegacion.model';
import { MarcoStore } from '../marco.store';

@Component({
  selector: 'app-buscador-paginas',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './buscador-paginas.html',
  host: {
    class: 'contents',
    '(document:keydown.meta.k)': 'abrirBusqueda($event)',
    '(document:keydown.control.k)': 'abrirBusqueda($event)',
  },
})
export class BuscadorPaginas {
  private readonly vigilanteService = inject(VigilanteService);
  private readonly router = inject(Router);
  private readonly marco = inject(MarcoStore);

  private readonly buscador = viewChild<ElementRef<HTMLInputElement>>('buscador');

  protected readonly mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  protected readonly busqueda = signal('');
  protected readonly buscando = signal(false);
  protected readonly idx = signal(0);
  protected readonly resultados = computed(() => {
    const norm = (t: string) =>
      t
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
    const q = norm(this.busqueda().trim());
    const permisos = this.vigilanteService.contexto().permisos;
    const rapidas: (ItemNav & { grupo: string })[] = [
      ...(permisos.has('identidades.crear')
        ? [{ t: 'Nuevo usuario', url: '/admin/identidades/nueva', icono: 'usuario-mas', grupo: 'Acciones rápidas' }]
        : []),
      ...(permisos.has('aplicativos')
        ? [{ t: 'Nuevo aplicativo', url: '/admin/aplicativos/nuevo', icono: 'mas', grupo: 'Acciones rápidas' }]
        : []),
      ...(permisos.has('identidades.importar')
        ? [{ t: 'Importar usuarios (CSV)', url: '/admin/identidades/importar', icono: 'descargar', grupo: 'Acciones rápidas' }]
        : []),
      ...(permisos.has('accesos.asignar')
        ? [{ t: 'Dar acceso a un grupo o a varias personas', url: '/admin/accesos/dar', icono: 'llave', grupo: 'Acciones rápidas' }]
        : []),
      ...(permisos.has('unidades')
        ? [{ t: 'Nueva unidad', url: '/admin/unidades/nueva', icono: 'edificio', grupo: 'Acciones rápidas' }]
        : []),
      ...(permisos.has('delegaciones')
        ? [
            {
              t: 'Ver responsables de accesos (se nombran desde la ficha del usuario)',
              url: '/admin/organizadores',
              icono: 'red',
              grupo: 'Acciones rápidas',
              claves: 'delegar encargado representante permiso registrar usuarios compañeros dar accesos',
            },
          ]
        : []),
      ...(permisos.has('revisiones')
        ? [{ t: 'Nueva revisión periódica de accesos', url: '/admin/revisiones/nueva', icono: 'escudo-check', grupo: 'Acciones rápidas' }]
        : []),
      ...(permisos.has('reemplazos')
        ? [{ t: 'Reemplazo por vacaciones o licencia', url: '/admin/accesos/reemplazos', icono: 'reloj', grupo: 'Acciones rápidas' }]
        : []),
    ];
    const espacio: ItemNav[] = [...MI_ESPACIO, { t: 'Cambiar de sistema o de perfil', url: '/sistemas', icono: 'rejilla' }];
    return [
      ...this.marco.grupos().flatMap((g) => g.items.map((i) => ({ ...i, grupo: g.t }))),
      ...espacio.map((i) => ({ ...i, grupo: 'Mi espacio' })),
      ...rapidas,
    ].filter((i) => !q || q.split(/\s+/).every((w) => norm(`${i.t} ${i.claves ?? ''}`).includes(w)));
  });

  protected abrirBusqueda(e: Event): void {
    e.preventDefault();
    this.buscador()?.nativeElement.focus();
  }

  protected cerrarBusqueda(): void {
    this.buscando.set(false);
    this.busqueda.set('');
    this.idx.set(0);
  }

  protected teclaBusqueda(e: KeyboardEvent): void {
    const n = this.resultados().length;
    if (e.key === 'ArrowDown') this.idx.set(n ? (this.idx() + 1) % n : 0);
    else if (e.key === 'ArrowUp') this.idx.set(n ? (this.idx() - 1 + n) % n : 0);
    else if (e.key === 'Enter') {
      const r = this.resultados()[this.idx()];
      if (r) this.ir(r.url);
    } else if (e.key === 'Escape') {
      this.cerrarBusqueda();
      (e.target as HTMLInputElement).blur();
    } else return;
    e.preventDefault();
  }

  protected ir(url: string): void {
    this.cerrarBusqueda();
    this.buscador()?.nativeElement.blur();
    void this.router.navigateByUrl(url);
  }
}
