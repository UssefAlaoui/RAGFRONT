import { Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useState, useEffect } from 'react';
import { userService } from '@/lib/api';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireAdmin?: boolean;
  requiredPermission?: string;
}

const ProtectedRoute = ({ 
  children, 
  requireAdmin = false, 
  requiredPermission 
}: ProtectedRouteProps) => {
  const { user, isLoading } = useAuth();
  const [userPermissions, setUserPermissions] = useState<Record<string, boolean>>({});
  const [permissionsLoading, setPermissionsLoading] = useState(true);

  useEffect(() => {
    if (user && requiredPermission) {
      loadUserPermissions();
    } else {
      setPermissionsLoading(false);
    }
  }, [user, requiredPermission]);

  const loadUserPermissions = async () => {
    if (!user) return;

    try {
      const permissions = await userService.getUserPermissions(user.id);
      const permissionsMap: Record<string, boolean> = {};
      
      permissions.forEach((perm) => {
        permissionsMap[perm.menu_item] = perm.can_access;
      });

      // Pour les admins, donner accès à tout par défaut si pas de permission explicite
      if (requiredPermission) {
        if (permissionsMap[requiredPermission] === undefined) {
          permissionsMap[requiredPermission] = user.role === 'admin';
        }
      }

      setUserPermissions(permissionsMap);
    } catch (error) {
      console.error('Failed to load user permissions:', error);
      // En cas d'erreur, utiliser le rôle comme fallback
      if (requiredPermission) {
        setUserPermissions({
          [requiredPermission]: user.role === 'admin',
        });
      }
    } finally {
      setPermissionsLoading(false);
    }
  };

  if (isLoading || permissionsLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  if (requireAdmin && user.role !== 'admin') {
    return <Navigate to="/chat" replace />;
  }

  if (requiredPermission && !userPermissions[requiredPermission]) {
    return <Navigate to="/chat" replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
