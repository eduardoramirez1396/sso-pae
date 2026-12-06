import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { fecha } from '@core/tiempo/fechas.util';
import { TiposUsuario } from '@features/politicas/components/tipos-usuario/tipos-usuario';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { TIPOS_DOCUMENTO } from '@features/usuarios/data/persona.data';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { MotivoEstado } from '@shared/ui/motivo-estado/motivo-estado';
import { textoCatalogo } from '@shared/utils/texto.util';
import { CATALOGOS } from '../../data/catalogos.semilla';
import { MIGA_CATALOGOS } from '../../data/migas.data';
import { ItemCatalogo, TipoCatalogo } from '../../models/catalogo.model';
import { CatalogoId, ResumenCatalogo } from '../../models/resumen-catalogo.model';
import { CatalogosService } from '../../services/catalogos.service';
import { motivosEstadoOpcion } from '../../utils/motivos-estado.util';
import { ListaCatalogos } from './lista-catalogos/lista-catalogos';
import { TiposDocumento } from './tipos-documento/tipos-documento';

@Component({
  selector: 'app-catalogos',
  imports: [Encabezado, Icono, ListaCatalogos, MotivoEstado, TiposDocumento, TiposUsuario],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './catalogos.html',
})
export class CatalogosPagina implements OnInit {
  private readonly catalogosService = inject(CatalogosService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);
  private readonly vigilanteService = inject(VigilanteService);
  private readonly interfazService = inject(InterfazService);
  private readonly router = inject(Router);

  readonly c = input<string>();

  protected readonly todos = computed<ResumenCatalogo[]>(() => [
    { id: 'usuario', nombre: 'Tipos de usuario', icono: 'usuarios', valores: this.tiposUsuarioService.activos().map((t) => t.nombre) },
    { id: 'documento', nombre: 'Tipos de documento', icono: 'credencial', valores: TIPOS_DOCUMENTO.map((t) => t.nombre) },
    ...CATALOGOS.map((d) => ({
      id: d.id,
      nombre: d.nombre,
      icono: d.icono,
      valores: this.catalogosService.activos(d.id).map((i) => i.nombre),
    })),
  ]);
  protected readonly actual = linkedSignal<CatalogoId>(() => this.todos().find((k) => k.id === this.c())?.id ?? 'usuario');
  protected readonly defActual = computed(() => CATALOGOS.find((d) => d.id === this.actual()));
  protected readonly items = computed(() =>
    !this.defActual()
      ? []
      : [...this.catalogosService.items(this.actual() as TipoCatalogo)].sort(
          (a, b) => Number(b.activo) - Number(a.activo) || a.nombre.localeCompare(b.nombre),
        ),
  );
  protected readonly puedeEditar = computed(() => this.vigilanteService.contexto().permisos.has('catalogos'));
  protected readonly nuevo = signal('');
  protected readonly nuevoVisto = signal(false);
  protected readonly problemaNuevo = computed(() =>
    !this.defActual() ? '' : this.catalogosService.problemaNombre(this.actual() as TipoCatalogo, this.nuevo()),
  );
  protected readonly errNuevo = computed(() => {
    const p = this.problemaNuevo();
    if (!this.nuevo().trim()) return '';
    return p.startsWith('Ya existe') || this.nuevoVisto() ? p : '';
  });
  protected readonly editando = signal<string | null>(null);
  protected readonly nombreEdit = signal('');
  protected readonly cambiando = signal<string | null>(null);
  private readonly cuenta = computed(() => {
    const m = new Map<string, number>();
    for (const i of this.consultaUsuariosService.identidades()) {
      if (i.estado === 'baja') continue;
      if (i.modalidad) m.set(`modalidad:${i.modalidad}`, (m.get(`modalidad:${i.modalidad}`) ?? 0) + 1);
      if (i.grado) m.set(`grado:${i.grado}`, (m.get(`grado:${i.grado}`) ?? 0) + 1);
    }
    return m;
  });
  protected readonly vista = textoCatalogo;
  protected readonly f = fecha;

  ngOnInit(): void {
    this.interfazService.fijar('Catálogos generales', [MIGA_ADMIN, { t: MIGA_CATALOGOS.t }]);
  }

  protected elegir(id: CatalogoId): void {
    this.actual.set(id);
    this.nuevo.set('');
    this.nuevoVisto.set(false);
    this.editando.set(null);
    this.cambiando.set(null);
    void this.router.navigate([], { queryParams: { c: id }, replaceUrl: true });
  }

  protected usos(id: string): number {
    return this.cuenta().get(`${this.actual()}:${id}`) ?? 0;
  }

  protected errEdit(it: ItemCatalogo): string {
    return this.catalogosService.problemaNombre(this.actual() as TipoCatalogo, this.nombreEdit(), it.id);
  }

  protected agregar(): void {
    this.nuevoVisto.set(true);
    try {
      const it = this.catalogosService.agregar(this.actual() as TipoCatalogo, this.nuevo(), this.vigilanteService.actor()!);
      this.nuevo.set('');
      this.nuevoVisto.set(false);
      this.interfazService.avisar(`Se agregó ${it.nombre}.`, 'ok');
    } catch (e) {
      this.interfazService.avisar((e as Error).message, 'peligro');
    }
  }

  protected editar(it: ItemCatalogo): void {
    this.cambiando.set(null);
    this.editando.set(it.id);
    this.nombreEdit.set(it.nombre);
  }

  protected guardarNombre(it: ItemCatalogo): void {
    try {
      this.catalogosService.renombrar(this.actual() as TipoCatalogo, it.id, this.nombreEdit(), this.vigilanteService.actor()!);
      this.editando.set(null);
      this.interfazService.avisar('Nombre actualizado.', 'ok');
    } catch (e) {
      this.interfazService.avisar((e as Error).message, 'peligro');
    }
  }

  protected pedirMotivo(it: ItemCatalogo): void {
    this.editando.set(null);
    this.cambiando.set(it.id);
  }

  protected motivos(it: ItemCatalogo): string[] {
    return motivosEstadoOpcion(!it.activo, it.nombre);
  }

  protected alternar(it: ItemCatalogo, motivo: string): void {
    try {
      const activo = this.catalogosService.alternar(this.actual() as TipoCatalogo, it.id, motivo, this.vigilanteService.actor()!);
      this.cambiando.set(null);
      const n = this.usos(it.id);
      this.interfazService.avisar(
        activo
          ? `${it.nombre} vuelve a ofrecerse.`
          : `${it.nombre} ya no se ofrece.${n ? ` Las ${n} personas que la tienen la conservan.` : ''}`,
        activo ? 'ok' : 'info',
      );
    } catch (e) {
      this.interfazService.avisar((e as Error).message, 'peligro');
    }
  }
}
