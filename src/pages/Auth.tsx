import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { Bot } from 'lucide-react';

const Auth = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { login, user, isLoading, isAuthenticating } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    if (user) {
      navigate(user.role === 'admin' ? '/dashboard' : '/chat');
    }
  }, [user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      await login(email, password);
      toast({
        title: "Connexion réussie",
        description: "Bienvenue !",
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Vérifiez vos identifiants";

      // Message spécifique pour les comptes désactivés - détection plus simple
      const isAccountDisabled = errorMessage.toLowerCase().includes("désactivé") ||
                               errorMessage.toLowerCase().includes("desactivé") ||
                               errorMessage.toLowerCase().includes("compte") ||
                               errorMessage.toLowerCase().includes("contactez");

      if (isAccountDisabled) {
        toast({
          title: "Compte désactivé",
          description: errorMessage,
          variant: "destructive",
        });
      } else {
        toast({
          title: "Erreur de connexion",
          description: errorMessage,
          variant: "destructive",
        });
      }
    }
  };

  if (isLoading) {
    return (
      <div
        className="h-screen w-screen flex items-center justify-center bg-secondary/30 overflow-hidden"
        style={{
          margin: 0,
          padding: 0,
          height: '100vh',
          width: '100vw',
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0
        }}
      >
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="mt-2 text-muted-foreground">Vérification de la connexion...</p>
        </div>
      </div>
    );
  }

  return (
    <div
      className="h-screen w-screen flex items-center justify-center bg-secondary/30 overflow-hidden"
      style={{
        margin: 0,
        padding: 0,
        height: '100vh',
        width: '100vw',
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0
      }}
    >
      <Card className="w-full max-w-md mx-4">
        <CardHeader className="space-y-1 pb-4 pt-6">
          <div className="flex items-center justify-center gap-2 mb-2">
                <img
                  src="/logoGLMASK.png"
                  alt="Logo ChatBot RAG"
                  className="h-12 w-auto max-w-[200px] object-contain"
                />          </div>
          <CardDescription className="text-center">
            Connectez-vous pour accéder au chatbot RAG
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="votre@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={isAuthenticating}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Mot de passe</Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={isAuthenticating}
              />
            </div>
            <Button
              type="submit"
              className="w-full"
              disabled={isAuthenticating}
            >
              {isAuthenticating ? 'Connexion...' : 'Se connecter'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};

export default Auth;
