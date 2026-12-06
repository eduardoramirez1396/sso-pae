import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { BorradoresService } from '@core/navegacion/borradores.service';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { RelojService } from '@core/tiempo/reloj.service';
import { TipoCatalogo } from '@features/catalogos/models/catalogo.model';
import { CatalogosService } from '@features/catalogos/services/catalogos.service';
import { AccionesService } from '@features/confirmaciones/services/acciones.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { UnidadesService } from '@features/unidades/services/unidades.service';
import { Cargando } from '@shared/ui/cargando/cargando';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { esperar } from '@shared/utils/esperar.util';
import { sinTildes } from '@shared/utils/texto.util';
import { MIGA_USUARIOS } from '../../data/migas.data';
import { TIPOS_DOCUMENTO } from '../../data/persona.data';
import { BorradorIdentidad } from '../../models/borradores-usuario.model';
import { FilaImport } from '../../models/fila-import.model';
import { DatosPersona } from '../../models/persona.model';
import { TipoUsuarioId } from '../../models/tipo-usuario.model';
import { ConsultaUsuariosService } from '../../services/consulta-usuarios.service';
import { TiposUsuarioService } from '../../services/tipos-usuario.service';
import { errorCorreoPersonal } from '../../utils/contacto.util';
import { documentoTexto, nombreCompleto } from '../../utils/nombre.util';
import { fechaIso, limpiarPersona, problemaPersona } from '../../utils/persona.util';
import { COLUMNAS_CSV, EJEMPLO_CSV } from './usuarios-importar.data';

@Component({
  selector: 'app-identidades-importar',
  imports: [Encabezado, FormsModule, RouterLink, Icono, Cargando],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './usuarios-importar.html',
})
export class IdentidadesImportar implements OnInit {
  private readonly relojService = inject(RelojService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly unidadesService = inject(UnidadesService);
  private readonly vigilanteService = inject(VigilanteService);
  private readonly accionesService = inject(AccionesService);
  private readonly borradoresService = inject(BorradoresService);
  private readonly router = inject(Router);
  private readonly interfazService = inject(InterfazService);
  private readonly catalogosService = inject(CatalogosService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  protected readonly filasCsv = computed(() =>
    Math.max(
      0,
      this.texto()
        .split('\n')
        .filter((l) => l.trim()).length - 1,
    ),
  );
  protected readonly ctx = this.vigilanteService.contexto;
  protected readonly esOrg = computed(() => this.ctx().rol === 'organizador');
  protected readonly texto = signal('');
  protected readonly filas = signal<FilaImport[]>([]);
  protected readonly validando = signal(false);
  protected readonly validas = computed(() => this.filas().filter((f) => !f.error));

  ngOnInit(): void {
    this.interfazService.fijar('Importar usuarios', [MIGA_ADMIN, MIGA_USUARIOS, { t: 'Importar' }]);
  }

  protected tipo(t: TipoUsuarioId): string {
    return t ? this.tiposUsuarioService.nombre(t) : '¿tipo?';
  }

  private deCatalogo(t: TipoCatalogo, v: string): string | undefined {
    if (!v.trim()) return '';
    const x = sinTildes(v.trim());
    return this.catalogosService.activos(t).find((i) => i.id === x || sinTildes(i.nombre) === x)?.id;
  }

  private tipoDe(v: string): TipoUsuarioId {
    return this.tiposUsuarioService.activos().find((t) => sinTildes(t.nombre) === sinTildes(v))?.id ?? (v as TipoUsuarioId);
  }

  protected doc(f: FilaImport): string {
    return (
      documentoTexto({ tipoDocumento: f.datos.persona.tipoDocumento || undefined, numeroDocumento: f.datos.persona.numeroDocumento }) ||
      'Sin documento'
    );
  }

  protected ejemplo(): string {
    return this.esOrg() ? EJEMPLO_CSV.replaceAll('UT Amazonas', this.ctx().unidad!) : EJEMPLO_CSV;
  }

  protected leerArchivo(e: Event): void {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (f) void f.text().then((t) => this.texto.set(t));
  }

  protected async validar(): Promise<void> {
    this.validando.set(true);
    await esperar(500);
    const lineas = this.texto()
      .trim()
      .split(/\r?\n/)
      .filter((l) => l.trim());
    const cab = (lineas[0] ?? '')
      .toLowerCase()
      .split(',')
      .map((x) => x.trim());
    const tieneCab = cab.includes('nombres') && cab.includes('usuario');
    const orden = tieneCab ? cab : COLUMNAS_CSV;
    const vistos = new Set<string>();
    const c = this.ctx();
    const ahora = this.relojService.ahora();
    const filas = lineas.slice(tieneCab ? 1 : 0).map((l, k): FilaImport => {
      const v = l.split(',').map((x) => x.trim());
      const get = (k2: string) => v[orden.indexOf(k2)] ?? '';
      const tdoc = get('tipo_documento').toUpperCase();
      const sexo = get('sexo').charAt(0).toUpperCase();
      const persona = limpiarPersona({
        nombres: get('nombres'),
        apellidoPaterno: get('apellido_paterno'),
        apellidoMaterno: get('apellido_materno'),
        tipoDocumento: (TIPOS_DOCUMENTO.some((t) => t.id === tdoc) ? tdoc : '') as DatosPersona['tipoDocumento'],
        numeroDocumento: get('numero_documento'),
        sexo: (sexo === 'F' || sexo === 'M' ? sexo : '') as DatosPersona['sexo'],
        nacimiento: fechaIso(get('fecha_nacimiento')),
        celular: get('celular'),
        grado: this.deCatalogo('grado', get('grado')) ?? '',
      });
      const modalidad = this.deCatalogo('modalidad', get('modalidad'));
      const d: BorradorIdentidad = {
        nombre: nombreCompleto(persona),
        persona,
        modalidad: modalidad || undefined,
        usuario: get('usuario').trim().toLowerCase(),
        correo: get('correo').toLowerCase(),
        correoPersonal: get('correo_personal').toLowerCase() || undefined,
        tipo: this.tipoDe(get('tipo')),
        unidad: get('unidad'),
        cargo: get('cargo'),
        perfiles: [],
      };
      const claveDoc = `${persona.tipoDocumento}:${persona.numeroDocumento}`;
      let error = '';
      if (get('tipo_documento') && !persona.tipoDocumento)
        error = `Tipo de documento desconocido: ${get('tipo_documento')}. Usa DNI, CE, CPP o PAS.`;
      else if (get('sexo') && !persona.sexo) error = `Sexo desconocido: ${get('sexo')}. Usa F o M.`;
      else if (get('grado') && !persona.grado)
        error = `Grado académico desconocido: ${get('grado')}. Agrégalo primero en Catálogos generales.`;
      else if (get('modalidad') && !modalidad)
        error = `Modalidad desconocida: ${get('modalidad')}. Agrégala primero en Catálogos generales.`;
      else if (problemaPersona(persona, ahora, (t, n) => this.consultaUsuariosService.porDocumento(t, n)))
        error = problemaPersona(persona, ahora, (t, n) => this.consultaUsuariosService.porDocumento(t, n));
      else if (!d.usuario || !d.correo) error = 'Faltan el usuario o el correo.';
      else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.correo)) error = 'El correo no es válido.';
      else if (!this.tiposUsuarioService.esActivo(d.tipo))
        error = `Tipo desconocido o desactivado: ${d.tipo}. Revísalo en Catálogos generales.`;
      else if (this.unidadesService.unidad(d.unidad)?.estado !== 'activa')
        error = `Unidad desconocida o inactiva: ${d.unidad}. Créala primero en Unidades.`;
      else if (this.consultaUsuariosService.porUsuario(d.usuario) || this.consultaUsuariosService.duenoCorreo(d.correo))
        error = 'Ya existe un usuario con ese usuario o correo.';
      else if (
        d.correoPersonal &&
        errorCorreoPersonal(d.correoPersonal, d.correo, this.consultaUsuariosService.duenoCorreo(d.correoPersonal))
      )
        error = `Correo personal: ${errorCorreoPersonal(d.correoPersonal, d.correo, this.consultaUsuariosService.duenoCorreo(d.correoPersonal))}`;
      else if (
        vistos.has(d.usuario) ||
        vistos.has(d.correo) ||
        vistos.has(claveDoc) ||
        (!!d.correoPersonal && vistos.has(d.correoPersonal))
      )
        error = 'Repetida dentro del archivo.';
      else if (c.rol === 'organizador' && d.unidad !== c.unidad) error = `Solo puedes importar en ${c.unidad}.`;
      else if (c.rol === 'organizador' && !c.delegacion?.tipos.includes(d.tipo)) error = 'No administras ese tipo de usuario.';
      vistos.add(d.usuario);
      vistos.add(d.correo);
      if (d.correoPersonal) vistos.add(d.correoPersonal);
      vistos.add(claveDoc);
      return { n: k + (tieneCab ? 2 : 1), datos: d, error };
    });
    this.filas.set(filas);
    this.validando.set(false);
  }

  protected continuar(): void {
    const id = this.borradoresService.guardar(
      'importacion',
      this.validas().map((f) => f.datos),
    );
    void this.router.navigateByUrl(this.accionesService.url('importar', id));
  }
}
