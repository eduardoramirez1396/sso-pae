import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Actor } from '@core/auditoria/actor.model';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { fecha } from '@core/tiempo/fechas.util';
import { EdicionTiposUsuarioService } from '@features/politicas/services/edicion-tipos-usuario.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { TipoUsuarioId } from '@features/usuarios/models/tipo-usuario.model';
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

/** Lo que la pantalla necesita de un catálogo, venga de donde venga. Todos se ven y se editan igual. */
interface FuenteCatalogo {
  nombre: string;
  singular: string;
  articulo: string;
  donde: string;
  puedeEditar: boolean;
  items: ItemCatalogo[];
  problema: (nombre: string, excluir?: string) => string;
  agregar: (nombre: string, actor: Actor) => ItemCatalogo;
  renombrar: (id: string, nombre: string, actor: Actor) => void;
  alternar: (id: string, motivo: string, actor: Actor) => boolean;
}

@Component({
  selector: 'app-catalogos',
  imports: [Encabezado, Icono, ListaCatalogos, MotivoEstado, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './catalogos.html',
})
export class CatalogosPagina implements OnInit {
  private readonly catalogosService = inject(CatalogosService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);
  private readonly edicionTiposUsuarioService = inject(EdicionTiposUsuarioService);
  private readonly vigilanteService = inject(VigilanteService);
  private readonly interfazService = inject(InterfazService);
  private readonly router = inject(Router);

  readonly c = input<string>();

  protected readonly todos = computed<ResumenCatalogo[]>(() => [
    { id: 'usuario', nombre: 'Tipos de usuario', icono: 'usuarios', valores: this.tiposUsuarioService.activos().map((t) => t.nombre) },
    ...CATALOGOS.map((d) => ({
      id: d.id,
      nombre: d.nombre,
      icono: d.icono,
      valores: this.catalogosService.activos(d.id).map((i) => i.nombre),
    })),
  ]);
  protected readonly actual = linkedSignal<CatalogoId>(() => this.todos().find((k) => k.id === this.c())?.id ?? 'usuario');
  private readonly permisos = computed(() => this.vigilanteService.contexto().permisos);

  /** Los tipos de usuario se guardan con su política de ingreso; aquí solo se ven como un catálogo más. */
  private readonly fuenteUsuario = computed<FuenteCatalogo>(() => ({
    nombre: 'Tipos de usuario',
    singular: 'tipo de usuario',
    articulo: 'el',
    donde: 'la cuenta de cada usuario. Sus reglas de ingreso se ajustan en Políticas de ingreso',
    puedeEditar: this.permisos().has('politicas.publicar'),
    items: this.tiposUsuarioService.tipos().map((t) => ({ id: t.id, nombre: t.nombre, activo: !t.inactivo })),
    problema: (n, ex) => this.tiposUsuarioService.problemaNombre(n, ex as TipoUsuarioId | undefined),
    agregar: (n, a) => {
      const t = this.edicionTiposUsuarioService.crear(n, this.parecido() || this.basePorDefecto(), a);
      return { id: t.id, nombre: t.nombre, activo: true };
    },
    renombrar: (id, n, a) => void this.edicionTiposUsuarioService.renombrar(id as TipoUsuarioId, n, a),
    alternar: (id, m, a) => this.edicionTiposUsuarioService.alternar(id as TipoUsuarioId, m, a),
  }));

  protected readonly fuente = computed<FuenteCatalogo>(() => {
    const id = this.actual();
    if (id === 'usuario') return this.fuenteUsuario();
    const d = CATALOGOS.find((x) => x.id === id)!;
    const t = id as TipoCatalogo;
    return {
      ...d,
      puedeEditar: this.permisos().has('catalogos'),
      items: this.catalogosService.items(t),
      problema: (n, ex) => this.catalogosService.problemaNombre(t, n, ex),
      agregar: (n, a) => this.catalogosService.agregar(t, n, a),
      renombrar: (i, n, a) => this.catalogosService.renombrar(t, i, n, a),
      alternar: (i, m, a) => this.catalogosService.alternar(t, i, m, a),
    };
  });
  protected readonly esUsuario = computed(() => this.actual() === 'usuario');
  protected readonly items = computed(() =>
    [...this.fuente().items].sort((a, b) => Number(b.activo) - Number(a.activo) || a.nombre.localeCompare(b.nombre)),
  );
  protected readonly puedeEditar = computed(() => this.fuente().puedeEditar);
  protected readonly nuevo = signal('');
  protected readonly nuevoVisto = signal(false);
  protected readonly problemaNuevo = computed(() => this.fuente().problema(this.nuevo()));
  protected readonly errNuevo = computed(() => {
    const p = this.problemaNuevo();
    if (!this.nuevo().trim()) return '';
    return p.startsWith('Ya existe') || this.nuevoVisto() ? p : '';
  });
  /** Un tipo de usuario nuevo copia las reglas de ingreso y los perfiles de otro tipo. */
  protected readonly parecido = signal('');
  protected readonly basesUsuario = computed(() => this.tiposUsuarioService.activos());
  protected readonly editando = signal<string | null>(null);
  protected readonly nombreEdit = signal('');
  protected readonly cambiando = signal<string | null>(null);
  private readonly cuenta = computed(() => {
    const m = new Map<string, number>();
    const sumar = (k: string) => m.set(k, (m.get(k) ?? 0) + 1);
    for (const i of this.consultaUsuariosService.identidades()) {
      if (i.estado === 'baja') continue;
      sumar(`usuario:${i.tipo}`);
      if (i.modalidad) sumar(`modalidad:${i.modalidad}`);
      if (i.tipoDocumento) sumar(`documento:${i.tipoDocumento}`);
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
    this.parecido.set('');
    this.editando.set(null);
    this.cambiando.set(null);
    void this.router.navigate([], { queryParams: { c: id }, replaceUrl: true });
  }

  protected usos(id: string): number {
    return this.cuenta().get(`${this.actual()}:${id}`) ?? 0;
  }

  protected errEdit(it: ItemCatalogo): string {
    return this.fuente().problema(this.nombreEdit(), it.id);
  }

  private basePorDefecto(): string {
    return this.basesUsuario().find((t) => t.externo)?.id ?? this.basesUsuario()[0]?.id ?? '';
  }

  protected agregar(): void {
    this.nuevoVisto.set(true);
    try {
      const it = this.fuente().agregar(this.nuevo(), this.vigilanteService.actor()!);
      this.nuevo.set('');
      this.nuevoVisto.set(false);
      this.parecido.set('');
      this.interfazService.avisar(
        this.esUsuario() ? `Se agregó ${it.nombre}. Sus reglas de ingreso están en Políticas de ingreso.` : `Se agregó ${it.nombre}.`,
        'ok',
      );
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
      this.fuente().renombrar(it.id, this.nombreEdit(), this.vigilanteService.actor()!);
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
      const activo = this.fuente().alternar(it.id, motivo, this.vigilanteService.actor()!);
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
