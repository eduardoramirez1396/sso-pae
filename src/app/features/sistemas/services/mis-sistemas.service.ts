import { computed, inject, Injectable } from '@angular/core';
import { ConsultaAccesosService } from '@features/accesos/services/consulta-accesos.service';
import { iconoAplicativo } from '@features/aplicativos/data/aspecto-aplicativo.data';
import { ClienteOidc } from '@features/aplicativos/models/cliente-oidc.model';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { COLORES_SISTEMA } from '../data/colores-sistema.data';
import { Sistema } from '../models/sistema.model';

@Injectable({ providedIn: 'root' })
export class MisSistemasService {
  private readonly sesionesService = inject(SesionesService);
  private readonly permisosService = inject(PermisosService);
  private readonly consultaAccesosService = inject(ConsultaAccesosService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);

  readonly lista = computed<Sistema[]>(() => {
    const p = this.sesionesService.personaActual();
    if (!p) return [];
    const lista = this.consultaAccesosService
      .appsDe(p.sub)
      .filter((a) => a.app !== 'consola' && this.consultaAplicativosService.cliente(a.app)?.estado === 'activo')
      .map((a) => {
        const c = this.consultaAplicativosService.cliente(a.app);
        return this.armar(a.app, {
          nombre: c?.nombre ?? a.app,
          descripcion: c?.descripcion ?? '',
          icono: c ? iconoAplicativo(c) : 'capas',
          color: COLORES_SISTEMA[c?.color ?? 'violeta'],
          entrada: `/app/${a.app}?entrar=1`,
          cerrado: this.motivoCierre(c),
        });
      });
    const consola = this.armar('consola', {
      nombre: 'Consola de seguridad',
      descripcion: 'Usuarios, sistemas, accesos y bitácora.',
      icono: 'escudo',
      color: 'bg-acento-50 text-acento-700 ring-acento-100',
      entrada: '/admin',
    });
    return consola.opciones.length ? [...lista, consola] : lista;
  });

  private motivoCierre(c?: ClienteOidc): string | undefined {
    if (c?.tipo === 'movil') return 'Se usa desde el celular';
    return c?.ejecutable ? undefined : 'Sin dirección configurada';
  }

  private armar(id: string, datos: Omit<Sistema, 'id' | 'opciones' | 'perfiles'>): Sistema {
    const opciones = this.permisosService.opciones(this.sesionesService.personaActual()?.sub ?? '', id);
    return { id, ...datos, opciones, perfiles: [...new Set(opciones.map((o) => o.nombre))] };
  }
}
