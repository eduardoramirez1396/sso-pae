import { inject, Injectable } from '@angular/core';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { fecha } from '@core/tiempo/fechas.util';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { DefAccion, VistaConfirmacion } from '@features/confirmaciones/models/accion.model';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { ResponsablesService } from '@features/responsables/services/responsables.service';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { ConsultaAccesosService } from './consulta-accesos.service';
import { ReglasAccesoService } from './reglas-acceso.service';

@Injectable({ providedIn: 'root' })
export class AccionesReglasService {
  private readonly consultaAccesosService = inject(ConsultaAccesosService);
  private readonly reglasAccesoService = inject(ReglasAccesoService);
  private readonly permisosService = inject(PermisosService);
  private readonly responsablesService = inject(ResponsablesService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  readonly acciones: Record<string, DefAccion> = {
    'retirar-regla': {
      tipoRef: 'regla',
      permiso: 'accesos.asignar',
      vista: (id) => this.vistaRegla(id, false),
      autorizado: (id, a) => this.puedeRegla(id, a),
      ejecutar: async (id, m, actor) => {
        const cargo = !!this.consultaAccesosService.regla(id)?.cargos?.length;
        this.reglasAccesoService.retirarRegla(id, false, m, actor);
        return cargo
          ? { mensaje: 'El perfil ya no llega por el cargo. Quienes lo tenían lo conservan.', ir: '/admin/accesos/automaticos' }
          : { mensaje: 'El acceso al grupo ya no llega a los nuevos. Quienes lo tenían lo conservan.', ir: '/admin/accesos/automaticos' };
      },
    },
    'retirar-regla-quitar': {
      tipoRef: 'regla',
      permiso: 'accesos.asignar',
      vista: (id) => this.vistaRegla(id, true),
      autorizado: (id, a) => this.puedeRegla(id, a),
      ejecutar: async (id, m, actor) => {
        const cargo = !!this.consultaAccesosService.regla(id)?.cargos?.length;
        const n = this.reglasAccesoService.retirarRegla(id, true, m, actor);
        return {
          mensaje: `${cargo ? 'El perfil ya no llega por el cargo' : 'Se retiró el acceso al grupo'} y se quitó a ${n} ${n === 1 ? 'persona' : 'personas'}.`,
          ir: '/admin/accesos/automaticos',
        };
      },
    },
  };

  private puedeRegla(id: string, a: string): boolean {
    const r = this.consultaAccesosService.regla(id);
    const c = this.permisosService.contexto(a);
    if (!r || r.estado !== 'vigente' || !c.permisos.has('accesos.asignar')) return false;
    if (r.cargos?.length) return c.permisos.has('cargos');
    return (
      c.rol !== 'organizador' ||
      (this.responsablesService.delegable(c.delegacion, r.perfil) &&
        r.unidades.length > 0 &&
        r.unidades.every((u) => c.unidades!.includes(u)))
    );
  }

  private vistaRegla(id: string, quitar: boolean): VistaConfirmacion | null {
    const r = this.consultaAccesosService.regla(id);
    const p = r ? this.perfilesService.perfil(r.perfil) : undefined;
    if (!r || !p) return null;
    const n = this.consultaAccesosService.accesosDeRegla(id).length;
    if (r.cargos?.length) {
      const cargo = r.cargos.join(', ');
      return {
        titulo: quitar ? `Quitar ${p.nombre} del cargo y a las ${n} personas que lo recibieron` : `Dejar de dar ${p.nombre} por cargo`,
        descripcion: `Perfil por cargo ${r.id}: quien sea ${cargo} recibe ${p.nombre} de ${this.consultaAplicativosService.nombreApp(p.app)}.`,
        objeto: {
          titulo: `${cargo} · ${p.nombre}`,
          subtitulo: `Creado por ${r.creadaPor} el ${fecha(r.creada)}`,
          datos: [
            ['Personas que lo recibieron por su cargo', String(n)],
            ['Ámbito', r.ambito === 'propia' ? 'La unidad de cada persona' : r.ambito],
            ['Motivo original', r.motivo],
          ],
        },
        consecuencias: quitar
          ? [
              `Se quita el perfil a las ${n} personas que lo recibieron por su cargo, cada una con su registro en la bitácora.`,
              'Los accesos dados a mano, por solicitud o por grupo no se tocan.',
            ]
          : ['Ya no llega a quienes tengan este cargo desde ahora.', `Las ${n} personas que lo tienen lo conservan.`],
        motivo: true,
        confirmar: quitar ? 'Quitar a todos' : 'Dejar de dar',
        tono: quitar ? 'peligro' : 'aviso',
        icono: 'credencial',
        migas: [MIGA_ADMIN, { t: 'Accesos', url: '/admin/accesos' }, { t: 'Automáticos', url: '/admin/accesos/automaticos' }, { t: r.id }],
        volver: '/admin/accesos/automaticos',
      };
    }
    return {
      titulo: quitar ? `Retirar el grupo ${r.id} y quitar el acceso a ${n}` : `Retirar el grupo ${r.id}`,
      descripcion: `${p.nombre} de ${this.consultaAplicativosService.nombreApp(p.app)} para ${this.tiposUsuarioService.nombres(r.tipos) || 'todos los tipos'} de ${r.unidades.join(', ') || 'todas las unidades'}.`,
      objeto: {
        titulo: `${r.id} · ${p.nombre}`,
        subtitulo: `Creado por ${r.creadaPor} el ${fecha(r.creada)}`,
        datos: [
          ['Personas con este acceso', String(n)],
          ['Llega a los nuevos', r.automatica ? 'Sí' : 'No'],
          ['Vence', r.hasta ? fecha(r.hasta) : 'Sin fecha de fin'],
          ['Motivo original', r.motivo],
        ],
      },
      consecuencias: quitar
        ? [
            `Se quita el perfil a las ${n} personas que lo recibieron por este grupo, cada una con su registro en la bitácora.`,
            'Su siguiente acción en el aplicativo se niega.',
            'Los accesos dados a mano a esas personas no se tocan.',
          ]
        : ['Ya no llega a quienes se registren después.', `Las ${n} personas que lo tienen lo conservan.`],
      motivo: true,
      confirmar: quitar ? 'Retirar y quitar accesos' : 'Retirar grupo',
      tono: quitar ? 'peligro' : 'aviso',
      icono: 'usuarios',
      migas: [MIGA_ADMIN, { t: 'Accesos', url: '/admin/accesos' }, { t: 'Automáticos', url: '/admin/accesos/automaticos' }, { t: r.id }],
      volver: '/admin/accesos/automaticos',
    };
  }
}
