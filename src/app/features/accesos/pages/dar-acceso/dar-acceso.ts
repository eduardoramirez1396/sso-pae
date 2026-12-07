import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { BorradoresService } from '@core/navegacion/borradores.service';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { OrigenesService } from '@core/navegacion/origenes.service';
import { RefsService } from '@core/navegacion/refs.service';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { AccionesService } from '@features/confirmaciones/services/acciones.service';
import { ResponsablesService } from '@features/responsables/services/responsables.service';
import { PasosAlta } from '@features/usuarios/components/pasos-alta/pasos-alta';
import { MIGA_USUARIOS } from '@features/usuarios/data/migas.data';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { MIGA_ACCESOS } from '../../data/migas.data';
import { BorradorAccesos } from '../../models/borradores-acceso.model';
import { AlcanceAcceso } from './alcance-acceso/alcance-acceso';
import { DarAccesoStore } from './dar-acceso.store';
import { ElegirPerfiles } from './elegir-perfiles/elegir-perfiles';
import { ElegirPersonas } from './elegir-personas/elegir-personas';
import { GestionUnidad } from './gestion-unidad/gestion-unidad';
import { PersonaElegida } from './persona-elegida/persona-elegida';
import { ResumenAcceso } from './resumen-acceso/resumen-acceso';

@Component({
  selector: 'app-dar-acceso',
  imports: [
    AlcanceAcceso,
    ElegirPerfiles,
    ElegirPersonas,
    Encabezado,
    FormsModule,
    GestionUnidad,
    Icono,
    PasosAlta,
    PersonaElegida,
    ResumenAcceso,
    RouterLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dar-acceso.html',
  providers: [DarAccesoStore],
})
export class DarAcceso implements OnInit {
  private readonly responsablesService = inject(ResponsablesService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly accionesService = inject(AccionesService);
  private readonly borradoresService = inject(BorradoresService);
  private readonly router = inject(Router);
  private readonly interfazService = inject(InterfazService);
  private readonly origenesService = inject(OrigenesService);
  private readonly refsService = inject(RefsService);
  protected readonly acceso = inject(DarAccesoStore);

  readonly appQ = input<string>(undefined, { alias: 'app' });
  readonly modoQ = input<string>(undefined, { alias: 'modo' });
  readonly personaQ = input<string>(undefined, { alias: 'persona' });
  readonly nuevoQ = input<string>(undefined, { alias: 'nuevo' });
  readonly perfilQ = input<string>(undefined, { alias: 'perfil' });
  readonly origenQ = input<string>(undefined, { alias: 'origen' });

  protected readonly origen = computed(() => this.origenesService.de(this.origenQ()));
  protected readonly ficha = computed(() => (this.acceso.fija() ? `/admin/identidades/${this.acceso.refPersona()}` : null));
  protected readonly regreso = computed(() => this.origen()?.url ?? this.ficha());
  protected readonly limites = computed(() => {
    if (!this.acceso.esOrg()) return null;
    const porApp = new Map<string, string[]>();
    for (const p of this.responsablesService.perfilesDelegables(this.acceso.ctx().delegacion))
      porApp.set(p.app, [...(porApp.get(p.app) ?? []), p.nombre]);
    const texto = [...porApp]
      .map(([app, l]) => `${l.join(', ')} (${this.consultaAplicativosService.cliente(app)?.nombre ?? app})`)
      .join('; ');
    return { unidad: this.acceso.unidadOrg(), texto: texto || 'ningún perfil todavía' };
  });

  constructor() {
    this.acceso.conectar(computed(() => ({ app: this.appQ(), modo: this.modoQ(), persona: this.personaQ(), nuevo: this.nuevoQ() })));
  }

  ngOnInit(): void {
    const f = this.acceso.fija();
    const o = this.origen();
    this.interfazService.fijar(
      'Dar acceso',
      o
        ? [MIGA_ADMIN, ...o.migas, { t: 'Dar acceso' }]
        : f
          ? [MIGA_ADMIN, MIGA_USUARIOS, { t: f.nombre, url: this.ficha()! }, { t: 'Dar acceso' }]
          : [MIGA_ADMIN, MIGA_ACCESOS, { t: 'Dar acceso' }],
    );
    const pedido = this.refsService.resolver('perfil', this.perfilQ());
    if (pedido && this.acceso.dables().some((p) => p.id === pedido && this.acceso.appsSel().includes(p.app))) {
      this.acceso.sel.set([pedido]);
      this.acceso.ajustarTipos();
    } else this.acceso.sel.set(this.acceso.gruposPerfiles().flatMap((g) => (g.perfiles.length === 1 ? [g.perfiles[0].id] : [])));
  }

  protected consulta(url: string | null): Record<string, string> | null {
    const q = url?.split('?')[1];
    return q ? Object.fromEntries(new URLSearchParams(q)) : null;
  }

  protected continuar(): void {
    this.acceso.intento.set(true);
    if (this.acceso.error()) return;
    const b: BorradorAccesos = {
      perfiles: this.acceso.soloResp() ? [] : this.acceso.sel(),
      subs: this.acceso.elegidos(),
      ambito: this.acceso.ambito(),
      hasta: this.acceso.hasta(),
      motivo: this.acceso.soloResp() ? '' : this.acceso.motivo().trim(),
      modo: this.acceso.modo(),
      ...(this.acceso.paraUna()
        ? { ficha: this.regreso()!, persona: this.acceso.refPersona() }
        : this.origen()
          ? { ficha: this.origen()!.url }
          : {}),
      volverA: this.router.url,
      ...(this.acceso.modo() === 'grupo'
        ? { grupo: { tipos: this.acceso.tipos(), unidades: this.acceso.unidadesGrupo(), automatica: this.acceso.automatica() } }
        : {}),
      ...(this.acceso.nombraResp()
        ? {
            responsable: {
              unidad: this.acceso.personaUna()!.unidad,
              unidades: this.acceso.respUnidades(),
              tipos: this.acceso.respTipos(),
              permisos: this.acceso.respPermisos(),
              apps: this.acceso.respPermisos().asignarAccesos ? this.acceso.respApps() : [],
              perfiles: this.acceso.respPermisos().asignarAccesos ? this.acceso.perfilesRespSel() : [],
              hasta: this.acceso.respHasta(),
            },
          }
        : {}),
    };
    const id = this.borradoresService.guardar('accesos', b);
    void this.router.navigateByUrl(this.accionesService.url('dar-accesos', id));
  }
}
