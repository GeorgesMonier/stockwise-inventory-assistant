import { bootstrapApplication } from '@angular/platform-browser';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { AppShellComponent } from './app/layout/app-shell.component';
import { routes } from './app/app.routes';

bootstrapApplication(AppShellComponent, {
  providers: [provideRouter(routes), provideHttpClient()],
}).catch((err) => console.error(err));
