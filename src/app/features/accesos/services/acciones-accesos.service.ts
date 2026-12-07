import { inject, Injectable } from '@angular/core';
import { BorradoresService } from '@core/navegacion/borradores.service';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { RefsService } from '@core/navegacion/refs.service';
import { volverSeguro } from '@core/navegacion/volver.util';
import { fecha } from '@core/tiempo/fechas.util';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { DefAccion } from '@features/confirmaciones/models/accion.model';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { NOMBRE_PERMISO_DELEGADO } from '@features/responsables/data/permisos-delegados.data';
import { PermisosDelegados } from '@features/responsables/models/delegacion.model';
import { ResponsablesService } from '@features/responsables/services/responsables.service';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { ambitoDe } from '@features/unidades/utils/unidad.util';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { VistaPersonaService } from '@features/usuarios/services/vista-persona.service';
import { BorradorAcceso, BorradorAccesos, BorradorRenovacion } from '../models/borradores-acceso.model';
import { ambitoTexto } from '@features/responsables/utils/ambito.util';
import { AccesosService } from './accesos.service';
import { ConsultaAccesosService } from './consulta-accesos.service';

@Injectable({ providedIn: 'root' })
export class AccionesAccesosService {
  private readonly borradoresService = inject(BorradoresService);
  private readonly vistaPersonaService = inject(VistaPersonaService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly permisosService = inject(PermisosService);
  private readonly responsablesService = inject(ResponsablesService);
  private readonly accesosService = inject(AccesosService);
  private readonly refsService = inject(RefsService);
  private readonly consultaAccesosService = inject(ConsultaAccesosService);
  private readonly sesionesService = inject(SesionesService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  private permisosTexto(p: PermisosDelegados): string {
    return (Object.keys(p) as (keyof PermisosDelegados)[])
      .filter((k) => p[k])
      .map((k) => NOMBRE_PERMISO_DELEGADO[k])
      .join('; ');
  }

  private datosResponsable(b: BorradorAccesos): [string, string][] {
    const r = b.responsable;
    if (!r) return [];
    return [
      ['Ámbito (unidades que atenderá)', ambitoTexto(r)],
      ['Podrá', this.permisosTexto(r.permisos) || 'Solo ver'],
      ['Con estos tipos', this.tiposUsuarioService.nombres(r.tipos)],
      ...(r.permisos.asignarAccesos
        ? ([
            [
              'Accesos que podrá dar',
              r.apps
                .map((a) => {
                  const ps = (r.perfiles ?? []).map((x) => this.perfilesService.perfil(x)).filter((p) => p?.app === a);
                  const nombres = ps.length ? ps.map((p) => p!.nombre).join(', ') : 'todos sus perfiles';
                  return `${this.consultaAplicativosService.nombreApp(a)} (${nombres})`;
                })
                .join('; '),
            ],
          ] as [string, string][])
        : []),
      ['Responsable hasta', fecha(r.hasta)],
    ];
  }

  private consecuenciasResponsable(b: BorradorAccesos): string[] {
    const r = b.responsable;
    if (!r) return [];
    return [
      `Atenderá solo a la gente de ${ambitoTexto(r)} con estos tipos: ${this.tiposUsuarioService.nombres(r.tipos)}.`,
      ...(r.permisos.crear ? ['Las altas que registre quedan por aprobar por un administrador.'] : []),
    ];
  }

  private vistaSoloResponsable(b: BorradorAccesos) {
    const persona = this.consultaUsuariosService.identidad(b.subs[0])?.nombre ?? 'la persona';
    return {
      titulo: `Nombrar a ${persona} responsable de accesos`,
      descripcion: 'No recibe perfiles nuevos: solo podrá administrar a la gente de su unidad con lo que marcaste.',
      objeto: {
        titulo: persona,
        subtitulo: ambitoTexto(b.responsable!),
        datos: [...this.datosResponsable(b), ...(b.motivo ? [['Motivo', b.motivo]] : [])] as [string, string][],
      },
      consecuencias: [...this.consecuenciasResponsable(b), 'Puedes cambiarlo o quitarlo desde su ficha.'],
      motivo: false,
      confirmar: 'Nombrar responsable',
      tono: 'primario' as const,
      icono: 'usuario-mas',
      migas: [MIGA_ADMIN, { t: 'Accesos', url: '/admin/accesos' }, { t: 'Dar acceso', url: '/admin/accesos/dar' }, { t: 'Confirmar' }],
      volver: volverSeguro(b.volverA) ?? '/admin/accesos/dar',
    };
  }

  readonly acciones: Record<string, DefAccion> = {
    'dar-acceso': {
      tipoRef: 'borrador',
      permiso: 'accesos.asignar',
      vista: (id) => {
        const b = this.borradoresService.leer<BorradorAcceso>(id, 'acceso');
        const p = b ? this.vistaPersonaService.persona(b.sub) : null;
        const perfil = b ? this.perfilesService.perfil(b.perfil) : undefined;
        if (!b || !p || !perfil) return null;
        return {
          titulo: `Dar acceso a ${p.i.nombre}`,
          descripcion: `Perfil ${perfil.nombre} en ${this.consultaAplicativosService.nombreApp(perfil.app)}, ámbito ${b.ambito}.`,
          objeto: p.objeto,
          consecuencias: [
            'El aplicativo aparecerá en su lanzador.',
            'No cambia su credencial: el permiso se lee en cada acción.',
            ...(perfil.privilegiado ? ['Es un perfil del sistema de seguridad: se le exigirá aplicación autenticadora (RQ-AUT-03).'] : []),
          ],
          motivo: false,
          confirmar: 'Dar acceso',
          tono: 'primario',
          icono: 'llave',
          migas: [...p.migas, { t: 'Dar acceso' }],
          volver: p.volver,
        };
      },
      autorizado: (id, a) => {
        const b = this.borradoresService.leer<BorradorAcceso>(id, 'acceso');
        const i = b ? this.consultaUsuariosService.identidad(b.sub) : undefined;
        const perfil = b ? this.perfilesService.perfil(b.perfil) : undefined;
        if (!b || !i || !perfil || !this.permisosService.puede(a, 'accesos.asignar', i)) return false;
        const c = this.permisosService.contexto(a);
        if (c.rol === 'organizador') return this.responsablesService.delegable(c.delegacion, perfil.id) && c.unidades!.includes(b.ambito);
        if (perfil.privilegiado) return c.rol === 'oficial';
        return true;
      },
      ejecutar: async (id, _m, actor) => {
        const b = this.borradoresService.leer<BorradorAcceso>(id, 'acceso')!;
        this.accesosService.asignar(b.sub, b.perfil, b.ambito, actor);
        this.borradoresService.borrar(id);
        return { mensaje: 'Acceso otorgado.', ir: `/admin/identidades/${this.refsService.de('identidad', b.sub)}` };
      },
    },
    'quitar-acceso': {
      tipoRef: 'asignacion',
      permiso: 'accesos.asignar',
      vista: (id) => {
        const a = this.consultaAccesosService.asignacion(id);
        const p = a ? this.vistaPersonaService.persona(a.sub) : null;
        const perfil = a ? this.perfilesService.perfil(a.perfil) : undefined;
        if (!a || !p || !perfil) return null;
        return {
          titulo: `Quitar un acceso a ${p.i.nombre}`,
          descripcion: `Perfil ${perfil.nombre} en ${a.ambito}.`,
          objeto: p.objeto,
          consecuencias: [
            'Su siguiente acción en ese aplicativo se niega, aunque su credencial siga vigente (RQ-AUT-10).',
            'Queda en la bitácora con tu nombre.',
          ],
          motivo: true,
          confirmar: 'Quitar acceso',
          tono: 'peligro',
          icono: 'prohibido',
          migas: [...p.migas, { t: 'Quitar acceso' }],
          volver: p.volver,
        };
      },
      autorizado: (id, actorSub) => {
        const a = this.consultaAccesosService.asignacion(id);
        const i = a ? this.consultaUsuariosService.identidad(a.sub) : undefined;
        const perfil = a ? this.perfilesService.perfil(a.perfil) : undefined;
        if (!a || !i || !perfil || !this.permisosService.puede(actorSub, 'accesos.asignar', i)) return false;
        const c = this.permisosService.contexto(actorSub);
        if (c.rol === 'organizador') return this.responsablesService.delegable(c.delegacion, perfil.id) && c.unidades!.includes(a.ambito);
        if (perfil.privilegiado) return c.rol === 'oficial';
        return true;
      },
      ejecutar: async (id, _m, actor) => {
        const a = this.consultaAccesosService.asignacion(id)!;
        this.accesosService.quitar(id, actor);
        return { mensaje: 'Acceso retirado.', ir: `/admin/identidades/${this.refsService.de('identidad', a.sub)}` };
      },
    },
    'dar-accesos': {
      tipoRef: 'borrador',
      permiso: 'accesos.asignar',
      vista: (id) => {
        const b = this.borradoresService.leer<BorradorAccesos>(id, 'accesos');
        const ps = (b?.perfiles ?? []).map((x) => this.perfilesService.perfil(x)).filter((x): x is NonNullable<typeof x> => !!x);
        if (!b || ps.length !== b.perfiles.length) return null;
        if (!ps.length) return b.responsable && b.modo === 'una' ? this.vistaSoloResponsable(b) : null;
        const actor = this.sesionesService.personaActual()?.sub ?? '';
        const porPerfil = ps.map((p) => this.accesosService.revisarDestinos(p.id, b.subs, b.ambito, actor));
        const estadoDe = (k: number) =>
          porPerfil.some((r) => r[k]?.estado === 'dar') ? 'dar' : porPerfil.some((r) => r[k]?.estado === 'no') ? 'no' : 'ya';
        const estados = b.subs.map((_, k) => estadoDe(k));
        const dar = estados.filter((x) => x === 'dar').length;
        const accesos = porPerfil.reduce((n, r) => n + r.filter((x) => x.estado === 'dar').length, 0);
        const appDe = (clientId: string) => this.consultaAplicativosService.nombreApp(clientId);
        const apps = [...new Set(ps.map((p) => appDe(p.app)))];
        const y = (l: string[]) => l.join(', ').replace(/, (?=[^,]*$)/, ' y ');
        const nombres = y(ps.map((p) => p.nombre));
        const varios = ps.length > 1;
        const persona = this.consultaUsuariosService.identidad(b.subs[0])?.nombre ?? 'la persona';
        const quien =
          b.modo === 'grupo' && b.grupo
            ? `${this.tiposUsuarioService.nombres(b.grupo.tipos) || 'Todos los tipos'} · ${b.grupo.unidades.join(', ') || 'todas las unidades'}`
            : b.modo === 'una'
              ? persona
              : `${b.subs.length} personas elegidas`;
        return {
          titulo:
            b.modo === 'una'
              ? `Dar ${varios ? `${ps.length} perfiles` : ps[0].nombre} a ${persona}`
              : `Dar ${varios ? `${ps.length} perfiles` : ps[0].nombre} a ${dar} ${dar === 1 ? 'persona' : 'personas'}`,
          descripcion: `${apps.length === 1 ? 'Aplicativo' : 'Aplicativos'} ${y(apps)}. Todo queda en la bitácora, persona por persona.`,
          objeto: {
            titulo: varios ? nombres : `${apps[0]} · ${ps[0].nombre}`,
            subtitulo: varios ? `En ${y(apps)}` : ps[0].descripcion,
            datos: [
              ['A quién', quien],
              ...(varios
                ? ([['Perfiles', apps.length === 1 ? nombres : ps.map((p) => `${p.nombre} (${appDe(p.app)})`).join(', ')]] as [
                    string,
                    string,
                  ][])
                : []),
              ['Recibirán acceso', String(dar)],
              ...(varios ? ([['Accesos en total', String(accesos)]] as [string, string][]) : []),
              [varios ? 'Ya los tenían (se omiten)' : 'Ya lo tenían (se omiten)', String(estados.filter((x) => x === 'ya').length)],
              ['No pueden recibirlo', String(estados.filter((x) => x === 'no').length)],
              [
                'Ámbito',
                b.ambito === 'propia'
                  ? b.modo === 'una'
                    ? ambitoDe(this.consultaUsuariosService.identidad(b.subs[0])?.unidad ?? '') || 'Su unidad'
                    : 'La unidad de cada persona'
                  : b.ambito,
              ],
              ['Vence', b.hasta ? fecha(b.hasta) : 'Sin fecha de fin'],
              ...this.datosResponsable(b),
              ['Motivo', b.motivo],
            ],
          },
          consecuencias: [
            ...this.consecuenciasResponsable(b),
            apps.length === 1
              ? 'El aplicativo aparecerá en su lanzador la próxima vez que entren.'
              : 'Los aplicativos aparecerán en su lanzador la próxima vez que entren.',
            ...(b.grupo?.automatica
              ? [
                  `Quien se registre después en este grupo ${varios ? 'los recibirá solos' : 'lo recibirá solo'}, sin que nadie lo haga a mano.`,
                ]
              : []),
            ...(b.hasta ? [`El ${fecha(b.hasta)} el acceso deja de valer solo. Antes, se puede renovar.`] : []),
            'Si te equivocas, puedes quitarlo a todos de una vez desde Accesos.',
          ],
          motivo: false,
          confirmar: b.modo === 'una' ? (varios ? 'Dar accesos' : 'Dar acceso') : `Dar acceso a ${dar}`,
          tono: 'primario',
          icono: 'llave',
          migas: [MIGA_ADMIN, { t: 'Accesos', url: '/admin/accesos' }, { t: 'Dar acceso', url: '/admin/accesos/dar' }, { t: 'Confirmar' }],
          volver:
            volverSeguro(b.volverA) ?? (b.ficha && b.persona ? `/admin/accesos/dar?modo=una&persona=${b.persona}` : '/admin/accesos/dar'),
        };
      },
      autorizado: (id, a) => {
        const b = this.borradoresService.leer<BorradorAccesos>(id, 'accesos');
        const c = this.permisosService.contexto(a);
        if (!b || !c.permisos.has('accesos.asignar')) return false;
        if (
          b.responsable &&
          (b.modo !== 'una' || !this.permisosService.puede(a, 'delegaciones', this.consultaUsuariosService.identidad(b.subs[0])))
        )
          return false;
        if (!b.perfiles?.length && !b.responsable) return false;
        return b.perfiles.every((x) => {
          const p = this.perfilesService.perfil(x);
          return !!p && !p.privilegiado && (c.rol !== 'organizador' || this.responsablesService.delegable(c.delegacion, p.id));
        });
      },
      ejecutar: async (id, _m, actor) => {
        const b = this.borradoresService.leer<BorradorAccesos>(id, 'accesos')!;
        const persona = this.consultaUsuariosService.identidad(b.subs[0])?.nombre ?? 'la persona';
        if (b.responsable) this.responsablesService.delegar({ sub: b.subs[0], ...b.responsable }, actor);
        if (!b.perfiles.length) {
          this.borradoresService.borrar(id);
          return {
            mensaje: `Listo: ${persona} es responsable de accesos de ${ambitoTexto(b.responsable!)}.`,
            ir: b.ficha ?? `/admin/identidades/${this.refsService.de('identidad', b.subs[0])}`,
          };
        }
        const r = this.accesosService.darVariosAccesos(b, actor);
        this.borradoresService.borrar(id);
        const varios = b.perfiles.length > 1;
        const reglas = r.reglas.length ? ` (${r.reglas.length === 1 ? 'grupo' : 'grupos'} ${r.reglas.join(', ')})` : '';
        return {
          mensaje:
            b.ficha && b.modo === 'una'
              ? `Listo: ${persona} ya tiene ${varios ? `${r.dados === 1 ? 'el acceso nuevo' : `los ${r.dados} accesos nuevos`}` : 'el acceso'}${b.responsable ? ` y es responsable de accesos de ${ambitoTexto(b.responsable)}` : ''}.`
              : `Se dio acceso a ${r.personas} ${r.personas === 1 ? 'persona' : 'personas'}${varios ? `: ${r.dados} accesos en total` : ''}${reglas}.`,
          ir: b.ficha ?? '/admin/accesos',
        };
      },
    },
    'renovar-acceso': {
      tipoRef: 'borrador',
      permiso: 'accesos.asignar',
      vista: (id) => {
        const b = this.borradoresService.leer<BorradorRenovacion>(id, 'renovacion');
        const a = b ? this.consultaAccesosService.asignacion(b.aid) : undefined;
        const p = a ? this.vistaPersonaService.persona(a.sub) : null;
        const perfil = a ? this.perfilesService.perfil(a.perfil) : undefined;
        if (!b || !a || !p || !perfil) return null;
        return {
          titulo: `Renovar el acceso de ${p.i.nombre}`,
          descripcion: `Perfil ${perfil.nombre} en ${a.ambito}.`,
          objeto: {
            ...p.objeto,
            datos: [
              ['Perfil', perfil.nombre],
              ['Ámbito', a.ambito],
              ['Vencía', a.hasta ? fecha(a.hasta) : 'Sin fecha de fin'],
              ['Vencerá', b.hasta ? fecha(b.hasta) : 'Sin fecha de fin'],
            ],
          },
          consecuencias: ['La persona sigue con el acceso sin cortes.', 'Queda en la bitácora con el antes, el después y el motivo.'],
          motivo: true,
          confirmar: 'Renovar acceso',
          tono: 'primario',
          icono: 'reloj',
          migas: [MIGA_ADMIN, { t: 'Accesos', url: '/admin/accesos' }, { t: 'Renovar' }],
          volver: '/admin/accesos',
        };
      },
      autorizado: (id, a) => {
        const b = this.borradoresService.leer<BorradorRenovacion>(id, 'renovacion');
        const x = b ? this.consultaAccesosService.asignacion(b.aid) : undefined;
        const i = x ? this.consultaUsuariosService.identidad(x.sub) : undefined;
        if (!x || !i || !this.permisosService.puede(a, 'accesos.asignar', i)) return false;
        const c = this.permisosService.contexto(a);
        if (c.rol === 'organizador') return this.responsablesService.delegable(c.delegacion, x.perfil) && c.unidades!.includes(x.ambito);
        return !this.perfilesService.perfil(x.perfil)?.privilegiado || c.rol === 'oficial';
      },
      ejecutar: async (id, m, actor) => {
        const b = this.borradoresService.leer<BorradorRenovacion>(id, 'renovacion')!;
        this.accesosService.renovarAcceso(b.aid, b.hasta, m, actor);
        this.borradoresService.borrar(id);
        return { mensaje: 'Acceso renovado.', ir: '/admin/accesos' };
      },
    },
  };
}
