import { Component, HostListener, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { ChatStore } from '../core/state/chat.store';
import { IconComponent } from '../shared/components/icon.component';
import { SidebarComponent } from './components/sidebar.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, IconComponent, SidebarComponent],
  template: `
    <div class="shell">
      <app-sidebar
        [open]="open()"
        [mobile]="mobile()"
        (close)="open.set(false)"
        (newConversation)="newChat()" />

      <div class="main">
        <header class="top">
          <button class="burger" (click)="toggle()" [attr.aria-label]="open() ? 'Ocultar menú' : 'Mostrar menú'" aria-controls="menu">
            <app-icon name="menu" />
          </button>
          <a class="brand" routerLink="/" aria-label="Ir al chat">
            <svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true">
              <rect width="32" height="32" rx="9" fill="#0B1F4D" />
              <path d="M8 11.5 16 7l8 4.5v9L16 25l-8-4.5z" fill="none" stroke="#fff" stroke-width="1.8" stroke-linejoin="round" />
              <path d="M8 11.5 16 16l8-4.5M16 16v9" fill="none" stroke="#2F6BFF" stroke-width="1.8" stroke-linejoin="round" />
            </svg>
            <span>Stockwise</span>
          </a>
          <span class="tag">Asistente de inventario</span>
        </header>
        <main><router-outlet /></main>
      </div>
    </div>
  `,
  styles: [`
    .shell { display: flex; height: 100dvh; overflow: hidden; }
    .main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
    .top { height: 56px; flex: none; display: flex; align-items: center; gap: 10px; padding: 0 14px; background: rgba(255,255,255,.85);
           backdrop-filter: blur(8px); border-bottom: 1px solid var(--line); }
    .burger { width: 38px; height: 38px; border: 0; background: transparent; border-radius: 10px; display: grid; place-items: center; color: var(--navy); }
    .burger:hover { background: var(--ice); }
    .brand { display: flex; align-items: center; gap: 9px; text-decoration: none; color: var(--navy); font-weight: 700; font-size: 17px; }
    .tag { color: var(--muted); font-size: 13px; padding-left: 10px; border-left: 1px solid var(--line); }
    main { flex: 1; min-height: 0; overflow-y: auto; }
    @media (max-width: 600px) { .tag { display: none; } }
  `],
})
export class AppShellComponent {
  private router = inject(Router);
  private chat = inject(ChatStore);

  mobile = signal(window.innerWidth < 900);
  open = signal(!this.mobile() && localStorage.getItem('sidebar') !== 'closed');

  constructor() {
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => {
      if (this.mobile()) this.open.set(false);
    });
  }

  @HostListener('window:resize')
  onResize() {
    const m = window.innerWidth < 900;
    if (m !== this.mobile()) { this.mobile.set(m); this.open.set(!m && localStorage.getItem('sidebar') !== 'closed'); }
  }

  toggle() {
    this.open.update((v) => !v);
    if (!this.mobile()) localStorage.setItem('sidebar', this.open() ? 'open' : 'closed');
  }

  newChat() {
    this.chat.newChat();
    this.router.navigateByUrl('/');
  }
}
