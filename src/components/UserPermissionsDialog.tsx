import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { UserRead, UserPermission, MenuItem, userService, permissionService } from '@/lib/api';
import { Loader2, Settings } from 'lucide-react';

interface UserPermissionsDialogProps {
  user: UserRead | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPermissionsUpdated: () => void;
}

const UserPermissionsDialog = ({
  user,
  open,
  onOpenChange,
  onPermissionsUpdated,
}: UserPermissionsDialogProps) => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [userPermissions, setUserPermissions] = useState<UserPermission[]>([]);
  const [availableMenuItems, setAvailableMenuItems] = useState<MenuItem[]>([]);
  const [selectedPermissions, setSelectedPermissions] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (open && user) {
      loadPermissions();
    }
  }, [open, user]);

  const loadPermissions = async () => {
    if (!user) return;

    try {
      setLoading(true);
      const [permissions, menuItems] = await Promise.all([
        userService.getUserPermissions(user.id),
        permissionService.getAvailableMenuItems(),
      ]);

      setUserPermissions(permissions);
      setAvailableMenuItems(menuItems);

      // Créer un objet avec les permissions actuelles
      const permissionsMap: Record<string, boolean> = {};
      permissions.forEach((perm) => {
        permissionsMap[perm.menu_item] = perm.can_access;
      });

      // Pour les menus sans permission explicite, les admins ont tout accès par défaut
      menuItems.forEach((item) => {
        if (permissionsMap[item.key] === undefined) {
          permissionsMap[item.key] = user.role === 'admin';
        }
      });

      setSelectedPermissions(permissionsMap);
    } catch (error) {
      console.error('Failed to load permissions:', error);
      toast({
        title: "Erreur",
        description: "Impossible de charger les permissions",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handlePermissionChange = (menuItem: string, checked: boolean) => {
    setSelectedPermissions(prev => ({
      ...prev,
      [menuItem]: checked,
    }));
  };

  const handleSave = async () => {
    if (!user) return;

    try {
      setSaving(true);

      // Créer ou mettre à jour les permissions
      const promises = Object.entries(selectedPermissions).map(async ([menuItem, canAccess]) => {
        const existingPermission = userPermissions.find(p => p.menu_item === menuItem);

        if (existingPermission) {
          if (existingPermission.can_access !== canAccess) {
            return userService.updateUserPermission(user.id, menuItem, { can_access: canAccess });
          }
        } else {
          return userService.createUserPermission(user.id, {
            user_id: user.id,
            menu_item: menuItem,
            can_access: canAccess,
          });
        }
      });

      await Promise.all(promises);

      toast({
        title: "Permissions mises à jour",
        description: `Les permissions de ${user.email} ont été mises à jour avec succès`,
      });

      onPermissionsUpdated();
      onOpenChange(false);
    } catch (error) {
      console.error('Failed to save permissions:', error);
      toast({
        title: "Erreur",
        description: "Impossible de sauvegarder les permissions",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const getIconComponent = (iconName: string) => {
    // Pour l'instant, retourner null car les icônes sont déjà gérées dans le composant parent
    return null;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Gérer les permissions de {user?.email}
          </DialogTitle>
        </DialogHeader>

        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
        ) : (
          <div className="space-y-6 py-4">
            <div className="space-y-4">
              <Label className="text-sm font-medium">Menus accessibles</Label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {availableMenuItems.map((item) => (
                  <div key={item.key} className="flex items-center space-x-2 p-3 border rounded-lg">
                    <Checkbox
                      id={`permission-${item.key}`}
                      checked={selectedPermissions[item.key] || false}
                      onCheckedChange={(checked) => handlePermissionChange(item.key, checked as boolean)}
                    />
                    <Label
                      htmlFor={`permission-${item.key}`}
                      className="flex items-center gap-2 cursor-pointer flex-1"
                    >
                      <span className="font-medium">{item.label}</span>
                    </Label>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t">
              <Button
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={saving}
              >
                Annuler
              </Button>
              <Button
                onClick={handleSave}
                disabled={saving}
              >
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Sauvegarder
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default UserPermissionsDialog;
