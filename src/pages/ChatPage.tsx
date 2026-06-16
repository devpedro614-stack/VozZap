import { useEffect, useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Send, Mic, MicOff, X } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { Message, Profile } from "@/types";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { AudioPlayer } from "@/components/AudioPlayer";
import { toast } from "@/hooks/use-toast";

export function ChatPage() {
  const { conversationId } = useParams<{ conversationId: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [messages, setMessages] = useState<Message[]>([]);
  const [otherUser, setOtherUser] = useState<Profile | null>(null);
  const [text, setText] = useState("");
  const [recording, setRecording] = useState(false);
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);
  const [loading, setLoading] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  useEffect(() => {
    if (!conversationId || !user) return;
    fetchData();

    const subscription = supabase
      .channel(`conv_${conversationId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` },
        (payload) => {
          setMessages((prev) => [...prev, payload.new as Message]);
          scrollToBottom();
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(subscription); };
  }, [conversationId, user]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const fetchData = async () => {
    if (!conversationId || !user) return;

    const { data: participantsData } = await supabase
      .from("conversation_participants")
      .select("user_id, profiles(*)")
      .eq("conversation_id", conversationId)
      .neq("user_id", user.id);

    if (participantsData?.[0]) {
      setOtherUser(participantsData[0].profiles as unknown as Profile);
    }

    const { data: messagesData } = await supabase
      .from("messages")
      .select("*, profiles(*)")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true });

    setMessages(messagesData as Message[] ?? []);
    setLoading(false);
  };

  const sendMessage = async () => {
    if (!text.trim() || !user || !conversationId) return;

    const msg = text;
    setText("");
    await supabase.from("messages").insert({
      conversation_id: conversationId,
      sender_id: user.id,
      content: msg,
      message_type: "text",
      audio_url: null,
    });
  };

  const startRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      toast({
        title: "Microfone não suportado",
        description: "Seu navegador não suporta gravação de áudio.",
        variant: "destructive",
      });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (e) => chunksRef.current.push(e.data);
      mr.onstop = async () => {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        const file = new File([blob], `msg_${Date.now()}.webm`, { type: "audio/webm" });
        await sendAudioMessage(file);
        stream.getTracks().forEach((t) => t.stop());
      };
      mr.start();
      setMediaRecorder(mr);
      setRecording(true);
    } catch (error) {
      const reason = error instanceof Error ? error.name : undefined;
      if (reason === "NotAllowedError" || reason === "PermissionDeniedError") {
        toast({
          title: "Permissão negada",
          description: "Permita o acesso ao microfone nas configurações do navegador.",
          variant: "destructive",
        });
      } else if (reason === "NotFoundError" || reason === "DevicesNotFoundError") {
        toast({
          title: "Microfone não encontrado",
          description: "Conecte um microfone e tente novamente.",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Erro ao acessar microfone",
          description: String(error),
          variant: "destructive",
        });
      }
    }
  };

  const stopRecording = () => {
    mediaRecorder?.stop();
    setRecording(false);
    setMediaRecorder(null);
  };

  const sendAudioMessage = async (file: File) => {
    if (!user || !conversationId) return;
    const fileName = `messages/${user.id}/${Date.now()}.webm`;
    const { error } = await supabase.storage.from("audios").upload(fileName, file);
    if (!error) {
      const { data } = supabase.storage.from("audios").getPublicUrl(fileName);
      await supabase.from("messages").insert({
        conversation_id: conversationId,
        sender_id: user.id,
        content: null,
        message_type: "audio",
        audio_url: data.publicUrl,
      });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <div className="flex flex-col h-screen max-w-xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-border bg-background">
        <button
          onClick={() => navigate("/messages")}
          className="p-2 -ml-2 rounded-lg hover:bg-muted"
          aria-label="Voltar para mensagens"
          title="Voltar para mensagens"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        {otherUser && (
          <>
            <Avatar className="w-9 h-9">
              {otherUser.avatar_url && <AvatarImage src={otherUser.avatar_url} />}
              <AvatarFallback className="text-sm">{otherUser.nome.slice(0, 2).toUpperCase()}</AvatarFallback>
            </Avatar>
            <div>
              <p className="font-semibold text-sm">{otherUser.nome}</p>
              <p className="text-xs text-muted-foreground">@{otherUser.username}</p>
            </div>
          </>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#ECE5DD] dark:bg-background">
        {loading ? (
          <div className="flex justify-center py-8">
            <div className="w-6 h-6 border-2 border-[#25D366] border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          messages.map((msg) => {
            const isMe = msg.sender_id === user?.id;
            return (
              <div key={msg.id} className={`flex ${isMe ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[80%] rounded-2xl px-3 py-2 shadow-sm ${isMe
                    ? "bg-[#DCF8C6] dark:bg-[#075E54] text-gray-800 dark:text-white rounded-tr-sm"
                    : "bg-white dark:bg-card text-gray-800 dark:text-foreground rounded-tl-sm"
                    }`}
                >
                  {msg.message_type === "audio" && msg.audio_url ? (
                    <AudioPlayer src={msg.audio_url} compact />
                  ) : (
                    <p className="text-sm leading-relaxed">{msg.content}</p>
                  )}
                  <p className={`text-[10px] mt-1 ${isMe ? "text-right text-gray-500 dark:text-green-200" : "text-gray-500"}`}>
                    {formatDistanceToNow(new Date(msg.created_at), { addSuffix: true, locale: ptBR })}
                  </p>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-3 border-t border-border bg-background flex items-center gap-2">
        {recording ? (
          <div className="flex-1 flex items-center gap-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-700 rounded-full px-4 py-2">
            <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
            <span className="text-sm text-red-600 dark:text-red-400 flex-1">Gravando...</span>
            <button
              onClick={stopRecording}
              className="text-red-500"
              aria-label="Parar gravação"
              title="Parar gravação"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        ) : (
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Digite uma mensagem..."
            className="rounded-full"
          />
        )}
        {text.trim() ? (
          <Button size="icon" className="rounded-full flex-shrink-0" onClick={sendMessage}>
            <Send className="w-4 h-4" />
          </Button>
        ) : (
          <Button
            size="icon"
            variant={recording ? "destructive" : "default"}
            className="rounded-full flex-shrink-0"
            onClick={recording ? stopRecording : startRecording}
          >
            {recording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </Button>
        )}
      </div>
    </div>
  );
}
