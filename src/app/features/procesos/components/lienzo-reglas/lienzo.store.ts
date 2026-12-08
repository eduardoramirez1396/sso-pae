import { computed, inject, Injectable, signal } from '@angular/core';
import { Regla } from '@features/reglas/models/regla.model';
import { ReglasService } from '@features/reglas/services/reglas.service';
import { idRegla, reglasUsadas, SITUACION } from '@features/reglas/utils/contexto.util';
import { usoPendiente } from '@features/reglas/utils/uso.util';
import { estadoRegla, ultima } from '@features/reglas/utils/version.util';
import { AlcancesService } from '@features/alcances/services/alcances.service';
import { SituacionesService } from '@features/situaciones/services/situaciones.service';
import { LienzosService } from '../../services/lienzos.service';
import { ProcesosService } from '../../services/procesos.service';
import { acomodar, ALTO, ANCHO, libre, MARGEN, Punto } from '../../utils/lienzo.util';
import { Lados, Ruta, ruta } from '../../utils/ruta.util';

const usa = (r: Regla) => reglasUsadas(ultima(r).contenido);

// Qué reglas se ven, dónde está cada una y cómo se conectan.
@Injectable()
export class LienzoStore {
  private readonly reglasService = inject(ReglasService);
  private readonly procesosService = inject(ProcesosService);
  private readonly situacionesService = inject(SituacionesService);
  private readonly alcancesService = inject(AlcancesService);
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
        estado: incompleta ? { t: 'Incompleta', tono: 'aviso' as const } : estadoRegla(r, this.reglasService.hoy()),
        situaciones: this.alcancesService
          .lista()
          .map((a) => ({
            icono: a.icono,
            l: this.situacionesService.lista().filter((s) => s.alcance === a.id && previstas.has(s.nombre)),
          }))
          .filter((x) => x.l.length)
          .map((x) => ({ icono: x.icono, cuantas: x.l.length, nombres: x.l.map((s) => s.nombre).join(', ') })),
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

  // Mientras algo se mueve solo se vuelven a trazar sus líneas; al soltar, todas buscan su mejor camino.
  private readonly trazadas = new Map<string, { corta: string; total: string; r: Ruta }>();
  readonly rutas = computed(() => {
    const puntos = new Map(this.reglas().map((r) => [r.codigo, this.lugar(r.codigo)]));
    const quieto = !this.movida() && !this.paso();
    const mapa = quieto ? [...puntos.values()].map((p) => `${p.x},${p.y}`).join() : '';
    const lados = this.lienzosService.de(this.proceso()).lados ?? {};
    return this.lineas().map((l) => {
      const [p, q, suyos] = [puntos.get(l.de)!, puntos.get(l.a)!, lados[l.id]];
      const corta = [p.x, p.y, q.x, q.y, suyos?.de, suyos?.a].join();
      const total = `${corta}|${mapa}`;
      const antes = this.trazadas.get(l.id);
      const sirve = antes && (quieto ? antes.total === total : antes.corta === corta);
      const r = sirve ? antes.r : ruta(p, q, this.sinEllas(puntos, l.de, l.a), suyos);
      if (!sirve) this.trazadas.set(l.id, { corta, total, r });
      return { ...l, ...r, lados: suyos };
    });
  });

  private sinEllas(puntos: Map<string, Punto>, ...codigos: string[]): Punto[] {
    return [...puntos].filter(([c]) => !codigos.includes(c)).map(([, p]) => p);
  }

  // Cómo quedaría la línea antes de soltarla.
  probar(de: string, a: string, lados: Lados): Ruta {
    const puntos = new Map(this.reglas().map((r) => [r.codigo, this.lugar(r.codigo)]));
    return ruta(this.lugar(de), this.lugar(a), this.sinEllas(puntos, de, a), lados);
  }

  // Desde que alguien pone una a mano, las demás se quedan donde están. Solo se mueven con Ordenar.
  fijar(codigo: string, p: Punto): void {
    const { [codigo]: _, ...otras } = this.lugares();
    this.lienzosService.poner(this.proceso(), { ...otras, [codigo]: libre(p, Object.values(otras)) });
  }

  ponerLados(linea: string, lados?: Lados): void {
    this.lienzosService.ponerLados(this.proceso(), linea, lados);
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

  readonly movidas = computed(() => {
    const { lugares, lados } = this.lienzosService.de(this.proceso());
    return this.reglas().some((r) => lugares[r.codigo]) || this.lineas().some((l) => lados?.[l.id]);
  });
}
