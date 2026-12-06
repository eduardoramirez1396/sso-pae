import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { ItemMenu } from '@core/interfaz/interfaz.model';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { fechaHora, hace } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { ContrasenasService } from '@features/autenticacion/services/contrasenas.service';
import { LineaTiempo } from '@features/bitacora/components/linea-tiempo/linea-tiempo';
import { CatalogosService } from '@features/catalogos/services/catalogos.service';
import { AccionesService } from '@features/confirmaciones/services/acciones.service';
import { Sesion } from '@features/sesiones/models/sesion.model';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { describirAmr } from '@features/sesiones/utils/sesion.util';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { celularTexto, documentoTexto, textoSexo } from '@features/usuarios/utils/nombre.util';
import { edad } from '@features/usuarios/utils/persona.util';
import { Cargando } from '@shared/ui/cargando/cargando';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { Columna } from '@shared/ui/tabla/columna.model';
import { Tabla } from '@shared/ui/tabla/tabla';
import { esperar } from '@shared/utils/esperar.util';

@Component({
  selector: 'app-cuenta',
  imports: [Encabezado, Icono, Cargando, LineaTiempo, Tabla, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cuenta.html',
})
export class Cuenta implements OnInit {
  protected readonly sesionesService = inject(SesionesService);
  private readonly contrasenasService = inject(ContrasenasService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly bitacoraService = inject(BitacoraService);
  private readonly relojService = inject(RelojService);
  private readonly accionesService = inject(AccionesService);
  private readonly router = inject(Router);
  private readonly interfazService = inject(InterfazService);
  private readonly catalogosService = inject(CatalogosService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  protected readonly actual = signal('');
  protected readonly nueva = signal('');
  protected readonly paso = signal<'form' | 'confirmar'>('form');
  protected readonly error = signal('');
  protected readonly ocupado = signal(false);
  protected readonly tipo = computed(() => this.tiposUsuarioService.nombre(this.sesionesService.personaActual()?.tipo ?? 'personal_pae'));
  protected readonly documento = computed(() => {
    const p = this.sesionesService.personaActual();
    return p ? documentoTexto(p) : '';
  });
  protected readonly sexo = computed(() => {
    const p = this.sesionesService.personaActual();
    if (!p?.sexo) return '';
    const e = edad(p.nacimiento, this.relojService.ahora());
    return textoSexo(p.sexo) + (e ? ` · ${e} años` : '');
  });
  protected readonly nacimiento = computed(() => {
    const n = this.sesionesService.personaActual()?.nacimiento;
    if (!n) return '';
    const [y, m, d] = n.split('-');
    return `${d}/${m}/${y}`;
  });
  protected readonly celular = computed(() => celularTexto(this.sesionesService.personaActual()?.celular));
  protected readonly grado = computed(() => this.catalogosService.nombre('grado', this.sesionesService.personaActual()?.grado));
  protected readonly modalidad = computed(() => this.catalogosService.nombre('modalidad', this.sesionesService.personaActual()?.modalidad));
  protected readonly noCumple = (r: { ok: boolean }) => !r.ok;
  protected readonly reglas = computed(() =>
    this.contrasenasService.reglasClave(this.nueva(), this.sesionesService.personaActual() ?? undefined),
  );
  protected readonly sesiones = computed(() => this.sesionesService.sesionesDe(this.sesionesService.personaActual()?.sub ?? ''));
  protected readonly otras = computed(
    () => this.sesiones().filter((s) => s.estado === 'activa' && s.sid !== this.sesionesService.sid()).length,
  );
  protected readonly eventos = computed(() => this.bitacoraService.deSujeto(this.sesionesService.personaActual()?.sub ?? ''));
  protected readonly idSesion = (s: Sesion) => s.sid;
  protected readonly columnas: Columna<Sesion>[] = [
    {
      id: 'dispositivo',
      titulo: 'Dispositivo',
      valor: (s) => s.dispositivo + (s.sid === this.sesionesService.sid() ? ' (esta)' : ''),
      sub: (s) => s.ip,
      movil: true,
    },
    {
      id: 'estado',
      titulo: 'Estado',
      valor: (s) => ({ activa: 'Abierta', cerrada: 'Cerrada', anulada: 'Anulada', vencida: 'Vencida' })[s.estado],
      tono: (s) => (s.estado === 'activa' ? 'ok' : s.estado === 'anulada' ? 'peligro' : 'neutra'),
      movil: true,
    },
    { id: 'inicio', titulo: 'Inicio', valor: (s) => fechaHora(s.inicio), orden: (s) => s.inicio, movil: true },
    { id: 'amr', titulo: 'Cómo ingresó', valor: (s) => describirAmr(s.amr) },
    {
      id: 'apps',
      titulo: 'Aplicativos',
      valor: (s) => s.clientes.map((c) => this.consultaAplicativosService.cliente(c)?.nombre ?? c).join(', ') || '—',
    },
    { id: 'fin', titulo: 'Motivo de cierre', valor: (s) => s.motivoFin ?? '—' },
  ];
  protected readonly accionesSesion = (s: Sesion): ItemMenu[] => [
    {
      id: 'cerrar',
      etiqueta: s.sid === this.sesionesService.sid() ? 'Cerrar sesión en todo' : 'Cerrar esta sesión',
      icono: 'salir',
      tono: 'peligro',
      deshabilitado: s.estado !== 'activa',
    },
  ];

  ngOnInit(): void {
    this.interfazService.fijar('Mi cuenta', [{ t: 'Sistemas', url: '/sistemas' }, { t: 'Mi cuenta' }]);
  }

  protected rel(t: number): string {
    return hace(t, this.relojService.ahoraSig());
  }

  protected alAccion(e: { id: string; fila: Sesion }): void {
    if (e.fila.sid === this.sesionesService.sid()) {
      window.scrollTo({ top: 0 });
      this.interfazService.confirmarSalida();
    } else void this.router.navigateByUrl(this.accionesService.url('cerrar-mi-sesion', e.fila.sid, 'cuenta'));
  }

  protected revisar(): void {
    this.error.set('');
    if (!this.actual() || !this.nueva()) return this.error.set('Completa los dos campos.');
    if (this.reglas().some((r) => !r.ok)) return this.error.set('La contraseña nueva no cumple las reglas.');
    this.paso.set('confirmar');
  }

  protected async cambiar(): Promise<void> {
    this.ocupado.set(true);
    await esperar(500);
    const r = await this.contrasenasService.cambiarClave(this.actual(), this.nueva());
    this.ocupado.set(false);
    this.paso.set('form');
    if (!r.ok) return this.error.set(r.mensaje);
    this.actual.set('');
    this.nueva.set('');
    this.interfazService.avisar(r.mensaje, 'ok');
  }
}
