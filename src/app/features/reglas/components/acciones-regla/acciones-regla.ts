import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ItemMenu } from '@core/interfaz/interfaz.model';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { Icono } from '@shared/ui/icono/icono';
import { mensajeError } from '@shared/utils/mensaje-error.util';
import { EditorReglaStore } from '../../services/editor-regla.store';
import { ReglasService } from '../../services/reglas.service';

interface Accion {
  t: string;
  icono: string;
  hacer: () => void;
}

// Un solo botón principal: el siguiente paso de la regla según su estado y lo que permite el perfil.
@Component({
  selector: 'app-acciones-regla',
  imports: [Icono, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-wrap gap-2' },
  templateUrl: './acciones-regla.html',
})
export class AccionesRegla {
  protected readonly editor = inject(EditorReglaStore);
  private readonly reglasService = inject(ReglasService);
  private readonly sesionService = inject(SesionService);
  private readonly interfazService = inject(InterfazService);
  private readonly router = inject(Router);

  protected readonly codigo = this.editor.codigo;
  private readonly aprueba = computed(() => this.sesionService.puede('REG/REG/APR'));
  private readonly edita = computed(() => this.sesionService.puede('REG/REG/MOD'));
  private readonly publica = computed(() => this.sesionService.puede('REG/REG/PUB'));

  protected readonly principal = computed<Accion | null>(() => {
    const v = this.editor.version();
    if (!v || !this.editor.esUltima() || !this.editor.regla()?.activa || this.editor.sucia()) return null;
    if (v.estado === 'borrador' && this.aprueba())
      return {
        t: 'Aprobar',
        icono: 'check',
        hacer: () => this.intentar(() => this.reglasService.aprobar(this.codigo()), 'Se aprobó. Falta publicarla.'),
      };
    if (v.estado === 'borrador' && !v.pedida && this.edita())
      return {
        t: 'Pedir aprobación',
        icono: 'enviar',
        hacer: () => this.intentar(() => this.reglasService.pedirAprobacion(this.codigo()), 'Se envió para aprobar.'),
      };
    if (v.estado === 'aprobada' && this.publica()) return { t: 'Publicar', icono: 'rayo', hacer: () => this.ir('publicar') };
    if (v.estado === 'publicada' && this.edita())
      return {
        t: 'Editar',
        icono: 'lapiz',
        hacer: () =>
          this.intentar(() => this.reglasService.nuevaVersion(this.codigo()), `Estás en la versión ${v.n + 1}. La ${v.n} sigue rigiendo.`),
      };
    return null;
  });
  protected readonly faltan = computed(() => (this.editor.version()?.estado === 'borrador' ? this.editor.revision().faltan : []));
  protected readonly devolver = computed(() => {
    const v = this.editor.version();
    return !!v && this.editor.esUltima() && !!this.editor.regla()?.activa && this.aprueba() && (!!v.pedida || v.estado === 'aprobada');
  });
  protected readonly seguir = computed(() => !!this.editor.version()?.pedida && this.editor.esUltima() && this.edita() && !this.aprueba());
  private readonly items = computed<ItemMenu[]>(() => {
    const r = this.editor.regla();
    const v = this.editor.version();
    if (!r || !v) return [];
    const l: ItemMenu[] = [];
    if (r.activa && this.editor.esUltima() && v.estado === 'borrador' && v.n > 1 && this.edita())
      l.push({ id: 'descartar', etiqueta: `Descartar la versión ${v.n}`, icono: 'papelera', tono: 'peligro' });
    const publicada = r.versiones.some((x) => x.estado === 'publicada');
    if (publicada ? this.publica() : this.edita())
      l.push(
        r.activa
          ? { id: 'desactivar', etiqueta: 'Desactivar la regla', icono: 'pausa', tono: 'peligro' }
          : { id: 'activar', etiqueta: 'Activar la regla', icono: 'play' },
      );
    return l;
  });
  protected readonly hayMenu = computed(() => this.items().length > 0);

  protected menu(e: MouseEvent): void {
    const b = e.currentTarget as HTMLElement;
    const r = b.getBoundingClientRect();
    this.interfazService.abrirMenu(r.right, r.bottom + 4, this.items(), (id) => this.ir(id), this.codigo(), b);
  }

  protected seguirEditando(): void {
    this.intentar(() => this.reglasService.retirarPedido(this.codigo()), 'Ya puedes seguir editando.');
  }

  private ir(paso: string): void {
    void this.router.navigate(['/reglas', this.codigo(), paso]);
  }

  private intentar(fn: () => void, aviso: string): void {
    try {
      fn();
      this.interfazService.avisar(aviso);
    } catch (e) {
      this.interfazService.avisar(mensajeError(e), 'peligro');
    }
  }
}
