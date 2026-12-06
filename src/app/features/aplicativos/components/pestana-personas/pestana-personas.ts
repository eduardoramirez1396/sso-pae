import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { OrigenesService } from '@core/navegacion/origenes.service';
import { fecha } from '@core/tiempo/fechas.util';
import { ConsultaAccesosService } from '@features/accesos/services/consulta-accesos.service';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { Columna } from '@shared/ui/tabla/columna.model';
import { Tabla } from '@shared/ui/tabla/tabla';
import { FilaPersona } from '../../models/fila-persona.model';
import { PerfilesService } from '../../services/perfiles.service';

@Component({
  selector: 'app-pestana-personas',
  imports: [Tabla],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="mb-3 text-[13px] text-tinta-2 num">{{ resumen() }}</p>
    <app-tabla
      [filas]="filas()"
      [columnas]="columnas"
      [idFila]="idFila"
      buscador="Buscar persona, perfil o ámbito"
      ordenInicial="desde"
      [descendente]="true"
      vacio="Nadie tiene acceso a este aplicativo todavía."
      (abrir)="abrir($event)" />
  `,
})
export class PestanaPersonas {
  private readonly consultaAccesosService = inject(ConsultaAccesosService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly origenesService = inject(OrigenesService);

  readonly app = input.required<string>();

  protected readonly idFila = (f: FilaPersona) => f.sub;
  protected readonly filas = computed<FilaPersona[]>(() => {
    const porPersona = new Map<string, FilaPersona>();
    for (const a of this.consultaAccesosService.personasCon(this.app())) {
      const i = this.consultaUsuariosService.identidad(a.sub);
      const f = porPersona.get(a.sub) ?? {
        sub: a.sub,
        persona: i?.nombre ?? a.sub,
        usuario: i?.usuario ?? '',
        accesos: [],
        ambitos: [],
        desde: a.desde,
      };
      f.accesos.push({ perfil: this.perfilesService.perfil(a.perfil)?.nombre ?? a.perfil, ambito: a.ambito });
      if (!f.ambitos.includes(a.ambito)) f.ambitos.push(a.ambito);
      f.desde = Math.min(f.desde, a.desde);
      porPersona.set(a.sub, f);
    }
    for (const f of porPersona.values())
      f.accesos.sort((x, y) => x.perfil.localeCompare(y.perfil, 'es') || x.ambito.localeCompare(y.ambito, 'es'));
    return [...porPersona.values()];
  });
  protected readonly resumen = computed(() => {
    const p = this.filas().length;
    const a = this.filas().reduce((n, f) => n + f.accesos.length, 0);
    return p
      ? `${p === 1 ? '1 persona' : `${p} personas`} con ${a === 1 ? '1 acceso' : `${a} accesos`} en total. Toca una persona para ver su ficha.`
      : '';
  });
  private readonly texto = (f: FilaPersona) =>
    f.accesos.map((a) => (f.ambitos.length > 1 ? `${a.perfil} (${a.ambito})` : a.perfil)).join(', ');
  protected readonly columnas: Columna<FilaPersona>[] = [
    { id: 'persona', titulo: 'Persona', valor: (f) => f.persona, sub: (f) => f.usuario },
    {
      id: 'perfiles',
      titulo: 'Perfiles',
      valor: this.texto,
      etiquetas: (f) => f.accesos.map((a) => ({ t: a.perfil, sub: f.ambitos.length > 1 ? a.ambito : undefined })),
      orden: (f) => f.accesos.length,
      movil: true,
    },
    {
      id: 'ambito',
      titulo: 'Ámbito',
      valor: (f) => (f.ambitos.length > 1 ? `${f.ambitos.length} ámbitos` : f.ambitos[0]),
      orden: (f) => f.ambitos.join(', '),
    },
    { id: 'desde', titulo: 'Desde', valor: (f) => fecha(f.desde), orden: (f) => f.desde, movil: true },
  ];

  protected abrir(f: FilaPersona): void {
    this.origenesService.verPersona(f.sub);
  }
}
