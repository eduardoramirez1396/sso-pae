import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Icono } from '../../ui/icono';
import { Cifra, Encabezado, LineaTiempo } from '../../ui/comunes';
import { Columna, Tabla } from '../../ui/tabla';
import { OpcionSelector, Selector } from '../../ui/selector';
import { AreaTexto } from '../../ui/area-texto';
import { MotivoEstado } from '../../ui/motivo-estado';
import { ideasEstado } from '../../nucleo/motivos';
import { cargaInicial, Esqueleto } from '../../ui/carga';
import { describirAmr, diferencias, Idp, valorPolitica } from '../../nucleo/idp';
import { SegApi } from '../../nucleo/seg-api';
import { Vigilante } from '../../nucleo/vigilante';
import { Bitacora, Buzon, ETIQUETA_EVENTO, TONO_EVENTO } from '../../nucleo/externos';
import { Acciones, BorradorPolitica } from '../../nucleo/acciones';
import { Borradores, Interfaz, ItemMenu, Refs } from '../../nucleo/ui-estado';
import { DIA, fecha, fechaHora, hace, MIN, Reloj } from '../../nucleo/reloj';
import { nombreTipo, tipoUsuarioDef } from '../../nucleo/semilla';
import { Evento, Politica, Sesion, Tono, TipoUsuarioId } from '../../nucleo/modelo';
import { Origenes } from '../../nucleo/origen';

/** Con el documento como primera contraseña, el doble factor siempre queda obligatorio. */
function conReglaDocumento<T extends Pick<Politica, 'dobleFactor' | 'primeraClave'>>(p: T): T {
  return p.primeraClave === 'documento' ? { ...p, dobleFactor: 'obligatorio' } : p;
}

const MIGA_ADMIN = { t: 'Administración', url: '/admin' };
const MIGA_TIPOS = { t: 'Tipos de usuario', url: '/admin/catalogos?c=usuario' };

// =====================================================================
// Resumen
// =====================================================================
@Component({
  selector: 'app-resumen',
  imports: [Encabezado, Cifra, LineaTiempo, RouterLink, Icono, Esqueleto],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado titulo="Resumen" />
    @if (!listo()) {
      <app-esqueleto tipo="cifras" [cantidad]="4" class="mt-5" />
    } @else {
    <div class="escalonar mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
      <app-cifra etiqueta="Usuarios activos" [valor]="cifras().activas" icono="usuarios" url="/admin/identidades" nota="Pueden ingresar hoy" />
      <app-cifra etiqueta="Solicitudes pendientes" [valor]="cifras().pendientes + cifras().accesos" icono="usuario-check" tono="info" [url]="vig.contexto().permisos.has('solicitudes') ? '/admin/solicitudes' : '/admin/identidades'" [nota]="cifras().accesos + ' de acceso · ' + cifras().pendientes + ' altas'" />
      <app-cifra etiqueta="Bloqueadas" [valor]="cifras().bloqueadas" icono="candado" tono="peligro" url="/admin/identidades" nota="Por intentos fallidos" />
      <app-cifra etiqueta="Sesiones abiertas" [valor]="cifras().sesiones" icono="monitor" tono="ok" [url]="vig.contexto().permisos.has('sesiones') ? '/admin/sesiones' : '/admin'" nota="En este momento" />
    </div>
    }

    @if (vig.contexto().rol !== 'organizador') {
      <section class="tarjeta tarjeta-cuerpo mt-5" aria-labelledby="ruta-t">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="ruta-t" class="seccion-titulo">Cómo se pone en marcha el SGI-PAE</h2>
            <p class="text-[12.5px] text-tenue">En este orden. La primera cuenta (el Oficial de seguridad) se crea al instalar el sistema; todo lo demás nace aquí.</p>
          </div>
          <span class="i-marca num">{{ pasosListos() }} de {{ pasos().length }} listos</span>
        </div>
        <ol class="ruta mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-7">
          @for (p of pasos(); track p.n) {
            <li>
              <a [routerLink]="p.url" class="group flex h-full flex-col rounded-xl border p-3 transition-colors hover:border-marca-300 hover:bg-marca-50/40" [class.border-linea]="p.ok" [class.border-amber-200]="!p.ok" [class.bg-amber-50/40]="!p.ok">
                <span class="flex items-center gap-2">
                  <span class="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold" [class.bg-emerald-600]="p.ok" [class.text-white]="p.ok" [class.bg-amber-100]="!p.ok" [class.text-amber-800]="!p.ok">
                    @if (p.ok) {<app-icono n="check" [tam]="13" />} @else {{{ p.n }}}
                  </span>
                  <b class="text-[13.5px] leading-tight">{{ p.t }}</b>
                </span>
                <span class="mt-1.5 text-[12px] leading-snug text-tinta-2">{{ p.d }}</span>
                <span class="mt-auto pt-2 text-[11.5px] text-tenue"><app-icono n="usuario" [tam]="11" class="mr-0.5 align-[-1px]" />{{ p.quien }}</span>
                <span class="text-[12px] font-medium" [class.text-emerald-700]="p.ok" [class.text-amber-800]="!p.ok">{{ p.estado }}</span>
              </a>
            </li>
          }
        </ol>
      </section>
    }

    <div class="mt-5 grid gap-4 lg:grid-cols-[1fr_1.3fr]">
      <section class="tarjeta tarjeta-cuerpo" aria-labelledby="aten-t">
        <h2 id="aten-t" class="seccion-titulo">Requiere atención</h2>
        <ul class="mt-3 space-y-2">
          @for (a of atencion(); track a.t) {
            <li><a [routerLink]="a.url" [queryParams]="a.q ?? {}" class="flex items-center gap-3 rounded-lg border border-linea px-3 py-2.5 text-[13.5px] transition-colors hover:bg-slate-50">
              <span class="inline-flex size-8 shrink-0 items-center justify-center rounded-lg" [class]="a.clase"><app-icono [n]="a.icono" [tam]="16" /></span>
              <span class="flex-1">{{ a.t }}</span><app-icono n="chevron-der" [tam]="15" class="text-tenue" />
            </a></li>
          } @empty {
            <li class="flex items-center gap-2 text-[13.5px] text-tenue"><app-icono n="check" class="text-emerald-600" /> Todo en orden.</li>
          }
        </ul>
      </section>
      <section class="tarjeta tarjeta-cuerpo" aria-labelledby="rec-t">
        <div class="mb-3 flex items-center justify-between"><h2 id="rec-t" class="seccion-titulo">Últimos eventos</h2><a routerLink="/admin/bitacora" class="enlace text-[12.5px]">Ver bitácora</a></div>
        <app-linea-tiempo [eventos]="eventos()" [max]="6" />
      </section>
    </div>
  `,
})
export class Resumen implements OnInit {
  protected readonly listo = cargaInicial(380);
  private readonly idp = inject(Idp);
  private readonly seg = inject(SegApi);
  private readonly bitacora = inject(Bitacora);
  private readonly ui = inject(Interfaz);
  private readonly reloj = inject(Reloj);
  private readonly refs = inject(Refs);
  protected readonly vig = inject(Vigilante);
  private readonly visibles = computed(() => this.seg.visiblesPara(this.idp.personaActual()?.sub ?? ''));
  protected readonly cifras = computed(() => {
    const v = this.visibles();
    const subs = new Set(v.map((i) => i.sub));
    return {
      activas: v.filter((i) => i.estado === 'activa' && !i.bloqueada).length,
      pendientes: v.filter((i) => i.estado === 'pendiente').length,
      accesos: this.seg.solicitudesVisibles(this.idp.personaActual()?.sub ?? '').filter((s) => s.estado === 'pendiente').length,
      bloqueadas: v.filter((i) => i.bloqueada).length,
      sesiones: this.idp.sesiones().filter((s) => s.estado === 'activa' && subs.has(s.sub)).length,
    };
  });
  protected readonly eventos = computed(() => {
    const c = this.vig.contexto();
    const e = this.bitacora.eventos();
    return c.rol === 'organizador' ? e.filter((x) => x.unidad === c.unidad) : e;
  });
  protected readonly atencion = computed(() => {
    const c = this.vig.contexto();
    const l: { t: string; url: string; q?: Record<string, string>; icono: string; clase: string }[] = [];
    const k = this.cifras();
    const yo = this.idp.personaActual()?.sub ?? '';
    const decidibles = this.seg.solicitudesVisibles(yo).filter((s) => s.estado === 'pendiente' && this.seg.puedeDecidir(yo, s)).length;
    if (decidibles) l.push({ t: `${decidibles} ${decidibles === 1 ? 'solicitud de acceso espera' : 'solicitudes de acceso esperan'} tu decisión`, url: '/admin/solicitudes', q: { vista: 'accesos' }, icono: 'llave', clase: 'bg-sky-50 text-sky-700' });
    if (k.pendientes && c.permisos.has('identidades.aprobar')) l.push({ t: `${k.pendientes} ${k.pendientes === 1 ? 'alta por aprobar' : 'altas por aprobar'}`, url: '/admin/solicitudes', q: { vista: 'altas' }, icono: 'usuario-check', clase: 'bg-sky-50 text-sky-700' });
    if (c.permisos.has('accesos.asignar')) {
      const visibles = new Set(this.visibles().map((i) => i.sub));
      const acc = this.seg.accesosConEstado().filter((a) => visibles.has(a.sub));
      const pv = acc.filter((a) => a.vigencia === 'por_vencer').length;
      const ve = acc.filter((a) => a.vigencia === 'vencido').length;
      if (pv) l.push({ t: `${pv} ${pv === 1 ? 'acceso vence' : 'accesos vencen'} en los próximos 15 días`, url: '/admin/accesos', q: { vista: 'por_vencer' }, icono: 'reloj', clase: 'bg-amber-50 text-amber-700' });
      if (ve) l.push({ t: `${ve} ${ve === 1 ? 'acceso vencido' : 'accesos vencidos'}: renueva o quita`, url: '/admin/accesos', q: { vista: 'vencidos' }, icono: 'alerta', clase: 'bg-red-50 text-red-700' });
    }
    for (const m of this.seg.porRevisarDe(yo)) l.push({ t: `Tienes ${m.items.length} ${m.items.length === 1 ? 'acceso' : 'accesos'} por revisar en ${m.revision.id}`, url: `/admin/revisiones/${this.refs.de('revision', m.revision.id)}`, icono: 'escudo-check', clase: 'bg-sky-50 text-sky-700' });
    if (c.permisos.has('revisiones'))
      for (const r of this.seg.revisiones().filter((x) => x.estado === 'abierta' && x.limite < this.reloj.ahora())) l.push({ t: `${r.id} venció el plazo: ciérrala para aplicar lo decidido`, url: `/admin/revisiones/${this.refs.de('revision', r.id)}`, icono: 'alerta', clase: 'bg-red-50 text-red-700' });
    if (k.bloqueadas) l.push({ t: `${k.bloqueadas} ${k.bloqueadas === 1 ? 'cuenta bloqueada' : 'cuentas bloqueadas'}`, url: '/admin/identidades', q: { filtro: 'bloqueada' }, icono: 'candado', clase: 'bg-red-50 text-red-700' });
    const inactivas = this.visibles().filter((i) => i.estado === 'activa' && i.ultimoIngreso && this.reloj.ahora() - i.ultimoIngreso > this.idp.politica(i.tipo).diasSinIngreso * DIA).length;
    if (inactivas) l.push({ t: `${inactivas} sin ingresar hace más de 90 días`, url: '/admin/identidades', q: { filtro: 'activa' }, icono: 'reloj', clase: 'bg-amber-50 text-amber-700' });
    if (c.permisos.has('cuentas')) {
      const fallan = this.idp.cuentas().filter((x) => this.idp.estadoConexion(x).id === 'falla').length;
      if (fallan) l.push({ t: `${fallan} ${fallan === 1 ? 'conexión entre sistemas falla' : 'conexiones entre sistemas fallan'}`, url: '/admin/aplicativos', q: { ver: 'cuentas' }, icono: 'servidor', clase: 'bg-red-50 text-red-700' });
    }
    if (c.permisos.has('sesiones')) {
      const pend = this.idp.sesiones().filter((s) => s.anulacionPendiente).length;
      if (pend) l.push({ t: `${pend} anulación pendiente en dispositivo sin señal`, url: '/admin/sesiones', icono: 'red', clase: 'bg-amber-50 text-amber-700' });
    }
    return l;
  });

  /** La ruta de puesta en marcha: qué se crea primero, quién lo hace y cuánto falta. */
  protected readonly pasos = computed(() => {
    const uni = this.seg.unidadesActivas();
    const apps = this.idp.clientes().filter((c) => c.estado === 'activo').length;
    const perfiles = this.seg.catalogo().filter((p) => p.app !== 'consola').length;
    const tipos = this.idp.tiposActivos().length;
    const conGente = uni.filter((u) => ['sede', 'oficina', 'ut'].includes(u.tipo) && this.seg.usoDe(u.nombre).personas > 0);
    const conOrg = conGente.filter((u) => this.seg.usoDe(u.nombre).organizadores.length > 0).length;
    const cuentas = this.idp.identidades().filter((i) => i.estado === 'activa').length;
    const accesos = this.seg.accesosConEstado();
    const revs = this.seg.revisiones();
    const abierta = revs.find((r) => r.estado === 'abierta');
    const ultima = revs.find((r) => r.estado === 'cerrada');
    const revOk = !!abierta || (!!ultima && this.reloj.ahora() - (ultima.cerrada ?? 0) < 183 * DIA);
    const revEstado = abierta ? `${abierta.id} abierta · ${Math.round((abierta.items.filter((it) => this.seg.estadoItem(it) !== 'pendiente').length / Math.max(1, abierta.items.length)) * 100)} % revisado` : ultima ? `Última: ${fecha(ultima.cerrada)}` : 'Aún no se hizo ninguna';
    return [
      { n: 1, t: 'Unidades', d: 'Todas las unidades: sede central, oficinas de la sede, UT, comités y empresas.', quien: 'Oficial o administrador', estado: `${uni.length} unidades activas`, ok: uni.length > 0, url: '/admin/unidades' },
      { n: 2, t: 'Tipos de usuario', d: 'Quiénes ingresan y con qué política: doble factor, duración de la sesión y bloqueo.', quien: 'Oficial de seguridad', estado: `${tipos} tipos con su política`, ok: tipos > 0, url: '/admin/catalogos' },
      { n: 3, t: 'Aplicativos y perfiles', d: 'Cada sistema que usará el ingreso único y sus perfiles.', quien: 'Oficial o administrador', estado: `${apps} aplicativos · ${perfiles} perfiles`, ok: apps > 0 && perfiles > 0, url: '/admin/aplicativos' },
      { n: 4, t: 'Responsables de accesos', d: 'Una persona de cada unidad registra a sus compañeros y les da accesos, sin esperar a tecnología.', quien: 'Oficial o administrador', estado: `${conOrg} de ${conGente.length} unidades`, ok: conGente.length > 0 && conOrg === conGente.length, url: '/admin/organizadores' },
      { n: 5, t: 'Usuarios', d: 'Registrar a cada persona con sus datos y su cuenta: una por una o desde un archivo.', quien: 'Responsables de accesos y administradores', estado: `${cuentas} cuentas activas`, ok: cuentas > 1, url: '/admin/identidades' },
      { n: 6, t: 'Accesos', d: 'Dar a cada persona el perfil que necesita, en su ámbito y con vigencia: a una, a varias o a un grupo.', quien: 'Responsables de accesos y administradores', estado: `${accesos.length} accesos`, ok: accesos.length > 0, url: '/admin/accesos/dar' },
      { n: 7, t: 'Revisión periódica', d: 'Cada responsable confirma los accesos de su gente; lo que no se necesita, se quita. Cada 6 meses.', quien: 'Oficial de seguridad', estado: revEstado, ok: revOk, url: abierta ? `/admin/revisiones/${this.refs.de('revision', abierta.id)}` : revOk ? '/admin/revisiones' : '/admin/revisiones/nueva' },
    ];
  });
  protected readonly pasosListos = computed(() => this.pasos().filter((p) => p.ok).length);

  ngOnInit(): void {
    this.ui.fijar('Resumen', [MIGA_ADMIN, { t: 'Resumen' }]);
  }
}

// =====================================================================
// Tipo de usuario y su política de ingreso (se llega desde Catálogos generales)
// =====================================================================
@Component({
  selector: 'app-politica-editor',
  imports: [Encabezado, FormsModule, RouterLink, Icono, AreaTexto, Selector, MotivoEstado],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (actual(); as a) {
      @let t = def()!;
      <app-encabezado [titulo]="t.nombre">
        @if (puedePublicar()) {
          <button type="button" class="btn" [disabled]="nombreNuevo() !== null" (click)="cambiando.set(false); nombreNuevo.set(t.nombre)">Renombrar</button>
          @if (t.id !== 'personal_pae') {
            <button type="button" [class]="t.inactivo ? 'btn-suave' : 'btn-peligro-suave'" [disabled]="cambiando()" (click)="nombreNuevo.set(null); cambiando.set(true)">{{ t.inactivo ? 'Activar' : 'Desactivar' }}</button>
          }
        }
      </app-encabezado>

      @if (nombreNuevo() !== null) {
        <form class="tarjeta tarjeta-cuerpo animar-aparecer mt-4 flex flex-col gap-2 sm:flex-row sm:items-start" (submit)="$event.preventDefault(); renombrar()" novalidate>
          <div class="min-w-0 flex-1">
            <label class="solo-lector" for="tu-renombrar">Nombre del tipo de usuario</label>
            <input id="tu-renombrar" name="tu-renombrar" class="campo" maxlength="40" autocomplete="off" [value]="nombreNuevo()" (input)="nombreNuevo.set($any($event.target).value)" (keydown.escape)="nombreNuevo.set(null)" [attr.aria-invalid]="!!problemaNombre()" />
            @if (problemaNombre()) {
              <p class="error-campo">{{ problemaNombre() }}</p>
            }
          </div>
          <button type="button" class="btn" (click)="nombreNuevo.set(null)">Cancelar</button>
          <button type="submit" class="btn-suave" [disabled]="!!problemaNombre() || nombreNuevo()!.trim() === t.nombre">Guardar nombre</button>
        </form>
      }

      @if (cambiando()) {
        <div class="tarjeta tarjeta-cuerpo mt-4"><app-motivo-estado [activar]="!!t.inactivo" [nombre]="t.nombre" [ideas]="ideasTipo()" (confirmado)="alternarTipo($event)" (cancelar)="cambiando.set(false)" /></div>
      }

      <section class="tarjeta tarjeta-cuerpo mt-4" aria-label="Datos del tipo de usuario">
        <dl class="datos-franja grid gap-4 sm:grid-cols-[auto_auto_1fr] sm:gap-x-10">
          <div><dt>Quiénes son</dt><dd class="flex items-center gap-2">{{ t.externo ? 'Personas de fuera del PAE' : 'Personal del PAE' }}@if (t.inactivo) {<span class="i-neutra">Desactivado</span>}</dd></div>
          <div><dt>Usuarios</dt><dd><a routerLink="/admin/identidades" [queryParams]="{ tipo: t.id }" class="enlace num">{{ personas() }} {{ personas() === 1 ? 'persona' : 'personas' }}</a></dd></div>
          <div class="min-w-0"><dt>Perfiles que puede recibir</dt>
            @for (g of perfiles(); track g.app) {
              <dd><span class="font-normal text-tenue">{{ g.app }}:</span> {{ g.nombres }}</dd>
            } @empty {
              <dd class="font-normal">Ninguno todavía. Márcalo en los perfiles de cada <a routerLink="/admin/aplicativos" class="enlace">aplicativo</a>.</dd>
            }
          </div>
        </dl>
      </section>

      @if (!puedePublicar()) {
        <div class="aviso-info mt-4 items-center">
          <app-icono n="candado" [tam]="18" class="shrink-0" />
          <p class="flex-1">Estás como <b>{{ rolNombre() }}</b>: puedes ver la política y su historial, pero <b>solo el Oficial de seguridad publica cambios</b>.</p>
          @if (puedeSerOficial()) {
            <a routerLink="/perfil" [queryParams]="{ sistema: 'consola', continuar: '/admin/catalogos/usuario/' + tipo() }" class="btn shrink-0 !bg-white"><app-icono n="cambiar" [tam]="16" />Entrar como Oficial de seguridad</a>
          } @else {
            <span class="shrink-0 text-[12.5px]">Pídeselo al oficial de seguridad.</span>
          }
        </div>
      }

      <div class="mt-5 grid gap-4 xl:grid-cols-[1.2fr_1fr]">
        <form class="tarjeta tarjeta-cuerpo space-y-4" (ngSubmit)="continuar()">
          <div class="flex items-center justify-between gap-2">
            <h2 class="seccion-titulo">Política de ingreso</h2>
            @if (restaurando(); as r) {
              <span class="i-aviso">Con los valores de la v{{ r }}</span>
            } @else {
              <span class="i-ok">v{{ a.version }} · vigente</span>
            }
          </div>
          <fieldset [disabled]="!puedePublicar()" class="space-y-4">
            <div class="grid gap-4 sm:grid-cols-2">
              <fieldset><legend class="etiqueta requerido">Doble factor</legend>
                @let porDocumento = b().primeraClave === 'documento';
                <div class="grid grid-cols-2 gap-2">
                  @for (o of [['obligatorio', 'Obligatorio'], ['opcional', 'Opcional']]; track o[0]) {
                    @let bloqueada = porDocumento && o[0] === 'opcional';
                    <label class="flex h-10 items-center justify-center gap-2 rounded-lg border text-[13px] transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-marca-500/50" [class]="b().dobleFactor === o[0] ? 'border-marca-400 bg-marca-50 font-medium text-marca-800' : bloqueada ? 'cursor-not-allowed border-linea text-tenue opacity-60' : 'cursor-pointer border-linea hover:bg-slate-50'" [attr.title]="bloqueada ? 'No disponible: la primera contraseña es el número de documento' : null">
                      <input type="radio" name="df" class="sr-only" [value]="o[0]" [checked]="b().dobleFactor === o[0]" [disabled]="bloqueada" (change)="elegirFactor($any(o[0]), $event)" />@if (bloqueada) {<app-icono n="candado" [tam]="13" />}{{ o[1] }}
                    </label>
                  }
                </div>
                @if (porDocumento) {
                  <p class="mt-1.5 text-[12px] text-tenue">Obligatorio porque la primera contraseña es el número de documento.</p>
                }
              </fieldset>
              <div><label class="etiqueta requerido">Métodos</label>
                <div class="grid grid-cols-2 gap-2">
                  <label class="flex h-10 items-center gap-2 rounded-lg border border-linea px-3 text-[13px]"><input type="checkbox" class="size-4 accent-marca-600" [checked]="b().metodos.includes('correo')" (change)="metodo('correo')" />Correo</label>
                  <label class="flex h-10 items-center gap-2 rounded-lg border border-linea px-3 text-[13px]"><input type="checkbox" class="size-4 accent-marca-600" [checked]="b().metodos.includes('app')" (change)="metodo('app')" />App</label>
                </div>
              </div>
              @for (n of numeros; track n.k) {
                <div><label class="etiqueta requerido" [for]="n.k">{{ n.t }}</label><input [id]="n.k" [name]="n.k" type="number" class="campo" [min]="n.min" [max]="n.max" [ngModel]="b()[n.k]" (ngModelChange)="cambiar(n.k, +$event)" /></div>
              }
            </div>
            <fieldset>
              <legend class="etiqueta requerido">Primera contraseña</legend>
              <p class="mb-2 text-[12px] text-tenue">Cómo la recibe al crear su cuenta o cuando le reinician la contraseña. No aplica a quien ingresa con su cuenta de red.</p>
              <div class="grid gap-2 sm:grid-cols-2">
                @for (o of PRIMERA_CLAVE; track o.id) {
                  <label class="flex h-full cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-[13.5px] transition-colors" [class]="(b().primeraClave ?? 'enlace') === o.id ? 'border-marca-400 bg-marca-50/60' : 'border-linea hover:bg-slate-50'">
                    <input type="radio" name="pc" class="mt-0.5 size-4 accent-marca-600" [checked]="(b().primeraClave ?? 'enlace') === o.id" (change)="cambiar('primeraClave', o.id)" />
                    <span><b class="block font-medium">{{ o.t }}</b><span class="block text-[12px] text-tenue">{{ o.d }}</span></span>
                  </label>
                }
              </div>
              @if (b().primeraClave === 'documento') {
                <p class="aviso-info mt-2 text-[12.5px] animar-aparecer"><app-icono n="escudo" class="shrink-0" /><span>El número de documento no es secreto: quien lo conozca podría entrar antes que la persona. Por eso, con esta opción el doble factor queda <b>obligatorio</b>.@if (subioFactor()) { Lo cambiamos de opcional a obligatorio.}</span></p>
              }
            </fieldset>
            <div class="grid gap-2 sm:grid-cols-2">
              <label class="flex h-full items-start gap-2.5 rounded-lg border border-linea p-3 text-[13.5px]"><input type="checkbox" class="mt-0.5 size-4 accent-marca-600" [checked]="b().sesionUnica" (change)="cambiar('sesionUnica', !b().sesionUnica)" /><span>Una sola sesión a la vez<span class="block text-[12px] text-tenue">Un ingreso nuevo cierra la sesión anterior.</span></span></label>
              <label class="flex h-full items-start gap-2.5 rounded-lg border border-linea p-3 text-[13.5px]"><input type="checkbox" class="mt-0.5 size-4 accent-marca-600" [checked]="b().ventanaUnica" (change)="cambiar('ventanaUnica', !b().ventanaUnica)" /><span>Una sola ventana a la vez<span class="block text-[12px] text-tenue">Las otras pestañas quedan en pausa.</span></span></label>
            </div>
            @if (puedePublicar()) {
              <div><label class="etiqueta requerido" for="sus">Sustento del cambio</label>
                <app-area-texto [valor]="sustento" [min]="10" [max]="300" [textos]="SUSTENTOS" (elegido)="sustento = $event">
                  <textarea id="sus" name="sus" rows="2" maxlength="300" class="campo !h-auto py-2" [(ngModel)]="sustento" placeholder="Ej.: acuerdo del comité de seguridad del 05/12"></textarea>
                </app-area-texto>
              </div>
              <label class="flex items-center gap-2.5 text-[13.5px]"><input type="checkbox" name="cerrar" class="size-4 accent-marca-600" [(ngModel)]="cerrarSesiones" />Cerrar ahora las sesiones abiertas de este tipo</label>
            }
          </fieldset>
          @if (error()) {
            <p class="aviso-peligro"><app-icono n="alerta" />{{ error() }}</p>
          }
          <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            @if (cambios().length && puedePublicar()) {
              <button type="button" class="btn" (click)="descartar()">Descartar cambios</button>
            }
            <a routerLink="/admin/catalogos" [queryParams]="{ c: 'usuario' }" class="btn">Volver</a>
            @if (puedePublicar()) {
              <button type="submit" class="btn-primario" [disabled]="!cambios().length">Revisar y publicar v{{ a.version + 1 }}</button>
            }
          </div>
        </form>

        <div class="columna space-y-4">
          <section class="tarjeta tarjeta-cuerpo" aria-live="polite">
            <h2 class="seccion-titulo">Cambios que vas a publicar</h2>
            @if (cambios().length) {
              <ul class="mt-3 space-y-1.5 text-[13px]">
                @for (c of cambios(); track c.campo) {
                  <li class="rounded-lg bg-slate-50 px-3 py-2"><span class="text-tenue">{{ c.campo }}:</span> <s class="text-tenue">{{ c.antes }}</s> → <b>{{ c.despues }}</b></li>
                }
              </ul>
              <ul class="mt-3 space-y-1.5 text-[13px] text-amber-800">
                @for (l of impacto().lineas; track l) {
                  <li class="flex gap-2"><app-icono n="alerta" [tam]="15" class="mt-0.5 shrink-0" />{{ l }}</li>
                }
              </ul>
            } @else {
              <p class="mt-2 text-[13px] text-tenue">{{ puedePublicar() ? 'Cambia un valor del formulario y aquí verás el antes y el después.' : 'Solo lectura.' }}</p>
            }
          </section>

          <section class="tarjeta tarjeta-cuerpo" aria-labelledby="hist-t">
            <div class="flex items-center justify-between gap-2"><h2 id="hist-t" class="seccion-titulo">Historial de versiones</h2><span class="i-neutra">{{ versiones().length }}</span></div>
            <ol class="versiones mt-4">
              @for (h of historial(); track h.v.version) {
                <li class="version" [class.vigente]="h.vigente">
                  <span class="version-punto" aria-hidden="true"></span>
                  <div class="flex flex-wrap items-center gap-2">
                    <b class="text-[14px]">v{{ h.v.version }}</b>
                    @if (h.vigente) {
                      <span class="i-ok">Vigente</span>
                    }
                    <span class="ml-auto text-[12px] text-tenue">{{ fh(h.v.publicada) }}</span>
                  </div>
                  <p class="mt-1 text-[13px] text-tinta-2">{{ h.v.sustento }}</p>
                  <p class="text-[12px] text-tenue">{{ h.v.autor }}</p>
                  @if (h.inicial) {
                    <p class="mt-2 text-[12.5px] text-tenue">Versión inicial.</p>
                  } @else {
                    <ul class="mt-2 space-y-1">
                      @for (c of h.cambios; track c.campo) {
                        <li class="rounded-md bg-slate-50 px-2.5 py-1.5 text-[12.5px]"><span class="text-tenue">{{ c.campo }}:</span> <s class="text-tenue">{{ c.antes }}</s> → <b>{{ c.despues }}</b></li>
                      }
                    </ul>
                  }
                  <div class="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[12.5px]">
                    <button type="button" class="enlace" (click)="alternar(h.v.version)" [attr.aria-expanded]="abierta() === h.v.version">{{ abierta() === h.v.version ? 'Ocultar valores' : 'Ver cómo quedó' }}</button>
                    @if (!h.vigente) {
                      <button type="button" class="enlace" (click)="compararCon(h.v.version)">Comparar con la vigente</button>
                      @if (puedePublicar()) {
                        <button type="button" class="enlace" (click)="restaurar(h.v)">Restaurar estos valores</button>
                      }
                    }
                  </div>
                  @if (abierta() === h.v.version) {
                    <dl class="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-lg border border-linea p-2.5 text-[12.5px]">
                      @for (x of valores(h.v); track x.campo) {
                        <dt class="text-tenue">{{ x.campo }}</dt><dd class="font-medium">{{ x.valor }}</dd>
                      }
                    </dl>
                  }
                </li>
              }
            </ol>
          </section>
        </div>
      </div>

      <section id="comparar" class="tarjeta mt-4 overflow-hidden" aria-labelledby="comp-t">
        <div class="flex flex-wrap items-center gap-3 border-b border-linea p-4">
          <h2 id="comp-t" class="seccion-titulo mr-auto">Comparar versiones</h2>
          @if (versiones().length > 1) {
            <label class="flex items-center gap-2 text-[13px] text-tenue">De
              <app-selector class="w-28" [compacto]="true" [requerido]="true" [opciones]="opcionesVersion()" placeholder="v…" etiqueta="Versión anterior" [valor]="'' + desde()" (valorChange)="$event && desde.set(+$event)" />
            </label>
            <label class="flex items-center gap-2 text-[13px] text-tenue">a
              <app-selector class="w-36" [compacto]="true" [requerido]="true" [opciones]="opcionesVersion()" placeholder="v…" etiqueta="Versión posterior" [valor]="'' + hasta()" (valorChange)="$event && hasta.set(+$event)" />
            </label>
          }
        </div>
        @if (versiones().length < 2) {
          <p class="p-4 text-[13px] text-tenue">Todavía hay una sola versión. Cuando se publique la siguiente podrás compararlas aquí.</p>
        } @else {
          <div class="overflow-x-auto">
            <table class="w-full text-[13px]">
              <thead class="bg-slate-50 text-left text-[12px] text-tenue">
                <tr><th class="px-4 py-2.5 font-medium">Campo</th><th class="px-4 py-2.5 font-medium">v{{ desde() }}</th><th class="px-4 py-2.5 font-medium">v{{ hasta() }}</th><th class="w-24 px-4 py-2.5"></th></tr>
              </thead>
              <tbody>
                @for (f of comparacion(); track f.campo) {
                  <tr class="border-t border-linea" [class.bg-amber-50]="f.cambio">
                    <td class="px-4 py-2.5 text-tinta-2">{{ f.campo }}</td>
                    <td class="px-4 py-2.5" [class.text-tenue]="f.cambio">{{ f.antes }}</td>
                    <td class="px-4 py-2.5" [class.font-semibold]="f.cambio">{{ f.despues }}</td>
                    <td class="px-4 py-2.5 text-right">@if (f.cambio) {<span class="i-aviso">Cambió</span>}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <p class="border-t border-linea px-4 py-3 text-[12.5px] text-tenue">{{ resumenComparacion() }}</p>
        }
      </section>
    }
  `,
})
export class PoliticaEditor implements OnInit {
  private readonly idp = inject(Idp);
  private readonly seg = inject(SegApi);
  private readonly vig = inject(Vigilante);
  private readonly acc = inject(Acciones);
  private readonly borradores = inject(Borradores);
  private readonly router = inject(Router);
  private readonly ui = inject(Interfaz);
  readonly tipo = input.required<string>();
  protected sustento = '';
  protected cerrarSesiones = false;
  protected readonly SUSTENTOS = [
    'Acuerdo del comité de seguridad del 05/12: se endurece la política tras la revisión trimestral.',
    'Recomendación de auditoría interna: reducir el tiempo de sesión sin actividad.',
    'Se detectaron intentos de acceso indebido: se baja el número de intentos antes del bloqueo.',
    'Pedido de la UTI para alinear la política con la norma de seguridad digital vigente.',
    'Las jornadas en campo son más largas: se amplía la duración de la sesión.',
    'Se exige doble factor porque este tipo de usuario ve información sensible.',
    'Muchas cuentas inactivas: se acorta el plazo de días sin ingreso para suspender.',
    'Se permite una sola sesión a la vez para evitar cuentas compartidas.',
    'Se restauran valores anteriores porque el cambio generó problemas de acceso.',
  ];
  protected readonly error = signal('');
  protected readonly abierta = signal<number | null>(null);
  protected readonly restaurando = signal<number | null>(null);
  /** Se pasó el doble factor a obligatorio al elegir el documento como primera contraseña. */
  protected readonly subioFactor = signal(false);
  protected readonly desde = signal(0);
  protected readonly hasta = signal(0);
  protected readonly numeros: { k: 'sesionMin' | 'inactividadMin' | 'intentos' | 'diasSinIngreso'; t: string; min: number; max: number }[] = [
    { k: 'sesionMin', t: 'Duración de la sesión (min)', min: 30, max: 1440 },
    { k: 'inactividadMin', t: 'Cierre por inactividad (min)', min: 5, max: 240 },
    { k: 'intentos', t: 'Intentos antes del bloqueo', min: 3, max: 10 },
    { k: 'diasSinIngreso', t: 'Días sin ingreso para suspender', min: 30, max: 365 },
  ];
  private readonly tipoId = computed(() => this.tipo() as TipoUsuarioId);
  protected readonly def = computed(() => tipoUsuarioDef(this.tipoId()));
  protected readonly actual = computed(() => (this.def() ? this.idp.politica(this.tipoId()) : undefined));
  protected readonly personas = computed(() => this.idp.identidades().filter((i) => i.tipo === this.tipoId() && i.estado !== 'baja').length);
  /** Los perfiles que admiten este tipo, por sistema. */
  protected readonly perfiles = computed(() => {
    const m = new Map<string, string[]>();
    for (const p of this.seg.perfilesPara(this.tipoId())) m.set(p.app, [...(m.get(p.app) ?? []), p.nombre]);
    return [...m].map(([app, l]) => ({ app: this.idp.nombreApp(app), nombres: l.join(', ') }));
  });
  /** Nombre que se está escribiendo; null si no se está cambiando. */
  protected readonly nombreNuevo = signal<string | null>(null);
  /** Está por activarse o desactivarse: falta el motivo. */
  protected readonly cambiando = signal(false);
  protected readonly ideasTipo = computed(() => ideasEstado('tipo', !!this.def()?.inactivo, { nombre: this.nombre() }));
  protected readonly problemaNombre = computed(() => (this.nombreNuevo() === null ? '' : this.idp.problemaTipoUsuario(this.nombreNuevo()!, this.tipoId())));
  protected readonly b = signal<Politica>({} as Politica);
  protected readonly PRIMERA_CLAVE: { id: 'enlace' | 'documento'; t: string; d: string }[] = [
    { id: 'enlace', t: 'Enlace al correo', d: 'Le llega un enlace de un solo uso para crearla. Vence en 24 h. Es lo más seguro.' },
    { id: 'documento', t: 'Su número de documento', d: 'Ingresa con su documento como contraseña temporal, confirma con el doble factor y debe cambiarla al entrar. Vence en 72 h.' },
  ];
  protected readonly nombre = computed(() => nombreTipo(this.tipoId()));
  protected readonly puedePublicar = computed(() => this.vig.contexto().permisos.has('politicas.publicar'));
  protected readonly rolNombre = computed(() => this.vig.contexto().rolNombre);
  protected readonly puedeSerOficial = computed(() => this.seg.opciones(this.idp.personaActual()?.sub ?? '', 'consola').some((o) => o.perfil === 'p-seg-oficial'));
  protected readonly cambios = computed(() => (this.actual() && this.b().tipo ? diferencias(this.actual()!, this.b()) : []));
  protected readonly impacto = computed(() => this.idp.impacto(this.tipoId(), this.b()));
  protected readonly versiones = computed(() => this.idp.versionesDe(this.tipoId()));
  protected readonly opcionesVersion = computed<OpcionSelector[]>(() => this.versiones().map((v, i) => ({ valor: String(v.version), etiqueta: `v${v.version}`, detalle: i === 0 ? 'Vigente' : fecha(v.publicada) })));
  protected readonly historial = computed(() => {
    const vs = this.versiones();
    return vs.map((v, i) => ({ v, vigente: i === 0, inicial: !vs[i + 1], cambios: vs[i + 1] ? diferencias(vs[i + 1], v) : [] }));
  });
  protected readonly comparacion = computed(() => {
    const vs = this.versiones();
    const a = vs.find((v) => v.version === this.desde());
    const b = vs.find((v) => v.version === this.hasta());
    if (!a || !b) return [];
    const vb = valorPolitica(b);
    return valorPolitica(a).map((x, k) => ({ campo: x.campo, antes: x.valor, despues: vb[k].valor, cambio: x.valor !== vb[k].valor }));
  });
  protected readonly resumenComparacion = computed(() => {
    const n = this.comparacion().filter((f) => f.cambio).length;
    if (this.desde() === this.hasta()) return 'Elegiste la misma versión en ambos lados.';
    return n ? `${n} ${n === 1 ? 'campo cambió' : 'campos cambiaron'} entre la v${this.desde()} y la v${this.hasta()}.` : `No hay diferencias entre la v${this.desde()} y la v${this.hasta()}.`;
  });

  ngOnInit(): void {
    const a = this.actual();
    if (!a) {
      void this.router.navigateByUrl(MIGA_TIPOS.url);
      return;
    }
    this.b.set({ ...structuredClone(a), primeraClave: a.primeraClave ?? 'enlace' });
    const vs = this.versiones();
    this.hasta.set(a.version);
    this.desde.set(vs[1]?.version ?? a.version);
    this.fijarTitulo();
  }
  private fijarTitulo(): void {
    this.ui.fijar(this.nombre(), [MIGA_ADMIN, { t: 'Catálogos generales', url: '/admin/catalogos' }, MIGA_TIPOS, { t: this.nombre() }]);
  }
  protected renombrar(): void {
    try {
      const t = this.seg.renombrarTipoUsuario(this.tipoId(), this.nombreNuevo() ?? '', this.vig.actor()!);
      this.nombreNuevo.set(null);
      this.fijarTitulo();
      this.ui.avisar(`Ahora se llama ${t.nombre}.`, 'ok');
    } catch (e) {
      this.ui.avisar((e as Error).message, 'peligro');
    }
  }
  protected alternarTipo(motivo: string): void {
    try {
      const activo = this.seg.alternarTipoUsuario(this.tipoId(), motivo, this.vig.actor()!);
      this.cambiando.set(false);
      const n = this.personas();
      this.ui.avisar(activo ? `${this.nombre()} vuelve a ofrecerse.` : `${this.nombre()} ya no se ofrece a usuarios nuevos.${n ? ' Quienes lo tienen lo conservan.' : ''}`, activo ? 'ok' : 'info');
    } catch (e) {
      this.ui.avisar((e as Error).message, 'peligro');
    }
  }
  protected fh(t: number): string {
    return fechaHora(t);
  }
  protected valores(p: Politica) {
    return valorPolitica(p);
  }
  protected alternar(v: number): void {
    this.abierta.update((x) => (x === v ? null : v));
  }
  protected compararCon(v: number): void {
    this.desde.set(v);
    this.hasta.set(this.actual()!.version);
    document.getElementById('comparar')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  protected restaurar(v: Politica): void {
    const a = this.actual()!;
    const { version: _v, publicada: _p, autor: _a, sustento: _s, tipo: _t, ...valores } = v;
    const antes = valores.dobleFactor;
    this.b.set(conReglaDocumento({ ...structuredClone(a), ...structuredClone(valores) }));
    this.subioFactor.set(antes !== this.b().dobleFactor);
    this.restaurando.set(v.version);
    this.sustento = `Se restauran los valores de la versión ${v.version}.`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    this.ui.avisar(`Cargaste los valores de la v${v.version}. Revisa y publica para que rijan.`, 'info');
  }
  protected descartar(): void {
    this.b.set({ ...structuredClone(this.actual()!), primeraClave: this.actual()!.primeraClave ?? 'enlace' });
    this.restaurando.set(null);
    this.subioFactor.set(false);
    this.sustento = '';
    this.error.set('');
  }
  protected cambiar<K extends keyof Politica>(k: K, v: Politica[K]): void {
    const subio = k === 'primeraClave' && v === 'documento' && this.b().dobleFactor !== 'obligatorio';
    this.b.update((p) => conReglaDocumento({ ...p, [k]: v }));
    if (k === 'primeraClave') this.subioFactor.set(subio);
  }
  /** Si la regla del documento no deja cambiarlo (por ejemplo, forzado desde F12), los botones vuelven a mostrar el valor real. */
  protected elegirFactor(v: Politica['dobleFactor'], ev: Event): void {
    this.cambiar('dobleFactor', v);
    const grupo = (ev.target as HTMLInputElement).closest('fieldset')?.querySelectorAll<HTMLInputElement>('input[name=df]') ?? [];
    for (const r of grupo) r.checked = r.value === this.b().dobleFactor;
  }
  protected metodo(m: 'correo' | 'app'): void {
    const l = this.b().metodos;
    this.cambiar('metodos', l.includes(m) ? l.filter((x) => x !== m) : [...l, m]);
  }
  protected continuar(): void {
    this.error.set('');
    const p = this.b();
    if (!p.metodos.length) return this.error.set('Elige al menos un método de segundo factor.');
    if (p.primeraClave === 'documento' && p.dobleFactor !== 'obligatorio') return this.error.set('Si la primera contraseña es el número de documento, el doble factor tiene que ser obligatorio.');
    if (p.inactividadMin >= p.sesionMin) return this.error.set('La inactividad debe ser menor que la duración de la sesión.');
    if (this.sustento.trim().length < 10) return this.error.set('Escribe el sustento (al menos 10 caracteres).');
    const { version: _v, publicada: _p, autor: _a, ...resto } = p;
    const borrador: BorradorPolitica = { politica: { ...resto, sustento: this.sustento.trim() }, cerrarSesiones: this.cerrarSesiones };
    void this.router.navigateByUrl(this.acc.url('publicar-politica', this.borradores.guardar('politica', borrador)));
  }
}

// =====================================================================
// Sesiones activas
// =====================================================================
type Presencia = 'linea' | 'inactiva' | 'sinsenal' | 'anulando';
type VistaSesion = 'todas' | 'linea' | 'inactivas' | 'sinsenal';
/** Minutos sin actividad a partir de los cuales una sesión abierta se ve como inactiva. */
const EN_LINEA_MIN = 5;
const VISTAS_SESION: { id: VistaSesion; t: string }[] = [
  { id: 'todas', t: 'Todas' },
  { id: 'linea', t: 'En línea' },
  { id: 'inactivas', t: 'Inactivas' },
  { id: 'sinsenal', t: 'Sin señal' },
];

@Component({
  selector: 'app-sesiones',
  imports: [Encabezado, Tabla, Cifra],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado titulo="Sesiones activas" sub="Quién está conectado ahora y desde dónde. Puedes anular una sesión o todas las de una persona; los aplicativos se enteran por la lista de anulaciones." />

    <div class="escalonar mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
      <app-cifra etiqueta="En línea ahora" [valor]="cifras().linea" icono="red" tono="ok" url="/admin/sesiones" [q]="{ vista: 'linea' }" [nota]="'Con actividad en los últimos ' + EN_LINEA_MIN + ' min'" />
      <app-cifra etiqueta="Inactivas" [valor]="cifras().inactivas" icono="pausa" tono="aviso" url="/admin/sesiones" [q]="{ vista: 'inactivas' }" nota="Abiertas, pero sin actividad reciente" />
      <app-cifra etiqueta="Sin señal" [valor]="cifras().sinSenal" icono="movil" tono="info" url="/admin/sesiones" [q]="{ vista: 'sinsenal' }" nota="App de campo sin conexión" />
      <app-cifra etiqueta="Personas conectadas" [valor]="cifras().personas" icono="usuarios" tono="marca" url="/admin/sesiones" [q]="{ vista: 'todas' }" [nota]="cifras().total + (cifras().total === 1 ? ' sesión abierta' : ' sesiones abiertas')" />
    </div>

    <div class="mt-4">
      <app-tabla [filas]="filas()" [columnas]="columnas" [idFila]="idFila" [acciones]="acciones" buscador="Buscar por persona o dispositivo" ordenInicial="actividad" [descendente]="true" [vacio]="vacio()" (accion)="alAccion($event)" (abrir)="verPersona($event)">
        <div filtros class="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar sesiones">
          @for (v of VISTAS; track v.id) {
            <button type="button" class="chip-filtro" [class.activo]="vistaSel() === v.id" [attr.aria-pressed]="vistaSel() === v.id" (click)="vistaSel.set(v.id)">
              {{ v.t }} <span class="num opacity-70">{{ conteo(v.id) }}</span>
            </button>
          }
        </div>
      </app-tabla>
    </div>
  `,
})
export class Sesiones implements OnInit {
  private readonly idp = inject(Idp);
  private readonly acc = inject(Acciones);
  private readonly refs = inject(Refs);
  private readonly router = inject(Router);
  private readonly ui = inject(Interfaz);
  private readonly reloj = inject(Reloj);
  protected readonly EN_LINEA_MIN = EN_LINEA_MIN;
  protected readonly VISTAS = VISTAS_SESION;
  /** Filtro pedido por la dirección (?vista=linea), p. ej. al tocar una tarjeta. */
  readonly vista = input<string>();
  protected readonly vistaSel = linkedSignal<VistaSesion>(() => (VISTAS_SESION.some((v) => v.id === this.vista()) ? (this.vista() as VistaSesion) : 'todas'));
  /** Avanza cada 15 s: la presencia se actualiza sola sin recalcular la tabla cada segundo. */
  private readonly tic = computed(() => Math.floor(this.reloj.ahoraSig() / 15_000));
  private readonly abiertas = computed(() => {
    this.tic();
    return this.idp.sesiones().filter((s) => s.estado === 'activa');
  });
  protected readonly cifras = computed(() => {
    const l = this.abiertas();
    const p = l.map((s) => this.presencia(s));
    return {
      total: l.length,
      linea: p.filter((x) => x === 'linea').length,
      inactivas: p.filter((x) => x === 'inactiva').length,
      sinSenal: p.filter((x) => x === 'sinsenal').length,
      personas: new Set(l.map((s) => s.sub)).size,
    };
  });
  protected readonly filas = computed(() => this.abiertas().filter((s) => this.enVista(s, this.vistaSel())));
  protected readonly vacio = computed(() => (this.vistaSel() === 'todas' ? 'No hay sesiones abiertas.' : 'No hay sesiones con este filtro.'));
  protected readonly idFila = (s: Sesion) => s.sid;
  protected readonly columnas: Columna<Sesion>[] = [
    { id: 'persona', titulo: 'Persona', valor: (s) => this.idp.identidad(s.sub)?.nombre ?? '—', sub: (s) => (s.sid === this.idp.sid() ? 'Tú · esta sesión' : nombreTipo(this.idp.identidad(s.sub)?.tipo ?? 'personal_pae')), movil: true, orden: (s) => this.idp.identidad(s.sub)?.nombre ?? '' },
    { id: 'estado', titulo: 'Estado', valor: (s) => this.textoPresencia(s), tono: (s) => this.tonoPresencia(s), movil: true, orden: (s) => ['linea', 'inactiva', 'anulando', 'sinsenal'].indexOf(this.presencia(s)) },
    { id: 'actividad', titulo: 'Última actividad', valor: (s) => hace(s.ultimaActividad, this.reloj.ahora()), orden: (s) => s.ultimaActividad },
    { id: 'dispositivo', titulo: 'Dispositivo', valor: (s) => s.dispositivo, sub: (s) => s.ip, movil: true },
    { id: 'inicio', titulo: 'Inicio', valor: (s) => hace(s.inicio, this.reloj.ahora()), orden: (s) => s.inicio },
    { id: 'amr', titulo: 'Cómo ingresó', valor: (s) => describirAmr(s.amr) },
    { id: 'vence', titulo: 'Vence', valor: (s) => fechaHora(s.venceMax), orden: (s) => s.venceMax },
    { id: 'apps', titulo: 'Aplicativos', valor: (s) => s.clientes.map((c) => this.idp.cliente(c)?.nombre ?? c).join(', ') || '—' },
  ];
  protected readonly acciones = (s: Sesion): ItemMenu[] => [
    { id: 'persona', etiqueta: 'Ver persona', icono: 'usuario' },
    ...(s.anulacionPendiente ? [{ id: 'reconectar', etiqueta: 'Simular reconexión', icono: 'red' }] : []),
    { id: 'anular-sesion', etiqueta: 'Anular esta sesión', icono: 'x', tono: 'peligro' as const, deshabilitado: s.sid === this.idp.sid() },
    { id: 'cerrar-sesiones', etiqueta: 'Anular todas sus sesiones', icono: 'salir', tono: 'peligro' as const, deshabilitado: s.sub === this.idp.personaActual()?.sub },
  ];
  ngOnInit(): void {
    this.ui.fijar('Sesiones activas', [MIGA_ADMIN, { t: 'Sesiones activas' }]);
  }
  /** En línea: actividad en los últimos minutos. Inactiva: abierta pero quieta. Sin señal: app de campo desconectada. */
  private presencia(s: Sesion): Presencia {
    if (s.anulacionPendiente) return 'anulando';
    if (s.sinSenal) return 'sinsenal';
    return this.reloj.ahora() - s.ultimaActividad < EN_LINEA_MIN * MIN ? 'linea' : 'inactiva';
  }
  private textoPresencia(s: Sesion): string {
    switch (this.presencia(s)) {
      case 'linea':
        return 'En línea';
      case 'inactiva':
        return `Inactiva · ${hace(s.ultimaActividad, this.reloj.ahora())}`;
      case 'sinsenal':
        return 'Sin señal';
      default:
        return 'Anulación pendiente';
    }
  }
  private tonoPresencia(s: Sesion): Tono {
    const p = this.presencia(s);
    return p === 'linea' ? 'ok' : p === 'sinsenal' ? 'neutra' : 'aviso';
  }
  private enVista(s: Sesion, v: VistaSesion): boolean {
    const p = this.presencia(s);
    return v === 'todas' || (v === 'linea' && p === 'linea') || (v === 'inactivas' && p === 'inactiva') || (v === 'sinsenal' && p === 'sinsenal');
  }
  protected conteo(v: VistaSesion): number {
    return this.abiertas().filter((s) => this.enVista(s, v)).length;
  }
  private readonly origenes = inject(Origenes);
  protected verPersona(s: Sesion): void {
    this.origenes.verPersona(s.sub);
  }
  protected alAccion(e: { id: string; fila: Sesion }): void {
    if (e.id === 'persona') return this.verPersona(e.fila);
    void this.router.navigateByUrl(this.origenes.conVolver(this.acc.url(e.id, e.id === 'cerrar-sesiones' ? e.fila.sub : e.fila.sid)));
  }
}

// =====================================================================
// Bitácora
// =====================================================================
@Component({
  selector: 'app-bitacora',
  imports: [Encabezado, Tabla, Icono, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado titulo="Bitácora" [sub]="vig.contexto().rol === 'organizador' ? 'Eventos de ' + vig.contexto().unidad + '.' : 'Ingresos, salidas, fallidos, bloqueos y cambios. Solo se agrega: no se edita ni se borra.'">
      <button type="button" class="btn" (click)="exportar()"><app-icono n="descargar" [tam]="16" /> Exportar CSV</button>
    </app-encabezado>
    <p class="mt-3 flex items-center gap-2 text-[12.5px]" [class]="sinCodigos() ? 'text-emerald-700' : 'text-red-700'"><app-icono [n]="sinCodigos() ? 'escudo-check' : 'alerta'" [tam]="15" />{{ sinCodigos() ? 'Comprobado: ningún código de doble factor enviado aparece en la bitácora.' : 'Atención: se encontró un código en la bitácora.' }}</p>
    <div class="mt-3">
      <app-tabla [filas]="filas()" [columnas]="columnas" [idFila]="idFila" buscador="Buscar en el detalle, persona o aplicativo" ordenInicial="t" [descendente]="true" [porPagina]="25" [exportar]="null" vacio="No hay eventos con este filtro.">
        <div filtros class="flex w-full flex-wrap gap-2 sm:w-auto">
          <app-selector class="w-full sm:w-60" [compacto]="true" [opciones]="opcionesTipo" placeholder="Todos los eventos" etiqueta="Filtrar por tipo de evento" [valor]="tipo()" (valorChange)="tipo.set($event)" />
          <app-selector class="w-full sm:w-44" [compacto]="true" [opciones]="opcionesResultado" placeholder="Todo resultado" etiqueta="Filtrar por resultado" [valor]="resultado()" (valorChange)="resultado.set($event)" />
        </div>
      </app-tabla>
    </div>
  `,
})
export class BitacoraPagina implements OnInit {
  private readonly bitacora = inject(Bitacora);
  private readonly buzon = inject(Buzon);
  private readonly ui = inject(Interfaz);
  protected readonly vig = inject(Vigilante);
  protected readonly tipo = signal('');
  protected readonly resultado = signal('');
  protected readonly opcionesTipo: OpcionSelector[] = Object.entries(ETIQUETA_EVENTO).map(([valor, etiqueta]) => ({ valor, etiqueta })).sort((a, b) => a.etiqueta.localeCompare(b.etiqueta));
  protected readonly opcionesResultado: OpcionSelector[] = [
    { valor: 'ok', etiqueta: 'Correcto' },
    { valor: 'fallido', etiqueta: 'Fallido' },
    { valor: 'denegado', etiqueta: 'Denegado' },
  ];
  private readonly base = computed(() => {
    const c = this.vig.contexto();
    const e = this.bitacora.eventos();
    return c.rol === 'organizador' ? e.filter((x) => x.unidad === c.unidad) : e;
  });
  protected readonly filas = computed(() => this.base().filter((e) => (!this.tipo() || e.tipo === this.tipo()) && (!this.resultado() || e.resultado === this.resultado())));
  protected readonly sinCodigos = computed(() => {
    const codigos = this.buzon.correos().map((c) => c.codigo).filter((c): c is string => !!c);
    const texto = JSON.stringify(this.bitacora.eventos());
    return !codigos.some((c) => texto.includes(c));
  });
  protected readonly idFila = (e: Evento) => e.id;
  protected readonly columnas: Columna<Evento>[] = [
    { id: 't', titulo: 'Fecha', valor: (e) => fechaHora(e.t), orden: (e) => e.t, movil: true },
    { id: 'tipo', titulo: 'Evento', valor: (e) => ETIQUETA_EVENTO[e.tipo], tono: (e) => (e.resultado === 'denegado' ? 'peligro' : (TONO_EVENTO[e.tipo] as Tono)), movil: true },
    { id: 'quien', titulo: 'Sobre', valor: (e) => e.sujeto ?? e.actor, sub: (e) => (e.sujeto && e.sujeto !== e.actor ? `por ${e.actor}` : (e.unidad ?? '')), movil: true },
    { id: 'detalle', titulo: 'Detalle', valor: (e) => e.detalle, sub: (e) => (e.antes || e.despues ? `${e.antes ?? '—'} → ${e.despues ?? '—'}` : '') },
    { id: 'app', titulo: 'Aplicativo', valor: (e) => e.aplicativo ?? '—' },
    { id: 'origen', titulo: 'Origen', valor: (e) => e.ip ?? '—', sub: (e) => e.dispositivo ?? '' },
    { id: 'resultado', titulo: 'Resultado', valor: (e) => ({ ok: 'Correcto', fallido: 'Fallido', denegado: 'Denegado' })[e.resultado], tono: (e) => (e.resultado === 'ok' ? 'ok' : 'peligro') },
  ];
  ngOnInit(): void {
    this.ui.fijar('Bitácora', [MIGA_ADMIN, { t: 'Bitácora' }]);
  }
  protected exportar(): void {
    const esc = (v: string) => `"${v.replaceAll('"', '""')}"`;
    const filas = [['fecha', 'evento', 'actor', 'sujeto', 'unidad', 'aplicativo', 'ip', 'resultado', 'detalle'], ...this.filas().map((e) => [new Date(e.t).toISOString(), e.tipo, e.actor, e.sujeto ?? '', e.unidad ?? '', e.aplicativo ?? '', e.ip ?? '', e.resultado, e.detalle])];
    const blob = new Blob([filas.map((f) => f.map(esc).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'bitacora-sgi-pae.csv';
    a.click();
    URL.revokeObjectURL(a.href);
    this.ui.avisar(`Se exportaron ${this.filas().length} eventos.`, 'ok');
  }
}
