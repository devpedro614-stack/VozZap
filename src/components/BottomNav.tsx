import { useNavigate, useLocation } from "react-router-dom";
import { Home, Search, Plus, MessageCircle, User } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { icon: Home, label: "Início", path: "/" },
  { icon: Search, label: "Buscar", path: "/search" },
  { icon: Plus, label: "Publicar", path: "/publish", special: true },
  { icon: MessageCircle, label: "Mensagens", path: "/messages" },
  { icon: User, label: "Perfil", path: "/profile" },
];

export function BottomNav() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();

  const handleNavClick = (path: string) => {
    if ((path === "/publish" || path === "/messages" || path === "/profile") && !user) {
      navigate("/login");
      return;
    }
    if (path === "/profile") {
      navigate(`/profile/${user?.id}`);
      return;
    }
    navigate(path);
  };

  const isActive = (path: string) => {
    if (path === "/profile") return location.pathname.startsWith("/profile");
    if (path === "/messages") return location.pathname.startsWith("/messages");
    return location.pathname === path;
  };

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-background/95 backdrop-blur border-t border-border">
      <div className="max-w-xl mx-auto flex items-center justify-around h-16 px-2">
        {NAV_ITEMS.map(({ icon: Icon, label, path, special }) => {
          const active = isActive(path);
          return (
            <button
              key={path}
              onClick={() => handleNavClick(path)}
              className={cn(
                "flex flex-col items-center justify-center flex-1 h-full gap-0.5 transition-colors",
                special && "relative"
              )}
            >
              {special ? (
                <div className="w-12 h-12 -mt-6 rounded-2xl gradient-vozzo flex items-center justify-center shadow-xl border-4 border-background">
                  <Icon className="w-6 h-6 text-white" />
                </div>
              ) : (
                <>
                  <Icon
                    className={cn(
                      "w-6 h-6 transition-colors",
                      active ? "text-[#25D366]" : "text-muted-foreground"
                    )}
                  />
                  <span
                    className={cn(
                      "text-[10px] font-medium transition-colors",
                      active ? "text-[#25D366]" : "text-muted-foreground"
                    )}
                  >
                    {label}
                  </span>
                </>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
