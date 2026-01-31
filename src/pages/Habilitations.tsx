import React, { useEffect, useState } from 'react';
import { HabilitationRead, HabilitationCreate, sourceService, userService, SourceRead, UserRead, habilitationService } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, Pencil, Trash2, Search, Users as UsersIcon, Database } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';

const HabilitationsPage: React.FC = () => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [list, setList] = useState<HabilitationRead[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<HabilitationRead | null>(null);
  const [form, setForm] = useState<{ name: string; description?: string }>({ name: '' });
  const [createSelectedUsers, setCreateSelectedUsers] = useState<Record<number, boolean>>({});

  // Dialogs for per-row actions
  const [usersDialogOpen, setUsersDialogOpen] = useState(false);
  const [sourcesDialogOpen, setSourcesDialogOpen] = useState(false);
  const [activeHab, setActiveHab] = useState<HabilitationRead | null>(null);
  const [allUsers, setAllUsers] = useState<UserRead[]>([]);
  const [allSources, setAllSources] = useState<SourceRead[]>([]);
  const [userChecked, setUserChecked] = useState<Record<number, boolean>>({});
  const [sourceChecked, setSourceChecked] = useState<Record<number, boolean>>({});

  const refresh = async () => {
    setLoading(true);
    try {
      const [habs, users, sources] = await Promise.all([
        habilitationService.list(),
        userService.getUsers(),
        sourceService.getSources(),
      ]);
      setList(habs);
      setAllUsers(users);
      setAllSources(sources);
    } catch (e: any) {
      toast({ title: 'Erreur', description: e.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
  }, []);

  const handleCreate = async () => {
    if (!form.name?.trim()) {
      toast({ title: 'Validation', description: 'Le nom est requis', variant: 'destructive' });
      return;
    }
    try {
      const payload: HabilitationCreate = { name: form.name.trim(), description: form.description?.trim() };
      const created = await habilitationService.create(payload);
      // Assign selected users to the created habilitation
      const selectedUserIds = Object.entries(createSelectedUsers).filter(([_, v]) => v).map(([k]) => Number(k));
      for (const uid of selectedUserIds) {
        await habilitationService.assignToUser(uid, { habilitation_ids: [created.id] });
      }
      setForm({ name: '' });
      setCreateSelectedUsers({});
      setCreateOpen(false);
      toast({ title: 'Succès', description: 'Habilitation créée et utilisateurs affectés' });
      await refresh();
    } catch (e: any) {
      toast({ title: 'Erreur', description: e.message, variant: 'destructive' });
    }
  };

  const handleDelete = async (hab: HabilitationRead) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cette habilitation ?')) return;
    try {
      await habilitationService.remove(hab.id);
      toast({ title: 'Habilitation supprimée', description: 'L\'habilitation a été supprimée avec succès' });
      await refresh();
    } catch (e: any) {
      toast({ title: 'Erreur', description: e.message, variant: 'destructive' });
    }
  };

  const handleAdd = () => {
    setEditing(null);
    setForm({ name: '', description: '' });
    setCreateOpen(true);
  };

  const handleEdit = (h: HabilitationRead) => {
    setEditing(h);
    setForm({ name: h.name, description: (h as any).description || '' });
    setCreateOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await habilitationService.update(editing.id, { name: form.name, description: form.description });
        toast({ title: 'Habilitation mise à jour' });
      } else {
        await habilitationService.create({ name: form.name, description: form.description });
        toast({ title: 'Habilitation créée' });
      }
      setCreateOpen(false);
      setForm({ name: '' });
      setEditing(null);
      await refresh();
    } catch (e: any) {
      toast({ title: 'Erreur', description: e.message, variant: 'destructive' });
    }
  };

  
  return (
    <div className="h-full overflow-auto">
      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground">Gestion des Groupes</h1>
          <p className="text-muted-foreground mt-2">
            Gérez les Groupes et leurs associations
          </p>
        </div>

        <Card>
          <CardHeader>
            <div className="flex flex-col md:flex-row justify-between gap-4">
              <CardTitle>Liste des Groupes</CardTitle>
              <div className="flex gap-2">
                <div className="relative flex-1 md:w-64">
                  <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Rechercher par nom..."
                    className="pl-8"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
                <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                  <DialogTrigger asChild>
                    <Button onClick={handleAdd}>
                      <Plus className="mr-2 h-4 w-4" />
                      Ajouter
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>
                        {editing ? 'Modifier l\'habilitation' : 'Nouvelle Groupe'}
                      </DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleSubmit} className="space-y-4 py-4">
                      <div className="space-y-2">
                        <Label htmlFor="name">Nom</Label>
                        <Input
                          id="name"
                          placeholder="Ex: IT"
                          value={form.name}
                          onChange={(e) => setForm({ ...form, name: e.target.value })}
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="desc">Description</Label>
                        <Input
                          id="desc"
                          placeholder="Optionnel"
                          value={form.description || ''}
                          onChange={(e) => setForm({ ...form, description: e.target.value })}
                        />
                      </div>
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setCreateOpen(false)}
                          className="flex-1"
                        >
                          Annuler
                        </Button>
                        <Button type="submit" className="flex-1" onClick={(e) => { if (!editing) { e.preventDefault(); handleCreate(); } }}>
                          {editing ? 'Mettre à jour' : 'Créer'}
                        </Button>
                      </div>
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
                  <TableHead>Nom</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list
                  .filter(h => h.name.toLowerCase().includes(searchQuery.toLowerCase()))
                  .map((h) => (
                  <TableRow key={h.id}>
                    <TableCell className="font-medium">{h.name}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{(h as any).description || '-'}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" size="sm" onClick={() => handleEdit(h)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Dialog open={usersDialogOpen && activeHab?.id === h.id} onOpenChange={(o) => { if (!o) { setUsersDialogOpen(false); setActiveHab(null);} }}>
                          <DialogTrigger asChild>
                            <Button variant="outline" size="sm" onClick={() => {
                              setActiveHab(h);
                              const uchecked: Record<number, boolean> = {};
                              (h.user_ids || []).forEach(uid => { uchecked[uid] = true; });
                              setUserChecked(uchecked);
                              setUsersDialogOpen(true);
                            }} className="gap-2">
                              <UsersIcon className="h-4 w-4" />
                              Users
                            </Button>
                          </DialogTrigger>
                          <DialogContent className="max-w-2xl">
                            <DialogHeader>
                              <DialogTitle>Associer des utilisateurs</DialogTitle>
                            </DialogHeader>
                            <div className="space-y-4 max-h-[60vh] overflow-auto">
                              {allUsers.map(u => (
                                <label key={u.id} className="flex items-center gap-3 py-2 border-b">
                                  <Checkbox
                                    checked={!!userChecked[u.id]}
                                    onCheckedChange={(v: boolean) => setUserChecked(prev => ({ ...prev, [u.id]: !!v }))}
                                  />
                                  <div className="flex-1">
                                    <div className="font-medium">{u.email}</div>
                                    <div className="text-xs text-muted-foreground">{u.role}</div>
                                  </div>
                                </label>
                              ))}
                            </div>
                            <div className="flex justify-end gap-2">
                              <Button variant="outline" onClick={() => setUsersDialogOpen(false)}>Annuler</Button>
                              <Button onClick={async () => {
                                if (!activeHab) return;
                                try {
                                  const selectedIds = Object.entries(userChecked).filter(([_, v]) => v).map(([k]) => Number(k));
                                  const prevIds = activeHab.user_ids || [];
                                  const toAdd = selectedIds.filter(id => !prevIds.includes(id));
                                  const toRemove = prevIds.filter(id => !selectedIds.includes(id));
                                  for (const uid of toAdd) {
                                    await habilitationService.assignToUser(uid, { habilitation_ids: [activeHab.id] });
                                  }
                                  for (const uid of toRemove) {
                                    await habilitationService.removeFromUser(uid, activeHab.id);
                                  }
                                  toast({ title: 'Succès', description: 'Utilisateurs mis à jour' });
                                  await refresh();
                                  setUsersDialogOpen(false);
                                } catch (e: any) {
                                  toast({ title: 'Erreur', description: e.message, variant: 'destructive' });
                                }
                              }}>Enregistrer</Button>
                            </div>
                          </DialogContent>
                        </Dialog>
                        <Dialog open={sourcesDialogOpen && activeHab?.id === h.id} onOpenChange={(o) => { if (!o) { setSourcesDialogOpen(false); setActiveHab(null);} }}>
                          <DialogTrigger asChild>
                            <Button variant="outline" size="sm" onClick={() => {
                              setActiveHab(h);
                              const schecked: Record<number, boolean> = {};
                              (h.source_ids || []).forEach(sid => { schecked[sid] = true; });
                              setSourceChecked(schecked);
                              setSourcesDialogOpen(true);
                            }} className="gap-2">
                              <Database className="h-4 w-4" />
                              Sources
                            </Button>
                          </DialogTrigger>
                          <DialogContent className="max-w-2xl">
                            <DialogHeader>
                              <DialogTitle>Associer des sources</DialogTitle>
                            </DialogHeader>
                            <div className="space-y-2 max-h-[60vh] overflow-auto">
                              {allSources.map(s => (
                                <label key={s.id} className="flex items-center gap-3 py-2 border-b">
                                  <Checkbox
                                    checked={!!sourceChecked[s.id]}
                                    onCheckedChange={(v: boolean) => setSourceChecked(prev => ({ ...prev, [s.id]: !!v }))}
                                  />
                                  <div className="flex-1">
                                    <div className="font-medium">{s.name}</div>
                                  </div>
                                </label>
                              ))}
                            </div>
                            <div className="flex justify-end gap-2">
                              <Button variant="outline" onClick={() => setSourcesDialogOpen(false)}>Annuler</Button>
                              <Button onClick={async () => {
                                if (!activeHab) return;
                                try {
                                  const selectedIds = Object.entries(sourceChecked).filter(([_, v]) => v).map(([k]) => Number(k));
                                  await habilitationService.attachSources(activeHab.id, { source_ids: selectedIds });
                                  toast({ title: 'Succès', description: 'Sources mises à jour' });
                                  await refresh();
                                  setSourcesDialogOpen(false);
                                } catch (e: any) {
                                  toast({ title: 'Erreur', description: e.message, variant: 'destructive' });
                                }
                              }}>Enregistrer</Button>
                            </div>
                          </DialogContent>
                        </Dialog>
                        <Button variant="ghost" size="sm" onClick={() => handleDelete(h)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {list.filter(h => h.name.toLowerCase().includes(searchQuery.toLowerCase())).length === 0 && (
              <div className="text-center py-8 text-muted-foreground">
                {searchQuery ? 'Aucune habilitation trouvée' : 'Aucune habilitation'}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default HabilitationsPage;
