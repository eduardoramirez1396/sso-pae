import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { CatalogosService } from '@features/catalogos/services/catalogos.service';
import { UsoCategoriasService } from '@features/categorias/services/uso-categorias.service';
import { CampoSustento } from '@features/normas/components/campo-sustento/campo-sustento';
import { ListaSustento } from '@features/normas/components/lista-sustento/lista-sustento';
import { CampoFecha } from '@shared/ui/campo-fecha/campo-fecha';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { mensajeError } from '@shared/utils/mensaje-error.util';
import { DatosService } from '../../services/datos.service';
import { EditorReglaStore } from '../../services/editor-regla.store';
import { ReglasService } from '../../services/reglas.service';
import { CampoProposito } from '../campo-proposito/campo-proposito';
import { EL_DIA } from '../../utils/diferencias.util';
import { porNombre } from '../../utils/opciones.util';
import { fechaCorta } from '../../utils/valor.util';

@Component({
  selector: 'app-ficha-regla',
  imports: [CampoFecha, CampoProposito, CampoSustento, ListaSustento, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  templateUrl: './ficha-regla.html',
})
export class FichaRegla {
  protected readonly editor = inject(EditorReglaStore);
  protected readonly catalogosService = inject(CatalogosService);
  protected readonly reglasService = inject(ReglasService);
  private readonly datosService = inject(DatosService);
  private readonly interfazService = inject(InterfazService);
  private readonly usoCategoriasService = inject(UsoCategoriasService);

  protected readonly c = this.editor.contenido;
  protected readonly categorias = computed(() => this.usoCategoriasService.opciones(this.editor.regla()!.proceso));
  protected readonly EL_DIA = EL_DIA;
  protected readonly fechas = computed<OpcionSelector[]>(() =>
    this.datosService
      .lista()
      .filter((d) => d.tipo === 'fecha')
      .sort(porNombre)
      .map((d) => ({ valor: d.id, etiqueta: d.nombre })),
  );
  protected readonly tema = computed(() => [this.c().nombre, this.c().descripcion, this.c().categoria].join(' '));

  // Si la respuesta se llama igual que la regla, cambian juntas.
  protected nombrar(nombre: string): void {
    const { salida, nombre: antes } = this.c();
    this.editor.cambiar({
      nombre,
      ...(salida.nombre === antes.slice(0, 50) ? { salida: { ...salida, nombre: nombre.slice(0, 50) } } : {}),
    });
  }

  protected crearFecha(nombre: string): void {
    try {
      this.editor.cambiar({ manda: this.datosService.crear({ nombre, tipo: 'fecha' }).id });
    } catch (e) {
      this.interfazService.avisar(mensajeError(e), 'peligro');
    }
  }

  protected readonly lectura = computed(() => {
    const c = this.c();
    const desde = c.desde ? `Desde el ${fechaCorta(c.desde)}` : 'Desde que se publique';
    return [
      { t: 'Para qué sirve', v: c.descripcion },
      { t: 'Qué responde', v: c.salida.nombre },
      { t: 'Sistema', v: c.sistemas.map(this.catalogosService.nombreSistema).join(', ') },
      { t: 'Categoría', v: c.categoria },
      { t: 'Vigencia', v: `${desde}${c.hasta ? ` hasta el ${fechaCorta(c.hasta)}` : ', sin fecha de fin'}` },
      { t: 'Qué fecha manda', v: (c.manda && this.datosService.dato(c.manda)?.nombre) || EL_DIA },
      { t: 'Ámbito', v: c.ambito },
      { t: 'Dueño', v: c.dueno },
      ...(this.editor.version()!.n > 1 ? [{ t: 'Qué cambia', v: this.editor.cambio() }] : []),
    ];
  });
}
