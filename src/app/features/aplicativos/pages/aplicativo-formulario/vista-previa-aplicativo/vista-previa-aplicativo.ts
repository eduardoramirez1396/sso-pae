import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Icono } from '@shared/ui/icono/icono';
import { TONO_APP } from '../../../data/aspecto-aplicativo.data';
import { cifras } from '../../../utils/cifras.util';
import { AplicativoFormularioStore } from '../aplicativo-formulario.store';

@Component({
  selector: 'app-vista-previa-aplicativo',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './vista-previa-aplicativo.html',
  host: { class: 'contents' },
})
export class VistaPreviaAplicativo {
  protected readonly formulario = inject(AplicativoFormularioStore);

  protected readonly numeros = computed(() => {
    const c = cifras(this.formulario.modulos());
    return [
      { t: 'Módulos', v: c.modulos },
      { t: 'Opciones', v: c.opciones },
      { t: 'Acciones', v: c.acciones },
      { t: 'Perfiles', v: this.formulario.perfiles().length },
    ];
  });
  protected readonly tonoColor = computed(() => TONO_APP[this.formulario.color()]);
}
