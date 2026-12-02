import { Component, HostListener, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { ChatStore } from './core/chat.store';
import { IconComponent } from './shared/icon.component';

interface NavItem { path: string; label: string; icon: string; }

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent],
  template: `
    <div class="shell">
      @if (open() && mobile()) { <div class="backdrop" (click)="open.set(false)"></div> }

      <aside class="side" [class.open]="open()" [class.mobile]="mobile()" [attr.aria-hidden]="!open()">
        <div class="side-head">
          <button class="new" (click)="newChat()"><app-icon name="plus" [size]="18" /> Nueva conversación</button>
        </div>
        <nav>
          @for (n of nav; track n.path) {
            <a [routerLink]="n.path" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" [attr.tabindex]="open() ? 0 : -1">
              <app-icon [name]="n.icon" [size]="19" /> {{ n.label }}
            </a>
          }
        </nav>
      </aside>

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
    .side { width: 270px; flex: none; background: var(--navy); color: #d5def5; display: flex; flex-direction: column;
            transition: margin-left .22s ease, transform .22s ease; margin-left: -270px; z-index: 30; }
    .side.open { margin-left: 0; }
    .side.mobile { position: fixed; inset: 0 auto 0 0; margin-left: 0; transform: translateX(-100%); box-shadow: 0 0 40px rgba(0,0,0,.3); }
    .side.mobile.open { transform: none; }
    .backdrop { position: fixed; inset: 0; background: rgba(11, 31, 77, .45); z-index: 20; }
    .side-head { padding: 16px 14px 8px; }
    .new { width: 100%; display: flex; gap: 8px; align-items: center; justify-content: center; border: 1px solid rgba(255,255,255,.22);
           background: rgba(255,255,255,.06); color: #fff; border-radius: 12px; padding: 10px; font-weight: 600; }
    .new:hover { background: rgba(255,255,255,.14); }
    nav { padding: 8px 10px; display: flex; flex-direction: column; gap: 2px; overflow-y: auto; }
    nav a { display: flex; align-items: center; gap: 12px; padding: 10px 12px; border-radius: 10px; color: #c3cfee; text-decoration: none; font-weight: 500; }
    nav a:hover { background: rgba(255,255,255,.08); color: #fff; }
    nav a.active { background: var(--electric); color: #fff; }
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
export class AppComponent {
  private router = inject(Router);
  private chat = inject(ChatStore);

  nav: NavItem[] = [
    { path: '/', label: 'Chat con el asistente', icon: 'chat' },
    { path: '/panel', label: 'Panel de control', icon: 'dashboard' },
    { path: '/inventario', label: 'Inventario', icon: 'box' },
    { path: '/productos', label: 'Productos', icon: 'tag' },
    { path: '/movimientos', label: 'Movimientos de stock', icon: 'swap' },
    { path: '/analisis', label: 'Análisis y estadísticas', icon: 'chart' },
    { path: '/historial', label: 'Historial de conversaciones', icon: 'clock' },
    { path: '/configuracion', label: 'Configuración', icon: 'settings' },
  ];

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
