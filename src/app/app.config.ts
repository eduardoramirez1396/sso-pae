import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import {
  PreloadAllModules,
  provideRouter,
  withComponentInputBinding,
  withInMemoryScrolling,
  withPreloading,
  withViewTransitions,
} from '@angular/router';
import { ACTOR_ACTUAL } from '@core/auditoria/actor-actual.token';
import { DatosIdpService } from '@features/demo/services/datos-idp.service';
import { DatosSeguridadService } from '@features/demo/services/datos-seguridad.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideAppInitializer(async () => {
      const datosIdp = inject(DatosIdpService);
      const datosSeguridad = inject(DatosSeguridadService);
      const vigilante = inject(VigilanteService);
      await datosIdp.iniciar();
      datosSeguridad.iniciar();
      vigilante.iniciar();
    }),
    provideRouter(
      routes,
      withPreloading(PreloadAllModules),
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'top', anchorScrolling: 'enabled' }),
      withViewTransitions({
        skipInitialTransition: true,
        onViewTransitionCreated: ({ transition }) => {
          for (const p of [transition.ready, transition.finished, transition.updateCallbackDone]) p.catch(() => undefined);
        },
      }),
    ),
    {
      provide: ACTOR_ACTUAL,
      useFactory: () => {
        const vigilante = inject(VigilanteService);
        return () => vigilante.actor();
      },
    },
  ],
};
