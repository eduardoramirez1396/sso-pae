import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { BorradoresService } from '@core/navegacion/borradores.service';
import { esExterna } from '@core/navegacion/ir-a.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { AccionesService } from '@features/confirmaciones/services/acciones.service';
import { TipoUsuarioId } from '@features/usuarios/models/tipo-usuario.model';
import { BorradorAplicativo } from '../../models/borradores-aplicativo.model';
import { ClienteOidc } from '../../models/cliente-oidc.model';
import { ModuloApp } from '../../models/estructura.model';
import { ConsultaAplicativosService } from '../../services/consulta-aplicativos.service';
import { resolver, rutasDe } from '../../utils/estructura.util';
import { PerfilAsistente } from './perfil-asistente.model';

@Injectable()
export class AplicativoFormularioStore {
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly accionesService = inject(AccionesService);
  private readonly borradoresService = inject(BorradoresService);
  private readonly router = inject(Router);
  private readonly relojService = inject(RelojService);

  readonly id = signal<string | null>(null);
  readonly existente = computed(() => {
    const id = this.id();
    return id ? this.consultaAplicativosService.cliente(id) : undefined;
  });
  readonly editando = computed(() => !!this.existente());
  readonly paso = signal(1);
  readonly nombre = signal('');
  readonly clientId = signal('');
  readonly tipo = signal<ClienteOidc['tipo']>('spa');
  readonly descripcion = signal('');
  readonly responsable = signal('');
  readonly color = signal<ClienteOidc['color']>('turquesa');
  readonly inicio = signal('/app/nuevo-aplicativo');
  readonly retorno = signal('/app/nuevo-aplicativo/callback');
  readonly salida = signal('/app/nuevo-aplicativo');
  readonly intentoDatos = signal(false);
  readonly intentoEstructura = signal(false);
  readonly intentoPerfiles = signal(false);
  idManual = false;
  readonly modulos = signal<ModuloApp[]>([]);
  readonly base = signal<string>('blanco');
  readonly accionesCreadas = signal<Record<string, string>>({});
  readonly perfiles = signal<PerfilAsistente[]>([]);
  readonly abierto = signal<string | null>(null);
  readonly rutas = computed(() => rutasDe(this.modulos()));
  readonly errorDatos = computed(() => {
    const url = /^(\/[^\s]*|https:\/\/[^\s]+|http:\/\/localhost(:\d+)?\/[^\s]*)$/;
    const id = this.clientId();
    return {
      nombre: !this.nombre().trim() ? 'Escribe el nombre.' : this.nombre().trim().length < 3 ? 'Mínimo 3 caracteres.' : '',
      id: this.editando()
        ? ''
        : !id
          ? 'Escribe el identificador.'
          : !/^[a-z0-9][a-z0-9-]{2,29}$/.test(id)
            ? 'De 3 a 30 caracteres: minúsculas, números y guiones.'
            : this.consultaAplicativosService.cliente(id)
              ? 'Ya existe un aplicativo con ese identificador.'
              : '',
      responsable: this.responsable() ? '' : 'Elige o crea la unidad responsable.',
      inicio: !this.inicio().trim()
        ? 'Escribe la dirección de inicio.'
        : url.test(this.inicio().trim())
          ? ''
          : 'Debe empezar con / o con https://',
      retorno: !this.retorno().trim()
        ? 'Escribe la dirección de retorno.'
        : url.test(this.retorno().trim())
          ? ''
          : 'Debe empezar con / o con https://',
      salida: !this.salida().trim() || url.test(this.salida().trim()) ? '' : 'Debe empezar con / o con https://',
    };
  });
  readonly errorEstructura = computed(() => {
    const mods = this.modulos();
    if (!mods.length) return 'Agrega al menos un módulo.';
    const sinOpc = mods.find((m) => !m.opciones.length);
    if (sinOpc) return `El módulo ${sinOpc.nombre} no tiene opciones.`;
    return '';
  });
  readonly errorPerfiles = computed(() => {
    const ps = this.perfiles();
    if (!ps.length) return 'Agrega al menos un perfil.';
    const sinNombre = ps.find((p) => !p.nombre.trim());
    if (sinNombre) return 'Hay un perfil sin nombre.';
    const nombres = ps.map((p) => p.nombre.trim().toLowerCase());
    if (new Set(nombres).size !== nombres.length) return 'Hay dos perfiles con el mismo nombre.';
    const sinTipo = ps.find((p) => !p.tipos.length);
    if (sinTipo) return `Elige los tipos de usuario de ${sinTipo.nombre}.`;
    const sinPermiso = ps.find((p) => !this.validos(p).length);
    if (sinPermiso) return `Marca al menos un permiso para ${sinPermiso.nombre}.`;
    return '';
  });

  cargar(datos: ClienteOidc | BorradorAplicativo): void {
    this.nombre.set(datos.nombre);
    this.clientId.set(datos.clientId);
    this.tipo.set(datos.tipo);
    this.descripcion.set(datos.descripcion);
    this.responsable.set(datos.responsable ?? '');
    this.color.set(datos.color);
    this.inicio.set(datos.inicio);
    this.retorno.set(datos.uris[0] ?? '');
    this.salida.set(datos.urisSalida[0] ?? '');
  }

  retomar(borrador: BorradorAplicativo): void {
    this.cargar(borrador);
    this.idManual = true;
    this.modulos.set(borrador.estructura ?? []);
    this.perfiles.set(
      (borrador.perfilesNuevos ?? []).map((p, i) => ({
        id: `pf${i}-${Math.random().toString(36).slice(2, 6)}`,
        nombre: p.nombre,
        tipos: [...p.tipos],
        permisos: [...p.permisos],
      })),
    );
    this.paso.set(3);
  }

  validos(p: PerfilAsistente): string[] {
    const r = new Set(this.rutas());
    return p.permisos.filter((x) => r.has(x));
  }

  preset(id: string): string[] {
    const r = this.rutas();
    if (id === 'todo') return [...r];
    // Entrar a una opción sin acciones cuenta como consulta.
    const acceso = (x: string) => !resolver(this.modulos(), x).accion;
    if (id === 'lectura') return r.filter((x) => acceso(x) || x.endsWith('/CON') || x.endsWith('/EXP'));
    if (id === 'consulta') return r.filter((x) => acceso(x) || x.endsWith('/CON'));
    return [];
  }

  proponerPerfiles(): void {
    if (this.perfiles().length) return;
    this.perfiles.set([
      { id: 'pf-admin', nombre: 'Administrador del aplicativo', tipos: ['personal_pae'], permisos: this.preset('todo') },
      { id: 'pf-consulta', nombre: 'Consulta', tipos: ['personal_pae'], permisos: this.preset('consulta') },
    ]);
    this.abierto.set('pf-admin');
  }

  guardar(): void {
    const previo = this.existente();
    const id = this.clientId();
    const retorno = this.retorno().trim();
    const borrador: BorradorAplicativo = {
      clientId: id,
      nombre: this.nombre().trim(),
      descripcion: this.descripcion().trim() || 'Aplicativo registrado desde la consola.',
      tipo: this.tipo(),
      uris: [retorno],
      urisSalida: this.salida().trim() ? [this.salida().trim()] : [],
      estado: previo?.estado ?? 'activo',
      color: this.color(),
      inicio: this.inicio().trim(),
      ejecutable: this.tipo() === 'spa' && (retorno === `/app/${id}/callback` || (esExterna(retorno) && esExterna(this.inicio().trim()))),
      creado: previo?.creado ?? this.relojService.ahora(),
      responsable: this.responsable(),
      ...(previo
        ? {}
        : {
            estructura: this.modulos(),
            perfilesNuevos: this.perfiles().map((p) => ({
              nombre: p.nombre.trim(),
              tipos: p.tipos as TipoUsuarioId[],
              permisos: this.validos(p),
            })),
          }),
    };
    void this.router.navigateByUrl(this.accionesService.url('guardar-aplicativo', this.borradoresService.guardar('cliente', borrador)));
  }
}
