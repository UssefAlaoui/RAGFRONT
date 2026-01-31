import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Pencil, Trash2, Search, Database, Settings } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { UserRead, UserCreate, UserUpdate, userService, habilitationService, HabilitationRead } from '@/lib/api';
import { Switch } from '@/components/ui/switch';
import { useAuth } from '@/contexts/AuthContext';
import { MultiSelect } from '@/components/ui/multiselect';
import UserPermissionsDialog from '@/components/UserPermissionsDialog';

interface UserFormData {
  email: string;
  password: string;
  role: 'admin' | 'user';
}

const Users = () => {
  const { toast } = useToast();
  const { user: currentUser } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [users, setUsers] = useState<UserRead[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserRead | null>(null);
  const [formData, setFormData] = useState<UserFormData>({
    email: '',
    password: '',
    role: 'user',
  });
  const [selectedHabilitations, setSelectedHabilitations] = useState<number[]>([]);
  const [habilitations, setHabilitations] = useState<HabilitationRead[]>([]);
  const [permissionsDialogOpen, setPermissionsDialogOpen] = useState(false);
  const [selectedUserForPermissions, setSelectedUserForPermissions] = useState<UserRead | null>(null);

  // Charger les utilisateurs au montage du composant
  useEffect(() => {
    loadUsers();
    habilitationService.list().then(setHabilitations);
  }, []);

  const loadUsers = async () => {
    try {
      setLoading(true);
      const userList = await userService.getUsers();
      setUsers(userList);
    } catch (error) {
      console.error('Failed to load users:', error);
      toast({
        title: "Erreur",
        description: "Impossible de charger les utilisateurs",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cet utilisateur ?')) {
      return;
    }

    try {
      await userService.deleteUser(id);
      setUsers(users.filter(u => u.id !== id));
      toast({
        title: "Utilisateur supprimé",
        description: "L'utilisateur a été supprimé avec succès",
      });
    } catch (error) {
      console.error('Failed to delete user:', error);
      toast({
        title: "Erreur",
        description: "Impossible de supprimer l'utilisateur",
        variant: "destructive",
      });
    }
  };

  const handleEdit = (user: UserRead) => {
    setEditingUser(user);
    setFormData({
      email: user.email,
      password: '',
      role: user.role,
    });
    setIsDialogOpen(true);
  };

  const handleAdd = () => {
    setEditingUser(null);
    setFormData({
      email: '',
      password: '',
      role: 'user',
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      if (editingUser) {
        // Mise à jour
        const updateData: UserUpdate = {
          email: formData.email,
          role: formData.role,
        };

        if (formData.password.trim()) {
          updateData.password = formData.password;
        }

        await userService.updateUser(editingUser.id, updateData);
        toast({
          title: "Utilisateur mis à jour",
          description: "L'utilisateur a été modifié avec succès",
        });
      } else {
        // Création
        const createData: UserCreate = {
          email: formData.email,
          password: formData.password,
          role: formData.role,
        };

        const newUser = await userService.createUser(createData);
        setUsers([...users, newUser]);
        toast({
          title: "Utilisateur créé",
          description: "L'utilisateur a été créé avec succès",
        });
        // Affecter les habilitations sélectionnées
        if (selectedHabilitations.length > 0) {
          await habilitationService.assignToUser(newUser.id, { habilitation_ids: selectedHabilitations });
          toast({ title: "Habilitations affectées", description: `Habilitations assignées à l'utilisateur` });
        }
      }

      setIsDialogOpen(false);
      setFormData({ email: '', password: '', role: 'user' });
      setEditingUser(null);
      setSelectedHabilitations([]);
    } catch (error) {
      console.error('Failed to save user:', error);
      toast({
        title: "Erreur",
        description: "Impossible de sauvegarder l'utilisateur",
        variant: "destructive",
      });
    }
  };

  const handleToggleActive = async (userId: number, currentStatus: boolean) => {
    // Empêcher un admin de se désactiver lui-même
    if (userId === currentUser?.id && !currentStatus) {
      toast({
        title: "Action impossible",
        description: "Vous ne pouvez pas désactiver votre propre compte",
        variant: "destructive",
      });
      return;
    }

    try {
      const updateData: UserUpdate = {
        is_active: !currentStatus,
      };

      await userService.updateUser(userId, updateData);

      // Mettre à jour l'état local
      setUsers(users.map(u =>
        u.id === userId ? { ...u, is_active: !currentStatus } : u
      ));

      toast({
        title: currentStatus ? "Utilisateur désactivé" : "Utilisateur activé",
        description: currentStatus
          ? "L'utilisateur a été désactivé avec succès"
          : "L'utilisateur a été activé avec succès",
      });
    } catch (error) {
      console.error('Failed to toggle user status:', error);
      toast({
        title: "Erreur",
        description: "Impossible de modifier le statut de l'utilisateur",
        variant: "destructive",
      });
    }
  };

  const handleViewUserHabilitations = async (user: UserRead) => {
    try {
      // Utilise l'API dédiée /api/v1/habilitations/users/{user_id}
      const userGroups = await userService.getUserHabilitations(user.id);
      toast({
        title: `Groupes de ${user.email}`,
        description: userGroups.length > 0 ? userGroups.map((g: any) => g.name).join(', ') : 'Aucun groupe',
      });
    } catch (e: any) {
      toast({ title: 'Erreur', description: e.message, variant: 'destructive' });
    }
  };

  const handleManagePermissions = (user: UserRead) => {
    setSelectedUserForPermissions(user);
    setPermissionsDialogOpen(true);
  };

  const handlePermissionsUpdated = () => {
    // Recharger les données si nécessaire
    loadUsers();
  };

  const filteredUsers = users.filter(user =>
    user.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (loading) {
    return (
      <div className="h-full overflow-auto">
        <div className="container mx-auto px-4 py-8">
          <div className="flex justify-center items-center h-64">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto">
      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground">Gestion des utilisateurs</h1>
        <p className="text-muted-foreground mt-2">
          Gérez les utilisateurs de votre système
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col md:flex-row justify-between gap-4">
            <CardTitle>Liste des utilisateurs</CardTitle>
            <div className="flex gap-2">
              <div className="relative flex-1 md:w-64">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Rechercher par email..."
                  className="pl-8"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogTrigger asChild>
                  <Button onClick={handleAdd}>
                    <Plus className="mr-2 h-4 w-4" />
                    Ajouter
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>
                      {editingUser ? 'Modifier l\'utilisateur' : 'Nouvel utilisateur'}
                    </DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleSubmit} className="space-y-4 py-4">
                    <div className="space-y-2">
                      <Label htmlFor="email">Email</Label>
                      <Input
                        id="email"
                        type="email"
                        placeholder="email@example.com"
                        value={formData.email}
                        onChange={(e) => setFormData({...formData, email: e.target.value})}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="password">
                        {editingUser ? 'Nouveau mot de passe (laisser vide pour conserver)' : 'Mot de passe'}
                      </Label>
                      <Input
                        id="password"
                        type="password"
                        placeholder="••••••••"
                        value={formData.password}
                        onChange={(e) => setFormData({...formData, password: e.target.value})}
                        required={!editingUser}
                        minLength={6}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="role">Rôle</Label>
                      <Select
                        value={formData.role}
                        onValueChange={(value: 'admin' | 'user') => setFormData({...formData, role: value})}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="user">Utilisateur</SelectItem>
                          <SelectItem value="admin">Admin</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Groupes</Label>
                      <MultiSelect
                        options={habilitations.map(h => ({ label: h.name, value: h.id }))}
                        value={selectedHabilitations}
                        onChange={setSelectedHabilitations}
                        placeholder="Sélectionner des groupes"
                      />
                    </div>
                    <Button type="submit" className="w-full">
                      {editingUser ? 'Mettre à jour' : 'Créer'}
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Email</TableHead>
                <TableHead>Rôle</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead>Créé par</TableHead>
                <TableHead>Date création</TableHead>
                <TableHead>Modifié par</TableHead>
                <TableHead>Date modification</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredUsers.map((user) => (
                <TableRow key={user.id}>
                  <TableCell className="font-medium">{user.email}</TableCell>
                  <TableCell>
                    <span className={`px-2 py-1 rounded-full text-xs ${
                      user.role === 'admin'
                        ? 'bg-primary/10 text-primary'
                        : 'bg-secondary text-secondary-foreground'
                    }`}>
                      {user.role}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center space-x-2">
                      <Switch
                        checked={user.is_active}
                        onCheckedChange={() => handleToggleActive(user.id, user.is_active)}
                        disabled={user.id === currentUser?.id || user.id === 1} // Empêcher la désactivation du premier admin et de soi-même
                      />
                      <span className={`px-2 py-1 rounded-full text-xs ${
                        user.is_active
                          ? 'bg-green-100 text-green-700'
                          : 'bg-red-100 text-red-700'
                      }`}>
                        {user.is_active ? 'Actif' : 'Inactif'}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="text-sm">
                    {user.creator_email || 'N/A'}
                  </TableCell>
                  <TableCell className="text-sm">{formatDate(user.credat)}</TableCell>
                  <TableCell className="text-sm">
                    {user.updater_email || 'N/A'}
                  </TableCell>
                  <TableCell className="text-sm">
                    {user.upddat ? formatDate(user.upddat) : 'N/A'}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleEdit(user)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleViewUserHabilitations(user)}
                      >
                        <span className="sr-only">Voir les groupes</span>
                        <Database className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleManagePermissions(user)}
                      >
                        <span className="sr-only">Gérer les permissions</span>
                        <Settings className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(user.id)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {filteredUsers.length === 0 && (
            <div className="text-center py-8 text-muted-foreground">
              {searchQuery ? 'Aucun utilisateur trouvé' : 'Aucun utilisateur'}
            </div>
          )}
        </CardContent>
      </Card>
      
      <UserPermissionsDialog
        user={selectedUserForPermissions}
        open={permissionsDialogOpen}
        onOpenChange={setPermissionsDialogOpen}
        onPermissionsUpdated={handlePermissionsUpdated}
      />
      </div>
    </div>
  );
};

export default Users;
