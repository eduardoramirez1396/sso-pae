import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ItemMenu } from '@core/interfaz/interfaz.model';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { AccionesReglaService } from '@features/reglas/services/acciones-regla.service';
import { ReglasService } from '@features/reglas/services/reglas.service';
import { limpio } from '@features/reglas/utils/valor.util';
import { estadoRegla, ultima } from '@features/reglas/utils/version.util';
import { AvisoSituacion } from '@features/situaciones/components/aviso-situacion/aviso-situacion';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { Menu } from '@shared/ui/menu-contextual/menu.directive';
import { ProcesosService } from '../../services/procesos.service';

@Component({
  selector: 'app-procesos-lista',
  imports: [AvisoSituacion, Encabezado, Icono, Menu, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './procesos-lista.html',
})
export class ProcesosLista {
  private readonly procesosService = inject(ProcesosService);
  private readonly reglasService = inject(ReglasService);
  private readonly sesionService = inject(SesionService);
  protected readonly accionesService = inject(AccionesReglaService);
  private readonly router = inject(Router);

  protected readonly texto = signal('');
  protected readonly puedeCrear = computed(() => this.sesionService.puede('REG/PRO/REG'));
  private readonly buscado = computed(() => limpio(this.texto()));
  protected readonly procesos = computed(() =>
    this.procesosService
      .lista()
      .filter((p) => limpio(`${p.nombre} ${p.descripcion}`).includes(this.buscado()))
      .sort((a, b) => Number(b.activo) - Number(a.activo))
      .map((p) => {
        const reglas = this.reglasService.deProceso(p.codigo).filter((r) => r.activa);
        return {
          ...p,
          reglas: reglas.length,
          nombres: reglas.map((r) => ultima(r).contenido.nombre),
          pendientes: reglas.filter((r) => ultima(r).estado !== 'publicada').length,
        };
      }),
  );
  protected readonly reglas = computed(() => {
    const t = this.buscado();
    if (!t) return [];
    return this.reglasService
      .lista()
      .map((r) => ({
        codigo: r.codigo,
        nombre: ultima(r).contenido.nombre,
        proceso: this.procesosService.proceso(r.proceso)?.nombre ?? '',
        estado: estadoRegla(r, this.reglasService.hoy()),
        texto: `${r.codigo} ${ultima(r).contenido.nombre} ${ultima(r).contenido.descripcion} ${ultima(r).contenido.categoria}`,
      }))
      .filter((r) => limpio(r.texto).includes(t));
  });

  constructor() {
    inject(InterfazService).fijar('Procesos', []);
  }

  protected readonly menu = (activo: boolean): ItemMenu[] => [
    { id: 'abrir', etiqueta: 'Abrir', icono: 'entrar' },
    ...(activo && this.sesionService.puede('REG/REG/REG') ? [{ id: 'nueva-regla', etiqueta: 'Nueva regla', icono: 'mas' }] : []),
    ...(this.sesionService.puede('REG/PRO/MOD') ? [{ id: 'editar', etiqueta: 'Editar', icono: 'lapiz' }] : []),
    { id: 'historial', etiqueta: 'Ver su historial', icono: 'historial', separa: true },
  ];

  protected readonly menuRegla = (codigo: string): ItemMenu[] => this.accionesService.menu(this.reglasService.regla(codigo)!);

  protected hacer(id: string, codigo: string): void {
    if (id === 'historial') void this.router.navigate(['/procesos', codigo], { queryParams: { ver: 'historial' } });
    else void this.router.navigate(['/procesos', codigo, ...(id === 'abrir' ? [] : [id])]);
  }
}
