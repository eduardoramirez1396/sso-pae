import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { Permiso } from '@features/permisos/models/permiso.model';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { ReemplazosService } from '@features/reemplazos/services/reemplazos.service';
import { ResponsablesService } from '@features/responsables/services/responsables.service';
import { Icono } from '@shared/ui/icono/icono';
import { UsuarioDetalleStore } from '../usuario-detalle.store';

@Component({
  selector: 'app-guia-vuelta',
  imports: [Icono, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './guia-vuelta.html',
  host: { class: 'contents' },
})
export class GuiaVuelta {
  private readonly responsablesService = inject(ResponsablesService);
  private readonly permisosService = inject(PermisosService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly reemplazosService = inject(ReemplazosService);
  protected readonly ficha = inject(UsuarioDetalleStore);

  protected readonly guia = computed(() => {
    const o = this.ficha.origen();
    const p = this.ficha.persona();
    if (!o || !p) return null;
    const q = this.ficha.consulta(o.url) ?? {};
    if (!Object.values(q).includes(this.ficha.ref())) return null;
    const ruta = o.url.split('?')[0];
    const resp = ruta === '/admin/organizadores';
    const suplente = ruta === '/admin/accesos/reemplazos' && q['suplente'] === this.ficha.ref();
    const titular = ruta === '/admin/accesos/reemplazos' && !suplente;
    if (!resp && !suplente && !titular) return null;
    const meta = resp ? 'nombrarla responsable de accesos' : suplente ? 'que haga el reemplazo' : 'que preste sus accesos en un reemplazo';
    const puede = (x: Permiso) => this.permisosService.puede(this.ficha.actor(), x, p);
    const pasos: string[] = [];
    if (p.estado === 'suspendida')
      pasos.push(
        puede('identidades.reactivar') ? 'Toca Reactivar, arriba a la derecha.' : 'Pídele al oficial de seguridad que reactive su cuenta.',
      );
    if (p.estado === 'pendiente')
      pasos.push(
        puede('identidades.aprobar')
          ? 'Toca Aprobar alta, arriba a la derecha.'
          : 'Pídele a un administrador de accesos que apruebe su alta.',
      );
    if (resp) {
      const altos = [
        ...new Set(
          this.ficha
            .asignaciones()
            .map((a) => this.perfilesService.perfil(a.perfil))
            .filter((x) => x?.privilegiado)
            .map((x) => x!.nombre),
        ),
      ];
      if (altos.length)
        pasos.push(
          this.ficha.puedeAcceso()
            ? `Toca Quitar en ${altos.length > 1 ? 'los perfiles' : 'el perfil'} ${altos.join(' y ')}, marcados con Permisos altos.`
            : `Pídele al oficial de seguridad que le quite ${altos.join(' y ')}.`,
        );
      const d = this.ficha.delegacion();
      if (d && d.unidad !== p.unidad)
        pasos.push(`Toca Revocar en el recuadro Responsable de accesos de la unidad: hoy lo es de ${d.unidad}.`);
    }
    if (pasos.length) return { listo: false, meta, pasos, url: o.url, texto: '', boton: '' };
    if (resp && (this.responsablesService.motivoNoOrganizador(p.sub, p.unidad) || this.ficha.delegacion())) return null;
    if (titular && !this.reemplazosService.prestables(p.sub).length) return null;
    const texto = resp
      ? `Ya puedes nombrarla responsable de accesos de ${p.unidad}.`
      : 'Su cuenta ya está activa: vuelve y queda elegida en el reemplazo.';
    return { listo: true, meta, pasos, url: o.url, texto, boton: resp ? 'Volver y nombrarla' : 'Volver al reemplazo' };
  });
}
