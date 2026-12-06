import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Icono } from '../../ui/icono';
import { Avatar, Cargando, Encabezado, LineaTiempo, esperar } from '../../ui/comunes';
import { Columna, Tabla } from '../../ui/tabla';
import { describirAmr, EstadoClave, Idp } from '../../nucleo/idp';
import { Permiso, SegApi, NOMBRE_PERMISO_DELEGADO } from '../../nucleo/seg-api';
import { Vigilante } from '../../nucleo/vigilante';
import { Bitacora } from '../../nucleo/externos';
import { Acciones, BorradorAcceso, BorradorDelegacion, BorradorIdentidad, BorradorPersona, cuentaNoActiva, estadoTexto, estadoTono, volverSeguro } from '../../nucleo/acciones';
import { Borradores, Interfaz, ItemMenu, Refs } from '../../nucleo/ui-estado';
import { DIA, fecha, fechaHora, hace, isoLocal, Reloj } from '../../nucleo/reloj';
import { ambitoDe, nombreTipo, nombreTipoUnidad, TIPOS_USUARIO } from '../../nucleo/semilla';
import { OpcionSelector, Selector } from '../../ui/selector';
import { Ayuda, AYUDA } from '../../ui/ayuda';
import { UnidadRapida } from './unidades';
import { DatosPersonaCampos } from '../../ui/datos-persona';
import { PasosAlta } from '../../ui/pasos-alta';
import { FotoPerfil } from '../../ui/foto-perfil';
import { Catalogos, sinTildes as sinTildesCat, TipoCatalogo } from '../../nucleo/catalogos';
import { CampoFecha } from '../../ui/fecha';
import { celularTexto, DatosPersona, datosDe, documentoTexto, DOMINIO_PAE, edad, errorCorreoPersonal, errorDocumento, fechaIso, FORMA_CORREO, limpiarPersona, nombreCompleto, personaVacia, problemaPersona, separarNombre, sugerirUsuario, TIPOS_DOCUMENTO, textoSexo } from '../../nucleo/persona';
import { cambiosCuenta, cambiosPersona, CuentaPersona } from '../../nucleo/idp';
import { Identidad, PermisosDelegados, Sesion, TipoUsuarioId } from '../../nucleo/modelo';
import { Origenes } from '../../nucleo/origen';


const MIGA_ADMIN = { t: 'Administración', url: '/admin' };
const MIGA_ID = { t: 'Usuarios', url: '/admin/identidades' };

/** Grupo de una unidad para los selectores. */
function grupoUnidad(u: string): string {
  if (u.startsWith('Sede central')) return 'Sede central';
  if (u.startsWith('UT')) return 'Unidades territoriales';
  if (u.startsWith('CGC')) return 'Comités de compra';
  if (u.includes('RUC')) return 'Proveedores';
  return 'Otras';
}
const ORDEN_GRUPO = ['Sede central', 'Unidades territoriales', 'Comités de compra', 'Proveedores', 'Otras'];
function opcionesDe(valores: Iterable<string>): OpcionSelector[] {
  return [...new Set(valores)]
    .filter(Boolean)
    .sort((a, b) => ORDEN_GRUPO.indexOf(grupoUnidad(a)) - ORDEN_GRUPO.indexOf(grupoUnidad(b)) || a.localeCompare(b))
    .map((u) => ({ valor: u, etiqueta: u, grupo: grupoUnidad(u) }));
}

/** Acciones de fila disponibles para una identidad según estado y permiso del actor. */
const ACCIONES_CLAVE = ['reiniciar-clave', 'reenviar-activacion', 'reiniciar-factor'];
/** La acción de contraseña que corresponde según en qué está su contraseña. */
function accionClave(i: Identidad, c: EstadoClave): ItemMenu | null {
  if (i.estado !== 'activa' || c.tipo === 'red') return null;
  if ((c.tipo === 'pendiente' || c.tipo === 'vencida') && c.origen === 'activar') return { id: 'reenviar-activacion', etiqueta: 'Reenviar activación', icono: 'correo' };
  if (c.tipo === 'temporal_vencida') return { id: 'reiniciar-clave', etiqueta: 'Renovar contraseña temporal', icono: 'llave' };
  return { id: 'reiniciar-clave', etiqueta: 'Reiniciar contraseña', icono: 'llave' };
}

function accionesDe(i: Identidad, puede: (p: Permiso, i: Identidad) => boolean, clave?: EstadoClave): ItemMenu[] {
  const l: ItemMenu[] = [{ id: 'ver', etiqueta: 'Ver detalle', icono: 'ojo' }];
  if (i.estado === 'pendiente') {
    if (puede('identidades.aprobar', i)) l.push({ id: 'aprobar-alta', etiqueta: 'Aprobar alta', icono: 'usuario-check' }, { id: 'rechazar-alta', etiqueta: 'Rechazar alta', icono: 'prohibido', tono: 'peligro' });
    return l;
  }
  if (i.estado !== 'baja' && puede('accesos.asignar', i)) l.push({ id: 'dar', etiqueta: 'Dar acceso', icono: 'llave' });
  if (i.bloqueada && puede('identidades.desbloquear', i)) l.push({ id: 'desbloquear', etiqueta: 'Desbloquear', icono: 'candado-abierto' });
  const ac = clave && puede('identidades.clave', i) ? accionClave(i, clave) : null;
  if (ac) l.push(ac);
  if (i.estado !== 'baja' && puede('identidades.editar', i)) l.push({ id: 'editar', etiqueta: 'Editar datos', icono: 'usuario' });
  if (i.estado === 'activa' && puede('identidades.suspender', i)) l.push({ id: 'suspender', etiqueta: 'Suspender', icono: 'pausa' });
  if ((i.estado === 'suspendida' || (i.estado === 'baja' && !i.rechazada)) && puede('identidades.reactivar', i)) l.push({ id: 'reactivar', etiqueta: i.estado === 'baja' ? 'Reactivar su cuenta' : 'Reactivar', icono: 'play' });
  if (i.estado === 'activa' && puede('identidades.sesiones', i)) l.push({ id: 'cerrar-sesiones', etiqueta: 'Cerrar sus sesiones', icono: 'salir' });
  if (i.estado !== 'baja' && puede('identidades.baja', i)) l.push({ id: 'baja', etiqueta: 'Dar de baja', icono: 'papelera', tono: 'peligro' });
  return l;
}

// =====================================================================
// Lista de identidades
// =====================================================================
@Component({
  selector: 'app-identidades',
  imports: [Encabezado, RouterLink, Icono, Tabla, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado titulo="Usuarios" [sub]="ctx().rol === 'organizador' ? 'Las cuentas de ' + ctx().unidad + '. Lo que crees o importes queda por aprobar.' : 'Las cuentas de todas las personas que ingresan al SGI-PAE.'">
      @if (ctx().permisos.has('identidades.importar')) {
        <a routerLink="/admin/identidades/importar" class="btn"><app-icono n="descargar" [tam]="16" /> Importar</a>
      }
      @if (ctx().permisos.has('identidades.crear')) {
        <a routerLink="/admin/identidades/nueva" class="btn-primario"><app-icono n="usuario-mas" [tam]="16" /> <span class="sm:hidden">Nuevo</span><span class="hidden sm:inline">Nuevo usuario</span></a>
      }
    </app-encabezado>

    <div class="mt-4 flex gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label="Filtrar por estado">
      @for (f of filtros(); track f.id) {
        <button type="button" role="tab" class="inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] transition-colors" [class]="filtro() === f.id ? 'border-marca-300 bg-marca-50 font-medium text-marca-700' : 'border-linea bg-white text-tinta-2 hover:bg-slate-50'" [attr.aria-selected]="filtro() === f.id" (click)="filtro.set(f.id)">
          {{ f.t }} <span class="num rounded-full bg-white/80 px-1.5 text-[11.5px]" [class.text-sky-700]="f.id === 'pendiente' && f.n > 0">{{ f.n }}</span>
        </button>
      }
    </div>

    <div class="mt-3">
      <app-tabla [filas]="filas()" [columnas]="columnas" [idFila]="idFila" [acciones]="acciones" buscador="Buscar por nombre, usuario, documento o unidad" ordenInicial="creado" [descendente]="true" vacio="No hay usuarios con este filtro." (accion)="alAccion($event)" (abrir)="abrir($event)">
        <div filtros class="flex flex-wrap items-center gap-2">
          <app-selector class="w-full sm:w-52" [compacto]="true" [opciones]="opcionesTipo" placeholder="Todos los tipos" etiqueta="Filtrar por tipo de usuario" [valor]="tipo()" (valorChange)="tipo.set($event)" />
          @if (ctx().rol !== 'organizador') {
            <app-selector class="w-full sm:w-64" [compacto]="true" [opciones]="unidadesFiltro()" placeholder="Todas las unidades" etiqueta="Filtrar por unidad" [valor]="unidadFiltro()" (valorChange)="unidadFiltro.set($event)" />
          }
        </div>
      </app-tabla>
    </div>
  `,
})
export class Identidades implements OnInit {
  private readonly idp = inject(Idp);
  private readonly seg = inject(SegApi);
  private readonly vig = inject(Vigilante);
  private readonly acc = inject(Acciones);
  private readonly refs = inject(Refs);
  private readonly router = inject(Router);
  private readonly ui = inject(Interfaz);
  private readonly reloj = inject(Reloj);
  readonly filtroInicial = input<string>(undefined, { alias: 'filtro' });
  protected readonly TIPOS = TIPOS_USUARIO;
  protected readonly ctx = this.vig.contexto;
  protected readonly filtro = signal('todas');
  protected readonly tipo = signal('');

  private readonly visibles = computed(() => {
    const p = this.idp.personaActual();
    return p ? this.seg.visiblesPara(p.sub) : [];
  });
  private readonly coincide: Record<string, (i: Identidad) => boolean> = {
    todas: () => true,
    activa: (i) => i.estado === 'activa' && !i.bloqueada,
    pendiente: (i) => i.estado === 'pendiente',
    bloqueada: (i) => i.bloqueada,
    suspendida: (i) => i.estado === 'suspendida',
    baja: (i) => i.estado === 'baja',
  };
  protected readonly filtros = computed(() =>
    [
      ['todas', 'Todas'],
      ['activa', 'Activas'],
      ['pendiente', 'Por aprobar'],
      ['bloqueada', 'Bloqueadas'],
      ['suspendida', 'Suspendidas'],
      ['baja', 'De baja'],
    ].map(([id, t]) => ({ id, t, n: this.visibles().filter(this.coincide[id]).length })),
  );
  readonly unidadQ = input<string>(undefined, { alias: 'unidad' });
  protected readonly unidadFiltro = linkedSignal(() => this.unidadQ() ?? '');
  protected readonly opcionesTipo: OpcionSelector[] = TIPOS_USUARIO.map((t) => ({ valor: t.id, etiqueta: t.nombre }));
  protected readonly unidadesFiltro = computed<OpcionSelector[]>(() => this.seg.unidades().map((u) => ({ valor: u.nombre, etiqueta: u.nombre, detalle: nombreTipoUnidad(u.tipo) })));
  protected readonly filas = computed(() => this.visibles().filter((i) => this.coincide[this.filtro()](i) && (!this.tipo() || i.tipo === this.tipo()) && (!this.unidadFiltro() || i.unidad === this.unidadFiltro())));

  protected readonly idFila = (i: Identidad) => i.sub;
  protected readonly columnas: Columna<Identidad>[] = [
    { id: 'nombre', titulo: 'Persona', valor: (i) => i.nombre, sub: (i) => [i.usuario, documentoTexto(i)].filter(Boolean).join(' · '), movil: true, orden: (i) => i.nombre },
    { id: 'estado', titulo: 'Estado', valor: (i) => estadoTexto(i), tono: (i) => estadoTono(i), movil: true },
    { id: 'tipo', titulo: 'Tipo', valor: (i) => nombreTipo(i.tipo), movil: true, orden: (i) => nombreTipo(i.tipo) },
    { id: 'unidad', titulo: 'Unidad', valor: (i) => i.unidad, sub: (i) => i.cargo, orden: (i) => i.unidad },
    { id: 'ingreso', titulo: 'Último ingreso', valor: (i) => hace(i.ultimoIngreso, this.reloj.ahora()), orden: (i) => i.ultimoIngreso ?? 0 },
    { id: 'creado', titulo: 'Creada', valor: (i) => fecha(i.creado), sub: (i) => i.creadoPor, orden: (i) => i.creado },
  ];
  protected readonly acciones = (i: Identidad): ItemMenu[] => {
    const a = this.idp.personaActual()!.sub;
    return accionesDe(i, (p, x) => this.seg.puede(a, p, x), this.idp.estadoClave(i));
  };

  ngOnInit(): void {
    this.ui.fijar('Usuarios', [MIGA_ADMIN, { t: 'Usuarios' }]);
    if (this.filtroInicial() && this.coincide[this.filtroInicial()!]) this.filtro.set(this.filtroInicial()!);
  }
  protected abrir(i: Identidad): void {
    void this.router.navigate(['/admin/identidades', this.refs.de('identidad', i.sub)]);
  }
  protected alAccion(e: { id: string; fila: Identidad }): void {
    if (e.id === 'ver') this.abrir(e.fila);
    else if (e.id === 'editar') void this.router.navigate(['/admin/identidades', this.refs.de('identidad', e.fila.sub), 'editar']);
    else if (e.id === 'dar') void this.router.navigate(['/admin/accesos/dar'], { queryParams: { modo: 'una', persona: this.refs.de('identidad', e.fila.sub) } });
    else void this.router.navigateByUrl(this.acc.url(e.id, e.fila.sub));
  }
}

// =====================================================================
// Nueva identidad
// =====================================================================
@Component({
  selector: 'app-identidad-nueva',
  imports: [Encabezado, FormsModule, RouterLink, Icono, Selector, Avatar, Ayuda, UnidadRapida, DatosPersonaCampos, PasosAlta, FotoPerfil],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado titulo="Nuevo usuario" [sub]="puedeAsignar() ? 'Primero su cuenta; al confirmar pasas directo a elegir qué podrá usar.' : ''" />
    @if (puedeAsignar()) {
      <app-pasos-alta class="mt-3 block" [paso]="1" />
    }
    <section class="tarjeta tarjeta-cuerpo mt-4" aria-label="Documento">
      <app-datos-persona parte="documento" [datos]="persona()" (datosChange)="cambiarDocumento($event)" (keydown.enter)="buscar()">
        @if (persona().tipoDocumento === 'PAS' && paso() !== 'existe') {
          <div class="flex items-start sm:col-span-6 lg:col-span-2 lg:pt-[26px]">
            <button type="button" class="btn" [disabled]="!claveDoc() || paso() !== 'documento'" (click)="buscar()"><app-icono n="buscar" [tam]="16" /> Buscar</button>
          </div>
        }
      </app-datos-persona>
      <div aria-live="polite">
      @if (paso() === 'buscando') {
        <p class="animar-aparecer mt-4 flex items-center gap-2 text-[13px] text-tinta-2"><app-icono n="refrescar" [tam]="15" class="animate-spin" /> Consultando RENIEC…</p>
      }
      @if (paso() === 'nueva') {
        @switch (origen()) {
          @case ('reniec') {
            <p class="animar-aparecer mt-4 flex items-center gap-2 text-[13px] text-emerald-800"><app-icono n="check" [tam]="15" /> Datos traídos de RENIEC. Completa lo que falta.</p>
          }
          @case ('no_figura') {
            <p class="animar-aparecer mt-4 flex items-center gap-2 text-[13px] text-amber-900"><app-icono n="alerta" [tam]="15" /> Ese DNI no figura en RENIEC. Revisa el número o escribe los datos.</p>
          }
          @case ('falla') {
            <p class="animar-aparecer mt-4 flex items-center gap-2 text-[13px] text-amber-900"><app-icono n="alerta" [tam]="15" /> <span>RENIEC no responde. Escribe los datos. @if (enlaceConexion(); as u) { <a class="enlace" [routerLink]="u">Ver la conexión</a> }</span></p>
          }
          @case ('sin_conexion') {
            <p class="animar-aparecer mt-4 text-[13px] text-tinta-2">No está registrada. Escribe sus datos. @if (enlaceConexion(); as u) { <a class="enlace" [routerLink]="u">Conectar con RENIEC</a> }</p>
          }
          @default {
            <p class="animar-aparecer mt-4 text-[13px] text-tinta-2">No está registrada. Escribe sus datos.</p>
          }
        }
      }
      @if (existente(); as x) {
        <div class="animar-aparecer mt-4 flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center" [class]="x.i.estado === 'baja' ? 'border-amber-200 bg-amber-50' : 'border-marca-200 bg-marca-50/60'">
          <app-avatar [nombre]="x.i.nombre" [foto]="x.i.foto" [tam]="44" />
          <div class="min-w-0 flex-1">
            <p class="text-[12.5px] text-tinta-2">{{ x.i.estado === 'baja' ? 'Ya tuvo una cuenta' : 'Ya tiene una cuenta' }}</p>
            <p class="flex flex-wrap items-center gap-2 text-[15px] font-semibold">{{ x.i.nombre }} <span [class]="'i-' + estadoTono(x.i)">{{ estadoTexto(x.i) }}</span></p>
            <p class="mt-0.5 text-[13px] text-tinta-2"><span class="mono">{{ x.i.usuario }}</span> · {{ x.i.cargo ? x.i.cargo + ' · ' : '' }}{{ x.i.unidad }}</p>
            @if (x.nota) {
              <p class="mt-1 text-[13px] text-tinta-2">{{ x.nota }}</p>
            }
          </div>
          <div class="flex flex-wrap gap-2">
            @if (x.ver) {
              <a class="btn" [routerLink]="x.ver">Ver su cuenta</a>
            }
            @if (x.reactivar) {
              <a class="btn-primario" [routerLink]="x.reactivar"><app-icono n="play" [tam]="16" /> Reactivar su cuenta</a>
            } @else if (x.dar) {
              <a class="btn-primario" routerLink="/admin/accesos/dar" [queryParams]="{ modo: 'una', persona: x.dar }"><app-icono n="llave" [tam]="16" /> Dar acceso</a>
            }
          </div>
        </div>
      }
      </div>
      @if (paso() !== 'nueva') {
        <div class="mt-5 flex justify-end border-t border-linea pt-4"><a [routerLink]="volver() || '/admin/identidades'" class="btn">Cancelar</a></div>
      }
    </section>
    @if (paso() === 'nueva') {
    <div class="animar-aparecer mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
    <form class="tarjeta tarjeta-cuerpo" (ngSubmit)="continuar()" novalidate>
      <h2 class="seccion-titulo mb-4">Datos de la persona</h2>
      <div class="mb-5"><app-foto-perfil [(foto)]="foto" [nombre]="nombre()" idCampo="dp-foto" /></div>
      <app-datos-persona parte="datos" [(datos)]="persona" />

      <h2 class="seccion-titulo mt-6 mb-4 border-t border-linea pt-5">Su cuenta</h2>
      <div class="grid gap-4 sm:grid-cols-2">
        <div>
          <label class="etiqueta requerido" for="usuario">Usuario</label>
          <input id="usuario" name="usuario" class="campo mono" [ngModel]="usuarioFinal()" (ngModelChange)="escribirUsuario($event)" placeholder="Ej.: rquispe" maxlength="40" autocomplete="off" [attr.aria-invalid]="!!errUsuario()" />
          @if (errUsuario(); as e) {
            <p class="error-campo">{{ e }}
              @if (usuarioDuplicado()) {
                <button type="button" class="font-semibold underline underline-offset-2" (click)="usarUsuarioLibre()">Usar {{ usuarioLibre() }}</button>
              }
            </p>
          } @else if (usuarioSugerido() && usuarioSugerido() !== usuarioFinal()) {
            <p class="animar-aparecer mt-1 text-[12px] text-tenue">Sugerencia libre: <button type="button" class="mono font-semibold text-marca-700 underline-offset-2 hover:underline" (click)="usuario.set(usuarioSugerido())">Usar {{ usuarioSugerido() }}</button></p>
          } @else if (!usuarioFinal()) {
            <p class="mt-1 text-[12px] text-tenue">Inicial del nombre y primer apellido.</p>
          }
        </div>
        <div>
          <label class="etiqueta requerido flex items-center gap-1.5" for="correo">{{ etiquetaCorreo() }} <app-ayuda [titulo]="etiquetaCorreo()" texto="Aquí le llegan los avisos, los códigos de ingreso y los enlaces de contraseña." /></label>
          <input id="correo" name="correo" type="email" class="campo" [ngModel]="correoFinal()" (ngModelChange)="correo.set($event)" (blur)="correoVisto.set(true)" [placeholder]="esExternoSel() ? 'nombre@empresa.com' : 'nombre@' + DOMINIO_PAE" maxlength="80" autocomplete="off" [attr.aria-invalid]="!!errCorreo()" />
          @if (errCorreo(); as e) {
            <p class="error-campo">{{ e }}</p>
          } @else if (correoSugerido() && correoSugerido() !== correoFinal()) {
            <p class="animar-aparecer mt-1 text-[12px] text-tenue">Sugerencia libre: <button type="button" class="font-semibold text-marca-700 underline-offset-2 hover:underline" (click)="correo.set(correoSugerido())">Usar {{ correoSugerido() }}</button></p>
          } @else if (esExternoSel() && !correoFinal()) {
            <p class="mt-1 text-[12px] text-tenue">El de su empresa o, si no tiene, el personal.</p>
          }
        </div>
        <div>
          <label class="etiqueta" for="correo-personal">Correo personal <span class="font-normal text-tenue">(opcional)</span></label>
          <input id="correo-personal" name="correo-personal" type="email" class="campo" [ngModel]="correoPersonal()" (ngModelChange)="correoPersonal.set($event)" (blur)="correoPersonalVisto.set(true)" placeholder="nombre@correo.com" maxlength="80" autocomplete="off" [attr.aria-invalid]="!!errCorreoPersonal()" />
          @if (errCorreoPersonal(); as e) {
            <p class="error-campo">{{ e }}</p>
          } @else {
            <p class="mt-1 text-[12px] text-tenue">Solo para contactarle. No sirve para ingresar.</p>
          }
        </div>
        <div>
          <label class="etiqueta requerido flex items-center gap-1.5" for="tipo">Tipo de usuario <app-ayuda titulo="Tipo de usuario" [texto]="AYUDA.tipo" /></label>
          <app-selector idCampo="tipo" [requerido]="true" placeholder="Elige el tipo" [opciones]="opcionesTipo()" [valor]="tipoSig()" (valorChange)="cambiarTipo($event)" />
        </div>
        <div>
          <label class="etiqueta requerido flex items-center gap-1.5" for="unidad">Unidad <app-ayuda titulo="Unidad" [texto]="AYUDA.unidad" lado="izq" /></label>
          <app-selector idCampo="unidad" placeholder="Busca o escribe la unidad" [opciones]="opcionesUnidad()" [valor]="unidad()" (valorChange)="cambiarUnidad($event)" [deshabilitado]="esOrg()" [crear]="puedeCrearUnidad() ? 'la unidad' : null" (creado)="unidadNueva.set($event)" />
          @if (puedeCrearUnidad()) {
            <p class="mt-1 text-[12px] text-tenue">¿No está? Escríbela y elige Crear la unidad.</p>
          }
        </div>
        <div>
          <label class="etiqueta flex items-center gap-1.5" for="cargo">Cargo <app-ayuda titulo="Cargo" [texto]="AYUDA.cargo" /></label>
          <app-selector idCampo="cargo" crear="el cargo" verboCrear="Agregar" placeholder="Busca o escribe un cargo" [opciones]="opcionesCargo()" [valor]="b.cargo" (valorChange)="b.cargo = $event; cargoSig.set($event)" />
        </div>
        <div>
          <label class="etiqueta" for="modalidad">Modalidad de trabajo</label>
          <app-selector idCampo="modalidad" placeholder="Busca o elige" [opciones]="opcionesModalidad()" [valor]="modalidad()" (valorChange)="modalidad.set($event)" [crear]="puedeCatalogo() ? 'la modalidad' : null" verboCrear="Agregar" [creaFuera]="true" (creado)="agregarModalidad($event)" />
        </div>
      </div>

      @if (automaticos().length || choque()) {
      <section class="mt-6 border-t border-linea pt-5" aria-labelledby="t-accesos">
        <h2 id="t-accesos" class="seccion-titulo flex items-center gap-1.5">Accesos <app-ayuda titulo="Acceso" [texto]="AYUDA.acceso" /></h2>
        @if (automaticos().length) {
          <div class="animar-aparecer mt-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-[13px]">
            <p class="flex items-center gap-1.5 font-medium text-emerald-800"><app-icono n="check" [tam]="15" /> Le llegará solo por su cargo o su grupo</p>
            <ul class="mt-1.5 space-y-1">
              @for (r of automaticos(); track r.id) {
                <li class="text-tinta-2"><b class="font-medium text-tinta">{{ perfilNombre(r.perfil) }}</b> · {{ app(appDe(r.perfil)) }} <span class="text-tenue">({{ r.cargos?.length ? 'por ser ' + r.cargos.join(', ') : 'grupo ' + r.id }})</span></li>
              }
            </ul>
          </div>
        }
        @if (choque(); as c) {
          <p class="animar-aparecer mt-3 flex gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-[13px] text-red-800" role="alert"><app-icono n="prohibido" [tam]="16" class="mt-0.5 shrink-0" />{{ c }}</p>
        }
      </section>
      }
      @if (error()) {
        <p class="aviso-peligro mt-4"><app-icono n="alerta" />{{ error() }}</p>
      }
      <div class="mt-5 flex flex-col-reverse gap-2 border-t border-linea pt-4 sm:flex-row sm:items-center sm:justify-end">
        @if (pendiente()) {
          <p class="text-[12px] text-tenue sm:mr-auto">{{ pendiente() }}</p>
        }
        <a [routerLink]="volver() || '/admin/identidades'" class="btn">Cancelar</a>
        <button type="submit" class="btn-primario" [disabled]="!!pendiente()"><app-icono n="check" [tam]="16" /> Revisar y confirmar</button>
      </div>
    </form>

    <aside class="tarjeta tarjeta-cuerpo" aria-label="Vista previa de la cuenta">
<div class="space-y-4 xl:sticky xl:top-20">
      <p class="ey">Vista previa</p>
      <div class="flex items-center gap-3">
        <app-avatar [nombre]="nombre() || '?'" [foto]="foto() || undefined" [tam]="44" />
        <div class="min-w-0 leading-tight">
          <b class="block truncate text-[15px]">{{ nombre() || 'Nombre de la persona' }}</b>
          <small class="block truncate text-tinta-2">{{ b.cargo || 'Sin cargo' }}{{ unidad() ? ' · ' + unidad() : '' }}</small>
        </div>
      </div>
      <dl class="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-[13px]">
        <dt class="text-tenue">Documento</dt><dd class="mono truncate">{{ documento() || '—' }}</dd>
        <dt class="text-tenue">Usuario</dt><dd class="mono truncate">{{ usuarioFinal() || '—' }}</dd>
        <dt class="text-tenue">{{ esExternoSel() ? 'Correo' : 'Institucional' }}</dt><dd class="truncate">{{ correoFinal() || '—' }}</dd>
        @if (correoPersonalFinal()) {
          <dt class="text-tenue">Personal</dt><dd class="truncate">{{ correoPersonalFinal() }}</dd>
        }
        <dt class="text-tenue">Tipo</dt><dd>{{ nombreTipoSel() }}</dd>
        @if (modalidad()) {
          <dt class="text-tenue">Modalidad</dt><dd>{{ catalogos.nombre('modalidad', modalidad()) }}</dd>
        }
      </dl>
      <div>
        <p class="text-[12px] font-semibold text-tinta-2">Podrá usar</p>
        <ul class="mt-1.5 space-y-1.5 text-[13px]">
          @for (r of automaticos(); track r.id) {
            <li class="flex items-center justify-between gap-2 rounded-lg bg-emerald-50 px-2.5 py-1.5"><span class="min-w-0"><b class="block truncate text-[12.5px]">{{ perfilNombre(r.perfil) }}</b><span class="text-[12px] text-tenue">{{ app(appDe(r.perfil)) }}</span></span><span class="i-ok shrink-0">Llega solo</span></li>
          }
          @if (!automaticos().length) {
            <li class="text-tenue">{{ puedeAsignar() ? 'Lo eliges en el paso 2, justo después de crear la cuenta.' : 'Nada todavía.' }}</li>
          }
        </ul>
      </div>
      <div class="rounded-lg border border-linea p-3 text-[12.5px]">
        <p class="font-semibold">Al confirmar</p>
        <ul class="mt-1 space-y-1 text-tinta-2">
          @if (esOrg()) {
            <li class="flex gap-2"><app-icono n="reloj" [tam]="14" class="mt-0.5 shrink-0 text-sky-600" />Queda <b>por aprobar</b>: un administrador de accesos la revisa.</li>
          } @else {
            <li class="flex gap-2"><app-icono n="check" [tam]="14" class="mt-0.5 shrink-0 text-emerald-600" />La cuenta se crea activa.</li>
          }
          <li class="flex gap-2"><app-icono n="correo" [tam]="14" class="mt-0.5 shrink-0 text-tenue" />{{ politicaSel().primeraClave === 'documento' ? 'Su primera contraseña es su número de documento: la cambia al ingresar.' : 'Recibe un correo para crear su contraseña.' }}</li>
          <li class="flex gap-2"><app-icono n="escudo" [tam]="14" class="mt-0.5 shrink-0 text-tenue" />Doble factor {{ politicaSel().dobleFactor === 'obligatorio' ? 'obligatorio' : 'opcional' }}; sesión de {{ politicaSel().sesionMin / 60 }} h (política de {{ nombreTipoSel() }}).</li>
        </ul>
      </div>
    </div>
</aside>
    </div>
    }
    @if (unidadNueva(); as t) {
      <app-unidad-rapida [texto]="t" (creada)="unidadCreada($event)" (cancelar)="cancelarUnidad()" />
    }
  `,
})
export class IdentidadNueva implements OnInit {
  private readonly idp = inject(Idp);
  private readonly vig = inject(Vigilante);
  private readonly acc = inject(Acciones);
  private readonly borradores = inject(Borradores);
  private readonly router = inject(Router);
  private readonly ui = inject(Interfaz);
  private readonly ctx = this.vig.contexto;
  protected readonly esOrg = computed(() => this.ctx().rol === 'organizador');
  /** Si puede dar accesos, al crear la cuenta sigue directo al paso 2. */
  protected readonly puedeAsignar = computed(() => this.ctx().permisos.has('accesos.asignar'));
  protected readonly tipos = computed(() => (this.esOrg() ? TIPOS_USUARIO.filter((t) => this.ctx().delegacion?.tipos.includes(t.id)) : TIPOS_USUARIO));
  protected b: BorradorIdentidad = { nombre: '', persona: personaVacia(), usuario: '', correo: '', tipo: 'personal_pae', unidad: '', cargo: '', perfiles: [], ambitos: {} };
  protected readonly tipoSig = signal<TipoUsuarioId>('personal_pae');
  protected readonly unidad = signal('');
  protected readonly politicaSel = computed(() => this.idp.politica(this.tipoSig()));
  protected readonly nombreTipoSel = computed(() => nombreTipo(this.tipoSig()));
  protected readonly error = signal('');
  private readonly seg = inject(SegApi);
  protected readonly AYUDA = AYUDA;
  /** Accesos a grupos automáticos que recibirá por su tipo y unidad. */
  protected readonly cargoSig = signal('');
  protected readonly automaticos = computed(() => {
    const ahora = Date.now();
    const t = this.tipoSig();
    const u = this.unidad();
    const c = this.cargoSig().trim();
    return this.seg.reglas().filter((r) => r.estado === 'vigente' && r.automatica && (!r.hasta || r.hasta > ahora) && (!r.tipos.length || r.tipos.includes(t)) && (!r.unidades.length || r.unidades.includes(u) || r.unidades.includes(ambitoDe(u))) && (!r.cargos?.length || r.cargos.includes(c)) && !!this.seg.perfil(r.perfil)?.tipos.includes(t) && !this.seg.deBaja(this.seg.perfil(r.perfil)!.app));
  });
  /** Perfiles que le llegarán solos y que nadie puede tener juntos. */
  protected readonly choque = computed(() => {
    const c = this.seg.choqueEntre(this.automaticos().map((r) => r.perfil));
    return c ? this.seg.textoCombinacion(c) : '';
  });
  protected readonly puedeCrearUnidad = computed(() => !this.esOrg() && this.ctx().permisos.has('unidades'));
  protected readonly unidadNueva = signal<string | null>(null);
  protected readonly opcionesTipo = computed<OpcionSelector[]>(() => this.tipos().map((t) => ({ valor: t.id, etiqueta: t.nombre, grupo: t.externo ? 'Externos' : 'Internos' })));
  protected readonly opcionesUnidad = computed(() => (this.esOrg() ? opcionesDe([this.ctx().unidad!]) : opcionesDe(this.seg.unidadesActivas().map((u) => u.nombre))));
  protected readonly opcionesCargo = computed<OpcionSelector[]>(() => {
    const cargos = [...new Set(this.idp.identidades().map((i) => i.cargo).filter(Boolean))].sort();
    return cargos.map((c) => ({ valor: c, etiqueta: c, grupo: 'Cargos registrados' }));
  });
  protected readonly catalogos = inject(Catalogos);
  protected readonly modalidad = signal('');
  protected readonly opcionesModalidad = computed<OpcionSelector[]>(() => this.catalogos.opciones('modalidad'));
  protected readonly puedeCatalogo = computed(() => this.ctx().permisos.has('catalogos'));
  protected agregarModalidad(nombre: string): void {
    try {
      const it = this.catalogos.agregar('modalidad', nombre, this.vig.actor()!);
      this.modalidad.set(it.id);
      this.ui.avisar(`Se agregó ${it.nombre} a las modalidades de trabajo.`, 'ok');
    } catch (e) {
      this.ui.avisar((e as Error).message, 'peligro');
    }
  }

  /** Datos que llegan desde otra pantalla (por ejemplo, Nombrar responsable de accesos) y adónde volver al terminar. */
  readonly desde = input<string>();
  readonly borrador = input<string | undefined>(undefined, { alias: 'b' });
  protected readonly volver = signal('');
  // Datos de la persona, usuario y correo se revisan mientras se escribe.
  protected readonly persona = signal<DatosPersona>(personaVacia());
  /** El nombre para mostrar sale de nombres y apellidos. */
  protected readonly nombre = computed(() => nombreCompleto(this.persona()));
  protected readonly documento = computed(() => documentoTexto({ tipoDocumento: this.persona().tipoDocumento || undefined, numeroDocumento: this.persona().numeroDocumento }));
  private readonly reloj = inject(Reloj);
  private readonly problemaDatos = computed(() => problemaPersona(this.persona(), this.reloj.ahora(), (t, n) => this.idp.porDocumento(t, n)));
  private readonly refs = inject(Refs);
  protected readonly estadoTexto = estadoTexto;
  protected readonly estadoTono = estadoTono;
  /** Tipo y número ya completos y con buena forma; vacío si aún falta. */
  protected readonly claveDoc = computed(() => {
    const d = this.persona();
    return d.tipoDocumento && d.numeroDocumento && !errorDocumento(d.tipoDocumento, d.numeroDocumento) ? `${d.tipoDocumento}|${d.numeroDocumento}` : '';
  });
  /** El documento que ya se buscó. El resto del formulario solo se abre si no es de nadie. */
  private readonly buscado = signal('');
  private readonly buscando = signal(false);
  protected readonly origen = signal<'reniec' | 'sin_conexion' | 'falla' | 'no_figura' | 'no_aplica'>('no_aplica');
  protected readonly existente = computed(() => {
    const d = this.persona();
    const x = this.claveDoc() && this.claveDoc() === this.buscado() && d.tipoDocumento ? this.idp.porDocumento(d.tipoDocumento, d.numeroDocumento) : undefined;
    if (!x) return null;
    const yo = this.vig.actor()?.sub ?? '';
    const ver = this.seg.puede(yo, 'identidades.ver', x) ? `/admin/identidades/${this.refs.de('identidad', x.sub)}` : null;
    const reactivar = this.seg.sePuedeReactivar(x) && this.seg.puede(yo, 'identidades.reactivar', x) ? this.acc.url('reactivar', x.sub) : null;
    const dar = x.estado === 'activa' && this.seg.puede(yo, 'accesos.asignar', x) ? this.refs.de('identidad', x.sub) : null;
    const nota = !ver ? 'Es de otra unidad. Un administrador de accesos puede pasarla a la tuya.' : this.seg.sePuedeReactivar(x) && !reactivar ? 'Pide a un administrador de accesos que la reactive.' : '';
    return { i: x, ver, reactivar, dar, nota };
  });
  protected readonly paso = computed<'documento' | 'buscando' | 'existe' | 'nueva'>(() => (!this.claveDoc() ? 'documento' : this.buscando() ? 'buscando' : this.claveDoc() !== this.buscado() ? 'documento' : this.existente() ? 'existe' : 'nueva'));
  protected readonly enlaceConexion = computed(() => {
    const c = this.idp.conexionPersonas();
    if (!this.ctx().permisos.has('cuentas')) return null;
    return c ? `/admin/aplicativos/conexiones/${this.refs.de('cuenta', c.id)}` : '/admin/aplicativos/conexiones/nueva';
  });
  protected cambiarDocumento(d: DatosPersona): void {
    this.persona.set(d);
    this.buscando.set(false);
    // El pasaporte no tiene un largo fijo: se busca con el botón o con Enter.
    if (d.tipoDocumento !== 'PAS') void this.buscar();
  }
  protected async buscar(): Promise<void> {
    const clave = this.claveDoc();
    if (!clave || clave === this.buscado()) return;
    const d = this.persona();
    // Lo que trajo RENIEC era de otro documento: no se mezcla con el nuevo.
    if (this.origen() === 'reniec') this.persona.update((x) => ({ ...x, nombres: '', apellidoPaterno: '', apellidoMaterno: '', sexo: '', nacimiento: '' }));
    this.origen.set('no_aplica');
    if (d.tipoDocumento === 'DNI' && !this.idp.porDocumento('DNI', d.numeroDocumento)) {
      this.buscando.set(true);
      const r = await this.seg.consultarPersona(d.numeroDocumento, this.vig.actor()!).catch(() => ({ ok: false, motivo: 'falla' }) as const);
      if (this.claveDoc() !== clave) return;
      this.buscando.set(false);
      if (r.ok) this.persona.update((x) => ({ ...x, ...r.datos }));
      this.origen.set(r.ok ? 'reniec' : r.motivo);
    }
    this.buscando.set(false);
    this.buscado.set(clave);
  }
  /** Lo que escribe la persona: nunca se rellena solo; la sugerencia se usa con un toque. */
  protected readonly usuario = signal('');
  protected readonly correo = signal('');
  protected readonly correoVisto = signal(false);
  protected readonly correoPersonal = signal('');
  protected readonly correoPersonalVisto = signal(false);
  protected readonly foto = signal('');
  protected readonly DOMINIO_PAE = DOMINIO_PAE;
  /** Primer usuario libre a partir de una base: ana.ruiz, ana.ruiz2, ana.ruiz3… */
  private libre(base: string): string {
    if (!base) return '';
    let u = base;
    for (let n = 2; this.idp.porUsuario(u); n++) u = `${base}${n}`;
    return u;
  }
  /** Inicial del nombre y primer apellido (rquispe); si ya existe, se agrega una letra más (ver sugerirUsuario). */
  protected readonly usuarioSugerido = computed(() => sugerirUsuario(this.persona(), (u) => !!this.idp.porUsuario(u)));
  protected readonly usuarioFinal = computed(() => this.usuario().trim().toLowerCase());
  protected readonly esExternoSel = computed(() => !!TIPOS_USUARIO.find((t) => t.id === this.tipoSig())?.externo);
  /** Correo institucional sugerido para el personal interno, solo si nadie lo usa. A los externos no se les sugiere. */
  protected readonly correoSugerido = computed(() => {
    if (this.esExternoSel()) return '';
    const u = /^[a-z0-9._-]{3,}$/.test(this.usuarioFinal()) ? this.usuarioFinal() : this.usuarioSugerido();
    const c = u ? `${u}@${DOMINIO_PAE}` : '';
    return c && !this.idp.duenoCorreo(c) ? c : '';
  });
  protected readonly correoFinal = computed(() => this.correo().trim().toLowerCase());
  protected readonly etiquetaCorreo = computed(() => (this.esExternoSel() ? 'Correo principal' : 'Correo institucional'));
  protected readonly correoPersonalFinal = computed(() => this.correoPersonal().trim().toLowerCase());
  /** Todo lo del correo personal, también la forma (para decidir si se puede continuar). */
  private readonly problemaCorreoPersonal = computed(() => errorCorreoPersonal(this.correoPersonalFinal(), this.correoFinal(), this.idp.duenoCorreo(this.correoPersonalFinal())));
  /** Repetido, igual al institucional o del PAE se avisa al momento; la forma, al salir del campo. */
  protected readonly errCorreoPersonal = computed(() => {
    const e = this.problemaCorreoPersonal();
    return e.startsWith('Revisa') && !this.correoPersonalVisto() ? '' : e;
  });
  /** Quién usa ya el usuario escrito (por usuario o por correo). */
  protected readonly usuarioDuplicado = computed(() => (this.usuarioFinal() ? this.idp.porUsuario(this.usuarioFinal()) : undefined));
  protected readonly usuarioLibre = computed(() => this.libre(this.usuarioFinal().replace(/\d+$/, '')));
  protected readonly errUsuario = computed(() => {
    const u = this.usuarioFinal();
    if (!u) return '';
    if (!/^[a-z0-9._-]{3,}$/.test(u)) return 'Usa al menos 3 letras, números, punto o guion, sin espacios.';
    const d = this.usuarioDuplicado();
    return d ? `Ya lo usa ${d.nombre}.` : '';
  });
  protected readonly errCorreo = computed(() => {
    const c = this.correoFinal();
    if (!c) return '';
    const d = this.idp.duenoCorreo(c);
    if (d) return `Ese correo ya lo usa ${d.nombre}.`;
    return this.correoVisto() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c) ? 'Revisa el correo: debe tener la forma nombre@dominio.pe.' : '';
  });
  /** Qué falta para poder continuar; vacío si está todo bien (y el botón se enciende). */
  protected readonly pendiente = computed(() => {
    const datos = this.problemaDatos();
    if (datos) return `Para continuar: ${datos.charAt(0).toLowerCase()}${datos.slice(1)}`;
    const falta = [!this.usuarioFinal() && 'el usuario', !this.correoFinal() && 'el correo', !this.unidad() && 'la unidad'].filter((x): x is string => !!x);
    if (falta.length) return `Para continuar, completa ${falta.join(', ').replace(/, ([^,]*)$/, ' y $1')}.`;
    if (this.errUsuario() || this.errCorreo() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(this.correoFinal())) return 'Para continuar, corrige lo marcado en rojo.';
    if (this.problemaCorreoPersonal()) return 'Para continuar, revisa el correo personal.';
    if (this.choque()) return 'Para continuar, quita uno de los perfiles que no pueden ir juntos.';
    return '';
  });

  ngOnInit(): void {
    this.ui.fijar('Nuevo usuario', [MIGA_ADMIN, MIGA_ID, { t: 'Nuevo usuario' }]);
    this.b.tipo = this.tipos()[0]?.id ?? 'personal_pae';
    this.tipoSig.set(this.b.tipo);
    if (this.esOrg()) this.cambiarUnidad(this.ctx().unidad!);
    const antes = this.borrador() ? this.borradores.leer<BorradorIdentidad>(this.borrador()!, 'identidad') : null;
    if (antes) return this.retomar(antes);
    const previo = this.desde() ? this.borradores.leer<{ nombre?: string; unidad?: string; volver?: string }>(this.desde()!, 'identidad-previa') : null;
    if (previo) {
      if (previo.nombre) this.persona.update((d) => ({ ...d, ...separarNombre(previo.nombre!) }));
      if (previo.unidad && !this.esOrg()) this.cambiarUnidad(previo.unidad);
      // Solo se vuelve a pantallas de la propia consola.
      if (previo.volver?.startsWith('/admin/')) this.volver.set(previo.volver);
    }
  }
  /** Vuelve de la confirmación con todo lo que ya se había escrito. */
  private retomar(b: BorradorIdentidad): void {
    this.persona.set(b.persona);
    this.buscado.set(this.claveDoc());
    this.usuario.set(b.usuario);
    this.correo.set(b.correo);
    this.correoPersonal.set(b.correoPersonal ?? '');
    this.foto.set(b.foto ?? '');
    this.modalidad.set(b.modalidad ?? '');
    this.cambiarTipo(b.tipo);
    this.cambiarUnidad(b.unidad);
    this.b.cargo = b.cargo;
    this.cargoSig.set(b.cargo);
    if (b.volver?.startsWith('/admin/')) this.volver.set(b.volver);
  }
  protected escribirUsuario(v: string): void {
    this.usuario.set(v.toLowerCase().replace(/\s+/g, ''));
  }
  protected usarUsuarioLibre(): void {
    this.usuario.set(this.usuarioLibre());
  }
  protected app(id: string): string {
    return id === 'consola' ? 'Consola del SSO' : (this.idp.cliente(id)?.nombre ?? id);
  }
  protected appDe(perfil: string): string {
    return this.seg.perfil(perfil)?.app ?? '';
  }
  protected perfilNombre(perfil: string): string {
    return this.seg.perfil(perfil)?.nombre ?? perfil;
  }
  protected unidadCreada(nombre: string): void {
    this.unidadNueva.set(null);
    this.cambiarUnidad(nombre);
  }
  /** Si cancela, el buscador vuelve a la unidad que estaba elegida. */
  protected cancelarUnidad(): void {
    this.unidadNueva.set(null);
    const antes = this.unidad();
    this.unidad.set('');
    setTimeout(() => this.unidad.set(antes));
  }
  protected cambiarTipo(t: string): void {
    if (!t) return;
    this.b.tipo = t as TipoUsuarioId;
    this.tipoSig.set(this.b.tipo);
  }
  /** Al cambiar la unidad, los accesos que seguían el ámbito anterior pasan al nuevo. */
  protected cambiarUnidad(u: string): void {
    // Un texto que no es una unidad del catálogo se crea primero en la ventana.
    if (u && !this.seg.unidad(u) && !this.esOrg()) return;
    this.b.unidad = u;
    this.unidad.set(u);
  }
  protected continuar(): void {
    this.error.set('');
    // Los accesos se dan después, en Asignación de accesos: el alta solo crea la cuenta.
    const ambitos = {};
    // Se revisa otra vez aunque el botón esté apagado: alguien pudo quitarle el disabled.
    if (this.pendiente()) return this.error.set(this.pendiente());
    const b: BorradorIdentidad = { ...this.b, perfiles: [], nombre: this.nombre(), persona: limpiarPersona(this.persona()), modalidad: this.modalidad() || undefined, usuario: this.usuarioFinal(), correo: this.correoFinal(), correoPersonal: this.correoPersonalFinal() || undefined, foto: this.foto() || undefined, cargo: this.b.cargo.trim(), ambitos, automaticos: this.automaticos().map((r) => `${this.perfilNombre(r.perfil)} en ${this.app(this.appDe(r.perfil))}`), volver: this.volver() || undefined };
    if (this.problemaDatos()) return this.error.set(this.problemaDatos());
    if (!b.nombre || !b.usuario || !b.correo) return this.error.set('Completa nombres, usuario y correo.');
    if (!/^[a-z0-9._-]{3,}$/.test(b.usuario)) return this.error.set('El usuario solo admite letras, números, punto y guion.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(b.correo)) return this.error.set('El correo no tiene un formato válido.');
    if (!b.unidad) return this.error.set('Elige o crea la unidad.');
    if (this.idp.porUsuario(b.usuario) || this.idp.duenoCorreo(b.correo)) return this.error.set('Ya existe un usuario con ese usuario o correo.');
    if (this.problemaCorreoPersonal()) return this.error.set(`Correo personal: ${this.problemaCorreoPersonal()}`);
    const id = this.borradores.guardar('identidad', b);
    void this.router.navigateByUrl(this.acc.url('crear-identidad', id));
  }
}

// =====================================================================
// Importar identidades (CSV)
// =====================================================================
interface FilaImport {
  n: number;
  datos: BorradorIdentidad;
  error: string;
}

const EJEMPLO_CSV = `nombres,apellido_paterno,apellido_materno,tipo_documento,numero_documento,sexo,usuario,correo,tipo,unidad,cargo,celular
Diego,Salas,Paredes,DNI,45781230,M,diego.salas,diego.salas@pae.gob.pe,personal_campo,UT Amazonas,Supervisor de campo,987654321
Valeria,Ortiz,Lozano,DNI,46902317,F,valeria.ortiz,valeria.ortiz@pae.gob.pe,personal_pae,UT Amazonas,Nutricionista,
Marco,Quispe,,CE,001234567,M,marco.quispe,marco.quispe@pae.gob.pe,personal_pae,UT Amazonas,Asistente técnico,
Lucía,Ferrer,Salas,DNI,48123456,F,lucia.ferrer,lucia.ferrer@pae.gob.pe,personal_pae,UT Amazonas,Duplicada,
Tomás,Vera,Luna,DNI,4512,M,tomas.vera,tomas.vera@pae.gob.pe,personal_pae,UT Amazonas,Técnico,`;
const COLUMNAS_CSV = ['nombres', 'apellido_paterno', 'apellido_materno', 'tipo_documento', 'numero_documento', 'sexo', 'usuario', 'correo', 'tipo', 'unidad', 'cargo', 'celular'];

@Component({
  selector: 'app-identidades-importar',
  imports: [Encabezado, FormsModule, RouterLink, Icono, Cargando],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado titulo="Importar usuarios" [sub]="esOrg() ? 'Solo de ' + ctx().unidad + '. Quedan por aprobar.' : 'Carga un CSV: se valida cada fila antes de importar.'" />
    <div class="mt-5 grid gap-4 xl:grid-cols-[1fr_1.4fr]">
      <section class="tarjeta tarjeta-cuerpo">
        <p class="seccion-titulo">1. Tu archivo</p>
        <p class="mt-1 text-[12.5px] text-tenue">Columnas: <code class="mono">nombres, apellido_paterno, apellido_materno, tipo_documento, numero_documento, sexo, usuario, correo, tipo, unidad, cargo</code>. Opcionales: <code class="mono">correo_personal, celular, fecha_nacimiento</code> (dd/mm/aaaa), <code class="mono">grado, modalidad</code>. Sin contraseñas: cada persona crea la suya.</p>
        <textarea class="campo mono mt-3 !h-56 py-2 text-[12px]" [ngModel]="texto()" (ngModelChange)="texto.set($event)" aria-label="Contenido del CSV" placeholder="Pega aquí el CSV"></textarea>
        <p class="mt-1 flex text-[12px] text-tenue"><span class="num ml-auto">{{ filasCsv() }} {{ filasCsv() === 1 ? 'persona' : 'personas' }} · {{ texto().length }} caracteres</span></p>
        <div class="mt-3 flex flex-wrap gap-2">
          <button type="button" class="btn btn-sm" (click)="texto.set(ejemplo())"><app-icono n="documento" [tam]="15" /> Cargar ejemplo</button>
          <label class="btn btn-sm cursor-pointer"><app-icono n="descargar" [tam]="15" /> Elegir archivo<input type="file" accept=".csv,text/csv" class="sr-only" (change)="leerArchivo($event)" /></label>
          <button type="button" class="btn-primario btn-sm ml-auto" (click)="validar()" [disabled]="!texto().trim() || validando()">
            @if (validando()) {
              <app-cargando>Validando…</app-cargando>
            } @else {
              Validar
            }
          </button>
        </div>
      </section>

      <section class="tarjeta">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-linea px-4 py-3">
          <p class="seccion-titulo">2. Vista previa</p>
          @if (filas().length) {
            <span class="flex gap-1.5"><span class="i-ok">{{ validas().length }} válidas</span><span [class]="filas().length - validas().length ? 'i-peligro' : 'i-neutra'">{{ filas().length - validas().length }} con error</span></span>
          }
        </div>
        @if (filas().length) {
          <ul class="max-h-[420px] divide-y divide-linea overflow-y-auto">
            @for (f of filas(); track f.n) {
              <li class="flex items-start gap-3 px-4 py-2.5">
                <span class="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full" [class]="f.error ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'"><app-icono [n]="f.error ? 'x' : 'check'" [tam]="12" /></span>
                <span class="min-w-0 flex-1 text-[13px]"><b class="font-medium">{{ f.datos.nombre || '(sin nombre)' }}</b> <span class="mono text-tenue">{{ f.datos.usuario }}</span><span class="block text-[12px] text-tenue">Fila {{ f.n }} · {{ doc(f) }} · {{ tipo(f.datos.tipo) }} · {{ f.datos.unidad }}</span>
                  @if (f.error) {
                    <span class="block text-[12px] text-red-700">{{ f.error }}</span>
                  }
                </span>
              </li>
            }
          </ul>
          <div class="flex flex-col-reverse gap-2 border-t border-linea p-3 sm:flex-row sm:justify-end">
            <a routerLink="/admin/identidades" class="btn">Cancelar</a>
            <button type="button" class="btn-primario" [disabled]="!validas().length" (click)="continuar()">Importar {{ validas().length }} {{ validas().length === 1 ? 'fila válida' : 'filas válidas' }}</button>
          </div>
        } @else {
          <p class="px-4 py-10 text-center text-tenue">Pega un CSV o carga el ejemplo y pulsa Validar.</p>
        }
      </section>
    </div>
  `,
})
export class IdentidadesImportar implements OnInit {
  private readonly reloj = inject(Reloj);
  protected readonly filasCsv = computed(() => Math.max(0, this.texto().split('\n').filter((l) => l.trim()).length - 1));
  private readonly idp = inject(Idp);
  private readonly vig = inject(Vigilante);
  private readonly seg = inject(SegApi);
  private readonly acc = inject(Acciones);
  private readonly borradores = inject(Borradores);
  private readonly router = inject(Router);
  private readonly ui = inject(Interfaz);
  protected readonly ctx = this.vig.contexto;
  protected readonly esOrg = computed(() => this.ctx().rol === 'organizador');
  protected readonly texto = signal('');
  protected readonly filas = signal<FilaImport[]>([]);
  protected readonly validando = signal(false);
  protected readonly validas = computed(() => this.filas().filter((f) => !f.error));

  ngOnInit(): void {
    this.ui.fijar('Importar usuarios', [MIGA_ADMIN, MIGA_ID, { t: 'Importar' }]);
  }
  protected tipo(t: TipoUsuarioId): string {
    return TIPOS_USUARIO.some((x) => x.id === t) ? nombreTipo(t) : String(t || '¿tipo?');
  }
  private readonly catalogos = inject(Catalogos);
  /** Acepta el código o el nombre de la opción (sin importar tildes ni mayúsculas). Undefined si no existe. */
  private deCatalogo(t: TipoCatalogo, v: string): string | undefined {
    if (!v.trim()) return '';
    const x = sinTildesCat(v.trim());
    return this.catalogos.activos(t).find((i) => i.id === x || sinTildesCat(i.nombre) === x)?.id;
  }
  protected doc(f: FilaImport): string {
    return documentoTexto({ tipoDocumento: f.datos.persona.tipoDocumento || undefined, numeroDocumento: f.datos.persona.numeroDocumento }) || 'Sin documento';
  }
  protected ejemplo(): string {
    return this.esOrg() ? EJEMPLO_CSV.replaceAll('UT Amazonas', this.ctx().unidad!) : EJEMPLO_CSV;
  }
  protected leerArchivo(e: Event): void {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (f) void f.text().then((t) => this.texto.set(t));
  }
  protected async validar(): Promise<void> {
    this.validando.set(true);
    await esperar(500);
    const lineas = this.texto().trim().split(/\r?\n/).filter((l) => l.trim());
    const cab = (lineas[0] ?? '').toLowerCase().split(',').map((x) => x.trim());
    const tieneCab = cab.includes('nombres') && cab.includes('usuario');
    const orden = tieneCab ? cab : COLUMNAS_CSV;
    const vistos = new Set<string>();
    const c = this.ctx();
    const ahora = this.reloj.ahora();
    const filas = lineas.slice(tieneCab ? 1 : 0).map((l, k): FilaImport => {
      const v = l.split(',').map((x) => x.trim());
      const get = (k2: string) => v[orden.indexOf(k2)] ?? '';
      const tdoc = get('tipo_documento').toUpperCase();
      const sexo = get('sexo').charAt(0).toUpperCase();
      const persona = limpiarPersona({
        nombres: get('nombres'),
        apellidoPaterno: get('apellido_paterno'),
        apellidoMaterno: get('apellido_materno'),
        tipoDocumento: (TIPOS_DOCUMENTO.some((t) => t.id === tdoc) ? tdoc : '') as DatosPersona['tipoDocumento'],
        numeroDocumento: get('numero_documento'),
        sexo: (sexo === 'F' || sexo === 'M' ? sexo : '') as DatosPersona['sexo'],
        nacimiento: fechaIso(get('fecha_nacimiento')),
        celular: get('celular'),
        grado: this.deCatalogo('grado', get('grado')) ?? '',
      });
      const modalidad = this.deCatalogo('modalidad', get('modalidad'));
      const d: BorradorIdentidad = { nombre: nombreCompleto(persona), persona, modalidad: modalidad || undefined, usuario: get('usuario').trim().toLowerCase(), correo: get('correo').toLowerCase(), correoPersonal: get('correo_personal').toLowerCase() || undefined, tipo: get('tipo') as TipoUsuarioId, unidad: get('unidad'), cargo: get('cargo'), perfiles: [] };
      const claveDoc = `${persona.tipoDocumento}:${persona.numeroDocumento}`;
      let error = '';
      if (get('tipo_documento') && !persona.tipoDocumento) error = `Tipo de documento desconocido: ${get('tipo_documento')}. Usa DNI, CE, CPP o PAS.`;
      else if (get('sexo') && !persona.sexo) error = `Sexo desconocido: ${get('sexo')}. Usa F o M.`;
      else if (get('grado') && !persona.grado) error = `Grado académico desconocido: ${get('grado')}. Agrégalo primero en Catálogos generales.`;
      else if (get('modalidad') && !modalidad) error = `Modalidad desconocida: ${get('modalidad')}. Agrégala primero en Catálogos generales.`;
      else if (problemaPersona(persona, ahora, (t, n) => this.idp.porDocumento(t, n))) error = problemaPersona(persona, ahora, (t, n) => this.idp.porDocumento(t, n));
      else if (!d.usuario || !d.correo) error = 'Faltan el usuario o el correo.';
      else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.correo)) error = 'El correo no es válido.';
      else if (!TIPOS_USUARIO.some((t) => t.id === d.tipo)) error = `Tipo desconocido: ${d.tipo}.`;
      else if (this.seg.unidad(d.unidad)?.estado !== 'activa') error = `Unidad desconocida o inactiva: ${d.unidad}. Créala primero en Unidades.`;
      else if (this.idp.porUsuario(d.usuario) || this.idp.duenoCorreo(d.correo)) error = 'Ya existe un usuario con ese usuario o correo.';
      else if (d.correoPersonal && errorCorreoPersonal(d.correoPersonal, d.correo, this.idp.duenoCorreo(d.correoPersonal))) error = `Correo personal: ${errorCorreoPersonal(d.correoPersonal, d.correo, this.idp.duenoCorreo(d.correoPersonal))}`;
      else if (vistos.has(d.usuario) || vistos.has(d.correo) || vistos.has(claveDoc) || (!!d.correoPersonal && vistos.has(d.correoPersonal))) error = 'Repetida dentro del archivo.';
      else if (c.rol === 'organizador' && d.unidad !== c.unidad) error = `Solo puedes importar en ${c.unidad}.`;
      else if (c.rol === 'organizador' && !c.delegacion?.tipos.includes(d.tipo)) error = 'No administras ese tipo de usuario.';
      vistos.add(d.usuario);
      vistos.add(d.correo);
      if (d.correoPersonal) vistos.add(d.correoPersonal);
      vistos.add(claveDoc);
      return { n: k + (tieneCab ? 2 : 1), datos: d, error };
    });
    this.filas.set(filas);
    this.validando.set(false);
  }
  protected continuar(): void {
    const id = this.borradores.guardar('importacion', this.validas().map((f) => f.datos));
    void this.router.navigateByUrl(this.acc.url('importar', id));
  }
}

// =====================================================================
// Editar los datos de la persona
// =====================================================================
@Component({
  selector: 'app-identidad-editar',
  imports: [Encabezado, FormsModule, RouterLink, Icono, Selector, DatosPersonaCampos, Ayuda, FotoPerfil],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (persona(); as i) {
      <app-encabezado [titulo]="'Editar datos de ' + i.nombre" sub="Corrige sus datos de persona, de contacto y de su cuenta. Su usuario y su contraseña no cambian." />
      <form class="tarjeta tarjeta-cuerpo mt-4" (ngSubmit)="continuar()" novalidate>
        <h2 class="seccion-titulo">Datos de la persona</h2>
        <p class="mb-4 text-[12.5px] text-tenue">Como figuran en su documento.</p>
        <div class="mb-5"><app-foto-perfil [(foto)]="foto" [nombre]="i.nombre" idCampo="ed-foto" /></div>
        <app-datos-persona [(datos)]="datos" [excluir]="i.sub" />

        <h2 class="seccion-titulo mt-6 border-t border-linea pt-5">Contacto y trabajo</h2>
        <p class="mb-4 text-[12.5px] text-tenue">Al {{ etiquetaCorreo().toLowerCase() }} le llegan los avisos, los códigos y los enlaces de contraseña. El personal es solo para contactarle.</p>
        <div class="grid gap-4 sm:grid-cols-2">
          <div>
            <label class="etiqueta requerido" for="ed-correo">{{ etiquetaCorreo() }}</label>
            <input id="ed-correo" name="ed-correo" type="email" class="campo" [value]="correo()" (input)="correo.set($any($event.target).value)" (blur)="correoVisto.set(true)" maxlength="80" autocomplete="off" [attr.aria-invalid]="!!errCorreo()" />
            @if (errCorreo(); as e) {
              <p class="error-campo">{{ e }}</p>
            } @else if (correoCambia()) {
              <p class="mt-1 text-[12px] text-tenue">Se avisará al correo anterior y al nuevo.</p>
            }
          </div>
          <div>
            <label class="etiqueta" for="ed-correo-personal">Correo personal <span class="font-normal text-tenue">(opcional)</span></label>
            <input id="ed-correo-personal" name="ed-correo-personal" type="email" class="campo" [value]="correoPersonal()" (input)="correoPersonal.set($any($event.target).value)" (blur)="correoPersonalVisto.set(true)" placeholder="nombre@correo.com" maxlength="80" autocomplete="off" [attr.aria-invalid]="!!errCorreoPersonal()" />
            @if (errCorreoPersonal(); as e) {
              <p class="error-campo">{{ e }}</p>
            } @else {
              <p class="mt-1 text-[12px] text-tenue">Solo para contactarle. No sirve para ingresar.</p>
            }
          </div>
          <div>
            <label class="etiqueta" for="ed-modalidad">Modalidad de trabajo</label>
            <app-selector idCampo="ed-modalidad" placeholder="Busca o elige" [opciones]="opcionesModalidad()" [valor]="modalidad()" (valorChange)="modalidad.set($event)" [crear]="puedeCatalogo() ? 'la modalidad' : null" verboCrear="Agregar" [creaFuera]="true" (creado)="agregarModalidad($event)" />
          </div>
        </div>

        <h2 id="ed-cuenta" class="seccion-titulo mt-6 scroll-mt-24 border-t border-linea pt-5">Tipo de usuario, unidad y cargo</h2>
        <p class="mb-4 text-[12.5px] text-tenue">Corrígelos si se registraron mal o si la persona cambió de puesto. Mueven sus accesos: antes de guardar ves cuáles se quitan y cuáles le llegan.</p>
        @if (puedeCuenta()) {
          <div class="grid gap-4 sm:grid-cols-3">
            <div>
              <label class="etiqueta requerido flex items-center gap-1.5" for="ed-tipo">Tipo de usuario <app-ayuda titulo="Tipo de usuario" [texto]="AYUDA.tipo" /></label>
              <app-selector idCampo="ed-tipo" [requerido]="true" placeholder="Elige el tipo" [opciones]="opcionesTipo()" [valor]="tipo()" (valorChange)="tipo.set($any($event))" />
            </div>
            <div>
              <label class="etiqueta requerido" for="ed-unidad">Unidad</label>
              <app-selector idCampo="ed-unidad" placeholder="Busca la unidad" [opciones]="opcionesUnidad()" [valor]="unidad()" (valorChange)="unidad.set($event)" [deshabilitado]="esOrg()" />
              @if (esOrg()) {
                <p class="mt-1 text-[12px] text-tenue">Solo puedes dejarla en tu unidad.</p>
              }
            </div>
            <div>
              <label class="etiqueta flex items-center gap-1.5" for="ed-cargo">Cargo <app-ayuda titulo="Cargo" [texto]="AYUDA.cargo" lado="izq" /></label>
              <app-selector idCampo="ed-cargo" crear="el cargo" verboCrear="Agregar" placeholder="Busca o escribe un cargo" [opciones]="opcionesCargo()" [valor]="cargo()" (valorChange)="cargo.set($event)" />
            </div>
          </div>
          @if (cambiosC().length) {
            <div class="animar-aparecer mt-4 rounded-xl border p-3 text-[13px]" [class.border-red-200]="!!efecto().problema" [class.bg-red-50]="!!efecto().problema" [class.border-amber-200]="!efecto().problema" [class.bg-amber-50]="!efecto().problema" aria-live="polite">
              @if (efecto().problema; as pr) {
                <p class="flex items-start gap-2 text-red-800"><app-icono n="alerta" [tam]="15" class="mt-0.5 shrink-0" /><span>{{ pr }}</span></p>
              } @else {
                <p class="font-medium text-amber-900">Al guardar:</p>
                <ul class="mt-1.5 space-y-1">
                  @for (q of efecto().quitar; track q.id) {
                    <li class="flex items-start gap-2"><app-icono n="x" [tam]="14" class="mt-0.5 shrink-0 text-red-700" /><span>Se le quita <b class="font-medium">{{ perfilNombre(q.perfil) }}</b> de {{ appNombre(q.perfil) }} en {{ q.ambito }}. <span class="text-tenue">{{ q.motivo }}.</span></span></li>
                  }
                  @for (q of efecto().llegan; track q.perfil + q.ambito) {
                    <li class="flex items-start gap-2"><app-icono n="check" [tam]="14" class="mt-0.5 shrink-0 text-emerald-700" /><span>Le llega solo <b class="font-medium">{{ perfilNombre(q.perfil) }}</b> de {{ appNombre(q.perfil) }} en {{ q.ambito }}, <span class="text-tenue">{{ q.motivo }}.</span></span></li>
                  }
                  @if (efecto().dejaDeSer; as u) {
                    <li class="flex items-start gap-2"><app-icono n="usuarios" [tam]="14" class="mt-0.5 shrink-0 text-amber-700" /><span>Deja de ser <b class="font-medium">responsable de accesos de {{ u }}</b>: solo se atiende la unidad donde uno trabaja. {{ u }} se queda sin responsable hasta que nombres a otra persona.</span></li>
                  }
                  @if (efecto().revisiones; as n) {
                    <li class="flex items-start gap-2"><app-icono n="lista" [tam]="14" class="mt-0.5 shrink-0 text-tenue" /><span>{{ n === 1 ? '1 acceso que tenía por revisar pasa' : n + ' accesos que tenía por revisar pasan' }} a otra persona.</span></li>
                  }
                  @for (q of efecto().pedidos; track q.id) {
                    <li class="flex items-start gap-2"><app-icono n="x" [tam]="14" class="mt-0.5 shrink-0 text-red-700" /><span>Se cancela su pedido de <b class="font-medium">{{ perfilNombre(q.perfil) }}</b> en {{ q.ambito }}. {{ q.motivo }}.</span></li>
                  }
                  @if (tipo() !== i.tipo) {
                    <li class="flex items-start gap-2"><app-icono n="escudo" [tam]="14" class="mt-0.5 shrink-0 text-tenue" /><span>Rige la política de {{ nombreTipo(tipo()) }}.@if (efecto().sesiones) { Se cierran sus {{ efecto().sesiones === 1 ? 'sesión abierta' : efecto().sesiones + ' sesiones abiertas' }}.}</span></li>
                  }
                  @if (!efecto().quitar.length && !efecto().llegan.length && !efecto().dejaDeSer && !efecto().pedidos.length) {
                    <li class="flex items-start gap-2"><app-icono n="info" [tam]="14" class="mt-0.5 shrink-0 text-tenue" /><span>Sus accesos no cambian.</span></li>
                  }
                </ul>
              }
            </div>
          }
        } @else {
          <dl class="grid gap-4 text-[13.5px] sm:grid-cols-3">
            <div><dt class="etiqueta">Tipo de usuario</dt><dd>{{ nombreTipo(i.tipo) }}</dd></div>
            <div><dt class="etiqueta">Unidad</dt><dd>{{ i.unidad }}</dd></div>
            <div><dt class="etiqueta">Cargo</dt><dd>{{ i.cargo || 'Sin cargo' }}</dd></div>
          </dl>
          <p class="mt-3 text-[12px] text-tenue">Para cambiarlos necesitas permiso para asignar accesos, porque mueven sus accesos.</p>
        }
        <p class="mt-4 flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-[12.5px] text-tinta-2"><app-icono n="info" [tam]="15" class="mt-px shrink-0 text-tenue" />El usuario <b class="mono font-medium">{{ i.usuario }}</b> no cambia.</p>

        @if (error()) {
          <p class="aviso-peligro mt-4"><app-icono n="alerta" />{{ error() }}</p>
        }
        <div class="mt-5 flex flex-col-reverse gap-2 border-t border-linea pt-4 sm:flex-row sm:items-center sm:justify-end">
          @if (pendiente()) {
            <p class="text-[12px] text-tenue sm:mr-auto">{{ pendiente() }}</p>
          } @else {
            <p class="text-[12px] text-tenue sm:mr-auto">Cambia: {{ todos().join(', ') }}.</p>
          }
          <a [routerLink]="volverA() ?? '/admin/identidades/' + ref()" class="btn">Cancelar</a>
          <button type="submit" class="btn-primario" [disabled]="!!pendiente()"><app-icono n="check" [tam]="16" /> Revisar cambios</button>
        </div>
      </form>
    }
  `,
})
export class IdentidadEditar implements OnInit {
  private readonly idp = inject(Idp);
  private readonly seg = inject(SegApi);
  private readonly vig = inject(Vigilante);
  private readonly acc = inject(Acciones);
  private readonly refs = inject(Refs);
  private readonly borradores = inject(Borradores);
  private readonly router = inject(Router);
  private readonly ui = inject(Interfaz);
  private readonly reloj = inject(Reloj);
  private readonly catalogos = inject(Catalogos);
  readonly ref = input.required<string>();
  /** Borrador al volver desde la confirmación: se recupera lo que se había escrito. */
  readonly b = input<string>();
  /** Pantalla a la que se vuelve al terminar o al cancelar (por ejemplo, Dar acceso). Solo de la consola. */
  readonly volver = input<string>();
  protected readonly volverA = signal<string | undefined>(undefined);
  private readonly sub = signal<string | null>(null);
  protected readonly persona = computed(() => (this.sub() ? this.idp.identidad(this.sub()!) : undefined));
  protected readonly datos = signal<DatosPersona>(personaVacia());
  protected readonly correo = signal('');
  protected readonly correoVisto = signal(false);
  protected readonly correoPersonal = signal('');
  protected readonly correoPersonalVisto = signal(false);
  protected readonly foto = signal('');
  protected readonly modalidad = signal('');
  protected readonly error = signal('');
  protected readonly puedeCatalogo = computed(() => this.vig.contexto().permisos.has('catalogos'));
  protected readonly opcionesModalidad = computed<OpcionSelector[]>(() => this.catalogos.opciones('modalidad', this.persona()?.modalidad));
  private readonly correoLimpio = computed(() => this.correo().trim().toLowerCase());
  protected readonly correoCambia = computed(() => !!this.persona() && this.correoLimpio() !== this.persona()!.correo);
  protected readonly errCorreo = computed(() => {
    const c = this.correoLimpio();
    if (!c) return this.correoVisto() ? 'Escribe el correo.' : '';
    const d = this.idp.duenoCorreo(c, this.sub() ?? undefined);
    if (d) return `Ese correo ya lo usa ${d.nombre}.`;
    return this.correoVisto() && !FORMA_CORREO.test(c) ? 'Revisa el correo: debe tener la forma nombre@dominio.pe.' : '';
  });
  protected readonly etiquetaCorreo = computed(() => (TIPOS_USUARIO.find((t) => t.id === this.tipo())?.externo ? 'Correo principal' : 'Correo institucional'));
  private readonly correoPersonalLimpio = computed(() => this.correoPersonal().trim().toLowerCase());
  private readonly problemaCorreoPersonal = computed(() => errorCorreoPersonal(this.correoPersonalLimpio(), this.correoLimpio(), this.idp.duenoCorreo(this.correoPersonalLimpio(), this.sub() ?? undefined)));
  /** Repetido, igual al institucional o del PAE se avisa al momento; la forma, al salir del campo. */
  protected readonly errCorreoPersonal = computed(() => {
    const e = this.problemaCorreoPersonal();
    return e.startsWith('Revisa') && !this.correoPersonalVisto() ? '' : e;
  });
  protected readonly cambios = computed(() => {
    const i = this.persona();
    return i ? cambiosPersona(i, this.datos(), this.correoLimpio(), this.modalidad() || undefined, { correoPersonal: this.correoPersonalLimpio(), foto: this.foto() }) : [];
  });
  // Tipo de usuario, unidad y cargo: mueven sus accesos.
  protected readonly AYUDA = AYUDA;
  protected readonly nombreTipo = nombreTipo;
  private readonly ctx = this.vig.contexto;
  protected readonly esOrg = computed(() => this.ctx().rol === 'organizador');
  protected readonly puedeCuenta = computed(() => this.ctx().permisos.has('accesos.asignar'));
  protected readonly tipo = signal<TipoUsuarioId>('personal_pae');
  protected readonly unidad = signal('');
  protected readonly cargo = signal('');
  private readonly cuenta = computed<CuentaPersona>(() => ({ tipo: this.tipo(), unidad: this.unidad(), cargo: this.cargo() }));
  protected readonly opcionesTipo = computed<OpcionSelector[]>(() =>
    TIPOS_USUARIO.filter((t) => !this.esOrg() || this.ctx().delegacion?.tipos.includes(t.id) || t.id === this.persona()?.tipo).map((t) => ({ valor: t.id, etiqueta: t.nombre, grupo: t.externo ? 'Externos' : 'Internos' })),
  );
  protected readonly opcionesUnidad = computed(() => (this.esOrg() ? opcionesDe([this.ctx().unidad!]) : opcionesDe([...this.seg.unidadesActivas().map((u) => u.nombre), this.persona()?.unidad ?? ''])));
  protected readonly opcionesCargo = computed<OpcionSelector[]>(() => {
    const cargos = [...new Set(this.idp.identidades().map((i) => i.cargo).filter(Boolean))].sort();
    return cargos.map((c) => ({ valor: c, etiqueta: c, grupo: 'Cargos registrados' }));
  });
  protected readonly cambiosC = computed(() => {
    const i = this.persona();
    return i && this.puedeCuenta() ? cambiosCuenta(i, this.cuenta()) : [];
  });
  protected readonly efecto = computed(() => this.seg.efectoCambioCuenta(this.sub() ?? '', this.cuenta(), this.vig.actor()?.sub ?? ''));
  protected readonly todos = computed(() => [...this.cambios(), ...this.cambiosC().map((c) => c.campo)]);
  protected perfilNombre(id: string): string {
    return this.seg.perfil(id)?.nombre ?? id;
  }
  protected appNombre(id: string): string {
    const p = this.seg.perfil(id);
    return (p && this.idp.cliente(p.app)?.nombre) ?? 'la consola';
  }

  protected readonly pendiente = computed(() => {
    const p = problemaPersona(this.datos(), this.reloj.ahora(), (t, n) => {
      const x = this.idp.porDocumento(t, n);
      return x && x.sub !== this.sub() ? x : undefined;
    });
    if (p) return `Para continuar: ${p.charAt(0).toLowerCase()}${p.slice(1)}`;
    if (!this.correoLimpio()) return 'Para continuar, escribe el correo.';
    if (this.errCorreo() || !FORMA_CORREO.test(this.correoLimpio())) return 'Para continuar, revisa el correo.';
    if (this.problemaCorreoPersonal()) return 'Para continuar, revisa el correo personal.';
    if (this.cambiosC().length && this.efecto().problema) return 'Para continuar, revisa el tipo, la unidad o el cargo.';
    if (!this.todos().length) return 'Todavía no cambiaste ningún dato.';
    return '';
  });

  ngOnInit(): void {
    const sub = this.refs.resolver('identidad', this.ref());
    const i = sub ? this.idp.identidad(sub) : undefined;
    if (!i) return this.refs.rechazar(this.ref(), this.vig.actor());
    if (!this.seg.puede(this.vig.actor()?.sub ?? '', 'identidades.editar', i) || i.estado === 'baja') {
      this.seg.denegar(this.vig.actor()!, 'editar los datos de un usuario fuera de su alcance', i);
      void this.router.navigate(['/acceso-denegado'], { queryParams: { motivo: 'permiso' } });
      return;
    }
    this.sub.set(sub);
    const previo = this.b() ? this.borradores.leer<BorradorPersona>(this.b()!, 'persona') : null;
    if (previo && previo.sub === sub) {
      this.datos.set(previo.persona);
      this.correo.set(previo.correo);
      this.correoPersonal.set(previo.correoPersonal ?? '');
      this.foto.set(previo.foto ?? '');
      this.modalidad.set(previo.modalidad ?? '');
    } else {
      this.datos.set(datosDe(i));
      this.correo.set(i.correo);
      this.correoPersonal.set(i.correoPersonal ?? '');
      this.foto.set(i.foto ?? '');
      this.modalidad.set(i.modalidad ?? '');
    }
    const c = previo && previo.sub === sub && previo.cuenta ? previo.cuenta : i;
    this.tipo.set(c.tipo);
    this.unidad.set(c.unidad);
    this.cargo.set(c.cargo ?? '');
    this.volverA.set(volverSeguro(this.volver()) ?? (previo && previo.sub === sub ? volverSeguro(previo.volver) : undefined));
    this.ui.fijar('Editar datos', [MIGA_ADMIN, MIGA_ID, { t: i.nombre, url: `/admin/identidades/${this.ref()}` }, { t: 'Editar datos' }]);
  }
  protected agregarModalidad(nombre: string): void {
    try {
      const it = this.catalogos.agregar('modalidad', nombre, this.vig.actor()!);
      this.modalidad.set(it.id);
      this.ui.avisar(`Se agregó ${it.nombre} a las modalidades de trabajo.`, 'ok');
    } catch (e) {
      this.ui.avisar((e as Error).message, 'peligro');
    }
  }
  protected continuar(): void {
    this.error.set('');
    this.correoVisto.set(true);
    // Se revisa otra vez aunque el botón esté apagado: alguien pudo quitarle el disabled.
    if (this.pendiente()) return this.error.set(this.pendiente());
    const b: BorradorPersona = {
      sub: this.sub()!,
      persona: limpiarPersona(this.datos()),
      correo: this.correoLimpio(),
      correoPersonal: this.correoPersonalLimpio() || undefined,
      foto: this.foto() || undefined,
      modalidad: this.modalidad() || undefined,
      ...(this.cambiosC().length ? { cuenta: { tipo: this.tipo(), unidad: this.unidad().trim(), cargo: this.cargo().trim() } } : {}),
      ...(this.volverA() ? { volver: this.volverA() } : {}),
    };
    const id = this.borradores.guardar('persona', b);
    void this.router.navigateByUrl(this.acc.url('editar-persona', id));
  }
}

// =====================================================================
// Detalle de una identidad
// =====================================================================
@Component({
  selector: 'app-identidad-detalle',
  imports: [Encabezado, RouterLink, FormsModule, Icono, Avatar, LineaTiempo, Selector, Ayuda],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (persona(); as i) {
      <app-encabezado [titulo]="i.nombre" [sub]="(i.cargo || 'Sin cargo') + ' · ' + i.unidad">
        @if (origen(); as o) {
          <a class="btn" [routerLink]="o.url.split('?')[0]" [queryParams]="consulta(o.url)"><app-icono n="chevron-izq" [tam]="16" /> Volver a {{ o.t }}</a>
        }
        @for (a of principales(); track a.id) {
          <button type="button" [class]="a.tono === 'peligro' ? 'btn-peligro-suave' : 'btn'" (click)="ir(a.id)"><app-icono [n]="a.icono ?? 'clic'" [tam]="16" /> {{ a.etiqueta }}</button>
        }
      </app-encabezado>

      @if (i.estado === 'pendiente') {
        <p class="aviso-info mt-4"><app-icono n="info" /><span>Alta pedida por <b>{{ i.creadoPor }}</b> el {{ fh(i.creado) }}. Aún no puede ingresar.</span></p>
      }
      @if (i.bloqueada) {
        <p class="aviso-peligro mt-4"><app-icono n="candado" /><span>Bloqueada {{ i.bloqueadaEn ? rel(i.bloqueadaEn) : '' }} porque escribió mal su contraseña varias veces. La desbloquea el oficial de seguridad. Si además la olvidó, puede crear una nueva desde el ingreso, o usa Reiniciar contraseña.</span></p>
      }

      @if (guia(); as g) {
        @if (g.listo) {
          <div class="animar-aparecer mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-marca-200 bg-marca-50 p-3 text-[13px] text-marca-800">
            <span><b>Listo.</b> {{ g.texto }}</span>
            <a [routerLink]="g.url.split('?')[0]" [queryParams]="consulta(g.url)" class="btn-primario btn-sm">{{ g.boton }} <app-icono n="chevron-der" [tam]="15" /></a>
          </div>
        } @else {
          <div class="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[13px] text-amber-900">
            <b>Para {{ g.meta }}:</b>
            @if (g.pasos.length === 1) {
              {{ g.pasos[0] }}
            } @else {
              <ol class="mt-1 list-decimal space-y-0.5 pl-5">
                @for (p of g.pasos; track p) {
                  <li>{{ p }}</li>
                }
              </ol>
            }
            <span class="mt-1 block text-[12px] text-amber-800">Cuando esté resuelto, aquí te aparece el botón para volver.</span>
          </div>
        }
      }

      <!-- Sus datos: una franja que usa todo el ancho -->
      <section class="tarjeta mt-5 flex flex-col gap-4 p-4 md:flex-row md:items-center" aria-label="Datos de la cuenta">
        <div class="flex items-center gap-3 md:w-60 md:shrink-0 md:self-start">
          <app-avatar [nombre]="i.nombre" [foto]="i.foto" [tam]="56" />
          <div class="min-w-0">
            <span [class]="'i-' + tono(i)">{{ estado(i) }}</span>
            <p class="mono mt-1 truncate text-[12.5px] text-tenue">{{ i.usuario }}</p>
            @if (puedeEditar()) {
              <a [routerLink]="['/admin/identidades', ref(), 'editar']" [queryParams]="origen() ? { volver: aqui() } : null" class="enlace mt-1 inline-flex items-center gap-1 text-[12.5px]"><app-icono n="usuario" [tam]="13" /> Editar datos</a>
            }
          </div>
        </div>
        <dl class="datos-franja grid flex-1 grid-cols-2 gap-x-5 gap-y-3 sm:grid-cols-3 xl:grid-cols-5 md:border-l md:border-linea md:pl-5">
          <div><dt>Documento</dt><dd class="mono">{{ documento(i) || '—' }}</dd></div>
          <div class="col-span-2 min-w-0">
            <dt>Correos</dt>
            <dd class="space-y-0.5">
              <span class="flex min-w-0 items-baseline gap-1.5"><span class="truncate" [title]="i.correo">{{ i.correo }}</span><small class="shrink-0 text-[11.5px] font-normal text-tenue">{{ esExterno(i) ? 'principal' : 'institucional' }}</small></span>
              @if (i.correoPersonal) {
                <span class="flex min-w-0 items-baseline gap-1.5"><span class="truncate" [title]="i.correoPersonal">{{ i.correoPersonal }}</span><small class="shrink-0 text-[11.5px] font-normal text-tenue">personal</small></span>
              }
            </dd>
          </div>
          <div><dt>Celular</dt><dd class="mono">{{ celular(i.celular) || '—' }}</dd></div>
          <div><dt>Sexo y edad</dt><dd>{{ sexoEdad(i) || '—' }}</dd></div>
          <div><dt>Grado académico</dt><dd>{{ catalogos.nombre('grado', i.grado) || '—' }}</dd></div>
          <div><dt class="flex items-center gap-1">Tipo de usuario <app-ayuda titulo="Tipo de usuario" [texto]="AYUDA.tipo" /></dt><dd>{{ tipoNombre(i.tipo) }}</dd></div>
          <div><dt>Unidad</dt><dd>{{ i.unidad }}</dd></div>
          <div><dt>Modalidad de trabajo</dt><dd>{{ catalogos.nombre('modalidad', i.modalidad) || '—' }}</dd></div>
          <div><dt>Cuenta creada</dt><dd>{{ fecha(i.creado) }}<span class="block text-[12px] font-normal text-tenue">por {{ i.creadoPor }}</span></dd></div>
        </dl>
      </section>

      <div class="mt-4 grid gap-4 lg:grid-cols-3">
        <!-- Lo que puede usar -->
        <section class="tarjeta tarjeta-cuerpo flex flex-col lg:col-span-2" aria-labelledby="acc-t">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="acc-t" class="seccion-titulo flex items-center gap-1.5">Lo que puede usar <app-ayuda titulo="Acceso" [texto]="AYUDA.acceso" /></h2>
              <p class="mt-0.5 text-[12.5px] text-tenue">{{ resumenAccesos() }}</p>
            </div>
            @if (puedeDar()) {
              <a routerLink="/admin/accesos/dar" [queryParams]="conOrigen({ modo: 'una', persona: ref() })" class="btn-primario btn-sm"><app-icono n="llave" [tam]="15" /> Dar acceso</a>
            }
          </div>
          <ul class="mt-3 space-y-2">
            @for (a of asignaciones(); track a.id) {
              <li class="acceso-item">
                <span class="acceso-icono" [class.priv]="esPriv(a.perfil)"><app-icono [n]="esPriv(a.perfil) ? 'escudo' : 'apps'" [tam]="17" /></span>
                <div class="min-w-0 flex-1">
                  <b class="block truncate text-[14px] font-semibold">{{ app(a.perfil) }}</b>
                  <p class="text-[13px] text-tinta-2">Como <b class="font-medium text-tinta">{{ perfilNombre(a.perfil) }}</b> · en {{ a.ambito }}</p>
                  <p class="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11.5px]">
                    @if (a.hasta) {
                      <span [class]="venceProntoA(a.hasta) ? 'i-aviso' : 'i-neutra'"><app-icono n="calendario" [tam]="12" /> Vence el {{ fecha(a.hasta) }}</span>
                    } @else {
                      <span class="i-neutra">Sin fecha de fin</span>
                    }
                    @if (a.regla) {
                      <span class="i-marca">Le llegó por su grupo</span>
                    }
                    @if (esPriv(a.perfil)) {
                      <span class="i-peligro">Permisos altos</span>
                    }
                    <span class="text-tenue">Desde {{ fecha(a.desde) }} · lo dio {{ a.otorgadoPor }}</span>
                  </p>
                </div>
                @if (puedeAcceso()) {
                  <button type="button" class="btn-fantasma btn-sm shrink-0 self-center text-red-700" (click)="quitar(a.id)" [attr.aria-label]="'Quitar ' + perfilNombre(a.perfil)"><app-icono n="x" [tam]="14" /> Quitar</button>
                }
              </li>
            } @empty {
              <li class="flex flex-col items-center gap-2 rounded-xl border border-dashed border-linea px-4 py-7 text-center">
                <span class="inline-flex size-11 items-center justify-center rounded-2xl bg-marca-50 text-marca-700"><app-icono n="llave" [tam]="20" /></span>
                <b class="text-[14px] font-semibold">Aún no puede usar ningún aplicativo</b>
                <p class="max-w-sm text-[12.5px] text-tenue">Dale su primer acceso: el aplicativo le aparecerá la próxima vez que entre.</p>
                @if (puedeDar()) {
                  <a routerLink="/admin/accesos/dar" [queryParams]="conOrigen({ modo: 'una', persona: ref() })" class="btn-suave btn-sm mt-1"><app-icono n="llave" [tam]="15" /> Dar su primer acceso</a>
                }
              </li>
            }
          </ul>
          @if (puedeAcceso() && i.estado === 'activa' && perfilesConsola().length) {
            <details class="group mt-3 rounded-xl border border-linea">
              <summary class="flex cursor-pointer list-none items-center gap-3 px-3 py-2.5">
                <app-icono n="escudo" [tam]="16" class="shrink-0 text-tenue" />
                <span class="min-w-0 flex-1"><b class="block text-[13px] font-medium">Dar un perfil de la consola de seguridad</b><span class="block text-[12px] text-tenue">Son permisos altos: se dan uno por uno y solo desde aquí.</span></span>
                <app-icono n="chevron-abajo" [tam]="15" class="text-tenue transition-transform duration-300 group-open:rotate-180" />
              </summary>
              <form class="grid gap-2 border-t border-linea p-3 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto] sm:items-end" (ngSubmit)="darAcceso()">
                <div>
                  <label class="etiqueta requerido" for="nuevo-perfil">Perfil</label>
                  <app-selector idCampo="nuevo-perfil" placeholder="Elige el perfil" [opciones]="opcionesPerfil()" [valor]="perfilNuevo()" (valorChange)="perfilNuevo.set($event)" />
                </div>
                <div>
                  <label class="etiqueta requerido flex items-center gap-1.5" for="nuevo-ambito">Ámbito <app-ayuda titulo="Ámbito" [texto]="AYUDA.ambito" lado="izq" /></label>
                  <app-selector idCampo="nuevo-ambito" placeholder="Dónde aplica" [opciones]="opcionesAmbito()" [valor]="ambitoNuevo()" (valorChange)="ambitoNuevo.set($event)" />
                </div>
                <button type="submit" class="btn-primario shrink-0" [disabled]="!perfilNuevo() || !ambitoNuevo()">Continuar <app-icono n="chevron-der" [tam]="15" /></button>
              </form>
            </details>
          }
          @if (otrasApps().length) {
            <div class="mt-auto pt-4">
              <p class="text-[12px] font-semibold text-tinta-2">También podría usar</p>
              <div class="mt-1.5 flex flex-wrap gap-1.5">
                @for (o of otrasApps(); track o.id) {
                  <a routerLink="/admin/accesos/dar" [queryParams]="conOrigen({ modo: 'una', persona: ref(), app: o.id })" class="permiso-chip hover:border-marca-300 hover:text-marca-700"><app-icono n="mas" [tam]="13" /> {{ o.nombre }} <span class="text-tenue">· {{ o.n }} {{ o.n === 1 ? 'perfil' : 'perfiles' }}</span></a>
                }
              </div>
            </div>
          }
        </section>

        <div class="columna space-y-4">
          <!-- Cómo ingresa, en palabras simples -->
          <section class="tarjeta tarjeta-cuerpo" aria-labelledby="ing-t">
            <h2 id="ing-t" class="seccion-titulo">Cómo ingresa</h2>
            <ul class="mt-3 space-y-3 text-[13px]">
              @let c = clave();
              <li class="dato-icono" [class.alerta]="c.alerta"><app-icono n="llave" [tam]="16" /><div><b>{{ c.t }}</b><span>{{ c.d }}</span></div></li>
              <li class="dato-icono"><app-icono n="escudo" [tam]="16" /><div><b>{{ comoEntra(i) }}</b><span>{{ codigoTexto(i) }}</span></div></li>
              <li class="dato-icono"><app-icono n="reloj" [tam]="16" /><div><b>Último ingreso: {{ rel(i.ultimoIngreso) }}</b><span>Su sesión dura hasta {{ pol().sesionMin / 60 }} h y se cierra sola tras {{ pol().inactividadMin }} min sin usarla.</span></div></li>
              <li class="dato-icono" [class.alerta]="i.fallidos > 0"><app-icono n="candado" [tam]="16" /><div><b>{{ i.fallidos ? 'Escribió mal su contraseña ' + i.fallidos + (i.fallidos === 1 ? ' vez' : ' veces') : 'No ha escrito mal su contraseña' }}</b><span>Se bloquea al fallar {{ pol().intentos }} veces seguidas.</span></div></li>
            </ul>
            @if (botonesClave().length) {
              <div class="mt-4 flex flex-wrap gap-2 border-t border-linea pt-3">
                @for (a of botonesClave(); track a.id) {
                  <button type="button" class="btn btn-sm" (click)="ir(a.id)"><app-icono [n]="a.icono ?? 'llave'" [tam]="15" /> {{ a.etiqueta }}</button>
                }
              </div>
            }
          </section>

          <!-- Dónde tiene sesión abierta -->
          <section class="tarjeta tarjeta-cuerpo" aria-labelledby="ses-t">
            <div class="flex items-center justify-between gap-2"><h2 id="ses-t" class="seccion-titulo">Dónde tiene sesión abierta</h2><span class="i-neutra num">{{ sesiones().length }}</span></div>
            <ul class="mt-3 space-y-2">
              @for (s of sesiones(); track s.sid) {
                <li class="flex items-center gap-2.5 rounded-lg border border-linea px-3 py-2 text-[13px]">
                  <app-icono [n]="s.tipoDispositivo === 'escritorio' ? 'monitor' : 'movil'" [tam]="16" class="text-tenue" />
                  <span class="min-w-0 flex-1"><b class="block truncate font-medium">{{ s.dispositivo }}</b><span class="text-[12px] text-tenue">Entró {{ rel(s.inicio) }}</span></span>
                  @if (puede('sesiones')) {
                    <button type="button" class="btn-fantasma btn-sm" (click)="anular(s.sid)" [attr.aria-label]="'Cerrar la sesión en ' + s.dispositivo" title="Cerrar esta sesión"><app-icono n="x" [tam]="15" /></button>
                  }
                </li>
              } @empty {
                <li class="rounded-lg bg-slate-50 px-3 py-3 text-[13px] text-tenue">No está conectado en ningún equipo.</li>
              }
            </ul>
            @if (puedeCerrarTodas() && sesiones().length) {
              <button type="button" class="btn btn-sm mt-3 w-full" (click)="ir('cerrar-sesiones')"><app-icono n="salir" [tam]="15" /> Cerrar {{ sesiones().length === 1 ? 'su sesión' : 'todas sus sesiones' }}</button>
            }
          </section>
        </div>

        <!-- Lo último que pasó -->
        <section class="tarjeta tarjeta-cuerpo lg:col-span-2" aria-labelledby="his-t">
          <h2 id="his-t" class="seccion-titulo">Lo último que pasó con su cuenta</h2>
          <p class="mb-4 text-[12.5px] text-tenue">Ingresos, cambios y accesos, del más reciente al más antiguo.</p>
          <app-linea-tiempo [eventos]="eventos()" [max]="4" />
        </section>

        <div class="columna space-y-4">
          @if (puedeDelegar()) {
            <section class="tarjeta tarjeta-cuerpo" aria-labelledby="del-t">
              <h2 id="del-t" class="seccion-titulo flex items-center gap-1.5">Responsable de accesos de la unidad <app-ayuda titulo="Responsable de accesos" [texto]="AYUDA.organizador" lado="izq" /></h2>
              @if (delegacion(); as d) {
                <p class="mt-2 text-[13.5px]">Administra <b>{{ d.unidad }}</b> hasta el {{ fecha(d.hasta) }}.</p>
                <div class="mt-2 flex flex-wrap gap-1.5">
                  @for (p of permisosDe(d.permisos); track p) {
                    <span class="i-marca">{{ p }}</span>
                  }
                </div>
                <p class="mt-2 text-[12.5px] text-tenue">Tipos: {{ tiposDe(d.tipos) }} · Aplicativos: {{ appsDe(d.apps, d.perfiles) }}</p>
                <div class="mt-3 flex gap-2">
                  <a [routerLink]="['/admin/identidades', ref(), 'delegar']" [queryParams]="conOrigen()" class="btn btn-sm">Cambiar</a>
                  <button type="button" class="btn-peligro-suave btn-sm" (click)="revocar(d.id)">Revocar</button>
                </div>
              } @else {
                <p class="mt-1 text-[12.5px] text-tenue">Puede administrar a la gente de su unidad, con los límites que tú pongas.</p>
                <a [routerLink]="['/admin/identidades', ref(), 'delegar']" [queryParams]="conOrigen()" class="btn-suave btn-sm mt-3"><app-icono n="usuario-mas" [tam]="15" /> Nombrarlo responsable de accesos</a>
              }
            </section>
          }
          <!-- Su actividad, para aprovechar el espacio con algo útil -->
          <section class="tarjeta tarjeta-cuerpo flex flex-col" aria-labelledby="act-t">
            <h2 id="act-t" class="seccion-titulo">Su actividad</h2>
            <p class="text-[12.5px] text-tenue">Últimos 30 días</p>
            <div class="mt-3 grid grid-cols-2 gap-2">
              @for (c of actividad(); track c.t) {
                <div class="rounded-xl p-3" [class]="c.alerta ? 'bg-amber-50' : 'bg-slate-50'">
                  <p class="num text-[22px] leading-none font-semibold" [class.text-amber-800]="c.alerta">{{ c.n }}</p>
                  <p class="mt-1 text-[12px] leading-snug text-tinta-2">{{ c.t }}</p>
                </div>
              }
            </div>
            @if (puede('bitacora')) {
              <a routerLink="/admin/bitacora" class="enlace mt-auto inline-flex items-center gap-1 pt-3 text-[12.5px]">Ver todo en la bitácora <app-icono n="chevron-der" [tam]="13" /></a>
            }
          </section>
        </div>
      </div>
    }
  `,
})
export class IdentidadDetalle implements OnInit {
  private readonly idp = inject(Idp);
  private readonly seg = inject(SegApi);
  protected readonly vig = inject(Vigilante);
  private readonly acc = inject(Acciones);
  private readonly refs = inject(Refs);
  private readonly borradores = inject(Borradores);
  private readonly bitacora = inject(Bitacora);
  private readonly reloj = inject(Reloj);
  private readonly router = inject(Router);
  private readonly ui = inject(Interfaz);
  readonly ref = input.required<string>();
  private readonly origenes = inject(Origenes);
  /** Si llegó desde otro módulo (un aplicativo, Sesiones, Accesos…): muestra el camino real y el botón para volver ahí. */
  readonly origenQ = input<string | undefined>(undefined, { alias: 'origen' });
  /** Enlaces antiguos desde un aplicativo (?app=…). */
  readonly appOrigen = input<string | undefined>(undefined, { alias: 'app' });
  protected readonly origen = computed(() => this.origenes.de(this.origenQ() ?? (this.appOrigen() ? `/admin/aplicativos/${this.appOrigen()}?pestana=personas` : null)));
  protected readonly AYUDA = AYUDA;
  protected readonly perfilNuevo = signal('');
  protected readonly ambitoNuevo = signal('');
  private readonly sub = signal<string | null>(null);

  protected readonly persona = computed(() => (this.sub() ? this.idp.identidad(this.sub()!) : undefined));
  private readonly actor = computed(() => this.idp.personaActual()?.sub ?? '');
  protected readonly pol = computed(() => this.idp.politica(this.persona()!.tipo));
  protected readonly sesiones = computed(() => this.idp.sesionesDe(this.sub() ?? '').filter((s) => s.estado === 'activa'));
  protected readonly asignaciones = computed(() => this.seg.asignacionesDe(this.sub() ?? ''));
  protected readonly delegacion = computed(() => this.seg.delegacionDe(this.sub() ?? ''));
  protected readonly eventos = computed(() => this.bitacora.deSujeto(this.sub() ?? ''));
  protected readonly principales = computed(() => {
    const i = this.persona();
    return i ? accionesDe(i, (p, x) => this.seg.puede(this.actor(), p, x)).filter((a) => !['ver', 'dar', 'cerrar-sesiones', 'editar', ...ACCIONES_CLAVE].includes(a.id)).slice(0, 3) : [];
  });
  protected readonly catalogos = inject(Catalogos);
  protected readonly puedeEditar = computed(() => !!this.persona() && this.persona()!.estado !== 'baja' && this.seg.puede(this.actor(), 'identidades.editar', this.persona()!));
  /** En qué está su contraseña, en palabras simples. */
  protected readonly clave = computed(() => {
    const i = this.persona()!;
    const c = this.idp.estadoClave(i);
    const fh = (t?: number) => (t ? fechaHora(t) : '');
    switch (c.tipo) {
      case 'red':
        return { t: 'Usa su contraseña de red', d: 'La gestiona la mesa de ayuda de la UTI. El SGI-PAE no la guarda ni la puede cambiar.', alerta: false };
      case 'temporal':
        return { t: 'Tiene su contraseña temporal', d: `Es su número de documento y debe cambiarla al ingresar. Vence el ${fh(c.vence)}.`, alerta: false };
      case 'temporal_vencida':
        return { t: 'Su contraseña temporal venció', d: 'No ingresó a tiempo. Renuévala para que pueda entrar.', alerta: true };
      case 'pendiente':
        return c.origen === 'activar' ? { t: 'Aún no activa su cuenta', d: `Le llegó un enlace para crear su contraseña. Vence el ${fh(c.vence)}.`, alerta: false } : { t: 'Falta que cree su contraseña nueva', d: `Se reinició. Su enlace vence el ${fh(c.vence)}.`, alerta: false };
      case 'vencida':
        return c.origen === 'activar' ? { t: 'No activó su cuenta a tiempo', d: 'El enlace venció. Reenvíalo para que pueda crear su contraseña.', alerta: true } : { t: 'Venció el enlace de su contraseña nueva', d: 'Reinicia la contraseña para enviarle otro.', alerta: true };
      default:
        return { t: `Creó su contraseña ${this.rel(c.cambiada)}`, d: 'Solo esa persona la sabe. Si la olvida, la recupera sola con ¿Olvidaste tu contraseña? en el ingreso.', alerta: false };
    }
  });
  protected readonly botonesClave = computed<ItemMenu[]>(() => {
    const i = this.persona();
    if (!i || !this.seg.puede(this.actor(), 'identidades.clave', i)) return [];
    const l: ItemMenu[] = [];
    const a = accionClave(i, this.idp.estadoClave(i));
    if (a) l.push(a);
    if (i.totp && i.estado === 'activa') l.push({ id: 'reiniciar-factor', etiqueta: 'Reiniciar doble factor', icono: 'movil' });
    return l;
  });
  protected documento(i: Identidad): string {
    return documentoTexto(i);
  }
  protected celular(c?: string): string {
    return celularTexto(c);
  }
  protected sexoEdad(i: Identidad): string {
    const e = edad(i.nacimiento, this.reloj.ahora());
    return [textoSexo(i.sexo), e !== null ? `${e} años` : ''].filter(Boolean).join(' · ');
  }
  /** Cerrar sus sesiones va en la tarjeta de sesiones, junto a lo que cierra. */
  protected readonly puedeCerrarTodas = computed(() => {
    const i = this.persona();
    return !!i && accionesDe(i, (p, x) => this.seg.puede(this.actor(), p, x)).some((a) => a.id === 'cerrar-sesiones');
  });
  protected readonly puedeDar = computed(() => this.puedeAcceso() && !['baja', 'pendiente'].includes(this.persona()?.estado ?? ''));
  protected readonly resumenAccesos = computed(() => {
    const l = this.asignaciones();
    if (!l.length) return 'Todavía nada.';
    const apps = new Set(l.map((a) => this.seg.perfil(a.perfil)?.app)).size;
    const pronto = l.filter((a) => a.hasta && this.venceProntoA(a.hasta)).length;
    return `${l.length} ${l.length === 1 ? 'acceso' : 'accesos'} en ${apps} ${apps === 1 ? 'aplicativo' : 'aplicativos'}${pronto ? ` · ${pronto} ${pronto === 1 ? 'vence' : 'vencen'} pronto` : ''}.`;
  });
  /** Cuántas cosas pasaron en los últimos 30 días, en palabras simples. */
  protected readonly actividad = computed(() => {
    const desde = this.reloj.ahora() - 30 * DIA;
    const ev = this.eventos().filter((e) => e.t >= desde);
    const n = (...t: string[]) => ev.filter((e) => t.includes(e.tipo)).length;
    const fallidos = n('intento_fallido', 'bloqueo');
    return [
      { t: 'veces que entró', n: n('ingreso') },
      { t: 'aplicativos que abrió', n: n('acceso_aplicativo') },
      { t: fallidos === 1 ? 'contraseña mal escrita' : 'contraseñas mal escritas', n: fallidos, alerta: fallidos > 0 },
      { t: 'cambios en sus accesos', n: n('acceso_perfil', 'cambio_perfil', 'regla_acceso', 'revision_accesos') },
    ];
  });
  protected readonly puedeAcceso = computed(() => !!this.persona() && this.seg.puede(this.actor(), 'accesos.asignar', this.persona()!));
  protected readonly puedeDelegar = computed(() => {
    const i = this.persona();
    return !!i && i.tipo === 'personal_pae' && i.estado === 'activa' && this.seg.puede(this.actor(), 'delegaciones', i) && !this.seg.esPrivilegiada(i.sub);
  });
  /** Aplicativos que podría usar y aún no tiene: un clic lleva a Dar acceso con todo elegido. */
  protected readonly otrasApps = computed(() => {
    const i = this.persona();
    if (!i || !this.puedeDar()) return [];
    const c = this.vig.contexto();
    const tiene = new Set(this.asignaciones().map((a) => this.seg.perfil(a.perfil)?.app));
    const dables = this.seg.catalogo().filter((p) => !p.privilegiado && p.app !== 'consola' && p.tipos.includes(i.tipo) && (c.rol !== 'organizador' || this.seg.delegable(c.delegacion, p.id)));
    return [...new Set(dables.map((p) => p.app))]
      .filter((a) => !tiene.has(a) && this.idp.cliente(a)?.estado === 'activo')
      .map((a) => ({ id: a, nombre: this.appNombre(a), n: dables.filter((p) => p.app === a).length }));
  });
  /** Solo los perfiles de permisos altos se dan aquí; los demás, en Dar acceso. */
  protected readonly perfilesConsola = computed(() => this.perfilesDisponibles().filter((p) => p.privilegiado || p.app === 'consola'));
  protected readonly opcionesPerfil = computed<OpcionSelector[]>(() => this.perfilesConsola().map((p) => ({ valor: p.id, etiqueta: p.nombre, detalle: p.descripcion, grupo: this.appNombre(p.app) })));
  protected readonly opcionesAmbito = computed(() => opcionesDe(this.seg.ambitos()));
  protected readonly perfilesDisponibles = computed(() => {
    const i = this.persona();
    if (!i) return [];
    const c = this.vig.contexto();
    const ya = new Set(this.asignaciones().map((a) => a.perfil));
    return this.seg.catalogo().filter((p) => p.tipos.includes(i.tipo) && !this.seg.deBaja(p.app) && !ya.has(p.id) && (c.rol === 'organizador' ? this.seg.delegable(c.delegacion, p.id) : !p.privilegiado || c.rol === 'oficial'));
  });

  ngOnInit(): void {
    const sub = this.refs.resolver('identidad', this.ref());
    const i = sub ? this.idp.identidad(sub) : undefined;
    if (!i) return this.refs.rechazar(this.ref(), this.vig.actor());
    if (!this.seg.puede(this.actor(), 'identidades.ver', i) || !this.seg.visiblesPara(this.actor()).some((x) => x.sub === sub)) {
      this.seg.denegar(this.vig.actor()!, 'ver un usuario fuera de su alcance', i);
      void this.router.navigate(['/acceso-denegado'], { queryParams: { motivo: 'permiso' } });
      return;
    }
    this.sub.set(sub);
    this.ambitoNuevo.set(ambitoDe(i.unidad));
    const o = this.origen();
    this.ui.fijar(i.nombre, o ? [MIGA_ADMIN, ...o.migas, { t: i.nombre }] : [MIGA_ADMIN, MIGA_ID, { t: i.nombre }]);
  }

  /**
   * Si se llegó aquí desde un selector para resolver lo que bloquea a esta persona (la pantalla de origen la lleva
   * elegida), qué falta hacer o, si ya está resuelto, el botón para volver.
   */
  protected readonly guia = computed(() => {
    const o = this.origen();
    const p = this.persona();
    if (!o || !p) return null;
    const q = this.consulta(o.url) ?? {};
    if (!Object.values(q).includes(this.ref())) return null;
    const ruta = o.url.split('?')[0];
    const resp = ruta === '/admin/organizadores';
    const suplente = ruta === '/admin/accesos/reemplazos' && q['suplente'] === this.ref();
    const titular = ruta === '/admin/accesos/reemplazos' && !suplente;
    if (!resp && !suplente && !titular) return null;
    const meta = resp ? 'nombrarla responsable de accesos' : suplente ? 'que haga el reemplazo' : 'que preste sus accesos en un reemplazo';
    const puede = (x: Permiso) => this.seg.puede(this.actor(), x, p);
    const pasos: string[] = [];
    if (p.estado === 'suspendida') pasos.push(puede('identidades.reactivar') ? 'Toca Reactivar, arriba a la derecha.' : 'Pídele al oficial de seguridad que reactive su cuenta.');
    if (p.estado === 'pendiente') pasos.push(puede('identidades.aprobar') ? 'Toca Aprobar alta, arriba a la derecha.' : 'Pídele a un administrador de accesos que apruebe su alta.');
    if (resp) {
      const altos = [...new Set(this.asignaciones().map((a) => this.seg.perfil(a.perfil)).filter((x) => x?.privilegiado).map((x) => x!.nombre))];
      if (altos.length) pasos.push(this.puedeAcceso() ? `Toca Quitar en ${altos.length > 1 ? 'los perfiles' : 'el perfil'} ${altos.join(' y ')}, marcados con Permisos altos.` : `Pídele al oficial de seguridad que le quite ${altos.join(' y ')}.`);
      const d = this.delegacion();
      if (d && d.unidad !== p.unidad) pasos.push(`Toca Revocar en el recuadro Responsable de accesos de la unidad: hoy lo es de ${d.unidad}.`);
    }
    if (pasos.length) return { listo: false, meta, pasos, url: o.url, texto: '', boton: '' };
    if (resp && (this.seg.motivoNoOrganizador(p.sub, p.unidad) || this.delegacion())) return null;
    if (titular && !this.seg.prestables(p.sub).length) return null;
    const texto = resp ? `Ya puedes nombrarla responsable de accesos de ${p.unidad}.` : 'Su cuenta ya está activa: vuelve y queda elegida en el reemplazo.';
    return { listo: true, meta, pasos, url: o.url, texto, boton: resp ? 'Volver y nombrarla' : 'Volver al reemplazo' };
  });

  /** Esta misma ficha, con su origen: las pantallas que se abren desde aquí vuelven a ella. */
  protected aqui(): string {
    return this.origenes.aqui();
  }
  protected consulta(url: string): Record<string, string> | null {
    const q = url.split('?')[1];
    return q ? Object.fromEntries(new URLSearchParams(q)) : null;
  }
  /** Para Dar acceso y Responsable de accesos: si vino de otro módulo, al terminar vuelve a esta ficha con su botón Volver. */
  protected conOrigen(q: Record<string, string> = {}): Record<string, string> {
    return this.origen() ? { ...q, origen: this.aqui() } : q;
  }
  private conVolver(url: string): string {
    return this.origen() ? this.origenes.conVolver(url) : url;
  }

  protected puede(p: Permiso): boolean {
    return this.seg.puede(this.actor(), p);
  }
  protected estado(i: Identidad): string {
    return estadoTexto(i);
  }
  protected tono(i: Identidad): string {
    return estadoTono(i);
  }
  protected esExterno(i: Identidad): boolean {
    return !!TIPOS_USUARIO.find((t) => t.id === i.tipo)?.externo;
  }
  protected tipoNombre(t: TipoUsuarioId): string {
    return nombreTipo(t);
  }
  protected fecha(t: number): string {
    return fecha(t);
  }
  protected fh(t: number): string {
    return fechaHora(t);
  }
  protected rel(t?: number): string {
    return hace(t, this.reloj.ahoraSig());
  }
  protected amr(s: Sesion): string {
    return describirAmr(s.amr);
  }
  protected perfilNombre(id: string): string {
    return this.seg.perfil(id)?.nombre ?? id;
  }
  protected esPriv(perfil: string): boolean {
    const p = this.seg.perfil(perfil);
    return !!p && (p.privilegiado || p.app === 'consola');
  }
  protected venceProntoA(t: number): boolean {
    return t - this.reloj.ahora() < 15 * DIA;
  }
  protected comoEntra(i: Identidad): string {
    return i.factor === 'app' ? 'Con contraseña y el código de su app' : i.factor === 'correo' ? 'Con contraseña y un código por correo' : 'Solo con contraseña';
  }
  protected codigoTexto(i: Identidad): string {
    if (i.exigeAutenticador) return 'Debe usar la app del celular porque tiene permisos altos.';
    if (!i.factor && this.pol().dobleFactor === 'obligatorio') return 'Aún no configura su código: se lo pedirá al entrar.';
    return this.pol().dobleFactor === 'obligatorio' ? 'El código es obligatorio para su tipo de usuario.' : 'El código es opcional para su tipo de usuario.';
  }
  protected appNombre(app: string): string {
    return app === 'consola' ? 'Consola del SSO' : (this.idp.cliente(app)?.nombre ?? app);
  }
  protected app(perfil: string): string {
    return this.appNombre(this.seg.perfil(perfil)?.app ?? '');
  }
  protected permisosDe(p: PermisosDelegados): string[] {
    return (Object.keys(p) as (keyof PermisosDelegados)[]).filter((k) => p[k]).map((k) => NOMBRE_PERMISO_DELEGADO[k]);
  }
  protected tiposDe(t: TipoUsuarioId[]): string {
    return t.map(nombreTipo).join(', ');
  }
  protected appsDe(a: string[], perfiles: string[] = []): string {
    return a.map((x) => `${this.appNombre(x)} (${this.perfilesTexto(x, perfiles)})`).join(', ') || 'ninguno';
  }
  private perfilesTexto(app: string, perfiles: string[]): string {
    const l = perfiles.map((id) => this.seg.perfil(id)).filter((p) => p?.app === app).map((p) => p!.nombre);
    return l.length ? l.join(', ') : 'todos sus perfiles';
  }
  protected ir(accion: string): void {
    void this.router.navigateByUrl(this.conVolver(this.acc.url(accion, this.sub()!)));
  }
  protected anular(sid: string): void {
    void this.router.navigateByUrl(this.conVolver(this.acc.url('anular-sesion', sid)));
  }
  protected quitar(asignacionId: string): void {
    void this.router.navigateByUrl(this.conVolver(this.acc.url('quitar-acceso', asignacionId)));
  }
  protected revocar(delegacionId: string): void {
    void this.router.navigateByUrl(this.conVolver(this.acc.url('revocar-delegacion', delegacionId)));
  }
  protected darAcceso(): void {
    const i = this.persona()!;
    if (!this.perfilNuevo()) return;
    const b: BorradorAcceso = { sub: i.sub, perfil: this.perfilNuevo(), ambito: this.ambitoNuevo() || ambitoDe(i.unidad) };
    void this.router.navigateByUrl(this.conVolver(this.acc.url('dar-acceso', this.borradores.guardar('acceso', b))));
  }
}

// =====================================================================
// Nombrar responsable de accesos (administración delegada)
// =====================================================================
@Component({
  selector: 'app-delegar',
  imports: [Encabezado, FormsModule, RouterLink, Icono, Avatar, CampoFecha],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (persona(); as i) {
      <app-encabezado [titulo]="'Responsable de accesos: ' + i.nombre" />
      <p class="mt-1 max-w-3xl text-[13.5px] text-tinta-2">Le das permiso para registrar a sus compañeros y darles accesos, sin esperar a tecnología. Tú decides hasta dónde llega.</p>
      <div class="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
      <form class="tarjeta tarjeta-cuerpo space-y-6" (ngSubmit)="continuar()">
        <div class="flex items-center gap-3 rounded-xl bg-marca-50/60 p-3">
          <app-avatar [nombre]="i.nombre" [foto]="i.foto" [tam]="40" />
          <div class="min-w-0"><b class="block truncate">{{ i.nombre }}</b><small class="block truncate text-tinta-2">@if (i.cargo) { {{ i.cargo }} · }{{ i.unidad }}</small></div>
        </div>
        @if (bloqueo(); as m) {
          <p class="aviso-peligro"><app-icono n="alerta" />{{ m }}</p>
        }
        <div>
          <span class="etiqueta"><span class="paso-num">1</span>¿De qué unidad se encarga?</span>
          <p class="flex min-h-10 items-center gap-2 rounded-lg bg-slate-50 px-3 text-[13.5px] font-medium"><app-icono n="edificio" [tam]="15" class="shrink-0 text-marca-700" />{{ b.unidad }}</p>
          @if (antes()) {
            <p class="mt-1 text-[12px] text-amber-800">Antes se encargaba de {{ antes() }}. Como ahora trabaja en {{ b.unidad }}, pasará a encargarse de esta.</p>
          } @else {
            <p class="mt-1 text-[12px] text-tenue">La unidad donde trabaja. Solo verá y atenderá a la gente de ahí.</p>
          }
        </div>
        <fieldset>
          <legend class="etiqueta requerido"><span class="paso-num">2</span>¿Qué podrá hacer?</legend>
          <div class="grid gap-2 sm:grid-cols-2">
            @for (k of PERMISOS; track k) {
              <label class="flex items-center gap-2.5 rounded-lg border p-2.5 text-[13.5px] transition-colors" [class]="b.permisos[k] ? 'border-marca-300 bg-marca-50/50' : 'border-linea'"><input type="checkbox" class="size-4 accent-marca-600" [name]="k" [(ngModel)]="b.permisos[k]" />{{ NOMBRES[k] }}</label>
            }
          </div>
        </fieldset>
        <fieldset>
          <legend class="etiqueta requerido"><span class="paso-num">3</span>¿A quiénes de {{ b.unidad }}?</legend>
          <div class="flex flex-wrap gap-2">
            @for (t of TIPOS; track t.id) {
              <label class="flex items-center gap-2 rounded-lg border px-3 py-2 text-[13.5px] transition-colors" [class]="b.tipos.includes(t.id) ? 'border-marca-300 bg-marca-50/50' : 'border-linea'"><input type="checkbox" class="size-4 accent-marca-600" [checked]="b.tipos.includes(t.id)" (change)="alternarTipo(t.id)" />{{ t.nombre }}</label>
            }
          </div>
        </fieldset>
        @if (b.permisos.asignarAccesos) {
          <fieldset class="animar-aparecer">
            <legend class="etiqueta requerido"><span class="paso-num">4</span>¿Qué accesos podrá dar?</legend>
            <p class="-mt-0.5 mb-2 text-[12.5px] text-tenue">Marca los sistemas. En cada uno, deja Todos o elige solo algunos perfiles.</p>
            <ul class="divide-y divide-linea overflow-hidden rounded-lg border border-linea">
              @for (c of clientes(); track c.clientId) {
                @let marcado = b.apps.includes(c.clientId);
                @let elegidos = elegidosDe(c.clientId);
                <li class="grid gap-2 p-3 transition-colors md:grid-cols-[220px_minmax(0,1fr)] md:items-start" [class.bg-marca-50/40]="marcado">
                  <label class="flex items-center gap-2.5 text-[13.5px] font-medium md:pt-1"><input type="checkbox" class="size-4 accent-marca-600" [checked]="marcado" (change)="alternarApp(c.clientId)" />{{ c.nombre }}</label>
                  @if (marcado) {
                    <div>
                      <div class="flex flex-wrap gap-1.5">
                        <button type="button" class="permiso-chip" [class.activo]="!elegidos.length" [attr.aria-pressed]="!elegidos.length" (click)="todosDe(c.clientId)">Todos</button>
                        @for (p of perfilesDe(c.clientId); track p.id) {
                          <button type="button" class="permiso-chip" [class.activo]="elegidos.includes(p.id)" [attr.aria-pressed]="elegidos.includes(p.id)" (click)="alternarPerfil(p.id)">{{ p.nombre }}</button>
                        }
                      </div>
                      <p class="mt-1.5 text-[12px] text-tenue">{{ elegidos.length ? 'Solo podrá dar ' + elegidos.length + ' de ' + perfilesDe(c.clientId).length + ' perfiles.' : 'Podrá dar los ' + perfilesDe(c.clientId).length + ' perfiles de este sistema.' }}</p>
                    </div>
                  } @else {
                    <p class="text-[12.5px] text-tenue md:pt-1">No podrá dar accesos a este sistema.</p>
                  }
                </li>
              }
            </ul>
            <p class="mt-2 flex gap-1.5 text-[12.5px] text-tinta-2"><app-icono n="candado" [tam]="14" class="mt-0.5 shrink-0 text-tenue" />Nunca podrá dar perfiles de seguridad ({{ privilegiados() }}). Esos solo los da el oficial de seguridad, uno por uno.</p>
          </fieldset>
        }
        <div>
          <span class="etiqueta requerido"><span class="paso-num">{{ b.permisos.asignarAccesos ? 5 : 4 }}</span>¿Hasta cuándo?</span>
          <div class="flex flex-wrap items-center gap-2">
            @for (m of PLAZOS; track m.meses) {
              <button type="button" class="chip-filtro" [class.chip-sel]="plazoSel() === m.meses" (click)="elegirPlazo(m.meses)">{{ m.t }}</button>
            }
            <app-fecha class="w-full sm:w-44" idCampo="hasta" etiqueta="Fecha de fin" placeholder="u otra fecha" [min]="manana" [(valor)]="hasta" [invalido]="!hasta()" />
          </div>
          <p class="mt-1 text-[12px] text-tenue">Ese día deja de ser responsable solo. Puedes renovarlo antes.</p>
        </div>
        @if (error()) {
          <p class="aviso-peligro"><app-icono n="alerta" />{{ error() }}</p>
        }
        <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <a [routerLink]="(origen()?.url ?? '/admin/identidades/' + ref()).split('?')[0]" [queryParams]="consulta(origen()?.url)" class="btn">Cancelar</a>
          <button type="submit" class="btn-primario" [disabled]="!!bloqueo()">Revisar y confirmar</button>
        </div>
      </form>

      <aside class="tarjeta tarjeta-cuerpo" aria-label="Así quedará el responsable de accesos">
<div class="space-y-4 xl:sticky xl:top-20">
        <p class="ey">Así quedará</p>
        <div class="flex items-center gap-3">
          <span class="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-marca-50 text-marca-700"><app-icono n="edificio" [tam]="20" /></span>
          <div class="min-w-0 leading-tight"><b class="block truncate">Responsable de accesos de {{ b.unidad || '…' }}</b><small class="block text-tenue">Hasta el {{ hastaTexto() }}</small></div>
        </div>
        <div>
          <p class="text-[12px] font-semibold text-tinta-2">Podrá</p>
          <ul class="mt-1.5 space-y-1 text-[13px]">
            @for (k of PERMISOS; track k) {
              <li class="flex items-center gap-2" [class.text-tenue]="!b.permisos[k]"><app-icono [n]="b.permisos[k] ? 'check' : 'x'" [tam]="15" [class]="b.permisos[k] ? 'text-emerald-600' : 'text-slate-400'" /><span [class.line-through]="!b.permisos[k]">{{ NOMBRES[k] }}</span></li>
            }
          </ul>
        </div>
        <div>
          <p class="text-[12px] font-semibold text-tinta-2">A quiénes</p>
          <p class="mt-1 text-[13px]">{{ b.tipos.length ? tiposTexto() : 'Ningún tipo elegido' }} de {{ b.unidad || '…' }}</p>
        </div>
        @if (b.permisos.asignarAccesos) {
        <div>
          <p class="text-[12px] font-semibold text-tinta-2">Accesos que podrá dar <span class="font-normal text-tenue">(siempre con ámbito {{ b.unidad || '…' }})</span></p>
          <ul class="mt-1.5 space-y-1.5 text-[13px]">
            @for (a of b.apps; track a) {
              <li class="rounded-lg bg-slate-50 px-2.5 py-1.5"><b class="block text-[12.5px]">{{ appNombre(a) }}</b><span class="text-tinta-2">{{ elegidosTexto(a) }}</span></li>
            } @empty {
              <li class="text-tenue">Ninguno</li>
            }
          </ul>
        </div>
        }
        <div class="rounded-lg border border-amber-200 bg-amber-50 p-3 text-[12.5px] text-amber-900">
          <p class="font-semibold">Nunca podrá</p>
          <ul class="mt-1 list-disc space-y-0.5 pl-4">
            <li>Dar perfiles de seguridad, como super administrador.</li>
            <li>Atender a gente de otras unidades ni darse accesos a sí mismo.</li>
            <li>Nombrar a otros responsables, cambiar políticas, desbloquear ni reactivar cuentas.</li>
          </ul>
          <p class="mt-1.5">Las cuentas que registre quedan por aprobar.</p>
        </div>
      </div>
</aside>
      </div>
    }
  `,
})
export class Delegar implements OnInit {
  private readonly idp = inject(Idp);
  private readonly seg = inject(SegApi);
  private readonly vig = inject(Vigilante);
  private readonly acc = inject(Acciones);
  private readonly refs = inject(Refs);
  private readonly borradores = inject(Borradores);
  private readonly reloj = inject(Reloj);
  private readonly router = inject(Router);
  private readonly ui = inject(Interfaz);
  readonly ref = input.required<string>();
  private readonly origenes = inject(Origenes);
  /** Si se abrió desde Responsables de accesos u otra pantalla: Cancelar y Confirmar vuelven ahí. */
  readonly origenQ = input<string | undefined>(undefined, { alias: 'origen' });
  protected readonly origen = computed(() => this.origenes.de(this.origenQ()));
  protected consulta(url?: string): Record<string, string> | null {
    const q = url?.split('?')[1];
    return q ? Object.fromEntries(new URLSearchParams(q)) : null;
  }
  /** Unidad que administraba antes, si ya no es donde trabaja. */
  protected readonly antes = signal('');
  protected readonly TIPOS = TIPOS_USUARIO;
  protected readonly NOMBRES = NOMBRE_PERMISO_DELEGADO;
  protected readonly PERMISOS = Object.keys(NOMBRE_PERMISO_DELEGADO) as (keyof PermisosDelegados)[];
  protected readonly clientes = computed(() => this.idp.clientes().filter((c) => c.estado === 'activo'));
  protected readonly error = signal('');
  private readonly sub = signal<string | null>(null);
  protected readonly persona = computed(() => (this.sub() ? this.idp.identidad(this.sub()!) : undefined));
  /** Si la persona no puede ser responsable de accesos de su unidad, el motivo (y el botón queda apagado). */
  protected readonly bloqueo = computed(() => {
    const i = this.persona();
    return i ? this.seg.motivoNoOrganizador(i.sub, i.unidad) : null;
  });
  protected b: BorradorDelegacion = { sub: '', unidad: '', tipos: ['personal_pae'], permisos: { crear: true, suspender: true, baja: false, cerrarSesiones: true, asignarAccesos: true }, apps: ['sgi-web'], hasta: 0 };
  protected readonly hasta = signal('');
  protected readonly manana = isoLocal(this.reloj.ahora() + DIA);
  protected readonly PLAZOS = [
    { meses: 3, t: '3 meses' },
    { meses: 6, t: '6 meses' },
    { meses: 12, t: '1 año' },
  ];
  /** Los perfiles de seguridad que nunca se delegan, por su nombre. */
  protected readonly privilegiados = computed(() =>
    this.seg
      .catalogo()
      .filter((p) => p.privilegiado)
      .map((p) => p.nombre)
      .join(', '),
  );
  protected plazoSel(): number | null {
    return this.PLAZOS.find((m) => this.hasta() === isoLocal(this.finEnMeses(m.meses)))?.meses ?? null;
  }
  private finEnMeses(meses: number): number {
    const d = new Date(this.reloj.ahora());
    d.setMonth(d.getMonth() + meses);
    return d.getTime();
  }
  protected elegirPlazo(meses: number): void {
    this.hasta.set(isoLocal(this.finEnMeses(meses)));
  }

  ngOnInit(): void {
    const sub = this.refs.resolver('identidad', this.ref());
    const i = sub ? this.idp.identidad(sub) : undefined;
    if (!i) return this.refs.rechazar(this.ref(), this.vig.actor());
    if (!this.seg.puede(this.idp.personaActual()!.sub, 'delegaciones', i)) {
      this.seg.denegar(this.vig.actor()!, 'nombrar responsable de accesos', i);
      void this.router.navigate(['/acceso-denegado'], { queryParams: { motivo: 'permiso' } });
      return;
    }
    this.sub.set(sub);
    const d = this.seg.delegacionDe(sub!);
    // Solo puede organizar la unidad donde trabaja: así no hay responsables de accesos de una unidad ajena.
    this.b = d ? { sub: sub!, unidad: i.unidad, tipos: [...d.tipos], permisos: { ...d.permisos }, apps: [...d.apps], perfiles: [...(d.perfiles ?? [])], hasta: d.hasta } : { ...this.b, sub: sub!, unidad: i.unidad, hasta: this.finEnMeses(6) };
    if (d && d.unidad !== i.unidad) this.antes.set(d.unidad);
    this.hasta.set(isoLocal(this.b.hasta));
    const o = this.origen();
    this.ui.fijar('Nombrar responsable de accesos', o ? [MIGA_ADMIN, ...o.migas, { t: i.nombre }] : [MIGA_ADMIN, MIGA_ID, { t: i.nombre, url: `/admin/identidades/${this.ref()}` }, { t: 'Responsable de accesos' }]);
  }
  protected alternarTipo(t: TipoUsuarioId): void {
    this.b.tipos = this.b.tipos.includes(t) ? this.b.tipos.filter((x) => x !== t) : [...this.b.tipos, t];
  }
  protected alternarApp(a: string): void {
    this.b.apps = this.b.apps.includes(a) ? this.b.apps.filter((x) => x !== a) : [...this.b.apps, a];
    if (!this.b.apps.includes(a)) this.todosDe(a);
  }
  protected perfilesDe(app: string) {
    return this.seg.catalogo().filter((p) => p.app === app && !p.privilegiado);
  }
  protected appNombre(app: string): string {
    return this.idp.cliente(app)?.nombre ?? app;
  }
  protected elegidosTexto(app: string): string {
    const l = this.elegidosDe(app).map((id) => this.seg.perfil(id)?.nombre ?? id);
    return l.length ? l.join(', ') : `Todos (${this.perfilesDe(app).map((p) => p.nombre).join(', ')})`;
  }
  protected tiposTexto(): string {
    return this.b.tipos.map((t) => nombreTipo(t)).join(', ');
  }
  protected hastaTexto(): string {
    const t = new Date(`${this.hasta()}T23:59:00`).getTime();
    return t ? fecha(t) : '…';
  }
  protected elegidosDe(app: string): string[] {
    return (this.b.perfiles ?? []).filter((id) => this.seg.perfil(id)?.app === app);
  }
  protected todosDe(app: string): void {
    this.b.perfiles = (this.b.perfiles ?? []).filter((id) => this.seg.perfil(id)?.app !== app);
  }
  protected alternarPerfil(id: string): void {
    const l = this.b.perfiles ?? [];
    this.b.perfiles = l.includes(id) ? l.filter((x) => x !== id) : [...l, id];
  }
  protected continuar(): void {
    this.error.set('');
    const hasta = new Date(`${this.hasta()}T23:59:00`).getTime();
    if (!this.b.apps.length && this.b.permisos.asignarAccesos) return this.error.set('Elige al menos un aplicativo cuyos perfiles pueda dar.');
    if (!this.b.unidad) return this.error.set('Esta persona no tiene unidad. Asígnale una en su ficha.');
    const motivo = this.seg.motivoNoOrganizador(this.b.sub, this.b.unidad);
    if (motivo) return this.error.set(motivo);
    if (!Object.values(this.b.permisos).some(Boolean)) return this.error.set('Marca al menos una cosa que podrá hacer.');
    if (!this.b.tipos.length) return this.error.set('Elige al menos un tipo de usuario.');
    if (!hasta || hasta <= this.reloj.ahora()) return this.error.set('La fecha de fin debe ser futura.');
    const id = this.borradores.guardar('delegacion', { ...this.b, hasta, ...(this.origen() ? { volver: this.origen()!.url } : {}) });
    void this.router.navigateByUrl(this.acc.url('delegar', id));
  }
}

// =====================================================================
// Responsables de accesos (administración delegada)
// =====================================================================
@Component({
  selector: 'app-organizadores',
  imports: [Encabezado, RouterLink, Icono, Avatar, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado titulo="Responsables de accesos" />
    <p class="mt-1 max-w-3xl text-[13.5px] text-tinta-2">Para no esperar a tecnología: una persona de cada unidad registra a sus compañeros y les da accesos. Solo en su unidad y solo con los sistemas y perfiles que tú le permitas.</p>
    <ol class="escalonar mt-4 grid gap-2.5 md:grid-cols-3">
      @for (p of COMO; track p.n) {
        <li class="flex gap-3 rounded-xl border border-linea bg-white p-3">
          <span class="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-marca-50 text-[13px] font-semibold text-marca-700">{{ p.n }}</span>
          <span class="min-w-0"><b class="block text-[13.5px]">{{ p.t }}</b><span class="mt-0.5 block text-[12.5px] leading-snug text-tenue">{{ p.d }}</span></span>
        </li>
      }
    </ol>

    <section class="tarjeta tarjeta-cuerpo mt-4" aria-labelledby="nombrar-t">
      <h2 id="nombrar-t" class="seccion-titulo flex items-center gap-2"><app-icono n="usuario-mas" [tam]="18" class="text-marca-600" /> Nombrar responsable de accesos</h2>
      <form class="mt-3 grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto] md:items-start" (submit)="nombrar($event)" novalidate>
        <div>
          <label class="etiqueta requerido" for="o-ofi"><span class="paso-num">1</span>Unidad que administrará</label>
          <app-selector idCampo="o-ofi" placeholder="Ej.: UT XYZ" [opciones]="oficinas()" [valor]="oficina()" (valorChange)="elegirOficina($event)" [invalido]="intento() && !oficina()" />
          @if (intento() && !oficina()) {
            <p class="error-campo">Elige la unidad.</p>
          } @else {
            <p class="mt-1 text-[12px] text-tenue">Primero la unidad; luego solo verás a quienes trabajan ahí.</p>
          }
        </div>
        <div>
          <label class="etiqueta requerido" for="o-per"><span class="paso-num" [class.apagado]="!oficina()">2</span>Persona de esa unidad</label>
          <app-selector idCampo="o-per" [placeholder]="oficina() ? 'Busca por nombre o usuario' : 'Primero elige la unidad'" [opciones]="opcionesPersona()" [valor]="persona()" (valorChange)="persona.set($event)" [deshabilitado]="!oficina()" [invalido]="intento() && !!oficina() && !persona()" [agregar]="'Como usuario nuevo de ' + oficina() + '. Luego vuelves aquí.'" (agregado)="registrar($event)" />
          @if (oficina()) {
            @if (!candidatos().length) {
              <p class="mt-1 text-[12px] text-amber-800">
                {{ sinCandidatos() }}
                @if (opcionesPersona().length === 1 && opcionesPersona()[0].enlace; as e) {
                  <a class="font-semibold underline underline-offset-2" [routerLink]="e.url.split('?')[0]" [queryParams]="consultaDe(e.url)">{{ e.t }}</a> o
                }
                <button type="button" class="font-semibold underline underline-offset-2" (click)="registrar('')">Registrar a alguien en {{ oficina() }}</button>
              </p>
            } @else if (intento() && !persona()) {
              <p class="error-campo">Elige a la persona.</p>
            } @else if (candidatos().length === 1) {
              <p class="mt-1 text-[12px] text-tenue">Es la única persona de {{ oficina() }} que puede serlo.</p>
            } @else {
              <p class="mt-1 text-[12px] text-tenue">{{ candidatos().length }} personas de {{ oficina() }} pueden serlo.</p>
            }
          }
        </div>
        <button type="submit" class="btn-primario md:mt-[23px]" [disabled]="!listo()" [attr.title]="listo() ? null : 'Elige la unidad y una persona que trabaje ahí'">Continuar <app-icono n="chevron-der" [tam]="16" /></button>
      </form>
    </section>

    <div class="mt-5 mb-2 flex items-center justify-between">
      <h2 class="seccion-titulo">Vigentes <span class="i-neutra ml-1 num">{{ vigentes().length }}</span></h2>
    </div>
    <div class="escalonar grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
      @for (d of vigentes(); track d.id) {
        <article class="tarjeta tarjeta-cuerpo flex flex-col">
          <div class="flex items-center gap-3">
            <app-avatar [nombre]="nombre(d.sub)" [tam]="42" />
            <div class="min-w-0 flex-1">
              <a [routerLink]="['/admin/identidades', refDe(d.sub)]" [queryParams]="{ origen: origenes.lateral() }" class="block truncate font-semibold hover:text-marca-700 hover:underline">{{ nombre(d.sub) }}</a>
              <small class="block truncate text-tenue">{{ cargo(d.sub) }}</small>
            </div>
          </div>
          <div class="mt-3 flex items-center gap-2 rounded-xl bg-marca-50/70 px-3 py-2">
            <app-icono n="edificio" [tam]="17" class="text-marca-700" />
            <span class="text-[13.5px]">Administra <b>{{ d.unidad }}</b></span>
          </div>
          <div class="mt-3 flex flex-wrap gap-1.5">
            @for (p of permisosDe(d); track p) {
              <span class="i-marca">{{ p }}</span>
            }
          </div>
          <dl class="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[12.5px]">
            <dt class="text-tenue">Tipos</dt><dd>{{ tiposDe(d.tipos) }}</dd>
            <dt class="text-tenue">Puede dar</dt><dd>{{ appsDe(d.apps, d.perfiles) }}</dd>
            <dt class="text-tenue">Vence</dt><dd [class.text-amber-700]="d.hasta - ahora() < 30 * DIA">{{ fecha(d.hasta) }}</dd>
          </dl>
          <div class="mt-auto flex gap-2 pt-4">
            <a [routerLink]="['/admin/identidades', refDe(d.sub), 'delegar']" [queryParams]="{ origen: origenes.aqui() }" class="btn btn-sm flex-1"><app-icono n="ajustes" [tam]="15" /> Cambiar</a>
            <button type="button" class="btn-peligro-suave btn-sm flex-1" (click)="revocar(d.id)"><app-icono n="prohibido" [tam]="15" /> Revocar</button>
          </div>
        </article>
      } @empty {
        <div class="tarjeta tarjeta-cuerpo py-10 text-center md:col-span-2 2xl:col-span-3">
          <span class="mx-auto inline-flex size-12 items-center justify-center rounded-2xl bg-marca-50 text-marca-700"><app-icono n="edificio" [tam]="22" /></span>
          <p class="mt-2 font-medium">Aún no hay responsables de accesos</p>
        </div>
      }
    </div>
  `,
})
export class Organizadores implements OnInit {
  protected readonly origenes = inject(Origenes);
  private readonly idp = inject(Idp);
  private readonly seg = inject(SegApi);
  private readonly acc = inject(Acciones);
  private readonly refs = inject(Refs);
  private readonly router = inject(Router);
  private readonly ui = inject(Interfaz);
  private readonly reloj = inject(Reloj);
  protected readonly DIA = DIA;
  protected readonly COMO = [
    { n: 1, t: 'Eliges a la persona', d: 'Alguien que trabaja en la unidad. Se encarga solo de la gente de ahí.' },
    { n: 2, t: 'Le marcas los límites', d: 'Qué puede hacer y qué accesos puede dar: qué sistemas y qué perfiles. Nunca perfiles de seguridad.' },
    { n: 3, t: 'Ella atiende a su gente', d: 'Registra a sus compañeros y les da accesos. Todo queda en la bitácora y puedes cambiarlo o quitarlo.' },
  ];
  readonly unidadQ = input<string>(undefined, { alias: 'unidad' });
  /** Persona recién registrada desde aquí: vuelve ya elegida. */
  readonly nuevoQ = input<string>(undefined, { alias: 'nuevo' });
  private readonly borradores = inject(Borradores);
  protected readonly persona = signal('');
  protected readonly oficina = linkedSignal(() => this.unidadQ() ?? '');
  protected readonly intento = signal(false);
  protected readonly ahora = this.reloj.ahoraSig;
  private readonly actor = computed(() => this.idp.personaActual()?.sub ?? '');

  protected readonly vigentes = computed(() => this.seg.delegaciones().filter((d) => d.estado === 'vigente' && d.hasta > this.ahora()));
  /** Personal del PAE de la unidad elegida (sin las cuentas dadas de baja). */
  private readonly deLaUnidad = computed(() => this.idp.identidades().filter((i) => i.tipo === 'personal_pae' && i.estado !== 'baja' && !!this.oficina() && i.unidad === this.oficina()));
  /** Por qué alguien de la unidad no puede ser responsable de accesos; null si puede. */
  /** Por qué alguien de la unidad no puede ser responsable de accesos y, si tiene arreglo, adónde ir; null si puede. */
  private porQueNo(i: Identidad, ya: Set<string>): { no: string; enlace?: { t: string; url: string } } | null {
    const u = this.oficina();
    // Al volver de su ficha, la persona queda elegida si ya puede serlo.
    const vuelta = `/admin/organizadores?unidad=${encodeURIComponent(u)}&nuevo=${this.origenes.ref(i.sub)}`;
    const c = cuentaNoActiva(i);
    if (c) return { no: c, enlace: this.origenes.enlaceCuenta(i, vuelta) };
    if (ya.has(i.sub)) {
      const aqui = `/admin/organizadores?unidad=${encodeURIComponent(u)}`;
      return { no: 'Ya es responsable de accesos de esta unidad.', enlace: { t: 'Cambiar sus límites', url: `${this.origenes.ficha(i.sub)}/delegar?unidad=${encodeURIComponent(u)}&origen=${encodeURIComponent(aqui)}` } };
    }
    if (this.seg.esPrivilegiada(i.sub)) {
      // El cargo no cuenta: lo que bloquea son sus perfiles de seguridad, y se dicen por su nombre.
      const altos = [...new Set(this.seg.asignacionesDe(i.sub).map((a) => this.seg.perfil(a.perfil)).filter((p) => p?.privilegiado).map((p) => p!.nombre))];
      return {
        no: `Tiene permisos altos (${altos.join(' y ')}): ya administra todo. Para nombrarla, primero hay que quitarle ${altos.length > 1 ? 'esos perfiles' : 'ese perfil'}.`,
        enlace: this.origenes.resolverEnFicha(i.sub, `Ir a su ficha para ${altos.length > 1 ? 'quitarlos' : 'quitarlo'}`, vuelta),
      };
    }
    const d = this.seg.delegacionDe(i.sub);
    if (d && d.unidad !== u) return { no: `Ya es responsable de accesos de ${d.unidad}.`, enlace: this.origenes.resolverEnFicha(i.sub, 'Ir a su ficha para revocar esa', vuelta) };
    const m = this.seg.motivoNoOrganizador(i.sub, u);
    if (m) return { no: m };
    if (!this.seg.puede(this.actor(), 'delegaciones', i)) return { no: 'No tienes permiso para nombrarla.' };
    return null;
  }
  /** Todos los de la unidad: quienes pueden serlo primero; los demás se ven apagados con su motivo y, si lo hay, el camino para resolverlo. */
  protected readonly opcionesPersona = computed<OpcionSelector[]>(() => {
    const ya = new Set(this.vigentes().map((d) => d.sub));
    const l = this.deLaUnidad()
      .map((i) => ({ i, no: this.porQueNo(i, ya) }))
      .sort((a, b) => Number(!!a.no) - Number(!!b.no) || a.i.nombre.localeCompare(b.i.nombre));
    const hay = l.some((x) => !x.no);
    return l.map(({ i, no }) => ({
      valor: i.sub,
      etiqueta: i.nombre,
      detalle: [i.cargo, i.usuario].filter(Boolean).join(' · '),
      ...(no ? { bloqueo: no.no, grupo: hay ? 'No pueden serlo' : undefined, ...(no.enlace ? { enlace: no.enlace } : {}) } : {}),
    }));
  });
  protected consultaDe(url: string): Record<string, string> | null {
    const q = url.split('?')[1];
    return q ? Object.fromEntries(new URLSearchParams(q)) : null;
  }
  /** Solo quienes sí pueden serlo. */
  protected readonly candidatos = computed(() => this.opcionesPersona().filter((o) => !o.bloqueo));
  /** El botón se enciende solo con una unidad y una persona válida de esa unidad. */
  protected readonly listo = computed(() => !!this.oficina() && this.candidatos().some((o) => o.valor === this.persona()));
  protected readonly sinCandidatos = computed(() => {
    const l = this.opcionesPersona();
    const u = this.oficina();
    if (!l.length) return `Aún no hay personal del PAE registrado en ${u}.`;
    if (l.length === 1) return `${l[0].etiqueta} es la única persona de ${u} y no puede serlo. ${l[0].bloqueo}`;
    return `Ninguna de las ${l.length} personas de ${u} puede serlo. En la lista ves por qué.`;
  });
  protected readonly oficinas = computed<OpcionSelector[]>(() =>
    opcionesDe(this.seg.unidadesActivas().filter((u) => !this.seg.esExterna(u)).map((u) => u.nombre)).map((o) => {
      const org = this.seg.usoDe(o.valor).organizadores.map((s) => this.idp.identidad(s)?.nombre ?? s);
      return { ...o, detalle: org.length ? `Ya la administra ${org.join(', ')}` : 'Sin responsable de accesos' };
    }),
  );

  ngOnInit(): void {
    this.ui.fijar('Responsables de accesos', [MIGA_ADMIN, MIGA_ID, { t: 'Responsables de accesos' }]);
    this.elegirOficina(this.oficina());
    const nuevo = this.refs.resolver('identidad', this.nuevoQ());
    if (nuevo && this.candidatos().some((o) => o.valor === nuevo)) this.persona.set(nuevo);
  }
  /** Lleva a Nuevo usuario con el nombre y la unidad puestos; al crear la cuenta vuelve aquí con la persona elegida. */
  protected registrar(nombre: string): void {
    const u = this.oficina();
    if (!u) return;
    const id = this.borradores.guardar('identidad-previa', { nombre, unidad: u, volver: `/admin/organizadores?unidad=${encodeURIComponent(u)}` });
    void this.router.navigate(['/admin/identidades/nueva'], { queryParams: { desde: id } });
  }
  /** Al cambiar la unidad se limpia la persona; si solo hay una posible, queda elegida. */
  protected elegirOficina(u: string): void {
    this.oficina.set(u);
    const l = this.candidatos();
    if (!l.some((o) => o.valor === this.persona())) this.persona.set(l.length === 1 ? l[0].valor : '');
  }
  protected nombrar(e: Event): void {
    e.preventDefault();
    this.intento.set(true);
    // Se vuelve a revisar aunque el botón esté apagado: alguien pudo quitarle el disabled.
    if (!this.listo()) return;
    const motivo = this.seg.motivoNoOrganizador(this.persona(), this.oficina());
    if (motivo) return this.ui.avisar(motivo, 'aviso');
    void this.router.navigate(['/admin/identidades', this.refs.de('identidad', this.persona()), 'delegar'], { queryParams: { unidad: this.oficina(), origen: this.origenes.aqui() } });
  }
  protected revocar(id: string): void {
    void this.router.navigateByUrl(this.origenes.conVolver(this.acc.url('revocar-delegacion', id)));
  }
  protected refDe(sub: string): string {
    return this.refs.de('identidad', sub);
  }
  protected nombre(sub: string): string {
    return this.idp.identidad(sub)?.nombre ?? sub;
  }
  protected cargo(sub: string): string {
    const i = this.idp.identidad(sub);
    return i ? `${i.cargo} · ${i.unidad}` : '';
  }
  protected permisosDe(d: { permisos: PermisosDelegados }): string[] {
    return (Object.keys(d.permisos) as (keyof PermisosDelegados)[]).filter((k) => d.permisos[k]).map((k) => NOMBRE_PERMISO_DELEGADO[k]);
  }
  protected tiposDe(t: TipoUsuarioId[]): string {
    return t.map((x) => nombreTipo(x)).join(', ');
  }
  protected appsDe(a: string[], perfiles: string[] = []): string {
    const txt = (app: string) => {
      const l = perfiles.map((id) => this.seg.perfil(id)).filter((p) => p?.app === app).map((p) => p!.nombre);
      return l.length ? l.join(', ') : 'todos sus perfiles';
    };
    return a.map((x) => `${this.idp.cliente(x)?.nombre ?? x} (${txt(x)})`).join(' · ') || '—';
  }
  protected fecha(ms: number): string {
    return fecha(ms);
  }
}
