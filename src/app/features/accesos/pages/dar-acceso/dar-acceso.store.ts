import { computed, inject, Injectable, linkedSignal, signal, Signal, untracked } from '@angular/core';
import { RefsService } from '@core/navegacion/refs.service';
import { DIA, isoLocal } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { Delegacion, PermisosDelegados } from '@features/responsables/models/delegacion.model';
import { ResponsablesService } from '@features/responsables/services/responsables.service';
import { ambitoDe } from '@features/responsables/utils/ambito.util';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { TipoUsuarioId } from '@features/usuarios/models/tipo-usuario.model';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { AccesosService } from '../../services/accesos.service';
import { ConsultaAccesosService } from '../../services/consulta-accesos.service';
import { ReglasAccesoService } from '../../services/reglas-acceso.service';
import { MODOS_ACCESO } from './dar-acceso.data';
import { Modo, PedidoAcceso, Vence } from './dar-acceso.model';

@Injectable()
export class DarAccesoStore {
  private readonly sesionesService = inject(SesionesService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly consultaAccesosService = inject(ConsultaAccesosService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly permisosService = inject(PermisosService);
  private readonly responsablesService = inject(ResponsablesService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly reglasAccesoService = inject(ReglasAccesoService);
  private readonly accesosService = inject(AccesosService);
  private readonly vigilanteService = inject(VigilanteService);
  private readonly relojService = inject(RelojService);
  private readonly refsService = inject(RefsService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  private readonly fuente = signal<Signal<PedidoAcceso> | null>(null);
  private readonly pedido = computed<PedidoAcceso>(() => this.fuente()?.() ?? {});
  private readonly appPedida = computed(() => this.pedido().app);
  private readonly modoPedido = computed(() => this.pedido().modo);
  private readonly cuentaNueva = computed(() => this.pedido().nuevo);
  readonly refPersona = computed(() => this.pedido().persona ?? this.cuentaNueva());
  readonly ctx = this.vigilanteService.contexto;
  readonly esOrg = computed(() => this.ctx().rol === 'organizador');
  readonly unidadOrg = computed(() => (this.ctx().unidades ?? [this.ctx().unidad ?? '']).join(', '));
  readonly yo = computed(() => this.sesionesService.personaActual()?.sub ?? '');
  readonly fija = computed(() => {
    const sub = this.refsService.resolver('identidad', this.refPersona());
    const i = sub ? this.consultaUsuariosService.identidad(sub) : undefined;
    return i && i.estado !== 'baja' && i.sub !== this.yo() && this.visibles().some((v) => v.sub === i.sub) ? i : null;
  });
  readonly recien = computed(() => !!this.cuentaNueva() && !!this.fija() && !this.soltar());
  readonly soltar = signal(false);
  readonly paraUna = computed(() => (this.soltar() ? null : this.fija()));
  readonly appsSel = linkedSignal<string[]>(() =>
    (this.appPedida() ?? '').split(',').filter((a) => a && !this.consultaAplicativosService.deBaja(a)),
  );
  readonly sel = signal<string[]>([]);
  readonly modo = linkedSignal<Modo>(() => (this.fija() ? 'una' : (MODOS_ACCESO.find((m) => m === this.modoPedido()) ?? 'grupo')));
  readonly tipos = signal<TipoUsuarioId[]>(['personal_pae']);
  readonly unidades = signal<string[]>([]);
  readonly automatica = signal(true);
  readonly subs = signal<string[]>([]);
  readonly una = linkedSignal(() => this.fija()?.sub ?? '');
  readonly ambitoModo = signal<'propia' | 'fijo'>('propia');
  readonly ambitoFijo = signal('');
  readonly vence = signal<Vence>('sin');
  readonly fechaFin = signal('');
  readonly motivo = signal('');
  readonly intento = signal(false);

  // --- Responsable de accesos: qué podrá hacer y con qué tipos de usuario de su unidad ---
  /** Solo al dar acceso a una persona, y solo quien puede nombrar responsables. */
  readonly puedeNombrar = computed(() => {
    const p = this.personaUna();
    return !!p && !this.esOrg() && this.permisosService.puede(this.yo(), 'delegaciones', p);
  });
  /** Con la persona ya elegida, lo que podrá hacer se pregunta primero, antes de los aplicativos. */
  readonly respArriba = computed(() => this.puedeNombrar() && !!this.paraUna());
  /** Con la persona elegida y si puede ser responsable, la página solo define su rol de responsable de accesos. */
  readonly soloResp = computed(() => this.respArriba() && !this.bloqueoResp());
  readonly delegacionPrevia = computed(() => {
    const p = this.personaUna();
    return p ? this.responsablesService.delegacionDe(p.sub) : undefined;
  });
  /** Por qué no puede administrar a otros (unidad externa, no es personal del PAE, permisos altos…). */
  readonly bloqueoResp = computed(() => {
    const p = this.personaUna();
    return p ? this.responsablesService.motivoNoOrganizador(p.sub, p.unidad) : null;
  });
  /**
   * Clave estable de la persona y su delegación: los valores del formulario solo se reinician si cambia la persona
   * o su delegación, no cada vez que avanza el reloj o se refresca su ficha.
   */
  private readonly claveResp = computed(() => `${this.personaUna()?.sub ?? ''}|${this.delegacionPrevia()?.id ?? ''}`);
  private previa(): Delegacion | undefined {
    return untracked(() => this.delegacionPrevia());
  }
  readonly respPermisos = linkedSignal<string, PermisosDelegados>({
    source: this.claveResp,
    computation: () =>
      this.previa()
        ? { ...this.previa()!.permisos }
        : { crear: false, asignarAccesos: false, suspender: false, cerrarSesiones: false, baja: false },
  });
  /** Ámbito: unidades que atenderá; por defecto, la suya. */
  readonly respUnidades = linkedSignal<string, string[]>({
    source: this.claveResp,
    computation: () => {
      const d = this.previa();
      const p = untracked(() => this.personaUna());
      return d ? [...ambitoDe(d)] : p ? [p.unidad] : [];
    },
  });
  readonly respTipos = linkedSignal<string, TipoUsuarioId[]>({
    source: this.claveResp,
    computation: () => [...(this.previa()?.tipos ?? ['personal_pae'])],
  });
  readonly respApps = linkedSignal<string, string[]>({
    source: this.claveResp,
    computation: () => [...(this.previa()?.apps ?? untracked(() => this.appsSel()))],
  });
  /** Perfiles concretos que podrá dar; si un aplicativo no tiene ninguno aquí, podrá dar todos los de ese aplicativo. */
  readonly respPerfiles = linkedSignal<string, string[]>({
    source: this.claveResp,
    computation: () => [...(this.previa()?.perfiles ?? [])],
  });
  readonly perfilesRespSel = computed(() =>
    this.respPerfiles().filter((id) => this.respApps().includes(this.perfilesService.perfil(id)?.app ?? '')),
  );
  /** Será responsable si marcas al menos una cosa que podrá hacer. */
  readonly respActivo = computed(() => Object.values(this.respPermisos()).some(Boolean));
  /** Hasta cuándo será responsable (fecha local aaaa-mm-dd); por defecto, 6 meses o lo que ya tenía. */
  readonly respFin = linkedSignal<string, string>({
    source: this.claveResp,
    computation: () => isoLocal(this.previa()?.hasta ?? untracked(() => this.finEnMeses(6))),
  });
  readonly respHasta = computed(() => (this.respFin() ? new Date(`${this.respFin()}T23:59:00`).getTime() : 0));

  finEnMeses(meses: number): number {
    const d = new Date(this.relojService.ahora());
    d.setMonth(d.getMonth() + meses);
    return d.getTime();
  }
  readonly nombraResp = computed(() => this.puedeNombrar() && this.respActivo() && !this.bloqueoResp());
  readonly dables = computed(() => {
    const t = this.personaUna()?.tipo;
    return this.perfilesService
      .catalogo()
      .filter(
        (p) =>
          !p.privilegiado &&
          !this.consultaAplicativosService.deBaja(p.app) &&
          (!t || p.tipos.includes(t)) &&
          (!this.esOrg() || this.responsablesService.delegable(this.ctx().delegacion, p.id)),
      );
  });
  readonly personaUna = computed(() =>
    this.modo() === 'una' && this.una() ? (this.consultaUsuariosService.identidad(this.una()) ?? null) : null,
  );
  readonly suyos = computed(
    () => new Set(this.personaUna() ? this.consultaAccesosService.asignacionesDe(this.personaUna()!.sub).map((a) => a.perfil) : []),
  );
  readonly gruposPerfiles = computed(() =>
    this.appsSel().map((app) => {
      const perfiles = this.dables().filter((p) => p.app === app);
      return { app, nombre: this.nombreApp(app), perfiles, marcados: perfiles.filter((p) => this.sel().includes(p.id)).length };
    }),
  );
  readonly perfilesSel = computed(() =>
    this.sel()
      .map((id) => this.perfilesService.perfil(id))
      .filter((p): p is NonNullable<typeof p> => !!p),
  );
  readonly tiposDisponibles = computed(() => {
    const tipos = this.tiposUsuarioService.tipos();
    const permit = this.esOrg() ? (this.ctx().delegacion?.tipos ?? []) : tipos.map((t) => t.id);
    return tipos.filter((t) => permit.includes(t.id) && this.admite(t.id));
  });
  readonly visibles = computed(() => this.permisosService.visiblesPara(this.yo()).filter((i) => i.estado !== 'baja'));
  readonly ambito = computed(() => (this.esOrg() || this.ambitoModo() === 'propia' ? 'propia' : this.ambitoFijo()));
  readonly hasta = computed<number | undefined>(() => {
    const v = this.vence();
    if (v === 'sin') return undefined;
    if (v === 'fecha') return this.fechaFin() ? new Date(`${this.fechaFin()}T23:59:00`).getTime() : undefined;
    return this.relojService.ahora() + Number(v) * DIA;
  });
  readonly unidadesGrupo = computed(() => (this.esOrg() ? (this.ctx().unidades ?? []) : this.unidades()));
  readonly elegidos = computed<string[]>(() => {
    const m = this.modo();
    if (m === 'una') return this.una() ? [this.una()] : [];
    if (m === 'varias') return this.subs();
    const visibles = new Set(this.visibles().map((i) => i.sub));
    return this.reglasAccesoService
      .personasDelGrupo(this.tipos(), this.unidadesGrupo())
      .filter((i) => visibles.has(i.sub))
      .map((i) => i.sub);
  });
  readonly destinos = computed(() => {
    const ps = this.sel();
    if (!ps.length || (this.ambito() !== 'propia' && !this.ambito())) return [];
    const subs = this.elegidos();
    const porPerfil = ps.map((p) => ({ p, d: this.accesosService.revisarDestinos(p, subs, this.ambito(), this.yo()) }));
    const nombreP = (id: string) => this.perfilesService.perfil(id)?.nombre ?? id;
    const orden = { dar: 0, ya: 1, no: 2 };
    return subs
      .map((sub, k) => {
        const items = porPerfil.map((x) => ({ perfil: x.p, ...x.d[k] }));
        const dar = items.filter((x) => x.estado === 'dar');
        const ya = items.filter((x) => x.estado === 'ya');
        const no = items.filter((x) => x.estado === 'no');
        const estado: 'dar' | 'ya' | 'no' = dar.length ? 'dar' : no.length ? 'no' : 'ya';
        const ambito = items[0]?.ambito ?? '';
        let texto: string;
        if (items.length === 1)
          texto = estado === 'dar' ? `Ámbito: ${ambito}` : estado === 'ya' ? 'Ya lo tiene' : (no[0].motivo ?? 'No puede recibirlo');
        else if (estado === 'dar')
          texto =
            dar.length === items.length
              ? `Recibe los ${items.length} · ${ambito}`
              : `Recibe ${dar.map((x) => nombreP(x.perfil)).join(', ')}${no.length ? ` · ${nombreP(no[0].perfil)}: ${no[0].motivo}` : ''}`;
        else if (estado === 'ya') texto = 'Ya los tiene';
        else
          texto = `${ya.length ? `Ya tiene ${ya.map((x) => nombreP(x.perfil)).join(', ')} · ` : ''}${items.length > 1 ? `${nombreP(no[0].perfil)}: ` : ''}${no[0].motivo}`;
        return { sub, ambito, estado, texto, dar: dar.length };
      })
      .sort((a, b) => orden[a.estado] - orden[b.estado] || this.nombre(a.sub).localeCompare(this.nombre(b.sub)));
  });
  readonly resumen = computed(() => {
    const d = this.destinos();
    return {
      dar: d.filter((x) => x.estado === 'dar').length,
      ya: d.filter((x) => x.estado === 'ya').length,
      no: d.filter((x) => x.estado === 'no').length,
      accesos: d.reduce((n, x) => n + x.dar, 0),
    };
  });
  readonly error = computed(() => {
    const resp = this.nombraResp();
    if (this.soloResp() && !resp) return 'Marca al menos una cosa que podrá hacer.';
    if (resp && (!this.respHasta() || this.respHasta() <= this.relojService.ahora()))
      return 'La fecha de fin como responsable de accesos debe ser futura.';
    if (resp) {
      const m = this.responsablesService.motivoAmbito(this.respUnidades());
      if (m) return m;
    }
    if (resp && !this.respTipos().length) return 'Elige al menos un tipo de usuario que podrá atender.';
    if (resp && this.respPermisos().asignarAccesos && !this.respApps().length) return 'Elige los aplicativos cuyos accesos podrá dar.';
    if (this.soloResp()) return '';
    if (!this.sel().length && !resp) return 'Elige el aplicativo y al menos un perfil.';
    if (this.modo() === 'grupo' && !this.tipos().length) return 'Elige al menos un tipo de usuario.';
    if (this.modo() === 'varias' && !this.subs().length) return 'Elige al menos una persona.';
    if (this.modo() === 'una' && !this.una()) return 'Elige a la persona.';
    if (this.ambito() !== 'propia' && !this.ambito()) return 'Elige el ámbito.';
    if (this.vence() === 'fecha' && !this.hasta()) return 'Elige la fecha de fin.';
    if (this.motivo().trim().length < 10) return 'Escribe el motivo (al menos 10 caracteres).';
    if (this.sel().length && !this.resumen().dar && !resp && !(this.modo() === 'grupo' && this.automatica()))
      return 'Nadie recibiría el acceso con lo que elegiste.';
    return '';
  });

  admite(t: TipoUsuarioId): boolean {
    return !this.perfilesSel().length || this.perfilesSel().some((p) => p.tipos.includes(t));
  }

  nombreApp(clientId: string): string {
    return this.consultaAplicativosService.nombreApp(clientId);
  }

  nombre(sub: string): string {
    return this.consultaUsuariosService.identidad(sub)?.nombre ?? sub;
  }

  conectar(pedido: Signal<PedidoAcceso>): void {
    this.fuente.set(pedido);
  }

  ajustarTipos(): void {
    const ok = this.tiposDisponibles().map((t) => t.id);
    const l = this.tipos().filter((t) => ok.includes(t));
    this.tipos.set(l.length ? l : ok.slice(0, 1));
  }
}
