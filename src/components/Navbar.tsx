import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { LogOut, MessageSquare, LayoutDashboard, Users, BookOpen, Database, Shield } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useState, useEffect } from 'react';
import { userService } from '@/lib/api';

const Navbar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [userPermissions, setUserPermissions] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (user) {
      loadUserPermissions();
    }
  }, [user]);

  const loadUserPermissions = async () => {
    if (!user) return;

    try {
      const permissions = await userService.getUserPermissions(user.id);
      const permissionsMap: Record<string, boolean> = {};
      
      permissions.forEach((perm) => {
        permissionsMap[perm.menu_item] = perm.can_access;
      });

      // Pour les admins, donner accès à tout par défaut si pas de permission explicite
      const defaultMenus = ['dashboard', 'users', 'sources', 'knowledge-base', 'habilitations', 'chat'];
      defaultMenus.forEach((menu) => {
        if (permissionsMap[menu] === undefined) {
          permissionsMap[menu] = user.role === 'admin';
        }
      });

      setUserPermissions(permissionsMap);
    } catch (error) {
      console.error('Failed to load user permissions:', error);
      // En cas d'erreur, utiliser le rôle comme fallback
      const fallbackPermissions: Record<string, boolean> = {
        dashboard: user.role === 'admin',
        users: user.role === 'admin',
        sources: user.role === 'admin',
        'knowledge-base': user.role === 'admin',
        habilitations: user.role === 'admin',
        chat: true, // Tout le monde peut accéder au chat
      };
      setUserPermissions(fallbackPermissions);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/auth');
  };

  const canAccessMenu = (menuKey: string) => {
    return userPermissions[menuKey] || false;
  };

  if (!user) return null;

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/60">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          {/* Logo fixe */}
          <div className="flex items-center flex-shrink-0">
            <Link to="/" className="flex items-center gap-2">
              <div className="flex items-center justify-center">
                <img
                  src="/logoGLMASK.png"
                  alt="Logo ChatBot RAG"
                  className="h-10 w-auto object-contain"
                />
              </div>
            </Link>
          </div>

          {/* Navigation - s'adapte à l'espace disponible */}
          <div className="flex items-center gap-4 ml-auto">
            <div className="hidden md:flex items-center gap-4">
              {canAccessMenu('dashboard') && (
                <Link to="/dashboard">
                  <Button variant="ghost" size="sm">
                    <LayoutDashboard className="mr-2 h-4 w-4" />
                    Dashboard
                  </Button>
                </Link>
              )}
              {canAccessMenu('users') && (
                <Link to="/users">
                  <Button variant="ghost" size="sm">
                    <Users className="mr-2 h-4 w-4" />
                    Utilisateurs
                  </Button>
                </Link>
              )}
              {canAccessMenu('sources') && (
                <Link to="/sources">
                  <Button variant="ghost" size="sm">
                    <Database className="mr-2 h-4 w-4" />
                    Sources
                  </Button>
                </Link>
              )}
              {canAccessMenu('knowledge-base') && (
                <Link to="/knowledge-base">
                  <Button variant="ghost" size="sm">
                    <BookOpen className="mr-2 h-4 w-4" />
                    Base de connaissance
                  </Button>
                </Link>
              )}
              {canAccessMenu('habilitations') && (
                <Link to="/habilitations">
                  <Button variant="ghost" size="sm">
                    <Shield className="mr-2 h-4 w-4" />
                    Groupes
                  </Button>
                </Link>
              )}
              {canAccessMenu('chat') && (
                <Link to="/chat">
                  <Button variant="ghost" size="sm">
                    <MessageSquare className="mr-2 h-4 w-4" />
                    Chat
                  </Button>
                </Link>
              )}
            </div>

            {/* User info et déconnexion */}
            <div className="flex items-center gap-4">
              <span className="text-sm text-muted-foreground">
                {user.email} ({user.role})
              </span>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="outline" size="sm">
                    <LogOut className="mr-2 h-4 w-4" />
                    Déconnexion
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Confirmation de déconnexion</AlertDialogTitle>
                    <AlertDialogDescription>
                      Êtes-vous sûr de vouloir vous déconnecter ? Vous serez redirigé vers la page de connexion.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Annuler</AlertDialogCancel>
                    <AlertDialogAction onClick={handleLogout}>
                      Se déconnecter
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
