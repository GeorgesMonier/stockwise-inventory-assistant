import { Component, ElementRef, ViewChild, effect, inject, signal } from '@angular/core';
import { ChatStore } from '../core/chat.store';
import { BlocksComponent } from '../shared/blocks.component';
import { IconComponent } from '../shared/icon.component';

const SUGGESTIONS = [
  '¿Qué productos están por debajo del stock mínimo?',
  'Muéstrame los 10 productos más vendidos',
  'Muéstrame las ventas por meses',
  'Evolución del inventario en los últimos seis meses',
  '¿Qué artículos tienen riesgo de quedarse sin existencias?',
  '¿Qué productos llevan más de 90 días sin venderse?',
  '¿Qué cantidad deberíamos comprar para el próximo mes?',
  '¿Qué productos tienen mayor rotación?',
];

@Component({
  selector: 'app-chat-page',
  standalone: true,
  imports: [BlocksComponent, IconComponent],
  template: `
    <div class="chat">
      <div class="scroller" #scroller>
        <div class="col">
          @if (store.messages().length === 0) {
            <div class="row bot">
              <div class="avatar"><app-icon name="box" [size]="18" /></div>
              <div class="stack"><div class="welcome">¡Hola! Soy tu asistente inteligente de inventario. ¿En qué puedo ayudarte hoy?</div></div>
            </div>
            <div class="chips">
              @for (s of suggestions; track s) { <button class="chip" (click)="store.send(s)">{{ s }}</button> }
            </div>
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

      <div class="dock">
        <div class="composer">
          <input type="file" hidden #file accept=".txt,.md,.csv,.json" (change)="onFile($event)">
          <button class="icon-btn" title="Adjuntar archivo" aria-label="Adjuntar archivo" (click)="file.click()"><app-icon name="clip" /></button>
          <button class="icon-btn" title="Nueva conversación" aria-label="Nueva conversación" (click)="store.newChat()"><app-icon name="plus" /></button>
          <textarea #box rows="1" placeholder="Pregunta lo que quieras sobre tu inventario…" aria-label="Mensaje"
                    [value]="draft()" (input)="onInput($event)" (keydown.enter)="onEnter($any($event))"></textarea>
          <button class="send" title="Enviar" aria-label="Enviar" [disabled]="!draft().trim() || store.loading()" (click)="submit()">
            <app-icon name="send" [size]="19" />
          </button>
        </div>
      </div>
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
    .welcome { background: var(--surface); border: 1px solid var(--line); border-radius: 4px 16px 16px 16px; padding: 12px 16px;
               box-shadow: var(--shadow); width: fit-content; font-size: 16px; color: var(--navy); font-weight: 500; }
    .chips { display: flex; flex-wrap: wrap; gap: 8px; padding-left: 44px; }
    .chip { background: var(--surface); border: 1px solid #c9dbff; color: var(--electric-600); border-radius: 999px;
            padding: 8px 14px; font-size: 14px; text-align: left; transition: background .15s, transform .15s; }
    .chip:hover { background: var(--ice); }
    .typing { background: var(--surface); border: 1px solid var(--line); border-radius: 4px 16px 16px 16px; padding: 14px 16px;
              display: flex; gap: 5px; box-shadow: var(--shadow); }
    .typing i { width: 7px; height: 7px; border-radius: 50%; background: var(--electric); opacity: .35; animation: blink 1.2s infinite; }
    .typing i:nth-child(2) { animation-delay: .18s; } .typing i:nth-child(3) { animation-delay: .36s; }
    @keyframes blink { 0%, 80%, 100% { opacity: .3; transform: translateY(0); } 40% { opacity: 1; transform: translateY(-3px); } }
    .dock { padding: 8px 16px 18px; background: linear-gradient(to top, var(--bg) 70%, transparent); }
    .composer { max-width: 860px; margin: 0 auto; background: var(--surface); border: 1px solid var(--line); border-radius: 20px;
                box-shadow: 0 6px 24px rgba(11, 31, 77, .09); display: flex; align-items: flex-end; gap: 4px; padding: 8px; }
    .composer:focus-within { border-color: #9db9ff; }
    textarea { flex: 1; border: 0; outline: 0; resize: none; background: transparent; padding: 9px 8px; max-height: 180px; line-height: 1.45; }
    .icon-btn { width: 40px; height: 40px; border: 0; background: transparent; border-radius: 12px; color: var(--muted); display: grid; place-items: center; }
    .icon-btn:hover { background: var(--ice); color: var(--electric-600); }
    .send { width: 42px; height: 42px; border: 0; border-radius: 13px; background: var(--electric); color: #fff; display: grid; place-items: center; }
    .send:hover:not(:disabled) { background: var(--electric-600); }
    .send:disabled { background: #c8d4ee; cursor: default; }
  `],
})
export class ChatPage {
  store = inject(ChatStore);
  suggestions = SUGGESTIONS;
  draft = signal('');
  @ViewChild('scroller') scroller?: ElementRef<HTMLElement>;
  @ViewChild('box') box?: ElementRef<HTMLTextAreaElement>;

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

  onInput(e: Event) {
    const el = e.target as HTMLTextAreaElement;
    this.draft.set(el.value);
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 180) + 'px';
  }

  onEnter(e: KeyboardEvent) {
    if (e.shiftKey || e.isComposing) return;
    e.preventDefault();
    this.submit();
  }

  submit() {
    const text = this.draft().trim();
    if (!text || this.store.loading()) return;
    this.draft.set('');
    if (this.box) this.box.nativeElement.style.height = 'auto';
    this.store.send(text);
  }

  onFile(e: Event) {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) this.store.attach(file);
    input.value = '';
  }
}
