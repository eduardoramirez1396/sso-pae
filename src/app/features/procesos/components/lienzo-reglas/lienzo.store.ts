import { computed, inject, Injectable, signal } from '@angular/core';
import { Regla } from '@features/reglas/models/regla.model';
import { ReglasService } from '@features/reglas/services/reglas.service';
import { idRegla, reglasUsadas, SITUACION } from '@features/reglas/utils/contexto.util';
import { usoPendiente } from '@features/reglas/utils/uso.util';
import { estadoRegla, ultima } from '@features/reglas/utils/version.util';
import { alcanceDe } from '@features/situaciones/data/alcances.data';
import { SituacionesService } from '@features/situaciones/services/situaciones.service';
import { LienzosService } from '../../services/lienzos.service';
import { ProcesosService } from '../../services/procesos.service';
import { acomodar, ALTO, ANCHO, libre, MARGEN, Punto } from '../../utils/lienzo.util';

const usa = (r: Regla) => reglasUsadas(ultima(r).contenido);

// Qué reglas se ven, dónde está cada una y cómo se conectan.
@Injectable()
export class LienzoStore {
  private readonly reglasService = inject(ReglasService);
  private readonly procesosService = inject(ProcesosService);
  private readonly situacionesService = inject(SituacionesService);
  private readonly lienzosService = inject(LienzosService);

  readonly proceso = signal('');
  readonly porFila = signal(3);
  // La que se está moviendo, hasta que se suelta.
  readonly movida = signal<{ codigo: string; p: Punto } | null>(null);
  // Lo que se dibuja mientras las reglas van a su nuevo lugar.
  readonly paso = signal<Record<string, Punto> | null>(null);

  // Las del proceso y las de otros procesos con las que se conectan.
  readonly reglas = computed(() => {
    const propias = this.reglasService.deProceso(this.proceso()).filter((r) => r.activa);
    const codigos = new Set(propias.map((r) => r.codigo));
    const usadas = new Set(propias.flatMap(usa));
    const traidas = this.lienzosService.de(this.proceso()).traidas;
    const conecta = (r: Regla) => usadas.has(r.codigo) || usa(r).some((c) => codigos.has(c)) || traidas.includes(r.codigo);
    return [...propias, ...this.reglasService.lista().filter((r) => r.activa && !codigos.has(r.codigo) && conecta(r))];
  });

  readonly nodos = computed(() =>
    this.reglas().map((r) => {
      const v = ultima(r);
      const incompleta = v.estado === 'borrador' && !v.pedida && this.reglasService.revisar(v).faltan.length > 0;
      const previstas = new Set(v.contenido.items.flatMap((i) => i.condiciones.flatMap((x) => (x.dato === SITUACION ? x.valores : []))));
      const propia = r.proceso === this.proceso();
      return {
        codigo: r.codigo,
        nombre: v.contenido.nombre,
        // Solo si viene de otro proceso.
        proceso: propia ? '' : (this.procesosService.proceso(r.proceso)?.nombre ?? ''),
        estado: incompleta ? { t: 'Por completar', tono: 'aviso' as const } : estadoRegla(r, this.reglasService.hoy()),
        situaciones: this.situacionesService
          .lista()
          .filter((s) => previstas.has(s.nombre))
          .map((s) => ({ nombre: s.nombre, icono: alcanceDe(s.alcance).icono })),
      };
    }),
  );

  readonly lineas = computed(() => {
    const aqui = new Set(this.reglas().map((r) => r.codigo));
    return this.reglas().flatMap((r) => {
      const v = ultima(r);
      const revision = this.reglasService.revisar(v);
      return usa(r)
        .filter((c) => aqui.has(c))
        .map((de) => ({ id: `${de}>${r.codigo}`, de, a: r.codigo, pendiente: usoPendiente(v.contenido, idRegla(de), revision) }));
    });
  });

  // Donde la dejaron; si nadie la movió, donde le toca por lo que usa.
  readonly lugares = computed<Record<string, Punto>>(() => {
    const codigos = this.reglas().map((r) => r.codigo);
    const puestos = this.lienzosService.de(this.proceso()).lugares;
    const solas = acomodar(codigos, (c) => usa(this.reglasService.regla(c)!), this.porFila());
    const fijos = codigos.filter((c) => puestos[c]).map((c) => [c, puestos[c]] as const);
    const l: Record<string, Punto> = Object.fromEntries(fijos);
    for (const c of codigos) l[c] ??= libre(solas[c], Object.values(l));
    return l;
  });

  readonly tamano = computed(() => {
    const l = this.reglas().map((r) => this.lugar(r.codigo));
    return {
      ancho: Math.max(0, ...l.map((p) => p.x + ANCHO)) + MARGEN * 2,
      alto: Math.max(0, ...l.map((p) => p.y + ALTO)) + MARGEN * 2,
    };
  });

  lugar(codigo: string): Punto {
    const m = this.movida();
    return m?.codigo === codigo ? m.p : (this.paso()?.[codigo] ?? this.lugares()[codigo] ?? { x: MARGEN, y: MARGEN });
  }

  fijar(codigo: string, p: Punto): void {
    this.lienzosService.poner(this.proceso(), { [codigo]: { x: Math.round(p.x), y: Math.round(p.y) } });
  }

  // Si al conectarlas la línea queda al revés, la que se usa va a su lugar, a la izquierda.
  enderezar(de: string, a: string): void {
    const l = this.lugares();
    if (l[de] && l[a] && l[a].x < l[de].x + ANCHO) this.lienzosService.soltar(this.proceso(), de);
  }

  ordenar(): void {
    this.lienzosService.ordenar(this.proceso());
  }

  traer(codigo: string): void {
    this.lienzosService.traer(this.proceso(), codigo);
  }

  // Solo la que se trajo y no se conecta con nada.
  readonly sacables = computed(() => {
    const unidas = new Set(this.lineas().flatMap((l) => [l.de, l.a]));
    return this.lienzosService.de(this.proceso()).traidas.filter((c) => !unidas.has(c));
  });

  sacar(codigo: string): void {
    this.lienzosService.sacar(this.proceso(), codigo);
  }

  readonly movidas = computed(() => this.reglas().some((r) => this.lienzosService.de(this.proceso()).lugares[r.codigo]));
}
