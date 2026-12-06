import { inject, Injectable } from '@angular/core';
import { BorradoresService } from '@core/navegacion/borradores.service';
import { RefsService } from '@core/navegacion/refs.service';
import { volverSeguro } from '@core/navegacion/volver.util';
import { fecha } from '@core/tiempo/fechas.util';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { DefAccion } from '@features/confirmaciones/models/accion.model';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { VistaPersonaService } from '@features/usuarios/services/vista-persona.service';
import { NOMBRE_PERMISO_DELEGADO } from '../data/permisos-delegados.data';
import { BorradorDelegacion } from '../models/borrador-delegacion.model';
import { PermisosDelegados } from '../models/delegacion.model';
import { ResponsablesService } from './responsables.service';

@Injectable({ providedIn: 'root' })
export class AccionesResponsablesService {
  private readonly borradoresService = inject(BorradoresService);
  private readonly vistaPersonaService = inject(VistaPersonaService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly permisosService = inject(PermisosService);
  private readonly responsablesService = inject(ResponsablesService);
  private readonly refsService = inject(RefsService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  readonly acciones: Record<string, DefAccion> = {
    delegar: {
      tipoRef: 'borrador',
      permiso: 'delegaciones',
      vista: (id) => {
        const b = this.borradoresService.leer<BorradorDelegacion>(id, 'delegacion');
        const p = b ? this.vistaPersonaService.persona(b.sub) : null;
        if (!b || !p) return null;
        const puede = (Object.keys(b.permisos) as (keyof PermisosDelegados)[])
          .filter((k) => b.permisos[k])
          .map((k) => NOMBRE_PERMISO_DELEGADO[k]);
        return {
          titulo: `Nombrar responsable de accesos a ${p.i.nombre}`,
          descripcion: `Podrá administrar las cuentas de ${b.unidad} hasta el ${fecha(b.hasta)}, con estos límites.`,
          objeto: {
            ...p.objeto,
            datos: [
              ['Unidad', b.unidad],
              ['Tipos que administra', this.tiposUsuarioService.nombres(b.tipos)],
              ['Puede', puede.join(', ') || 'Solo ver'],
              ...b.apps.map((x) => {
                const elegidos = (b.perfiles ?? [])
                  .filter((pid) => this.perfilesService.perfil(pid)?.app === x)
                  .map((pid) => this.perfilesService.perfil(pid)?.nombre ?? pid);
                return [
                  `Perfiles de ${this.consultaAplicativosService.cliente(x)?.nombre ?? x}`,
                  elegidos.length ? elegidos.join(', ') : 'Todos los no privilegiados',
                ] as [string, string];
              }),
              ...(b.apps.length ? [] : [['Aplicativos que puede dar', 'Ninguno'] as [string, string]]),
            ],
          },
          consecuencias: [
            'No podrá desbloquear cuentas, reactivar, cambiar políticas ni nombrar a otros responsables de accesos.',
            'No podrá tocar cuentas privilegiadas ni de otras unidades.',
            'Todo lo que haga queda en la bitácora como responsable de accesos de la unidad.',
          ],
          motivo: false,
          confirmar: 'Nombrar responsable de accesos',
          tono: 'primario',
          icono: 'red',
          migas: [...p.migas, { t: 'Administración delegada' }],
          volver: p.volver,
        };
      },
      autorizado: (id, a) => {
        const b = this.borradoresService.leer<BorradorDelegacion>(id, 'delegacion');
        const i = b ? this.consultaUsuariosService.identidad(b.sub) : undefined;
        return !!b && !!i && this.permisosService.puede(a, 'delegaciones', i) && !this.tiposUsuarioService.esExterno(i.tipo);
      },
      ejecutar: async (id, _m, actor) => {
        const b = this.borradoresService.leer<BorradorDelegacion>(id, 'delegacion')!;
        this.responsablesService.delegar(b, actor);
        this.borradoresService.borrar(id);
        return {
          mensaje: `Listo: ${this.consultaUsuariosService.identidad(b.sub)?.nombre ?? 'la persona'} ya es responsable de accesos de ${b.unidad}.`,
          ir: volverSeguro(b.volver) ?? `/admin/identidades/${this.refsService.de('identidad', b.sub)}`,
        };
      },
    },
    'revocar-delegacion': {
      tipoRef: 'delegacion',
      permiso: 'delegaciones',
      vista: (id) => {
        const d = this.responsablesService.delegacion(id);
        const p = d ? this.vistaPersonaService.persona(d.sub) : null;
        if (!d || !p || d.estado !== 'vigente') return null;
        return {
          titulo: `Quitar a ${p.i.nombre} como responsable de accesos`,
          descripcion: `Deja de registrar personas y dar accesos en ${d.unidad} en cuanto confirmes.`,
          objeto: p.objeto,
          consecuencias: ['Las cuentas que creó siguen activas.', 'Su historial de acciones se conserva en la bitácora.'],
          motivo: true,
          confirmar: 'Revocar',
          tono: 'peligro',
          icono: 'prohibido',
          migas: [...p.migas, { t: 'Revocar delegación' }],
          volver: p.volver,
        };
      },
      autorizado: (id, a) => {
        const d = this.responsablesService.delegacion(id);
        const i = d ? this.consultaUsuariosService.identidad(d.sub) : undefined;
        return !!d && !!i && this.permisosService.puede(a, 'delegaciones', i);
      },
      ejecutar: async (id, motivo, actor) => {
        const d = this.responsablesService.delegacion(id)!;
        this.responsablesService.revocarDelegacion(id, motivo, actor);
        return { mensaje: 'Delegación revocada.', ir: `/admin/identidades/${this.refsService.de('identidad', d.sub)}` };
      },
    },
  };
}
