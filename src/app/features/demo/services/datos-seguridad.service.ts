import { inject, Injectable } from '@angular/core';
import { EstadoSeg } from '@core/estado/estado-seg.model';
import { SeguridadStore } from '@core/estado/seguridad.store';
import { DIA } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { accesosMotor, asignacionesSemilla } from '@features/accesos/data/accesos.semilla';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { delegacionesSemilla } from '@features/responsables/data/responsables.semilla';
import { solicitudesSemilla } from '@features/solicitudes/data/solicitudes.semilla';
import { conAbreviaturas, conProvincias, unidadesSemilla } from '@features/unidades/data/unidades.semilla';
import { ambitoDe } from '@features/unidades/utils/unidad.util';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';

@Injectable({ providedIn: 'root' })
export class DatosSeguridadService {
  private readonly relojService = inject(RelojService);
  private readonly seguridadStore = inject(SeguridadStore);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly perfilesService = inject(PerfilesService);

  iniciar(): void {
    const ahora = this.relojService.ahora();
    if (this.seguridadStore.existe() && this.seguridadStore.valor().asignaciones.length) {
      if ((this.seguridadStore.valor().versionDatos ?? 1) < 2)
        this.seguridadStore.mutar((e) => {
          e.unidades ??= unidadesSemilla(ahora);
          this.vencimientosDemo(e, ahora);
          e.versionDatos = 2;
        });
      if ((this.seguridadStore.valor().versionDatos ?? 1) < 3)
        this.seguridadStore.mutar((e) => {
          for (const u of e.unidades ?? []) if (u.tipo === 'ut' || u.tipo === 'empresa') delete u.padre;
          e.versionDatos = 3;
        });
      if ((this.seguridadStore.valor().versionDatos ?? 1) < 4)
        this.seguridadStore.mutar((e) => {
          conAbreviaturas(e.unidades ?? [], e.tiposUnidad);
          e.versionDatos = 4;
        });
      if ((this.seguridadStore.valor().versionDatos ?? 1) < 5)
        this.seguridadStore.mutar((e) => {
          conProvincias(e.unidades ?? []);
          e.versionDatos = 5;
        });
      if ((this.seguridadStore.valor().versionDatos ?? 1) < 6)
        this.seguridadStore.mutar((e) => {
          this.gobiernoDemo(e, ahora);
          e.versionDatos = 6;
        });
      if ((this.seguridadStore.valor().versionDatos ?? 1) < 8)
        this.seguridadStore.mutar((e) => {
          this.motorDemo(e, ahora);
          e.versionDatos = 8;
        });
      return;
    }
    const e: EstadoSeg = {
      asignaciones: asignacionesSemilla(ahora, this.consultaUsuariosService.identidades()),
      delegaciones: delegacionesSemilla(ahora),
      solicitudes: solicitudesSemilla(ahora),
      unidades: unidadesSemilla(ahora),
      reglas: [],
      versionDatos: 8,
    };
    this.vencimientosDemo(e, ahora);
    this.gobiernoDemo(e, ahora);
    this.motorDemo(e, ahora);
    this.seguridadStore.fijar(e);
  }

  private motorDemo(e: EstadoSeg, ahora: number): void {
    e.asignaciones.push(...accesosMotor(ahora, this.consultaUsuariosService.identidades(), e.asignaciones));
  }

  private gobiernoDemo(e: EstadoSeg, ahora: number): void {
    const ids = this.consultaUsuariosService.identidades();
    const porCodigo = new Map(ids.map((i) => [i.codigo, i]));
    for (const a of e.asignaciones) if (!a.origen) a.origen = 'directo';
    for (const s of e.solicitudes ?? []) {
      const a = s.asignacion ? e.asignaciones.find((x) => x.id === s.asignacion) : undefined;
      if (a) Object.assign(a, { origen: 'solicitud', solicitud: s.id });
    }
    e.reglas ??= [];
    if (!e.reglas.some((r) => r.cargos?.length)) {
      const id = `R-${String(e.reglas.length + 1).padStart(2, '0')}`;
      e.reglas.push({
        id,
        perfil: 'p-sup',
        tipos: [],
        unidades: [],
        cargos: ['Supervisor de plantas'],
        ambito: 'propia',
        automatica: true,
        motivo: 'Funciones del cargo según el manual de perfiles de puesto (dato ficticio).',
        creada: ahora - 60 * DIA,
        creadaPor: 'Carga inicial',
        estado: 'vigente',
      });
      let n = e.asignaciones.length;
      for (const i of ids.filter((x) => x.cargo === 'Supervisor de plantas' && x.estado !== 'baja')) {
        const amb = ambitoDe(i.unidad);
        const ya = e.asignaciones.find((a) => a.sub === i.sub && a.perfil === 'p-sup' && a.ambito === amb);
        if (ya) Object.assign(ya, { regla: id, origen: 'cargo' });
        else
          e.asignaciones.push({
            id: `A-${String(++n).padStart(3, '0')}`,
            sub: i.sub,
            perfil: 'p-sup',
            ambito: amb,
            desde: ahora - 60 * DIA,
            otorgadoPor: 'Carga inicial',
            regla: id,
            origen: 'cargo',
          });
      }
    }
    const titular = porCodigo.get('u18');
    const suplente = ids.find((x) => x.unidad === 'UT Amazonas' && x.cargo === 'Asistente técnico' && x.estado === 'activa');
    const prestado = titular && e.asignaciones.find((a) => a.sub === titular.sub && a.perfil === 'p-gc' && !a.hasta);
    if (titular && suplente && prestado && !e.asignaciones.some((a) => a.reemplazo)) {
      e.asignaciones.push({
        id: `A-${String(e.asignaciones.length + 1).padStart(3, '0')}`,
        sub: suplente.sub,
        perfil: prestado.perfil,
        ambito: prestado.ambito,
        desde: ahora - 3 * DIA,
        hasta: ahora + 11 * DIA,
        otorgadoPor: 'Martín Rojas Vela',
        origen: 'reemplazo',
        reemplazo: { aid: prestado.id, titular: titular.sub, motivo: 'Vacaciones del titular (dato ficticio).' },
      });
    }
  }

  private vencimientosDemo(e: EstadoSeg, ahora: number): void {
    const candidatos = e.asignaciones.filter(
      (a) =>
        !a.hasta &&
        !a.regla &&
        !this.perfilesService.perfil(a.perfil)?.privilegiado &&
        this.perfilesService.perfil(a.perfil)?.app !== 'consola',
    );
    const plazos = [6, 12, -3, 40];
    candidatos.slice(-plazos.length).forEach((a, k) => (a.hasta = ahora + plazos[k] * 86_400_000));
  }
}
