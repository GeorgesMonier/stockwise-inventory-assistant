import { Injectable, inject, signal } from '@angular/core';
import { ApiService } from '../services/api.service';
import { Block, ChatMessage } from '../models';

/** Estado del chat compartido: se conserva al navegar entre secciones. */
@Injectable({ providedIn: 'root' })
export class ChatStore {
  private api = inject(ApiService);
  private nextId = 1;

  readonly messages = signal<ChatMessage[]>([]);
  readonly loading = signal(false);
  readonly conversationId = signal<string | null>(null);

  private push(role: 'user' | 'assistant', blocks: Block[]) {
    this.messages.update((m) => [...m, { id: this.nextId++, role, blocks }]);
  }

  send(text: string) {
    const message = text.trim();
    if (!message || this.loading()) return;
    this.push('user', [{ type: 'text', content: message }]);
    this.loading.set(true);
    this.api.chat(message, this.conversationId()).subscribe({
      next: (res) => {
        this.conversationId.set(res.conversation_id);
        this.push('assistant', res.blocks);
        this.loading.set(false);
      },
      error: () => {
        this.push('assistant', [{ type: 'text', content: 'No puedo conectar con el servidor. Comprueba que el backend está en marcha e inténtalo de nuevo.' }]);
        this.loading.set(false);
      },
    });
  }

  attach(file: File) {
    this.push('user', [{ type: 'text', content: `📎 ${file.name}` }]);
    this.loading.set(true);
    this.api.upload(file).subscribe({
      next: (res) => { this.push('assistant', res.blocks); this.loading.set(false); },
      error: (e) => {
        this.push('assistant', [{ type: 'text', content: e?.error?.error ?? 'No se pudo subir el archivo.' }]);
        this.loading.set(false);
      },
    });
  }

  newChat() {
    this.messages.set([]);
    this.conversationId.set(null);
    this.loading.set(false);
  }

  open(id: string, done?: () => void) {
    this.api.conversation(id).subscribe((c) => {
      this.messages.set(c.messages.map((m) => ({ id: this.nextId++, role: m.role, blocks: m.blocks })));
      this.conversationId.set(c.id);
      done?.();
    });
  }
}
