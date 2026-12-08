import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { Router } from '@angular/router';
import { CampoValor } from '@features/reglas/components/campo-valor/campo-valor';
import { Caso } from '@features/reglas/models/caso.model';
import { CasosService } from '@features/reglas/services/casos.service';
import { Icono } from '@shared/ui/icono/icono';
import { ReglaCorrida } from '../../models/corrida.model';
import { CorridasService } from '../../services/corridas.service';

// Un caso por todos los pasos del proceso: se cambia un dato y se ve qué responde cada regla.
@Component({
  selector: 'app-corrida-caso',
  imports: [CampoValor, Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  templateUrl: './corrida-caso.html',
})
export class CorridaCaso {
  private readonly corridasService = inject(CorridasService);
  private readonly casosService = inject(CasosService);
  private readonly router = inject(Router);

  readonly proceso = input.required<string>();
  readonly caso = input<string>();
  readonly elige = output<string>();

  protected readonly casos = computed(() => this.casosService.de(this.proceso()));
  protected readonly abierto = computed(() => this.casos().find((c) => c.id === this.caso()) ?? this.casos()[0]);
  private readonly armados = computed(() => this.corridasService.pasos(this.proceso()));
  protected readonly pasos = computed(() => {
    const datos = this.abierto()?.datos ?? {};
    return this.armados().map((p) => ({
      ...p,
      reglas: p.reglas.map((regla) => ({ regla, r: this.corridasService.responder(regla, datos) })),
    }));
  });

  protected agregar(): void {
    this.elige.emit(this.casosService.agregar(this.proceso(), this.abierto()).id);
  }

  protected nombrar(c: Caso, nombre: string): void {
    this.casosService.cambiar(this.proceso(), c.id, { nombre: nombre.trim() || c.nombre });
  }

  protected llenar(dato: string, v: string): void {
    const c = this.abierto() ?? this.casosService.agregar(this.proceso());
    this.casosService.cambiar(this.proceso(), c.id, { datos: { ...c.datos, [dato]: v } });
  }

  protected quitar(id: string): void {
    this.casosService.quitar(this.proceso(), id);
  }

  // Se abre en la regla con este mismo caso, donde se ve por qué respondió eso.
  protected ver(r: ReglaCorrida): void {
    const c = this.abierto();
    const datos = Object.fromEntries(r.pide.map((d) => [d.id, c?.datos[d.id] ?? '']).filter(([, v]) => v));
    const caso = c && r.pide.length ? this.casosService.conDatos(r.codigo, datos, c.nombre).id : undefined;
    void this.router.navigate(['/reglas', r.codigo], { queryParams: { caso } });
  }
}
