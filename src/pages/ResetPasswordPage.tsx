import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, Key } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/lib/supabase";
import { toast } from "@/hooks/use-toast";

const schema = z
    .object({
        password: z.string().min(6, "A senha deve ter pelo menos 6 caracteres"),
        confirmPassword: z.string().min(6, "A senha deve ter pelo menos 6 caracteres"),
    })
    .refine((data) => data.password === data.confirmPassword, {
        message: "As senhas não coincidem",
        path: ["confirmPassword"],
    });

type FormData = z.infer<typeof schema>;

export function ResetPasswordPage() {
    const [loading, setLoading] = useState(true);
    const [ready, setReady] = useState(false);
    const [submitted, setSubmitted] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const navigate = useNavigate();

    const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
        resolver: zodResolver(schema),
    });

    useEffect(() => {
        const initialize = async () => {
            const searchParams = new URLSearchParams(window.location.search);
            const type = searchParams.get("type");

            if (type !== "recovery") {
                setErrorMessage("Link de recuperação inválido ou expirado.");
                setLoading(false);
                return;
            }

            const { error } = await supabase.auth.getSessionFromUrl({ storeSession: true });
            if (error) {
                setErrorMessage(error.message || "Não foi possível processar o link de recuperação.");
            } else {
                setReady(true);
            }

            setLoading(false);
        };

        initialize();
    }, []);

    const onSubmit = async (data: FormData) => {
        setLoading(true);
        setErrorMessage(null);

        const { error } = await supabase.auth.updateUser({ password: data.password });
        if (error) {
            setErrorMessage(error.message);
            toast({ title: "Erro", description: error.message, variant: "destructive" });
        } else {
            setSubmitted(true);
            toast({ title: "Senha redefinida", description: "Sua senha foi atualizada com sucesso.", variant: "default" });
        }

        setLoading(false);
    };

    return (
        <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-background">
            <div className="w-full max-w-sm">
                <div className="flex flex-col items-center mb-8">
                    <div className="w-16 h-16 rounded-2xl gradient-vozzo flex items-center justify-center shadow-xl mb-3">
                        <Key className="w-8 h-8 text-white" />
                    </div>
                    <h1 className="text-2xl font-bold text-[#25D366]">Redefinir senha</h1>
                </div>

                <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
                    {loading ? (
                        <div className="flex justify-center py-12">
                            <div className="w-8 h-8 border-2 border-[#25D366] border-t-transparent rounded-full animate-spin" />
                        </div>
                    ) : errorMessage ? (
                        <div className="text-center space-y-4">
                            <p className="text-sm text-red-500">{errorMessage}</p>
                            <Link to="/forgot-password">
                                <Button className="w-full">Solicitar novo link</Button>
                            </Link>
                        </div>
                    ) : submitted ? (
                        <div className="text-center space-y-4">
                            <h2 className="text-xl font-bold">Senha alterada</h2>
                            <p className="text-muted-foreground text-sm">
                                Sua senha foi atualizada. Faça login com sua nova senha.
                            </p>
                            <Button className="w-full" onClick={() => navigate("/login")}>Ir para login</Button>
                        </div>
                    ) : (
                        <>
                            <p className="text-muted-foreground text-sm mb-6 text-center">
                                Defina sua nova senha para continuar no VozZap.
                            </p>
                            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                                <div className="space-y-1.5">
                                    <Label htmlFor="password">Nova senha</Label>
                                    <Input id="password" type="password" {...register("password")} />
                                    {errors.password && <p className="text-xs text-red-500">{errors.password.message}</p>}
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="confirmPassword">Confirmar senha</Label>
                                    <Input id="confirmPassword" type="password" {...register("confirmPassword")} />
                                    {errors.confirmPassword && <p className="text-xs text-red-500">{errors.confirmPassword.message}</p>}
                                </div>
                                <Button type="submit" className="w-full" disabled={loading}>
                                    {loading ? "Aguarde..." : "Atualizar senha"}
                                </Button>
                            </form>
                        </>
                    )}
                </div>

                <Link to="/login" className="flex items-center justify-center gap-2 text-sm text-muted-foreground mt-4 hover:text-foreground transition-colors">
                    <ArrowLeft className="w-4 h-4" />
                    Voltar ao login
                </Link>
            </div>
        </div>
    );
}
