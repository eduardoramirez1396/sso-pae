import { inject, Injectable } from '@angular/core';
import { guardar, leer } from '@core/almacenamiento/almacenamiento.util';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { Proceso } from '@features/procesos/models/proceso.model';
import { ProcesosService } from '@features/procesos/services/procesos.service';
import { Caso } from '@features/reglas/models/caso.model';
import { Regla } from '@features/reglas/models/regla.model';
import { CasosService } from '@features/reglas/services/casos.service';
import { DatosService } from '@features/reglas/services/datos.service';
import { ReglasService } from '@features/reglas/services/reglas.service';
import { usados } from '@features/reglas/utils/contexto.util';
import { limpio } from '@features/reglas/utils/valor.util';
import { ultima } from '@features/reglas/utils/version.util';
import { SituacionesService } from '@features/situaciones/services/situaciones.service';
import { alimentacion } from './data/alimentacion.data';
import { compras } from './data/compras.data';
import { DATOS } from './data/datos.data';
import { pagos } from './data/pagos.data';
import { PROCESOS } from './data/procesos.data';
import { seguridad } from './data/seguridad.data';
import { situaciones } from './data/situaciones.data';
import { supervision } from './data/supervision.data';
import { eventosDe } from './utils/eventos.util';

const VERSION = 6;
// A quien ya tenía los ejemplos solo se le suma lo nuevo: lo demás no se toca.
const YA_LOS_TENIA = 4;
const REGLAS_NUEVAS = ['COM-06', 'PAG-04', 'PAG-05'];
const DATOS_NUEVOS = ['firma'];

// Los procesos guardados antes no tenían estos campos.
const SIN_FICHA = { icono: 'capas', dueno: '', sistemas: [], sustento: '', categorias: [] };

// Los ejemplos se agregan a lo que ya hay: lo que alguien creó o cambió en este navegador se queda como está.
@Injectable({ providedIn: 'root' })
export class EjemplosService {
  private readonly procesosService = inject(ProcesosService);
  private readonly datosService = inject(DatosService);
  private readonly situacionesService = inject(SituacionesService);
  private readonly reglasService = inject(ReglasService);
  private readonly casosService = inject(CasosService);
  private readonly bitacoraService = inject(BitacoraService);

  iniciar(): void {
    const cargada = leer<number>('ejemplos', 0);
    if (cargada >= VERSION) return;
    const ahora = Date.now();
    if (cargada >= YA_LOS_TENIA) {
      if (cargada === YA_LOS_TENIA) this.situacionesService.cargar([...this.situacionesService.lista(), ...this.situacionesNuevas(ahora)]);
      this.sumarNuevas(ahora);
      return guardar('ejemplos', VERSION);
    }
    // Si algo ya existe con otro código, los ejemplos pasan a usar ese.
    const cambio = new Map<string, string>();
    const procesos = this.procesos(cambio);
    const datos = this.datos(cambio);
    const guardadas = this.reglasService.lista().map(alDia);
    // Los ejemplos que nadie tocó se cambian por los nuevos; los demás se quedan como están.
    const previas = guardadas.filter(tocada);
    const casos = { ...this.casosService.todos() };
    const reglas: Regla[] = [];
    for (const e of todas(ahora)) {
      const proceso = cambio.get(e.regla.proceso) ?? e.regla.proceso;
      const nombre = ultima(e.regla).contenido.nombre;
      const suyas = [...previas, ...reglas].filter((r) => r.proceso === proceso);
      const mismo = (r: Regla) => r.proceso === proceso && limpio(ultima(r).contenido.nombre) === limpio(nombre);
      const igual = suyas.find(mismo);
      const codigo = (igual ?? guardadas.find(mismo))?.codigo ?? this.libre(proceso, e.regla.codigo, suyas);
      if (codigo !== e.regla.codigo) cambio.set(`regla:${e.regla.codigo}`, `regla:${codigo}`);
      if (igual) continue;
      reglas.push({ ...con(cambio, e.regla), codigo, proceso });
      const ya = casos[codigo] ?? [];
      casos[codigo] = [...ya, ...con<Caso[]>(cambio, e.casos).filter((c) => !ya.some((x) => x.nombre === c.nombre))];
    }
    const propias = this.situacionesService.lista().map((s) => ({ ...s, alcance: s.alcance ?? 'lugar' }));
    const nuevas = this.situacionesNuevas(ahora);

    this.procesosService.cargar(procesos);
    this.datosService.cargar(datos);
    this.situacionesService.cargar([...propias, ...nuevas]);
    this.reglasService.cargar([...previas, ...reglas].sort((a, b) => a.codigo.localeCompare(b.codigo)));
    this.casosService.cargar(casos);
    const codigos = new Set(reglas.map((r) => `/reglas/${r.codigo}`));
    const anotados = this.bitacoraService.eventos().filter((x) => !(x.sub.startsWith('ejemplo-') && codigos.has(x.url ?? '')));
    this.bitacoraService.cargar([...eventosDe(reglas, nuevas), ...anotados]);
    guardar('ejemplos', VERSION);
  }

  // Una regla nueva entra si su proceso, los datos y las reglas que usa siguen ahí, aunque tengan otro código.
  private sumarNuevas(ahora: number): void {
    const cambio = new Map<string, string>();
    const faltan = new Set<string>();
    const ubicar = (id: string, suyo: string | undefined) => (suyo ? cambio.set(id, suyo) : faltan.add(id));
    const igual = (a: string) => (x: { nombre: string }) => limpio(x.nombre) === limpio(a);
    for (const p of PROCESOS)
      ubicar(
        p.codigo,
        this.procesosService
          .lista()
          .filter((x) => x.activo)
          .find(igual(p.nombre))?.codigo,
      );
    for (const d of DATOS) {
      const suyo = this.datosService.lista().find(igual(d.nombre));
      if (suyo || !DATOS_NUEVOS.includes(d.id)) ubicar(d.id, suyo?.tipo === d.tipo ? suyo.id : undefined);
    }
    const reglas = [...this.reglasService.lista()];
    const casos = { ...this.casosService.todos() };
    const nuevas: Regla[] = [];
    const ejemplos = todas(ahora).map((e) => {
      const proceso = cambio.get(e.regla.proceso);
      const suyas = reglas.filter((r) => r.proceso === proceso);
      return { ...e, proceso, suya: suyas.find((r) => igual(ultima(e.regla).contenido.nombre)(ultima(r).contenido)) };
    });
    for (const e of ejemplos) ubicar(`regla:${e.regla.codigo}`, e.suya?.activa ? `regla:${e.suya.codigo}` : undefined);
    for (const { regla, casos: suyos, proceso, suya } of ejemplos) {
      const usa = regla.versiones.flatMap((v) => usados(v.contenido));
      if (!REGLAS_NUEVAS.includes(regla.codigo) || !proceso || suya || usa.some((x) => faltan.has(x))) continue;
      const codigo = this.libre(
        proceso,
        regla.codigo,
        reglas.filter((r) => r.proceso === proceso),
      );
      const r = { ...con(cambio, regla), codigo, proceso };
      reglas.push(r);
      nuevas.push(r);
      casos[codigo] = [...(casos[codigo] ?? []), ...con(cambio, suyos)];
    }
    if (!nuevas.length) return;
    const usan = new Set(nuevas.flatMap((r) => r.versiones.flatMap((v) => usados(v.contenido))));
    const suyos = DATOS.filter((d) => DATOS_NUEVOS.includes(d.id) && usan.has(d.id));
    this.datosService.cargar([...this.datosService.lista(), ...suyos]);
    this.reglasService.cargar(reglas.sort((a, b) => a.codigo.localeCompare(b.codigo)));
    this.casosService.cargar(casos);
    this.bitacoraService.cargar([...eventosDe(nuevas, []), ...this.bitacoraService.eventos()]);
  }

  private situacionesNuevas(ahora: number) {
    const propias = this.situacionesService.lista();
    return situaciones(ahora).filter((s) => !propias.some((x) => limpio(x.nombre) === limpio(s.nombre)));
  }

  private procesos(cambio: Map<string, string>): Proceso[] {
    const l = this.procesosService.lista().map((p) => {
      const base = PROCESOS.find((x) => x.codigo === p.codigo && limpio(x.nombre) === limpio(p.nombre));
      return { ...SIN_FICHA, ...base, ...p };
    });
    for (const p of PROCESOS) {
      const igual = l.find((x) => limpio(x.nombre) === limpio(p.nombre));
      const codigo = igual?.codigo ?? (l.some((x) => x.codigo === p.codigo) ? this.procesosService.codigoPara(p.nombre) : p.codigo);
      if (codigo !== p.codigo) cambio.set(p.codigo, codigo);
      if (!igual) l.push({ ...p, codigo });
    }
    return l;
  }

  private datos(cambio: Map<string, string>) {
    const l = [...this.datosService.lista()];
    for (const d of DATOS) {
      const k = l.findIndex((x) => limpio(x.nombre) === limpio(d.nombre));
      const igual = l[k];
      if (!igual) l.push(d);
      else if (igual.tipo !== d.tipo) l.push({ ...d, nombre: `${d.nombre} (ejemplo)` });
      else {
        if (igual.id !== d.id) cambio.set(d.id, igual.id);
        if (igual.opciones) l[k] = { ...igual, opciones: [...new Set([...igual.opciones, ...(d.opciones ?? [])])] };
      }
    }
    return l;
  }

  private libre(proceso: string, codigo: string, suyas: Regla[]): string {
    const propuesto = `${proceso}-${codigo.split('-')[1]}`;
    if (!suyas.some((r) => r.codigo === propuesto)) return propuesto;
    const n = Math.max(...suyas.map((r) => Number(r.codigo.split('-')[1]))) + 1;
    return `${proceso}-${String(n).padStart(2, '0')}`;
  }
}

const todas = (ahora: number) => [seguridad, compras, alimentacion, pagos, supervision].flatMap((f) => f(ahora));

// Las reglas guardadas antes de que hubiera fórmulas.
const alDia = (r: Regla): Regla => ({
  ...r,
  versiones: r.versiones.map((v) => ({ ...v, contenido: { ...v.contenido, formulas: v.contenido.formulas ?? [] } })),
});

function tocada(r: Regla): boolean {
  const marcas = r.versiones.flatMap((v) => [v.creada, v.editada, v.pedida, v.devuelta, v.aprobada, v.publicada, v.descartada]);
  return !r.activa || marcas.some((m) => m && !m.sub.startsWith('ejemplo-'));
}

function con<T>(cambio: Map<string, string>, x: T): T {
  return JSON.parse(JSON.stringify(x), (_, v: unknown) => {
    if (typeof v === 'string') return cambio.get(v) ?? v;
    if (!v || typeof v !== 'object' || Array.isArray(v)) return v;
    return Object.fromEntries(Object.entries(v).map(([k, y]) => [cambio.get(k) ?? k, y as unknown]));
  }) as T;
}
