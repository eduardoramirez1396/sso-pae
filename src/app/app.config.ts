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
import { UsoCategoriasService } from '@features/categorias/services/uso-categorias.service';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { LimpiezaService } from '@features/plantillas/limpieza.service';
import { PlantillasService } from '@features/plantillas/plantillas.service';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideAppInitializer(async () => {
      const usoCategoriasService = inject(UsoCategoriasService);
      const plantillasService = inject(PlantillasService);
      inject(LimpiezaService).iniciar();
      await plantillasService.iniciar();
      usoCategoriasService.completar();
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
        const sesion = inject(SesionService);
        return () => sesion.actual();
      },
    },
  ],
};
