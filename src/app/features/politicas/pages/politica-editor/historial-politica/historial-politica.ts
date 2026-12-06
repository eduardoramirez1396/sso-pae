import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { fechaHora } from '@core/tiempo/fechas.util';
import { Politica } from '../../../models/politica.model';
import { conReglaDocumento, diferencias, valorPolitica } from '../../../utils/politica.util';
import { PoliticaEditorStore } from '../politica-editor.store';

@Component({
  selector: 'app-historial-politica',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './historial-politica.html',
  host: { class: 'columna' },
})
export class HistorialPolitica {
  private readonly interfazService = inject(InterfazService);
  protected readonly editor = inject(PoliticaEditorStore);

  protected readonly fh = fechaHora;
  protected readonly abierta = signal<number | null>(null);
  protected readonly historial = computed(() => {
    const vs = this.editor.versiones();
    return vs.map((v, i) => ({ v, vigente: i === 0, inicial: !vs[i + 1], cambios: vs[i + 1] ? diferencias(vs[i + 1], v) : [] }));
  });
  protected readonly valores = valorPolitica;

  protected alternar(v: number): void {
    this.abierta.update((x) => (x === v ? null : v));
  }

  protected compararCon(v: number): void {
    this.editor.desde.set(v);
    this.editor.hasta.set(this.editor.actual()!.version);
    document.getElementById('comparar')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  protected restaurar(v: Politica): void {
    const a = this.editor.actual()!;
    const { version: _v, publicada: _p, autor: _a, sustento: _s, tipo: _t, ...valores } = v;
    const antes = valores.dobleFactor;
    this.editor.b.set(conReglaDocumento({ ...structuredClone(a), ...structuredClone(valores) }));
    this.editor.subioFactor.set(antes !== this.editor.b().dobleFactor);
    this.editor.restaurando.set(v.version);
    this.editor.sustento.set(`Se restauran los valores de la versión ${v.version}.`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    this.interfazService.avisar(`Cargaste los valores de la v${v.version}. Revisa y publica para que rijan.`, 'info');
  }
}
