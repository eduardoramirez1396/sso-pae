import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { Arrastre } from '@shared/ui/arrastre/arrastre';
import { Icono } from '@shared/ui/icono/icono';
import { reordenar } from '@shared/utils/reordenar.util';
import { iconoAplicativo, TONO_APP } from '../../../data/aspecto-aplicativo.data';
import { ClienteOidc } from '../../../models/cliente-oidc.model';
import { AplicativosService } from '../../../services/aplicativos.service';
import { ConsultaAplicativosService } from '../../../services/consulta-aplicativos.service';
import { AplicativosListaStore } from '../aplicativos-lista.store';

@Component({
  selector: 'app-orden-aplicativos',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './orden-aplicativos.html',
  host: { class: 'contents' },
})
export class OrdenAplicativos {
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly aplicativosService = inject(AplicativosService);
  private readonly vigilanteService = inject(VigilanteService);
  private readonly interfazService = inject(InterfazService);
  protected readonly pagina = inject(AplicativosListaStore);

  protected readonly arr = new Arrastre();
  protected readonly icono = iconoAplicativo;
  protected readonly listaOrden = computed(() =>
    this.pagina
      .orden()
      .map((id) => this.consultaAplicativosService.cliente(id))
      .filter((c): c is ClienteOidc => !!c),
  );
  protected readonly cambioOrden = computed(
    () =>
      this.pagina.orden().join('|') !==
      this.consultaAplicativosService
        .clientes()
        .map((c) => c.clientId)
        .join('|'),
  );

  protected tono(c: ClienteOidc): string {
    return TONO_APP[c.color];
  }

  protected soltarApp(e: DragEvent): void {
    const r = this.arr.soltar(e);
    if (!r) return;
    const l = this.pagina.orden();
    this.pagina.orden.set(reordenar(l, l.indexOf(r.origen), l.indexOf(r.destino), r.antes));
  }

  protected moverApp(i: number, d: -1 | 1): void {
    this.pagina.orden.set(reordenar(this.pagina.orden(), i, i + d, d < 0));
  }

  protected guardarOrden(): void {
    try {
      this.aplicativosService.ordenarAplicativos(this.pagina.orden(), this.vigilanteService.actor()!);
      this.pagina.ordenando.set(false);
      this.interfazService.avisar('Se guardó el orden. Así los verá cada persona en Tus sistemas.', 'ok');
    } catch (e) {
      this.interfazService.avisar((e as Error).message, 'peligro');
    }
  }
}
