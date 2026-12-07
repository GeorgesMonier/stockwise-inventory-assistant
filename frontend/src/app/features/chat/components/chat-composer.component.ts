import { Component, ElementRef, ViewChild, input, output, signal } from '@angular/core';
import { IconComponent } from '../../../shared/components/icon.component';

@Component({
  selector: 'app-chat-composer',
  standalone: true,
  imports: [IconComponent],
  template: `
    <div class="dock">
      <div class="composer">
        <input type="file" hidden #file accept=".txt,.md,.csv,.json" (change)="onFile($event)">
        <button class="icon-btn" title="Adjuntar archivo" aria-label="Adjuntar archivo" (click)="file.click()"><app-icon name="clip" /></button>
        <button class="icon-btn" title="Nueva conversación" aria-label="Nueva conversación" (click)="newConversation.emit()"><app-icon name="plus" /></button>
        <textarea #box rows="1" placeholder="Pregunta lo que quieras sobre tu inventario…" aria-label="Mensaje"
                  [value]="draft()" (input)="onInput($event)" (keydown.enter)="onEnter($event)"></textarea>
        <button class="send" title="Enviar" aria-label="Enviar" [disabled]="!draft().trim() || busy()" (click)="submit()">
          <app-icon name="send" [size]="19" />
        </button>
      </div>
    </div>
  `,
  styles: [`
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
export class ChatComposerComponent {
  readonly busy = input(false);
  readonly messageSent = output<string>();
  readonly fileAttached = output<File>();
  readonly newConversation = output<void>();
  readonly draft = signal('');

  @ViewChild('box') box?: ElementRef<HTMLTextAreaElement>;

  onInput(event: Event) {
    const textarea = event.target as HTMLTextAreaElement;
    this.draft.set(textarea.value);
    textarea.style.height = 'auto';
    textarea.style.height = Math.min(textarea.scrollHeight, 180) + 'px';
  }

  onEnter(event: Event) {
    const keyboardEvent = event as KeyboardEvent;
    if (keyboardEvent.shiftKey || keyboardEvent.isComposing) return;
    keyboardEvent.preventDefault();
    this.submit();
  }

  submit() {
    const message = this.draft().trim();
    if (!message || this.busy()) return;
    this.draft.set('');
    if (this.box) {
      this.box.nativeElement.value = '';
      this.box.nativeElement.style.height = 'auto';
    }
    this.messageSent.emit(message);
  }

  onFile(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) this.fileAttached.emit(file);
    input.value = '';
  }
}
