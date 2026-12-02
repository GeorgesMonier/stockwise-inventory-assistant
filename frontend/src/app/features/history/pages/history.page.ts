import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ApiService } from '../../../core/services/api.service';
import { ChatStore } from '../../../core/state/chat.store';
import { ConversationSummary } from '../../../core/models';
import { IconComponent } from '../../../shared/components/icon.component';

@Component({
  selector: 'app-history-page',
  standalone: true,
  imports: [IconComponent],
  template: `
    <div class="page">
      <div class="page-head"><h1>Historial de conversaciones</h1><p>Retoma cualquier conversación anterior.</p></div>
      <div class="card list">
        @for (c of items(); track c.id) {
          <div class="item">
            <button class="open" (click)="open(c)">
              <strong>{{ c.title }}</strong>
              <span>{{ date(c.updated_at) }}</span>
            </button>
            <button class="btn danger" (click)="remove(c)" aria-label="Eliminar conversación"><app-icon name="trash" [size]="17" /></button>
          </div>
        } @empty {
          <p class="empty">{{ loaded() ? 'Aún no hay conversaciones. Empieza una desde el chat.' : 'Cargando…' }}</p>
        }
      </div>
    </div>
  `,
  styles: [`
    .list { padding: 6px; }
    .item { display: flex; gap: 8px; align-items: center; padding: 4px; border-radius: 10px; }
    .item:hover { background: #f7faff; }
    .open { flex: 1; text-align: left; background: none; border: 0; padding: 10px; display: flex; flex-direction: column; min-width: 0; }
    .open strong { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--navy); }
    .open span { color: var(--muted); font-size: 13px; }
    .btn { display: grid; place-items: center; padding: 8px; }
    .empty { color: var(--muted); padding: 16px; margin: 0; }
  `],
})
export class HistoryPage {
  private api = inject(ApiService);
  private chat = inject(ChatStore);
  private router = inject(Router);
  items = signal<ConversationSummary[]>([]);
  loaded = signal(false);

  constructor() { this.load(); }

  load() { this.api.conversations().subscribe({ next: (r) => { this.items.set(r); this.loaded.set(true); }, error: () => this.loaded.set(true) }); }
  open(c: ConversationSummary) { this.chat.open(c.id, () => this.router.navigateByUrl('/')); }
  remove(c: ConversationSummary) {
    this.api.deleteConversation(c.id).subscribe(() => {
      if (this.chat.conversationId() === c.id) this.chat.newChat();
      this.load();
    });
  }
  date(iso: string) { return new Date(iso).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' }); }
}
