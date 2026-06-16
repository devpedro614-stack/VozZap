export interface Profile {
  id: string;
  username: string;
  nome: string;
  bio: string | null;
  avatar_url: string | null;
  cidade: string | null;
  website: string | null;
  created_at: string;
}

export interface AudioPost {
  id: string;
  user_id: string;
  titulo: string;
  descricao: string | null;
  categoria: string;
  audio_url: string;
  duracao: number | null;
  visibilidade: "publico" | "seguidores";
  created_at: string;
  updated_at: string;
  profiles?: Profile;
  likes_count?: number;
  comments_count?: number;
  user_liked?: boolean;
}

export interface Follower {
  id: string;
  follower_id: string;
  following_id: string;
  created_at: string;
}

export interface Like {
  id: string;
  user_id: string;
  post_id: string;
  created_at: string;
}

export interface Comment {
  id: string;
  user_id: string;
  post_id: string;
  conteudo: string;
  created_at: string;
  updated_at: string;
  profiles?: Profile;
}

export interface Conversation {
  id: string;
  created_at: string;
  other_user?: Profile;
  last_message?: Message;
  unread_count?: number;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string | null;
  message_type: "text" | "audio";
  audio_url: string | null;
  created_at: string;
  profiles?: Profile;
}

export interface Notification {
  id: string;
  user_id: string;
  type: "follow" | "like" | "comment";
  reference_id: string | null;
  read: boolean;
  created_at: string;
  actor?: Profile;
}

export const CATEGORIAS = [
  "Conversa",
  "Humor",
  "Relatos",
  "Música",
  "Notícias",
  "Opinião",
  "Educação",
  "Tecnologia",
  "Motivação",
  "Outros",
] as const;

export type Categoria = typeof CATEGORIAS[number];
