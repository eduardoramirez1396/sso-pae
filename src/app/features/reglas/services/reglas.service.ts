import { computed, inject, Injectable } from '@angular/core';
import { Almacen } from '@core/almacenamiento/almacen';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { AccionEvento, Cambio } from '@core/auditoria/evento.model';
import { isoLocal } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { AMBITO_NACIONAL } from '@features/catalogos/data/ambito.data';
import { CatalogosService } from '@features/catalogos/services/catalogos.service';
import { CategoriasService } from '@features/categorias/services/categorias.service';
import { FeriadosService } from '@features/feriados/services/feriados.service';
import { Permiso, SesionService } from '@features/ingreso/services/sesion.service';
import { ProcesosService } from '@features/procesos/services/procesos.service';
import { exigirMotivo } from '@shared/utils/motivo.util';
import { textoCatalogo } from '@shared/utils/texto.util';
import { ContenidoRegla, EstadoVersion, Marca, Regla, VersionRegla } from '../models/regla.model';
import { conSituacion, conUso, sinUso } from '../utils/conectar.util';
import { buscarEn, dependeDe, Fuente, idRegla, reglasUsadas, SITUACION, usados } from '../utils/contexto.util';
import { Diferencia, diferencias } from '../utils/diferencias.util';
import { revisar, Revision, textoFaltan } from '../utils/revisar.util';
import { limpio } from '../utils/valor.util';
import { formulaNueva, itemNuevo } from '../utils/item.util';
import { preparo, principal, publicadas, regia, ultima, vigente } from '../utils/version.util';
import { DatosService } from './datos.service';

export type NuevaRegla = Omit<ContenidoRegla, 'valor' | 'formula' | 'formulas' | 'items'> & { copiaDe?: string };

const nombran = (v: VersionRegla, situacion: string) =>
  v.contenido.items.flatMap((i) => i.condiciones.filter((x) => x.dato === SITUACION && x.valores.includes(situacion)));

@Injectable({ providedIn: 'root' })
export class ReglasService {
  private readonly sesionService = inject(SesionService);
  private readonly bitacoraService = inject(BitacoraService);
  private readonly relojService = inject(RelojService);
  private readonly datosService = inject(DatosService);
  private readonly procesosService = inject(ProcesosService);
  private readonly catalogosService = inject(CatalogosService);
  private readonly categoriasService = inject(CategoriasService);
  private readonly feriadosService = inject(FeriadosService);
  private readonly almacen = new Almacen<Regla[]>('reglas', () => []);

  readonly lista = this.almacen.valor.asReadonly();
  readonly hoy = computed(() => isoLocal(this.relojService.ahoraSig()));
  readonly porAprobar = computed(() => this.lista().filter((r) => r.activa && ultima(r).estado === 'borrador' && !!ultima(r).pedida));
  readonly porPublicar = computed(() => this.lista().filter((r) => r.activa && ultima(r).estado === 'aprobada'));

  // Al apoyarse en otra regla se usa la versión que rige; si todavía no rige ninguna, la última.
  readonly fuente: Fuente = {
    dato: this.datosService.dato,
    regla: (codigo, dia) => {
      const r = this.regla(codigo);
      return r && (dia ? regia(r, dia) : principal(r, this.hoy()))?.contenido;
    },
    publicadas: (codigo) => publicadas(this.regla(codigo)).map((v) => v.contenido),
    calendario: this.feriadosService.calendario,
  };

  regla(codigo: string): Regla | undefined {
    return this.lista().find((r) => r.codigo === codigo);
  }

  // Quien prepara una versión no la aprueba.
  esMia(r: Regla): boolean {
    const s = this.sesionService.actual();
    return !!s && ultima(r).estado === 'borrador' && preparo(ultima(r), s.sub);
  }

  deProceso(proceso: string): Regla[] {
    return this.lista().filter((r) => r.proceso === proceso);
  }

  nombre(r: Regla): string {
    return principal(r, this.hoy()).contenido.nombre;
  }

  categorias(proceso: string): string[] {
    const suyas = this.procesosService.proceso(proceso)?.categorias ?? [];
    const todas = [...suyas, ...this.deProceso(proceso).map((r) => ultima(r).contenido.categoria)];
    return [...new Set(todas.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
  }

  // La categoría solo agrupa: cambiarle el nombre no cambia lo que la regla decide, así que no crea otra versión.
  renombrarCategorias(nuevas: Map<string, string>): void {
    const contenidos = (l: Regla[]) => l.flatMap((r) => r.versiones.map((v) => v.contenido)).filter((c) => nuevas.has(c.categoria));
    if (contenidos(this.almacen.valor()).length)
      this.almacen.mutar((l) => contenidos(l).forEach((c) => (c.categoria = nuevas.get(c.categoria)!)));
  }

  // Corrige cómo se cita una norma en los borradores. Lo aprobado y lo publicado se quedan como están.
  corregirSustentos(alDia: (s: string) => string): void {
    const borradores = (l: Regla[]) =>
      l.map((r) => ultima(r)).filter((v) => v.estado === 'borrador' && alDia(v.contenido.sustento) !== v.contenido.sustento);
    if (borradores(this.almacen.valor()).length)
      this.almacen.mutar((l) => borradores(l).forEach((v) => (v.contenido.sustento = alDia(v.contenido.sustento))));
  }

  errorNombre(nombre: string, proceso: string, propia = ''): string {
    if (nombre.trim().length < 4) return 'Escribe al menos 4 letras.';
    const otra = this.deProceso(proceso).find((r) => r.codigo !== propia && limpio(ultima(r).contenido.nombre) === limpio(nombre));
    return otra ? `Ya existe en este proceso, es la regla ${otra.codigo}.` : '';
  }

  revisar(v: Pick<VersionRegla, 'n' | 'cambio' | 'contenido'>): Revision {
    return revisar(v.contenido, this.fuente, v.n, v.cambio);
  }

  diferencias(a: ContenidoRegla, b: ContenidoRegla): Diferencia[] {
    return diferencias(a, b, this.fuente, this.catalogosService.nombreSistema);
  }

  // Reglas que nombran un dato, en cualquiera de sus versiones.
  conDato(id: string): Regla[] {
    return this.lista().filter((r) => r.versiones.some((v) => usados(v.contenido).includes(id)));
  }

  // Un dato se puede corregir mientras solo lo use el borrador que lo creó.
  datoUsado(id: string, borrador = ''): boolean {
    return this.lista().some((r) =>
      r.versiones.some((v) => !(r.codigo === borrador && v.estado === 'borrador') && usados(v.contenido).includes(id)),
    );
  }

  // Reglas en uso que se apoyan en el resultado de esta.
  apoyadasEn(codigo: string): Regla[] {
    return this.lista().filter((r) => r.activa && r.codigo !== codigo && this.actuales(r).some((c) => reglasUsadas(c).includes(codigo)));
  }

  // Reglas que tienen prevista una situación.
  conSituacion(nombre: string): Regla[] {
    return this.lista().filter(
      (r) =>
        r.activa &&
        this.actuales(r).some(
          (c) => c.tipo === 'tabla' && c.items.some((i) => i.condiciones.some((x) => x.dato === SITUACION && x.valores.includes(nombre))),
        ),
    );
  }

  // Reglas que cambian sin tener prevista la situación, porque usan el resultado de otra que sí.
  arrastradas(por: Regla[]): Regla[] {
    return this.lista().filter(
      (r) => r.activa && !por.includes(r) && por.some((x) => dependeDe(principal(r, this.hoy()).contenido, x.codigo, this.fuente)),
    );
  }

  // Las que de verdad cambian al activarla: solo cuentan las que ya rigen.
  cambianCon(situacion: string): Regla[] {
    const rige = (r: Regla) => vigente(r, this.hoy());
    const l = this.conSituacion(situacion).filter((r) => rige(r) && nombran(rige(r)!, situacion).length);
    return [...l, ...this.arrastradas(l)].filter(rige).sort((a, b) => a.codigo.localeCompare(b.codigo));
  }

  // Alguna versión aprobada o publicada la nombra, aunque ya no rija: por eso su nombre no se cambia.
  nombranSituacion(nombre: string): boolean {
    return this.lista().some((r) => r.versiones.some((v) => v.estado !== 'borrador' && nombran(v, nombre).length));
  }

  // Mientras solo está en borradores, el nombre se corrige en todos.
  renombrarSituacion(antes: string, ahora: string): void {
    const borradores = (l: Regla[]) => l.flatMap((r) => r.versiones).filter((v) => v.estado === 'borrador' && nombran(v, antes).length);
    if (antes === ahora || !borradores(this.almacen.valor()).length) return;
    this.almacen.mutar((l) =>
      borradores(l).forEach((v) => {
        v.cambio = v.cambio.replace(antes, ahora);
        nombran(v, antes).forEach((x) => (x.valores = x.valores.map((s) => (s === antes ? ahora : s))));
      }),
    );
  }

  // Para elegir en qué otra regla apoyarse, sin que se llamen en círculo.
  elegibles(codigo: string): Regla[] {
    return this.lista().filter((r) => r.activa && r.codigo !== codigo && !dependeDe(ultima(r).contenido, codigo, this.fuente));
  }

  private actuales(r: Regla): ContenidoRegla[] {
    return [...new Set([principal(r, this.hoy()), ultima(r)])].map((v) => v.contenido);
  }

  crear(proceso: string, d: NuevaRegla): Regla {
    this.sesionService.exigir('REG/REG/REG');
    const p = this.procesosService.proceso(proceso);
    if (!p?.activo) throw new Error('Ese proceso no está activo.');
    const error = this.errorNombre(d.nombre, proceso);
    if (error) throw new Error(error);
    if (!d.sistemas.length) throw new Error('Elige el sistema que usa la regla.');
    const { copiaDe, ...ficha } = d;
    const copia = copiaDe ? this.regla(copiaDe) : undefined;
    const base = copia && ultima(copia).contenido;
    const formulas = base
      ? structuredClone(base.formulas)
      : d.tipo === 'formula'
        ? [formulaNueva(d.salida.nombre.trim(), d.salida.unidad)]
        : [];
    const contenido: ContenidoRegla = {
      ...ficha,
      nombre: textoCatalogo(d.nombre),
      descripcion: textoCatalogo(d.descripcion),
      categoria: this.categoriasService.asegurar([d.categoria])[0] ?? '',
      ambito: d.ambito || AMBITO_NACIONAL,
      sustento: d.sustento.trim(),
      valor: base?.valor ?? '',
      ...(base?.formula || d.tipo === 'formula' ? { formula: base?.formula ?? formulas[0].id } : {}),
      formulas,
      items: base ? structuredClone(base.items) : d.tipo === 'tabla' ? [itemNuevo()] : [],
    };
    const n = Math.max(0, ...this.deProceso(proceso).map((r) => Number(r.codigo.split('-')[1]))) + 1;
    const r: Regla = {
      codigo: `${proceso}-${String(n).padStart(2, '0')}`,
      proceso,
      activa: true,
      versiones: [{ n: 1, estado: 'borrador', contenido, cambio: '', creada: this.marca() }],
    };
    this.almacen.fijar([...this.almacen.valor(), r]);
    this.procesosService.sumarCategoria(proceso, contenido.categoria);
    this.registrar('crear', r, copia ? `Creó la regla a partir de ${copia.codigo}.` : 'Creó la regla.');
    return r;
  }

  guardar(codigo: string, contenido: ContenidoRegla, cambio: string, base: number): void {
    const { r, v } = this.version(codigo, 'REG/REG/MOD', 'borrador');
    if (v.pedida) throw new Error('Está por aprobarse. Primero retira el pedido.');
    if ((v.editada ?? v.creada).t !== base)
      throw new Error(`${(v.editada ?? v.creada).por} guardó cambios mientras editabas. Vuelve a abrir la regla.`);
    const error = this.errorNombre(contenido.nombre, r.proceso, codigo);
    if (error) throw new Error(error);
    const nuevo = {
      ...contenido,
      nombre: textoCatalogo(contenido.nombre),
      descripcion: textoCatalogo(contenido.descripcion),
      categoria: '',
    };
    if (dependeDe(nuevo, codigo, this.fuente)) throw new Error('Las reglas se llaman en círculo. Quita una de las dos.');
    nuevo.categoria = this.categoriasService.asegurar([contenido.categoria])[0] ?? '';
    const l = this.diferencias(v.contenido, nuevo);
    this.procesosService.sumarCategoria(r.proceso, nuevo.categoria);
    if (cambio !== v.cambio) l.push({ campo: 'Qué cambia', antes: v.cambio || 'vacío', ahora: cambio || 'vacío' });
    this.mutar(codigo, v.n, (x) => {
      x.contenido = nuevo;
      x.cambio = cambio;
      x.editada = this.marca();
      x.editores = [...new Set([...(x.editores ?? []), x.editada.sub])];
    });
    this.registrar('cambiar', r, `Versión ${v.n}.`, l);
  }

  pedirAprobacion(codigo: string): void {
    const { r, v } = this.version(codigo, 'REG/REG/MOD', 'borrador');
    this.exigirCompleta(v);
    this.mutar(codigo, v.n, (x) => {
      x.pedida = this.marca();
      delete x.devuelta;
    });
    this.registrar('pedir', r, `Pidió aprobar la versión ${v.n}.`);
  }

  retirarPedido(codigo: string): void {
    const { r, v } = this.version(codigo, 'REG/REG/MOD', 'borrador');
    this.mutar(codigo, v.n, (x) => delete x.pedida);
    this.registrar('cambiar', r, `Retiró el pedido de aprobación de la versión ${v.n}.`);
  }

  devolver(codigo: string, motivo: string): void {
    const m = exigirMotivo(motivo);
    const r = this.existente(codigo);
    const v = ultima(r);
    this.sesionService.exigir('REG/REG/APR');
    if (v.estado === 'publicada') throw new Error('Una versión publicada ya no se cambia.');
    this.mutar(codigo, v.n, (x) => {
      x.estado = 'borrador';
      x.devuelta = { ...this.marca(), motivo: m };
      delete x.pedida;
      delete x.aprobada;
    });
    this.registrar('devolver', r, `Devolvió la versión ${v.n} para corregir. Motivo: ${m}.`);
  }

  aprobar(codigo: string): void {
    const { r, v } = this.version(codigo, 'REG/REG/APR', 'borrador');
    if (this.esMia(r)) throw new Error('La preparaste tú: la aprueba otra persona.');
    this.exigirCompleta(v);
    this.mutar(codigo, v.n, (x) => {
      x.estado = 'aprobada';
      x.aprobada = this.marca();
      delete x.pedida;
      delete x.devuelta;
    });
    this.registrar('aprobar', r, `Aprobó la versión ${v.n}.`);
  }

  usadasSinPublicar(c: ContenidoRegla): string[] {
    return reglasUsadas(c).filter((x) => !this.regla(x)?.activa || !vigente(this.regla(x)!, this.hoy()));
  }

  publicar(codigo: string): void {
    const { r, v } = this.version(codigo, 'REG/REG/PUB', 'aprobada');
    if (!r.activa) throw new Error('La regla está desactivada.');
    const hoy = this.hoy();
    if (v.contenido.hasta && v.contenido.hasta < hoy) throw new Error('Su fecha de fin ya pasó. Devuélvela para corregirla.');
    const falta = this.usadasSinPublicar(v.contenido)[0];
    if (falta) throw new Error(`Primero publica ${falta}, porque esta regla la usa.`);
    this.mutar(codigo, v.n, (x) => {
      x.estado = 'publicada';
      x.publicada = this.marca();
      if (x.contenido.desde < hoy) x.contenido.desde = hoy;
    });
    this.registrar('publicar', r, `Publicó la versión ${v.n}.`);
  }

  nuevaVersion(codigo: string): void {
    const { r, v } = this.version(codigo, 'REG/REG/MOD', 'publicada');
    const hasta = v.contenido.hasta >= this.hoy() ? v.contenido.hasta : '';
    if (!r.activa) throw new Error('La regla está desactivada.');
    const n = Math.max(...r.versiones.map((x) => x.n)) + 1;
    this.almacen.mutar((l) =>
      l
        .find((x) => x.codigo === codigo)!
        .versiones.push({
          n,
          estado: 'borrador',
          contenido: { ...structuredClone(v.contenido), desde: '', hasta },
          cambio: '',
          creada: this.marca(),
        }),
    );
    this.registrar('crear', r, `Creó la versión ${n} a partir de la ${v.n}.`);
  }

  // Por qué esta regla no se puede tocar ahora. Vacío: se puede.
  errorTocar(a: string): string {
    const r = this.regla(a);
    if (!r?.activa) return 'Está desactivada.';
    const v = ultima(r);
    if (v.estado === 'aprobada') return `${a} ya está aprobada. Publícala o devuélvela primero.`;
    return v.estado === 'borrador' && v.pedida ? `${a} está por aprobarse. Primero retira el pedido.` : '';
  }

  errorConectar(de: string, a: string): string {
    if (de === a) return 'Una regla no se usa a sí misma.';
    const r = this.regla(a);
    if (r && reglasUsadas(ultima(r).contenido).includes(de)) return `${a} ya usa ${de}.`;
    if (this.regla(de) && dependeDe(ultima(this.regla(de)!).contenido, a, this.fuente))
      return `${de} ya depende de ${a}: se llamarían en círculo.`;
    return this.errorTocar(a);
  }

  // La regla a empieza a usar el resultado de la regla de.
  conectar(de: string, a: string): void {
    const error = this.errorConectar(de, a);
    if (error) throw new Error(error);
    const d = buscarEn([], this.fuente)(idRegla(de));
    if (!d) throw new Error('Esa regla no existe.');
    this.retocar(a, `Ahora usa ${d.nombre}.`, (c) => conUso(c, d, buscarEn(c.formulas, this.fuente)));
  }

  desconectar(de: string, a: string): void {
    this.retocar(a, `Ya no usa ${this.nombre(this.existente(de))}.`, (c) => sinUso(c, idRegla(de)));
  }

  renombrar(codigo: string, nombre: string): void {
    const error = this.errorNombre(nombre, this.existente(codigo).proceso, codigo);
    if (error) throw new Error(error);
    this.retocar(codigo, 'Se cambió el nombre.', (c) => ({ ...c, nombre }));
  }

  duplicar(codigo: string): Regla {
    const r = this.existente(codigo);
    const { items: _i, formulas: _f, formula: _g, valor: _v, ...ficha } = ultima(r).contenido;
    const base = `Copia de ${ficha.nombre}`.slice(0, 76);
    let nombre = base;
    for (let n = 2; this.errorNombre(nombre, r.proceso); n++) nombre = `${base} ${n}`;
    return this.crear(r.proceso, { ...ficha, nombre, desde: '', hasta: '', copiaDe: codigo });
  }

  // Deja un ítem al inicio para decir qué pasa en esa situación.
  prever(situacion: string, a: string): void {
    const c = ultima(this.existente(a)).contenido;
    if (c.tipo === 'tabla' && c.items.some((i) => i.condiciones.some((x) => x.dato === SITUACION && x.valores.includes(situacion))))
      throw new Error(`${a} ya prevé ${situacion}.`);
    this.retocar(a, `Se prevé ${situacion}.`, (x) => conSituacion(x, this.datosService.situacion(), situacion));
  }

  // Si ya está publicada, el cambio va en una versión nueva: la anterior sigue rigiendo.
  private retocar(codigo: string, cambio: string, fn: (c: ContenidoRegla) => ContenidoRegla): void {
    this.sesionService.exigir('REG/REG/MOD');
    const error = this.errorTocar(codigo);
    if (error) throw new Error(error);
    if (ultima(this.existente(codigo)).estado === 'publicada') this.nuevaVersion(codigo);
    const v = ultima(this.existente(codigo));
    const motivo = v.n === 1 || v.cambio.includes(cambio) ? v.cambio : [v.cambio, cambio].filter(Boolean).join(' ');
    this.guardar(codigo, fn(structuredClone(v.contenido)), motivo, (v.editada ?? v.creada).t);
  }

  descartar(codigo: string, motivo: string): void {
    const m = exigirMotivo(motivo);
    const { r, v } = this.version(codigo, 'REG/REG/MOD', 'borrador');
    if (v.n === 1) throw new Error('La primera versión no se descarta: desactiva la regla.');
    this.mutar(codigo, v.n, (x) => {
      x.descartada = { ...this.marca(), motivo: m };
      delete x.pedida;
    });
    this.registrar('descartar', r, `Descartó la versión ${v.n}. Motivo: ${m}.`);
  }

  cambiarEstado(codigo: string, activa: boolean, motivo: string): void {
    const m = exigirMotivo(motivo);
    const r = this.existente(codigo);
    this.sesionService.exigir(r.versiones.some((v) => v.estado === 'publicada') ? 'REG/REG/PUB' : 'REG/REG/MOD');
    if (r.activa === activa) return;
    if (activa && !this.procesosService.proceso(r.proceso)?.activo) throw new Error('Primero activa su proceso.');
    const usan = activa ? [] : this.apoyadasEn(codigo);
    if (usan.length) throw new Error(`No se puede desactivar: la usa ${usan.map((x) => x.codigo).join(', ')}.`);
    this.almacen.mutar((l) => (l.find((x) => x.codigo === codigo)!.activa = activa));
    this.registrar(activa ? 'activar' : 'desactivar', r, `${activa ? 'Activó' : 'Desactivó'} la regla. Motivo: ${m}.`);
  }

  cargar(l: Regla[]): void {
    this.almacen.fijar(l);
  }

  private existente(codigo: string): Regla {
    const r = this.regla(codigo);
    if (!r) throw new Error('Esa regla no existe.');
    return r;
  }

  private version(codigo: string, permiso: Permiso, estado: EstadoVersion): { r: Regla; v: VersionRegla } {
    this.sesionService.exigir(permiso);
    const r = this.existente(codigo);
    const v = ultima(r);
    if (v.estado !== estado) throw new Error('La regla cambió de estado. Vuelve a abrirla.');
    return { r, v };
  }

  private exigirCompleta(v: VersionRegla): void {
    const { faltan } = this.revisar(v);
    if (faltan.length) throw new Error(textoFaltan(faltan));
  }

  private marca(): Marca {
    const s = this.sesionService.actual();
    return { por: s?.nombre ?? '', sub: s?.sub ?? '', t: this.relojService.ahora() };
  }

  private mutar(codigo: string, n: number, fn: (v: VersionRegla) => void): void {
    this.almacen.mutar((l) => fn(l.find((x) => x.codigo === codigo)!.versiones.find((x) => x.n === n)!));
  }

  private registrar(accion: AccionEvento, r: Regla, detalle: string, cambios?: Cambio[]): void {
    const actual = this.regla(r.codigo) ?? r;
    this.bitacoraService.registrar({
      accion,
      objeto: `${r.codigo} ${ultima(actual).contenido.nombre}`,
      url: `/reglas/${r.codigo}`,
      detalle,
      ...(cambios?.length ? { cambios } : {}),
    });
  }
}
