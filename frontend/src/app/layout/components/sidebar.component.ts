import { Component, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { IconComponent } from '../../shared/components/icon.component';

interface NavItem { path: string; label: string; icon: string; }

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, IconComponent],
  template: `
    @if (open() && mobile()) { <div class="backdrop" (click)="close.emit()"></div> }

    <aside id="menu" class="side" [class.open]="open()" [class.mobile]="mobile()" [attr.aria-hidden]="!open()">
      <div class="side-head">
        <button class="new" (click)="newConversation.emit()"><app-icon name="plus" [size]="18" /> Nueva conversación</button>
      </div>
      <nav>
        @for (item of nav; track item.path) {
          <a [routerLink]="item.path" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" [attr.tabindex]="open() ? 0 : -1">
            <app-icon [name]="item.icon" [size]="19" /> {{ item.label }}
          </a>
        }
      </nav>
    </aside>
  `,
  styles: [`
    :host { display: contents; }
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
  `],
})
export class SidebarComponent {
  readonly open = input.required<boolean>();
  readonly mobile = input.required<boolean>();
  readonly close = output<void>();
  readonly newConversation = output<void>();
  readonly nav: NavItem[] = [
    { path: '/', label: 'Chat con el asistente', icon: 'chat' },
    { path: '/panel', label: 'Panel de control', icon: 'dashboard' },
    { path: '/inventario', label: 'Inventario', icon: 'box' },
    { path: '/productos', label: 'Productos', icon: 'tag' },
    { path: '/movimientos', label: 'Movimientos de stock', icon: 'swap' },
    { path: '/analisis', label: 'Análisis y estadísticas', icon: 'chart' },
    { path: '/historial', label: 'Historial de conversaciones', icon: 'clock' },
    { path: '/configuracion', label: 'Configuración', icon: 'settings' },
  ];
}
