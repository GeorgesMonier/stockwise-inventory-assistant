import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ChatResponse, ConversationSummary, Health, InsightsPage, TableBlock, ChatMessage, Block } from './models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);
  private base = '/api';

  chat(message: string, conversationId: string | null): Observable<ChatResponse> {
    return this.http.post<ChatResponse>(`${this.base}/chat`, { message, conversation_id: conversationId });
  }
  upload(file: File): Observable<{ filename: string; blocks: Block[] }> {
    const form = new FormData();
    form.append('file', file);
    return this.http.post<{ filename: string; blocks: Block[] }>(`${this.base}/upload`, form);
  }
  insights(kind: 'dashboard' | 'analytics'): Observable<InsightsPage> {
    return this.http.get<InsightsPage>(`${this.base}/${kind}`);
  }
  table(kind: 'inventory' | 'products' | 'movements'): Observable<TableBlock> {
    return this.http.get<TableBlock>(`${this.base}/${kind}`);
  }
  conversations(): Observable<ConversationSummary[]> {
    return this.http.get<ConversationSummary[]>(`${this.base}/conversations`);
  }
  conversation(id: string): Observable<{ id: string; title: string; messages: { role: 'user' | 'assistant'; blocks: Block[] }[] }> {
    return this.http.get<any>(`${this.base}/conversations/${id}`);
  }
  deleteConversation(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/conversations/${id}`);
  }
  health(): Observable<Health> {
    return this.http.get<Health>(`${this.base}/health`);
  }
  reseed(): Observable<{ products: number; movements: number }> {
    return this.http.post<{ products: number; movements: number }>(`${this.base}/admin/reseed`, {});
  }
}
