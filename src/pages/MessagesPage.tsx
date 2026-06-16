import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MessageCircle, Plus, Search } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { Conversation, Profile } from "@/types";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { NewConversationModal } from "@/components/NewConversationModal";

export function MessagesPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNewConv, setShowNewConv] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (!user) return;
    fetchConversations();

    const subscription = supabase
      .channel("messages_channel")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, () => {
        fetchConversations();
      })
      .subscribe();

    return () => { supabase.removeChannel(subscription); };
  }, [user]);

  const fetchConversations = async () => {
    if (!user) return;

    const { data: participantData } = await supabase
      .from("conversation_participants")
      .select("conversation_id")
      .eq("user_id", user.id);

    if (!participantData?.length) {
      setLoading(false);
      return;
    }

    const convIds = participantData.map((p) => p.conversation_id);

    const convs: Conversation[] = [];

    for (const convId of convIds) {
      const [participantsRes, messagesRes] = await Promise.all([
        supabase
          .from("conversation_participants")
          .select("user_id, profiles(*)")
          .eq("conversation_id", convId)
          .neq("user_id", user.id),
        supabase
          .from("messages")
          .select("*")
          .eq("conversation_id", convId)
          .order("created_at", { ascending: false })
          .limit(1),
      ]);

      const otherParticipant = participantsRes.data?.[0];
      const lastMessage = messagesRes.data?.[0];

      const { count: unreadCount } = await supabase
        .from("messages")
        .select("id", { count: "exact" })
        .eq("conversation_id", convId)
        .neq("sender_id", user.id);

      convs.push({
        id: convId,
        created_at: new Date().toISOString(),
        other_user: otherParticipant?.profiles as unknown as Profile,
        last_message: lastMessage ?? undefined,
        unread_count: unreadCount ?? 0,
      });
    }

    convs.sort((a, b) => {
      const aTime = a.last_message?.created_at ?? a.created_at;
      const bTime = b.last_message?.created_at ?? b.created_at;
      return new Date(bTime).getTime() - new Date(aTime).getTime();
    });

    setConversations(convs);
    setLoading(false);
  };

  const filtered = conversations.filter((c) => {
    const name = c.other_user?.nome?.toLowerCase() ?? "";
    const username = c.other_user?.username?.toLowerCase() ?? "";
    return name.includes(searchQuery.toLowerCase()) || username.includes(searchQuery.toLowerCase());
  });

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] p-6 text-center">
        <MessageCircle className="w-16 h-16 text-muted-foreground mb-4" />
        <h3 className="font-semibold mb-2">Faça login para ver mensagens</h3>
        <Button onClick={() => navigate("/login")}>Entrar</Button>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto">
      <div className="sticky top-0 bg-background z-10 px-4 pt-4 pb-3 border-b border-border">
        <div className="flex items-center justify-between mb-3">
          <h1 className="text-xl font-bold">Mensagens</h1>
          <Button size="icon" onClick={() => setShowNewConv(true)}>
            <Plus className="w-5 h-5" />
          </Button>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar conversas..."
            className="pl-10"
          />
        </div>
      </div>

      <div className="divide-y divide-border">
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="w-6 h-6 border-2 border-[#25D366] border-t-transparent rounded-full animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center px-6">
            <MessageCircle className="w-16 h-16 text-muted-foreground mb-4" />
            <h3 className="font-semibold mb-2">Nenhuma conversa</h3>
            <p className="text-muted-foreground text-sm mb-4">
              Inicie uma conversa com alguém
            </p>
            <Button onClick={() => setShowNewConv(true)}>
              <Plus className="w-4 h-4 mr-2" /> Nova conversa
            </Button>
          </div>
        ) : (
          filtered.map((conv) => (
            <div
              key={conv.id}
              onClick={() => navigate(`/messages/${conv.id}`)}
              className="flex items-center gap-3 px-4 py-3 hover:bg-muted/50 cursor-pointer transition-colors"
            >
              <Avatar className="w-12 h-12 flex-shrink-0">
                {conv.other_user?.avatar_url && <AvatarImage src={conv.other_user.avatar_url} />}
                <AvatarFallback>
                  {(conv.other_user?.nome ?? "U").slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <p className="font-semibold text-sm">{conv.other_user?.nome}</p>
                  {conv.last_message && (
                    <span className="text-xs text-muted-foreground">
                      {formatDistanceToNow(new Date(conv.last_message.created_at), { addSuffix: true, locale: ptBR })}
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between mt-0.5">
                  <p className="text-xs text-muted-foreground truncate">
                    {conv.last_message
                      ? conv.last_message.message_type === "audio"
                        ? "🎤 Áudio"
                        : conv.last_message.content
                      : "Iniciar conversa"}
                  </p>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {showNewConv && (
        <NewConversationModal
          onClose={() => setShowNewConv(false)}
          onConversationCreated={(convId) => {
            setShowNewConv(false);
            navigate(`/messages/${convId}`);
          }}
        />
      )}
    </div>
  );
}
