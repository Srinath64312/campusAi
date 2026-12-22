export interface DocumentItem {
  id: string;
  name: string;
  filename: string;
  page_count: number;
  chunk_count: number;
  created_at: string;
}

export interface Citation {
  index: number;
  chunk_id: string;
  doc_id: string;
  doc_name: string;
  page_number: number;
  excerpt: string;
  score: number;
}

export interface Message {
  id: string;
  conversation_id: string;
  role: "user" | "assistant";
  content: string;
  citations: Citation[];
  created_at: string;
}

export interface ConversationSummary {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface ConversationDetail extends ConversationSummary {
  messages: Message[];
}

export interface ChatResponse {
  conversation_id: string;
  user_message: Message;
  assistant_message: Message;
}
