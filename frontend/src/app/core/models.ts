export interface TextBlock { type: 'text'; content: string; }
export interface Column { key: string; label: string; kind?: 'text' | 'int' | 'num' | 'money' | 'pct' | 'date' | 'badge'; }
export interface TableBlock { type: 'table'; title?: string | null; columns: Column[]; rows: Record<string, any>[]; }
export interface ChartDataset { label: string; data: number[]; type?: 'bar' | 'line'; axis?: 'left' | 'right'; }
export interface ChartBlock { type: 'chart'; chart: 'line' | 'bar' | 'doughnut'; title?: string; labels: string[]; datasets: ChartDataset[]; }
export interface KpiItem { label: string; value: string; hint?: string; tone?: 'good' | 'warn' | 'danger'; }
export interface KpisBlock { type: 'kpis'; items: KpiItem[]; }
export type Block = TextBlock | TableBlock | ChartBlock | KpisBlock;

export interface ConversationMessage { role: 'user' | 'assistant'; blocks: Block[]; }
export interface ConversationDetail { id: string; title: string; messages: ConversationMessage[]; }
export interface ChatMessage extends ConversationMessage { id: number; }
export interface ChatResponse { conversation_id: string; blocks: Block[]; }
export interface Section { block: Block; wide?: boolean; }
export interface InsightsPage { kpis?: KpisBlock; sections: Section[]; }
export interface ConversationSummary { id: string; title: string; updated_at: string; }
export interface Health { spark: boolean; chroma: boolean; llm: boolean; model: string; }
