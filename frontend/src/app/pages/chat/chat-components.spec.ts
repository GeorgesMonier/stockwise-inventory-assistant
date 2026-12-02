import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ChatComposerComponent } from './chat-composer.component';
import { ChatEmptyStateComponent } from './chat-empty-state.component';

describe('ChatComposerComponent', () => {
  let fixture: ComponentFixture<ChatComposerComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ChatComposerComponent] }).compileComponents();
    fixture = TestBed.createComponent(ChatComposerComponent);
    fixture.detectChanges();
  });

  it('emits trimmed text on Enter and clears the composer', () => {
    const sent: string[] = [];
    fixture.componentInstance.messageSent.subscribe((message) => sent.push(message));
    const textarea: HTMLTextAreaElement = fixture.nativeElement.querySelector('textarea');
    textarea.value = '  ¿Cuánto stock hay?  ';
    textarea.dispatchEvent(new Event('input'));
    textarea.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));

    fixture.detectChanges();

    expect(sent).toEqual(['¿Cuánto stock hay?']);
    expect(textarea.value).toBe('');
  });

  it('does not send an empty message', () => {
    const sent: string[] = [];
    fixture.componentInstance.messageSent.subscribe((message) => sent.push(message));

    fixture.componentInstance.submit();

    expect(sent).toEqual([]);
  });
});

describe('ChatEmptyStateComponent', () => {
  it('emits the selected suggested question', async () => {
    await TestBed.configureTestingModule({ imports: [ChatEmptyStateComponent] }).compileComponents();
    const fixture = TestBed.createComponent(ChatEmptyStateComponent);
    const selected: string[] = [];
    fixture.componentInstance.suggestionSelected.subscribe((message) => selected.push(message));
    fixture.detectChanges();

    const firstSuggestion: HTMLButtonElement = fixture.nativeElement.querySelector('.chip');
    firstSuggestion.click();

    expect(selected).toEqual(['¿Qué productos están por debajo del stock mínimo?']);
  });
});
