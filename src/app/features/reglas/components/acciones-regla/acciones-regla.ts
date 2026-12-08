import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { Icono } from '@shared/ui/icono/icono';
import { AccionesReglaService } from '../../services/acciones-regla.service';
import { EditorReglaStore } from '../../services/editor-regla.store';

// Un solo botón principal: el siguiente paso de la regla según su estado y lo que permite el perfil.
@Component({
  selector: 'app-acciones-regla',
  imports: [Icono, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-wrap gap-2' },
  templateUrl: './acciones-regla.html',
})
export class AccionesRegla {
  private readonly editor = inject(EditorReglaStore);
  private readonly accionesService = inject(AccionesReglaService);
  private readonly interfazService = inject(InterfazService);

  protected readonly codigo = this.editor.codigo;
  // Las versiones anteriores solo se miran.
  private readonly regla = computed(() => (this.editor.esUltima() ? this.editor.regla() : undefined));
  protected readonly principal = computed(() =>
    this.regla() && !this.editor.sucia() ? this.accionesService.siguiente(this.regla()!) : null,
  );
  protected readonly faltan = computed(() => (this.editor.version()?.estado === 'borrador' ? this.editor.revision().faltan : []));
  protected readonly devolver = computed(() => !!this.regla() && this.accionesService.puedeDevolver(this.regla()!));
  protected readonly seguir = computed(() => !!this.regla() && this.accionesService.puedeSeguir(this.regla()!));
  private readonly items = computed(() => (this.regla() ? this.accionesService.deCuidado(this.regla()!) : []));
  protected readonly hayMenu = computed(() => this.items().length > 0);

  protected menu(e: MouseEvent): void {
    const b = e.currentTarget as HTMLElement;
    const r = b.getBoundingClientRect();
    this.interfazService.abrirMenu(r.right, r.bottom + 4, this.items(), (id) => this.hacer(id), this.codigo(), b);
  }

  protected hacer(id: string): void {
    this.accionesService.hacer(id, this.codigo());
  }
}
