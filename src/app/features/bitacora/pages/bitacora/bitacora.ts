import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { Evento } from '@core/auditoria/evento.model';
import { ETIQUETA_EVENTO, TONO_EVENTO } from '@core/auditoria/eventos.data';
import { BuzonService } from '@core/externos/buzon.service';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { fechaHora } from '@core/tiempo/fechas.util';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { Tono } from '@shared/models/tono.model';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { Columna } from '@shared/ui/tabla/columna.model';
import { Tabla } from '@shared/ui/tabla/tabla';

@Component({
  selector: 'app-bitacora',
  imports: [Encabezado, Tabla, Icono, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado
      titulo="Bitácora"
      [sub]="
        vigilanteService.contexto().rol === 'organizador'
          ? 'Eventos de ' + vigilanteService.contexto().unidad + '.'
          : 'Ingresos, salidas, fallidos, bloqueos y cambios. Solo se agrega: no se edita ni se borra.'
      ">
      <button type="button" class="btn" (click)="exportar()"><app-icono n="descargar" [tam]="16" /> Exportar CSV</button>
    </app-encabezado>
    <p class="mt-3 flex items-center gap-2 text-[12.5px]" [class]="sinCodigos() ? 'text-emerald-700' : 'text-red-700'">
      <app-icono [n]="sinCodigos() ? 'escudo-check' : 'alerta'" [tam]="15" />{{
        sinCodigos()
          ? 'Comprobado: ningún código de doble factor enviado aparece en la bitácora.'
          : 'Atención: se encontró un código en la bitácora.'
      }}
    </p>
    <div class="mt-3">
      <app-tabla
        [filas]="filas()"
        [columnas]="columnas"
        [idFila]="idFila"
        buscador="Buscar en el detalle, persona o aplicativo"
        ordenInicial="t"
        [descendente]="true"
        [porPagina]="25"
        [exportar]="null"
        vacio="No hay eventos con este filtro.">
        <div filtros class="flex w-full flex-wrap gap-2 sm:w-auto">
          <app-selector
            class="w-full sm:w-60"
            [compacto]="true"
            [opciones]="opcionesTipo"
            placeholder="Todos los eventos"
            etiqueta="Filtrar por tipo de evento"
            [valor]="tipo()"
            (valorChange)="tipo.set($event)" />
          <app-selector
            class="w-full sm:w-44"
            [compacto]="true"
            [opciones]="opcionesResultado"
            placeholder="Todo resultado"
            etiqueta="Filtrar por resultado"
            [valor]="resultado()"
            (valorChange)="resultado.set($event)" />
        </div>
      </app-tabla>
    </div>
  `,
})
export class BitacoraPagina implements OnInit {
  private readonly bitacoraService = inject(BitacoraService);
  private readonly buzonService = inject(BuzonService);
  private readonly interfazService = inject(InterfazService);
  protected readonly vigilanteService = inject(VigilanteService);

  protected readonly tipo = signal('');
  protected readonly resultado = signal('');
  protected readonly opcionesTipo: OpcionSelector[] = Object.entries(ETIQUETA_EVENTO)
    .map(([valor, etiqueta]) => ({ valor, etiqueta }))
    .sort((a, b) => a.etiqueta.localeCompare(b.etiqueta));
  protected readonly opcionesResultado: OpcionSelector[] = [
    { valor: 'ok', etiqueta: 'Correcto' },
    { valor: 'fallido', etiqueta: 'Fallido' },
    { valor: 'denegado', etiqueta: 'Denegado' },
  ];
  private readonly base = computed(() => {
    const c = this.vigilanteService.contexto();
    const e = this.bitacoraService.eventos();
    return c.rol === 'organizador' ? e.filter((x) => !!x.unidad && c.unidades!.includes(x.unidad)) : e;
  });
  protected readonly filas = computed(() =>
    this.base().filter((e) => (!this.tipo() || e.tipo === this.tipo()) && (!this.resultado() || e.resultado === this.resultado())),
  );
  protected readonly sinCodigos = computed(() => {
    const codigos = this.buzonService
      .correos()
      .map((c) => c.codigo)
      .filter((c): c is string => !!c);
    const texto = JSON.stringify(this.bitacoraService.eventos());
    return !codigos.some((c) => texto.includes(c));
  });
  protected readonly idFila = (e: Evento) => e.id;
  protected readonly columnas: Columna<Evento>[] = [
    { id: 't', titulo: 'Fecha', valor: (e) => fechaHora(e.t), orden: (e) => e.t, movil: true },
    {
      id: 'tipo',
      titulo: 'Evento',
      valor: (e) => ETIQUETA_EVENTO[e.tipo],
      tono: (e) => (e.resultado === 'denegado' ? 'peligro' : (TONO_EVENTO[e.tipo] as Tono)),
      movil: true,
    },
    {
      id: 'quien',
      titulo: 'Sobre',
      valor: (e) => e.sujeto ?? e.actor,
      sub: (e) => (e.sujeto && e.sujeto !== e.actor ? `por ${e.actor}` : (e.unidad ?? '')),
      movil: true,
    },
    {
      id: 'detalle',
      titulo: 'Detalle',
      valor: (e) => e.detalle,
      sub: (e) => (e.antes || e.despues ? `${e.antes ?? '—'} → ${e.despues ?? '—'}` : ''),
    },
    { id: 'app', titulo: 'Aplicativo', valor: (e) => e.aplicativo ?? '—' },
    { id: 'origen', titulo: 'Origen', valor: (e) => e.ip ?? '—', sub: (e) => e.dispositivo ?? '' },
    {
      id: 'resultado',
      titulo: 'Resultado',
      valor: (e) => ({ ok: 'Correcto', fallido: 'Fallido', denegado: 'Denegado' })[e.resultado],
      tono: (e) => (e.resultado === 'ok' ? 'ok' : 'peligro'),
    },
  ];

  ngOnInit(): void {
    this.interfazService.fijar('Bitácora', [MIGA_ADMIN, { t: 'Bitácora' }]);
  }

  protected exportar(): void {
    const esc = (v: string) => `"${v.replaceAll('"', '""')}"`;
    const filas = [
      ['fecha', 'evento', 'actor', 'sujeto', 'unidad', 'aplicativo', 'ip', 'resultado', 'detalle'],
      ...this.filas().map((e) => [
        new Date(e.t).toISOString(),
        e.tipo,
        e.actor,
        e.sujeto ?? '',
        e.unidad ?? '',
        e.aplicativo ?? '',
        e.ip ?? '',
        e.resultado,
        e.detalle,
      ]),
    ];
    const blob = new Blob([filas.map((f) => f.map(esc).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'bitacora-sgi-pae.csv';
    a.click();
    URL.revokeObjectURL(a.href);
    this.interfazService.avisar(`Se exportaron ${this.filas().length} eventos.`, 'ok');
  }
}
