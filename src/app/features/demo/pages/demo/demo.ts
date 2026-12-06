import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { borrarTodo } from '@core/almacenamiento/almacenamiento.util';
import { AutenticadorService } from '@core/externos/autenticador.service';
import { BuzonService } from '@core/externos/buzon.service';
import { hace } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { IngresoService } from '@features/autenticacion/services/ingreso.service';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { DemoService } from '../../services/demo.service';

@Component({
  selector: 'app-demo',
  imports: [RouterLink, Icono, FormsModule, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './demo.html',
})
export class DemoPagina {
  protected readonly ingresoService = inject(IngresoService);
  protected readonly sesionesService = inject(SesionesService);
  protected readonly relojService = inject(RelojService);
  private readonly buzonService = inject(BuzonService);
  private readonly autenticadorService = inject(AutenticadorService);
  private readonly demoService = inject(DemoService);

  protected readonly reiniciando = signal(false);
  protected readonly codigos = signal<{ usuario: string; etiqueta: string; codigo: string }[]>([]);
  protected readonly guion = [
    'Entra como Lucía (oficial) con un clic: verás cómo lee el código del buzón y abre la sesión.',
    'En Tus sistemas entra a SGI-PAE · Operación: no pide contraseña. En Cómo entraste están los 6 pasos de OIDC con PKCE.',
    'Vuelve a Sistemas y entra a la Consola de seguridad: si tienes varios perfiles en ella, eliges con cuál entrar.',
    'En la consola, Usuarios: ordena, pagina y usa el clic derecho sobre una fila para suspender.',
    'Sal y entra como Carmen (responsable de accesos): crea o importa usuarios; quedan por aprobar.',
    'Vuelve como Lucía: aprueba el alta. Revisa la línea de tiempo y la bitácora (sin códigos 2FA).',
    'Escribe mal la contraseña 5 veces: la cuenta se bloquea y llega un correo. Lucía la desbloquea.',
    'Adelanta el reloj +30 min: aparece el aviso de sesión y luego el cierre. Cierra sesión en todo.',
  ];
  protected readonly destinatarios = computed(() => [...new Set(this.buzonService.correos().map((c) => c.para))].sort());
  protected readonly opcionesDestinatario = computed<OpcionSelector[]>(() => this.destinatarios().map((d) => ({ valor: d, etiqueta: d })));
  protected readonly correos = computed(() => this.buzonService.correos().filter((c) => !this.filtroSig() || c.para === this.filtroSig()));
  protected readonly filtroSig = signal('');

  constructor() {
    const tick = async () => {
      const l = [];
      for (const c of this.autenticadorService.cuentas())
        l.push({ usuario: c.usuario, etiqueta: c.etiqueta, codigo: await this.demoService.codigoApp(c.usuario) });
      this.codigos.set(l);
    };
    void tick();
    setInterval(() => void tick(), 1000);
  }

  protected rel(t: number): string {
    return hace(t, this.relojService.ahoraSig());
  }

  protected qp(enlace: string): Record<string, string> {
    return Object.fromEntries(new URLSearchParams(enlace.split('?')[1] ?? '').entries());
  }

  protected leido(id: string): void {
    this.buzonService.marcarLeido(id);
  }

  protected reiniciar(): void {
    borrarTodo();
    location.href = '/sso/ingreso';
  }
}
