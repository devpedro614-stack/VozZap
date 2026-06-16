import React, { useEffect, useState } from "react";
import { X, Send, Trash2, Edit2, Check } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { AudioPost, Comment } from "@/types";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { Input } from "./ui/input";
import { Button } from "./ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { toast } from "@/hooks/use-toast";

interface CommentsModalProps {
  post: AudioPost;
  onClose: () => void;
  onCommentAdded: () => void;
  onCommentDeleted: () => void;
}

export function CommentsModal({ post, onClose, onCommentAdded, onCommentDeleted }: CommentsModalProps) {
  const { user, profile } = useAuth();
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState("");
  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");

  useEffect(() => {
    fetchComments();
  }, [post.id]);

  const fetchComments = async () => {
    const { data } = await supabase
      .from("comments")
      .select("*, profiles(*)")
      .eq("post_id", post.id)
      .order("created_at", { ascending: true });
    if (data) setComments(data as Comment[]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newComment.trim()) return;

    setLoading(true);
    const { data, error } = await supabase
      .from("comments")
      .insert({ user_id: user.id, post_id: post.id, conteudo: newComment.trim() })
      .select("*, profiles(*)")
      .single();

    if (!error && data) {
      setComments((prev) => [...prev, data as Comment]);
      setNewComment("");
      onCommentAdded();
      if (post.user_id !== user.id) {
        await supabase.from("notifications").insert({
          user_id: post.user_id,
          type: "comment",
          reference_id: post.id,
          read: false,
        });
      }
    } else {
      toast({ title: "Erro ao comentar", variant: "destructive" });
    }
    setLoading(false);
  };

  const handleDelete = async (commentId: string) => {
    const { error } = await supabase.from("comments").delete().eq("id", commentId);
    if (!error) {
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      onCommentDeleted();
    }
  };

  const handleEdit = async (commentId: string) => {
    if (!editingText.trim()) return;
    const { error } = await supabase
      .from("comments")
      .update({ conteudo: editingText.trim() })
      .eq("id", commentId);
    if (!error) {
      setComments((prev) =>
        prev.map((c) => (c.id === commentId ? { ...c, conteudo: editingText.trim() } : c))
      );
      setEditingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70">
      <div className="bg-card w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl max-h-[80vh] flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-border">
          <h3 className="font-semibold">Comentários ({comments.length})</h3>
          <button onClick={onClose} title="Fechar" className="p-2 rounded-lg hover:bg-muted transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {comments.length === 0 && (
            <p className="text-center text-muted-foreground text-sm py-8">
              Seja o primeiro a comentar!
            </p>
          )}
          {comments.map((comment) => (
            <div key={comment.id} className="flex gap-3">
              <Avatar className="w-8 h-8 flex-shrink-0">
                {comment.profiles?.avatar_url && <AvatarImage src={comment.profiles.avatar_url} />}
                <AvatarFallback className="text-xs">
                  {(comment.profiles?.nome ?? "U").slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <div className="bg-muted rounded-xl px-3 py-2">
                  <p className="text-xs font-semibold">{comment.profiles?.nome ?? "Usuário"}</p>
                  {editingId === comment.id ? (
                    <div className="flex gap-2 mt-1">
                      <Input
                        value={editingText}
                        onChange={(e) => setEditingText(e.target.value)}
                        className="h-7 text-sm"
                      />
                      <button onClick={() => handleEdit(comment.id)} title="Confirmar" className="text-[#25D366]">
                        <Check className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <p className="text-sm mt-0.5">{comment.conteudo}</p>
                  )}
                </div>
                <div className="flex items-center gap-2 mt-1 px-1">
                  <span className="text-xs text-muted-foreground">
                    {formatDistanceToNow(new Date(comment.created_at), { addSuffix: true, locale: ptBR })}
                  </span>
                  {user?.id === comment.user_id && (
                    <>
                      <button
                        onClick={() => { setEditingId(comment.id); setEditingText(comment.conteudo); }}
                        title="Editar comentário"
                        className="text-xs text-muted-foreground hover:text-[#25D366]"
                      >
                        <Edit2 className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => handleDelete(comment.id)}
                        title="Deletar comentário"
                        className="text-xs text-muted-foreground hover:text-red-500"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        {user ? (
          <form onSubmit={handleSubmit} className="p-4 border-t border-border flex gap-2">
            <Avatar className="w-8 h-8 flex-shrink-0">
              {profile?.avatar_url && <AvatarImage src={profile.avatar_url} />}
              <AvatarFallback className="text-xs">
                {(profile?.nome ?? "U").slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <Input
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="Escreva um comentário..."
              className="flex-1"
            />
            <Button type="submit" size="icon" disabled={loading || !newComment.trim()}>
              <Send className="w-4 h-4" />
            </Button>
          </form>
        ) : (
          <div className="p-4 border-t border-border text-center text-sm text-muted-foreground">
            Faça login para comentar
          </div>
        )}
      </div>
    </div>
  );
}
