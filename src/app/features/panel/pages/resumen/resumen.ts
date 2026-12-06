import { ChangeDetectionStrategy, Component, computed, inject, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { RefsService } from '@core/navegacion/refs.service';
import { DIA, fecha } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { ConsultaAccesosService } from '@features/accesos/services/consulta-accesos.service';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { ConsultaConexionesService } from '@features/aplicativos/services/consulta-conexiones.service';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { LineaTiempo } from '@features/bitacora/components/linea-tiempo/linea-tiempo';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { PoliticasService } from '@features/politicas/services/politicas.service';
import { RevisionesService } from '@features/revisiones/services/revisiones.service';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { SolicitudesService } from '@features/solicitudes/services/solicitudes.service';
import { UnidadesService } from '@features/unidades/services/unidades.service';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { Cifra } from '@shared/ui/cifra/cifra';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Esqueleto } from '@shared/ui/esqueleto/esqueleto';
import { Icono } from '@shared/ui/icono/icono';
import { cargaInicial } from '@shared/utils/carga-inicial.util';

@Component({
  selector: 'app-resumen',
  imports: [Encabezado, Cifra, LineaTiempo, RouterLink, Icono, Esqueleto],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './resumen.html',
})
export class Resumen implements OnInit {
  private readonly permisosService = inject(PermisosService);
  private readonly sesionesService = inject(SesionesService);
  private readonly solicitudesService = inject(SolicitudesService);
  private readonly consultaAccesosService = inject(ConsultaAccesosService);
  private readonly revisionesService = inject(RevisionesService);
  private readonly politicasService = inject(PoliticasService);
  private readonly consultaConexionesService = inject(ConsultaConexionesService);
  private readonly unidadesService = inject(UnidadesService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly bitacoraService = inject(BitacoraService);
  private readonly interfazService = inject(InterfazService);
  private readonly relojService = inject(RelojService);
  private readonly refsService = inject(RefsService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);
  protected readonly vigilanteService = inject(VigilanteService);

  protected readonly listo = cargaInicial(380);
  private readonly visibles = computed(() => this.permisosService.visiblesPara(this.sesionesService.personaActual()?.sub ?? ''));
  protected readonly cifras = computed(() => {
    const v = this.visibles();
    const subs = new Set(v.map((i) => i.sub));
    return {
      activas: v.filter((i) => i.estado === 'activa' && !i.bloqueada).length,
      pendientes: v.filter((i) => i.estado === 'pendiente').length,
      accesos: this.solicitudesService
        .solicitudesVisibles(this.sesionesService.personaActual()?.sub ?? '')
        .filter((s) => s.estado === 'pendiente').length,
      bloqueadas: v.filter((i) => i.bloqueada).length,
      sesiones: this.sesionesService.sesiones().filter((s) => s.estado === 'activa' && subs.has(s.sub)).length,
    };
  });
  protected readonly eventos = computed(() => {
    const c = this.vigilanteService.contexto();
    const e = this.bitacoraService.eventos();
    return c.rol === 'organizador' ? e.filter((x) => x.unidad === c.unidad) : e;
  });
  protected readonly atencion = computed(() => {
    const c = this.vigilanteService.contexto();
    const l: { t: string; url: string; q?: Record<string, string>; icono: string; clase: string }[] = [];
    const k = this.cifras();
    const yo = this.sesionesService.personaActual()?.sub ?? '';
    const decidibles = this.solicitudesService
      .solicitudesVisibles(yo)
      .filter((s) => s.estado === 'pendiente' && this.solicitudesService.puedeDecidir(yo, s)).length;
    if (decidibles)
      l.push({
        t: `${decidibles} ${decidibles === 1 ? 'solicitud de acceso espera' : 'solicitudes de acceso esperan'} tu decisión`,
        url: '/admin/solicitudes',
        q: { vista: 'accesos' },
        icono: 'llave',
        clase: 'bg-sky-50 text-sky-700',
      });
    if (k.pendientes && c.permisos.has('identidades.aprobar'))
      l.push({
        t: `${k.pendientes} ${k.pendientes === 1 ? 'alta por aprobar' : 'altas por aprobar'}`,
        url: '/admin/solicitudes',
        q: { vista: 'altas' },
        icono: 'usuario-check',
        clase: 'bg-sky-50 text-sky-700',
      });
    if (c.permisos.has('accesos.asignar')) {
      const visibles = new Set(this.visibles().map((i) => i.sub));
      const acc = this.consultaAccesosService.accesosConEstado().filter((a) => visibles.has(a.sub));
      const pv = acc.filter((a) => a.vigencia === 'por_vencer').length;
      const ve = acc.filter((a) => a.vigencia === 'vencido').length;
      if (pv)
        l.push({
          t: `${pv} ${pv === 1 ? 'acceso vence' : 'accesos vencen'} en los próximos 15 días`,
          url: '/admin/accesos',
          q: { vista: 'por_vencer' },
          icono: 'reloj',
          clase: 'bg-amber-50 text-amber-700',
        });
      if (ve)
        l.push({
          t: `${ve} ${ve === 1 ? 'acceso vencido' : 'accesos vencidos'}: renueva o quita`,
          url: '/admin/accesos',
          q: { vista: 'vencidos' },
          icono: 'alerta',
          clase: 'bg-red-50 text-red-700',
        });
    }
    for (const m of this.revisionesService.porRevisarDe(yo))
      l.push({
        t: `Tienes ${m.items.length} ${m.items.length === 1 ? 'acceso' : 'accesos'} por revisar en ${m.revision.id}`,
        url: `/admin/revisiones/${this.refsService.de('revision', m.revision.id)}`,
        icono: 'escudo-check',
        clase: 'bg-sky-50 text-sky-700',
      });
    if (c.permisos.has('revisiones'))
      for (const r of this.revisionesService.revisiones().filter((x) => x.estado === 'abierta' && x.limite < this.relojService.ahora()))
        l.push({
          t: `${r.id} venció el plazo: ciérrala para aplicar lo decidido`,
          url: `/admin/revisiones/${this.refsService.de('revision', r.id)}`,
          icono: 'alerta',
          clase: 'bg-red-50 text-red-700',
        });
    if (k.bloqueadas)
      l.push({
        t: `${k.bloqueadas} ${k.bloqueadas === 1 ? 'cuenta bloqueada' : 'cuentas bloqueadas'}`,
        url: '/admin/identidades',
        q: { filtro: 'bloqueada' },
        icono: 'candado',
        clase: 'bg-red-50 text-red-700',
      });
    const inactivas = this.visibles().filter(
      (i) =>
        i.estado === 'activa' &&
        i.ultimoIngreso &&
        this.relojService.ahora() - i.ultimoIngreso > this.politicasService.politica(i.tipo).diasSinIngreso * DIA,
    ).length;
    if (inactivas)
      l.push({
        t: `${inactivas} sin ingresar hace más de 90 días`,
        url: '/admin/identidades',
        q: { filtro: 'activa' },
        icono: 'reloj',
        clase: 'bg-amber-50 text-amber-700',
      });
    if (c.permisos.has('cuentas')) {
      const fallan = this.consultaConexionesService.conFalla();
      if (fallan)
        l.push({
          t: `${fallan} ${fallan === 1 ? 'conexión entre sistemas falla' : 'conexiones entre sistemas fallan'}`,
          url: '/admin/aplicativos',
          q: { ver: 'cuentas' },
          icono: 'servidor',
          clase: 'bg-red-50 text-red-700',
        });
    }
    if (c.permisos.has('sesiones')) {
      const pend = this.sesionesService.sesiones().filter((s) => s.anulacionPendiente).length;
      if (pend)
        l.push({
          t: `${pend} anulación pendiente en dispositivo sin señal`,
          url: '/admin/sesiones',
          icono: 'red',
          clase: 'bg-amber-50 text-amber-700',
        });
    }
    return l;
  });
  protected readonly pasos = computed(() => {
    const uni = this.unidadesService.unidadesActivas();
    const apps = this.consultaAplicativosService.clientes().filter((c) => c.estado === 'activo').length;
    const perfiles = this.perfilesService.catalogo().filter((p) => p.app !== 'consola').length;
    const tipos = this.tiposUsuarioService.activos().length;
    const conGente = uni.filter((u) => ['sede', 'oficina', 'ut'].includes(u.tipo) && this.unidadesService.usoDe(u.nombre).personas > 0);
    const conOrg = conGente.filter((u) => this.unidadesService.usoDe(u.nombre).organizadores.length > 0).length;
    const cuentas = this.consultaUsuariosService.identidades().filter((i) => i.estado === 'activa').length;
    const accesos = this.consultaAccesosService.accesosConEstado();
    const revs = this.revisionesService.revisiones();
    const abierta = revs.find((r) => r.estado === 'abierta');
    const ultima = revs.find((r) => r.estado === 'cerrada');
    const revOk = !!abierta || (!!ultima && this.relojService.ahora() - (ultima.cerrada ?? 0) < 183 * DIA);
    const revEstado = abierta
      ? `${abierta.id} abierta · ${Math.round((abierta.items.filter((it) => this.revisionesService.estadoItem(it) !== 'pendiente').length / Math.max(1, abierta.items.length)) * 100)} % revisado`
      : ultima
        ? `Última: ${fecha(ultima.cerrada)}`
        : 'Aún no se hizo ninguna';
    return [
      {
        n: 1,
        t: 'Unidades',
        d: 'Todas las unidades: sede central, oficinas de la sede, UT, comités y empresas.',
        quien: 'Oficial o administrador',
        estado: `${uni.length} unidades activas`,
        ok: uni.length > 0,
        url: '/admin/unidades',
      },
      {
        n: 2,
        t: 'Tipos de usuario',
        d: 'Quiénes ingresan y con qué política: doble factor, duración de la sesión y bloqueo.',
        quien: 'Oficial de seguridad',
        estado: `${tipos} tipos con su política`,
        ok: tipos > 0,
        url: '/admin/politicas',
      },
      {
        n: 3,
        t: 'Aplicativos y perfiles',
        d: 'Cada sistema que usará el ingreso único y sus perfiles.',
        quien: 'Oficial o administrador',
        estado: `${apps} aplicativos · ${perfiles} perfiles`,
        ok: apps > 0 && perfiles > 0,
        url: '/admin/aplicativos',
      },
      {
        n: 4,
        t: 'Usuarios',
        d: 'Registrar a cada persona con sus datos y su cuenta: una por una o desde un archivo.',
        quien: 'Responsables de accesos y administradores',
        estado: `${cuentas} cuentas activas`,
        ok: cuentas > 1,
        url: '/admin/identidades',
      },
      {
        n: 5,
        t: 'Responsables de accesos',
        d: 'En la ficha de un usuario: qué podrá hacer y a quiénes de su unidad, para que registre a sus compañeros sin esperar a tecnología.',
        quien: 'Oficial o administrador',
        estado: `${conOrg} de ${conGente.length} unidades`,
        ok: conGente.length > 0 && conOrg === conGente.length,
        url: '/admin/organizadores',
      },
      {
        n: 6,
        t: 'Accesos',
        d: 'Dar a cada persona el perfil que necesita, en su ámbito y con vigencia: a una, a varias o a un grupo.',
        quien: 'Responsables de accesos y administradores',
        estado: `${accesos.length} accesos`,
        ok: accesos.length > 0,
        url: '/admin/accesos/dar',
      },
      {
        n: 7,
        t: 'Revisión periódica',
        d: 'Cada responsable confirma los accesos de su gente; lo que no se necesita, se quita. Cada 6 meses.',
        quien: 'Oficial de seguridad',
        estado: revEstado,
        ok: revOk,
        url: abierta
          ? `/admin/revisiones/${this.refsService.de('revision', abierta.id)}`
          : revOk
            ? '/admin/revisiones'
            : '/admin/revisiones/nueva',
      },
    ];
  });
  protected readonly pasosListos = computed(() => this.pasos().filter((p) => p.ok).length);

  ngOnInit(): void {
    this.interfazService.fijar('Resumen', [MIGA_ADMIN, { t: 'Resumen' }]);
  }
}
