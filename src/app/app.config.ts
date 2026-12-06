import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling, withViewTransitions } from '@angular/router';
import { routes } from './app.routes';
import { Idp } from './nucleo/idp';
import { SegApi } from './nucleo/seg-api';
import { Vigilante } from './nucleo/vigilante';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideAppInitializer(async () => {
      const idp = inject(Idp);
      const seg = inject(SegApi);
      const vig = inject(Vigilante);
      await idp.iniciar();
      seg.iniciar();
      vig.iniciar();
    }),
    provideRouter(routes, withViewTransitions({
        skipInitialTransition: true,
        // Si una navegación interrumpe a otra, la animación se salta sin error.
        onViewTransitionCreated: ({ transition }) => {
          for (const p of [transition.ready, transition.finished, transition.updateCallbackDone]) p.catch(() => undefined);
        },
      }), withComponentInputBinding(), withInMemoryScrolling({ scrollPositionRestoration: 'top', anchorScrolling: 'enabled' })),
  ],
};
