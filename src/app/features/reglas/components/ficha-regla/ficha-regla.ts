import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { CatalogosService } from '@features/catalogos/services/catalogos.service';
import { UsoCategoriasService } from '@features/categorias/services/uso-categorias.service';
import { CampoSustento } from '@features/normas/components/campo-sustento/campo-sustento';
import { ListaSustento } from '@features/normas/components/lista-sustento/lista-sustento';
import { CampoFecha } from '@shared/ui/campo-fecha/campo-fecha';
import { Selector } from '@shared/ui/selector/selector';
import { EditorReglaStore } from '../../services/editor-regla.store';
import { ReglasService } from '../../services/reglas.service';
import { CampoProposito } from '../campo-proposito/campo-proposito';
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
  private readonly usoCategoriasService = inject(UsoCategoriasService);

  protected readonly c = this.editor.contenido;
  protected readonly categorias = computed(() => this.usoCategoriasService.opciones(this.editor.regla()!.proceso));
  protected readonly tema = computed(() => [this.c().nombre, this.c().descripcion, this.c().categoria].join(' '));

  // Si la respuesta se llama igual que la regla, cambian juntas.
  protected nombrar(nombre: string): void {
    const { salida, nombre: antes } = this.c();
    this.editor.cambiar({
      nombre,
      ...(salida.nombre === antes.slice(0, 50) ? { salida: { ...salida, nombre: nombre.slice(0, 50) } } : {}),
    });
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
      { t: 'Ámbito', v: c.ambito },
      { t: 'Dueño', v: c.dueno },
      ...(this.editor.version()!.n > 1 ? [{ t: 'Qué cambia', v: this.editor.cambio() }] : []),
    ];
  });
}
