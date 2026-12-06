import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { EstructurasService } from '../../services/estructuras.service';
import { PerfilesService } from '../../services/perfiles.service';

@Component({
  selector: 'app-que-permite',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './que-permite.html',
})
export class QuePermite {
  private readonly estructurasService = inject(EstructurasService);
  private readonly perfilesService = inject(PerfilesService);

  readonly perfil = input.required<string>();

  protected readonly modulos = computed(() => this.estructurasService.modulosDe(this.perfil()));
  protected readonly descripcion = computed(() => this.perfilesService.perfil(this.perfil())?.descripcion ?? '');
}
