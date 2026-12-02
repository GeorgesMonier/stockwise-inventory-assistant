import { Component, ElementRef, ViewChild, effect, inject } from '@angular/core';
import { ChatStore } from '../../../core/state/chat.store';
import { BlocksComponent } from '../../../shared/components/blocks.component';
import { IconComponent } from '../../../shared/components/icon.component';
import { ChatComposerComponent } from '../components/chat-composer.component';
import { ChatEmptyStateComponent } from '../components/chat-empty-state.component';

@Component({
  selector: 'app-chat-page',
  standalone: true,
  imports: [BlocksComponent, ChatComposerComponent, ChatEmptyStateComponent, IconComponent],
  template: `
    <div class="chat">
      <div class="scroller" #scroller>
        <div class="col">
          @if (store.messages().length === 0) {
            <app-chat-empty-state (suggestionSelected)="store.send($event)" />
          }
          @for (m of store.messages(); track m.id) {
            @if (m.role === 'user') {
              <div class="row me"><div class="stack"><app-blocks [blocks]="m.blocks" [variant]="'user'" /></div></div>
            } @else {
              <div class="row bot">
                <div class="avatar"><app-icon name="box" [size]="18" /></div>
                <div class="stack"><app-blocks [blocks]="m.blocks" /></div>
              </div>
            }
          }
          @if (store.loading()) {
            <div class="row bot" aria-live="polite">
              <div class="avatar"><app-icon name="box" [size]="18" /></div>
              <div class="typing" aria-label="El asistente está procesando tu consulta"><i></i><i></i><i></i></div>
            </div>
          }
        </div>
      </div>

      <app-chat-composer
        [busy]="store.loading()"
        (messageSent)="store.send($event)"
        (fileAttached)="store.attach($event)"
        (newConversation)="store.newChat()" />
    </div>
  `,
  styles: [`
    :host { display: block; height: 100%; }
    .chat { height: 100%; display: flex; flex-direction: column; }
    .scroller { flex: 1; min-height: 0; overflow-y: auto; padding: 28px 16px 12px; scroll-behavior: smooth; }
    .col { max-width: 860px; margin: 0 auto; display: flex; flex-direction: column; gap: 18px; }
    .row { display: flex; gap: 10px; align-items: flex-start; min-width: 0; }
    .row.me { justify-content: flex-end; }
    .row.me .stack { max-width: min(78%, 620px); }
    .row.bot .stack { flex: 1; min-width: 0; }
    .avatar { flex: none; width: 34px; height: 34px; border-radius: 11px; background: var(--navy); color: #fff;
              display: grid; place-items: center; margin-top: 2px; }
    .typing { background: var(--surface); border: 1px solid var(--line); border-radius: 4px 16px 16px 16px; padding: 14px 16px;
              display: flex; gap: 5px; box-shadow: var(--shadow); }
    .typing i { width: 7px; height: 7px; border-radius: 50%; background: var(--electric); opacity: .35; animation: blink 1.2s infinite; }
    .typing i:nth-child(2) { animation-delay: .18s; } .typing i:nth-child(3) { animation-delay: .36s; }
    @keyframes blink { 0%, 80%, 100% { opacity: .3; transform: translateY(0); } 40% { opacity: 1; transform: translateY(-3px); } }
  `],
})
export class ChatPage {
  store = inject(ChatStore);
  @ViewChild('scroller') scroller?: ElementRef<HTMLElement>;

  constructor() {
    effect(() => {
      const msgs = this.store.messages();
      this.store.loading();
      setTimeout(() => {
        const el = this.scroller?.nativeElement;
        if (!el) return;
        const last = msgs[msgs.length - 1];
        const bots = el.querySelectorAll('.row.bot');
        if (last?.role === 'assistant' && !this.store.loading() && bots.length) {
          (bots[bots.length - 1] as HTMLElement).scrollIntoView({ block: 'start', behavior: 'smooth' });
        } else {
          el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
        }
      });
    });
  }

}
