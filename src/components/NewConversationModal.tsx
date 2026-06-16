import { useState } from "react";
import { X, Search } from "lucide-react";
import { Input } from "./ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { supabase } from "@/lib/supabase";
import { Profile } from "@/types";
import { useAuth } from "@/contexts/AuthContext";

interface NewConversationModalProps {
  onClose: () => void;
  onConversationCreated: (convId: string) => void;
}

export function NewConversationModal({ onClose, onConversationCreated }: NewConversationModalProps) {
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(false);

  const searchUsers = async (q: string) => {
    if (!q.trim()) { setUsers([]); return; }
    setLoading(true);
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .or(`username.ilike.%${q}%,nome.ilike.%${q}%`)
      .neq("id", user?.id ?? "")
      .limit(10);
    setUsers(data as Profile[] ?? []);
    setLoading(false);
  };

  const handleSelectUser = async (targetUser: Profile) => {
    if (!user) return;

    // Check if conversation already exists
    const { data: myConvs } = await supabase
      .from("conversation_participants")
      .select("conversation_id")
      .eq("user_id", user.id);

    const myConvIds = myConvs?.map((c) => c.conversation_id) ?? [];

    if (myConvIds.length > 0) {
      const { data: sharedConv } = await supabase
        .from("conversation_participants")
        .select("conversation_id")
        .eq("user_id", targetUser.id)
        .in("conversation_id", myConvIds)
        .limit(1)
        .single();

      if (sharedConv) {
        onConversationCreated(sharedConv.conversation_id);
        return;
      }
    }

    // Create new conversation
    const { data: conv } = await supabase
      .from("conversations")
      .insert({})
      .select()
      .single();

    if (conv) {
      await supabase.from("conversation_participants").insert({ conversation_id: conv.id, user_id: user.id });
      await supabase.from("conversation_participants").insert({ conversation_id: conv.id, user_id: targetUser.id });
      onConversationCreated(conv.id);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70">
      <div className="bg-card w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl max-h-[80vh] flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-border">
          <h3 className="font-semibold">Nova conversa</h3>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-muted"
            aria-label="Fechar modal"
            title="Fechar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => { setQuery(e.target.value); searchUsers(e.target.value); }}
              placeholder="Buscar usuário..."
              className="pl-10"
              autoFocus
            />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">
          {loading && (
            <div className="flex justify-center py-4">
              <div className="w-5 h-5 border-2 border-[#25D366] border-t-transparent rounded-full animate-spin" />
            </div>
          )}
          {users.map((u) => (
            <div
              key={u.id}
              onClick={() => handleSelectUser(u)}
              className="flex items-center gap-3 px-4 py-3 hover:bg-muted cursor-pointer transition-colors"
            >
              <Avatar className="w-10 h-10">
                {u.avatar_url && <AvatarImage src={u.avatar_url} />}
                <AvatarFallback>{u.nome.slice(0, 2).toUpperCase()}</AvatarFallback>
              </Avatar>
              <div>
                <p className="font-semibold text-sm">{u.nome}</p>
                <p className="text-xs text-muted-foreground">@{u.username}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
