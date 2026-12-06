import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { RUTA_SISTEMAS } from '@core/config/sistema.config';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { CLAVE_DEMO, PERFILES_RAPIDOS } from '@features/demo/data/demo.data';
import { DemoService } from '@features/demo/services/demo.service';
import { PoliticasService } from '@features/politicas/services/politicas.service';
import { exigeFactor } from '@features/politicas/utils/politica.util';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { Avatar } from '@shared/ui/avatar/avatar';
import { Cargando } from '@shared/ui/cargando/cargando';
import { Icono } from '@shared/ui/icono/icono';
import { esperar } from '@shared/utils/esperar.util';
import { MarcoAuth } from '../../components/marco-auth/marco-auth';
import { IngresoService } from '../../services/ingreso.service';

const GRUPO: Record<string, { etiqueta: string; clase: string }> = {
  personal_pae: { etiqueta: 'Interno', clase: 'bg-marca-50 text-marca-700' },
  personal_campo: { etiqueta: 'Campo', clase: 'bg-sky-50 text-sky-700' },
  miembro_cgc: { etiqueta: 'Externo', clase: 'bg-acento-50 text-acento-700' },
  proveedor: { etiqueta: 'Externo', clase: 'bg-acento-50 text-acento-700' },
};

@Component({
  selector: 'app-ingreso',
  imports: [MarcoAuth, FormsModule, RouterLink, Icono, Avatar, Cargando],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ingreso.html',
})
export class Ingreso implements OnInit {
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly politicasService = inject(PoliticasService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly sesionesService = inject(SesionesService);
  protected readonly ingresoService = inject(IngresoService);
  private readonly demoService = inject(DemoService);
  private readonly router = inject(Router);

  readonly continuar = input<string>();
  readonly motivo = input<string>();
  readonly salida = input<string>();

  protected readonly CLAVE = CLAVE_DEMO;
  protected readonly usuario = signal('');
  protected readonly clave = signal('');
  protected readonly modo = signal<'perfiles' | 'usuario'>('perfiles');
  protected readonly ver = signal(false);
  protected readonly error = signal('');
  protected readonly cargando = signal<string | null>(null);
  protected readonly progreso = signal('');
  protected readonly perfiles = computed(() =>
    PERFILES_RAPIDOS.map((p) => {
      const i = this.consultaUsuariosService.porUsuario(p.usuario);
      const pol = i ? this.politicasService.politica(i.tipo) : null;
      const sinFactor = !!i && !!pol && !exigeFactor(pol) && !i.factor;
      const app = !!i && (i.exigeAutenticador || i.factor === 'app');
      const nombre = i?.nombre ?? p.usuario;
      const partes = nombre.split(' ');
      return {
        ...p,
        nombre,
        corto: partes.length > 2 ? `${partes[0]} ${partes[1]}` : nombre,
        grupo: GRUPO[i?.tipo ?? 'personal_pae'] ?? GRUPO[this.tiposUsuarioService.esExterno(i!.tipo) ? 'proveedor' : 'personal_pae'],
        factor: sinFactor ? 'Sin doble factor' : app ? 'App autenticadora' : 'Código al correo',
        icono: sinFactor ? 'candado-abierto' : app ? 'movil' : 'correo',
      };
    }),
  );
  protected readonly destinoApp = computed(() => {
    const c = this.continuar();
    if (!c?.startsWith('/sso/authorize')) return null;
    const id = new URLSearchParams(c.split('?')[1] ?? '').get('client_id');
    return id ? (this.consultaAplicativosService.cliente(id)?.nombre ?? null) : null;
  });

  ngOnInit(): void {
    if (this.motivo() || this.sesionesService.motivoUltimoCierre()) this.sesionesService.olvidarCookie();
    if (this.sesionesService.sesionActual() && !this.continuar()) void this.router.navigateByUrl(RUTA_SISTEMAS);
  }

  protected async rapido(usuario: string): Promise<void> {
    this.error.set('');
    this.cargando.set(usuario);
    const r = await this.demoService.entrarRapido(usuario, this.continuar(), (t) => this.progreso.set(t));
    this.cargando.set(null);
    if (!r.ok) {
      this.error.set(r.mensaje);
      return;
    }
    await this.router.navigateByUrl(r.destino);
  }

  protected async enviar(): Promise<void> {
    this.error.set('');
    if (!this.usuario().trim() || !this.clave()) {
      this.error.set('Escribe tu usuario y tu contraseña.');
      return;
    }
    this.cargando.set('_form');
    await esperar(350);
    const r = await this.ingresoService.ingresar(this.usuario(), this.clave(), this.continuar());
    this.cargando.set(null);
    this.clave.set('');
    if (r.tipo === 'error' || r.tipo === 'no_disponible') this.error.set(r.mensaje);
    else if (r.tipo === 'factor') await this.router.navigate(['/sso/verificacion']);
    else await this.router.navigateByUrl(r.destino);
  }
}
