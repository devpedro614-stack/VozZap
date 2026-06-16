import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, Heart, MessageCircle, UserPlus } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { Notification } from "@/types";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

const TYPE_CONFIG = {
  follow: { icon: UserPlus, label: "começou a seguir você", color: "text-blue-500" },
  like: { icon: Heart, label: "curtiu seu áudio", color: "text-red-500" },
  comment: { icon: MessageCircle, label: "comentou seu áudio", color: "text-[#25D366]" },
};

export function NotificationsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    fetchNotifications();
    markAllAsRead();
  }, [user]);

  const fetchNotifications = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50);

    if (data) {
      // Fetch actor profiles
      const enriched = await Promise.all(
        data.map(async (notif) => {
          if (notif.type === "follow" && notif.reference_id) {
            const { data: actor } = await supabase
              .from("profiles")
              .select("*")
              .eq("id", notif.reference_id)
              .single();
            return { ...notif, actor };
          }
          if ((notif.type === "like" || notif.type === "comment") && notif.reference_id) {
            const { data: post } = await supabase
              .from("audio_posts")
              .select("user_id, profiles(*)")
              .eq("id", notif.reference_id)
              .single();
            return { ...notif, actor: post?.profiles };
          }
          return notif;
        })
      );
      setNotifications(enriched as Notification[]);
    }
    setLoading(false);
  };

  const markAllAsRead = async () => {
    if (!user) return;
    await supabase
      .from("notifications")
      .update({ read: true })
      .eq("user_id", user.id)
      .eq("read", false);
  };

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] p-6 text-center">
        <Bell className="w-16 h-16 text-muted-foreground mb-4" />
        <h3 className="font-semibold mb-2">Faça login para ver notificações</h3>
        <Button onClick={() => navigate("/login")}>Entrar</Button>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto">
      <div className="sticky top-0 bg-background z-10 px-4 pt-4 pb-3 border-b border-border">
        <h1 className="text-xl font-bold">Notificações</h1>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <div className="w-6 h-6 border-2 border-[#25D366] border-t-transparent rounded-full animate-spin" />
        </div>
      ) : notifications.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center px-6">
          <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
            <Bell className="w-8 h-8 text-muted-foreground" />
          </div>
          <h3 className="font-semibold mb-2">Sem notificações</h3>
          <p className="text-muted-foreground text-sm">
            Quando alguém interagir com seu conteúdo, aparecerá aqui
          </p>
        </div>
      ) : (
        <div className="divide-y divide-border">
          {notifications.map((notif) => {
            const config = TYPE_CONFIG[notif.type];
            const Icon = config.icon;
            return (
              <div
                key={notif.id}
                className={`flex items-start gap-3 px-4 py-3 ${!notif.read ? "bg-[#25D366]/5" : ""}`}
              >
                <div className="relative flex-shrink-0">
                  <Avatar className="w-10 h-10">
                    {notif.actor?.avatar_url && <AvatarImage src={notif.actor.avatar_url} />}
                    <AvatarFallback className="text-sm">
                      {(notif.actor?.nome ?? "?").slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className={`absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-background flex items-center justify-center border border-border ${config.color}`}>
                    <Icon className="w-3 h-3" />
                  </div>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm">
                    <span className="font-semibold">{notif.actor?.nome ?? "Alguém"}</span>
                    {" "}{config.label}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {formatDistanceToNow(new Date(notif.created_at), { addSuffix: true, locale: ptBR })}
                  </p>
                </div>
                {!notif.read && (
                  <div className="w-2 h-2 rounded-full bg-[#25D366] flex-shrink-0 mt-2" />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
