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
import { Plus, Pencil, Trash2, Search, FileText } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { SourceRead, SourceCreate, SourceUpdate, sourceService, DocumentRead } from '@/lib/api';
import { Switch } from '@/components/ui/switch';

const Sources = () => {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [sources, setSources] = useState<SourceRead[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDocumentsDialogOpen, setIsDocumentsDialogOpen] = useState(false);
  const [selectedSourceDocuments, setSelectedSourceDocuments] = useState<DocumentRead[]>([]);
  const [editingSource, setEditingSource] = useState<SourceRead | null>(null);
  const [formData, setFormData] = useState<SourceCreate>({
    name: '',
  });

  // Charger les sources au montage du composant
  useEffect(() => {
    loadSources();
  }, []);

  const loadSources = async () => {
    try {
      setLoading(true);
      const sourceList = await sourceService.getSources();
      setSources(sourceList);
    } catch (error) {
      console.error('Failed to load sources:', error);
      toast({
        title: "Erreur",
        description: "Impossible de charger les sources",
        variant: "destructive",
      }); 
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cette source ?')) {
      return;
    }

    try {
      await sourceService.deleteSource(id);
      setSources(sources.filter(s => s.id !== id));
      toast({
        title: "Source supprimée",
        description: "La source a été supprimée avec succès",
      });
    } catch (error) {
      console.error('Failed to delete source:', error);
      toast({
        title: "Erreur",
        description: "Impossible de supprimer la source",
        variant: "destructive",
      });
    }
  };

  const handleEdit = (source: SourceRead) => {
    setEditingSource(source);
    setFormData({
      name: source.name,
    });
    setIsDialogOpen(true);
  };

  const handleViewDocuments = (source: SourceRead) => {
    setSelectedSourceDocuments(source.documents || []);
    setIsDocumentsDialogOpen(true);
  };

  const handleToggleActive = async (sourceId: number, currentStatus: boolean) => {
    try {
      const updateData: SourceUpdate = {
        is_active: !currentStatus,
      };

      await sourceService.updateSource(sourceId, updateData);

      // Mettre à jour l'état local
      setSources(sources.map(s =>
        s.id === sourceId ? { ...s, is_active: !currentStatus } : s
      ));

      toast({
        title: currentStatus ? "Source désactivée" : "Source activée",
        description: currentStatus
          ? "La source a été désactivée avec succès"
          : "La source a été activée avec succès",
      });
    } catch (error) {
      console.error('Failed to toggle source status:', error);
      toast({
        title: "Erreur",
        description: "Impossible de modifier le statut de la source",
        variant: "destructive",
      });
    }
  };

  const handleAdd = () => {
    setEditingSource(null);
    setFormData({
      name: '',
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      if (editingSource) {
        // Mise à jour
        const updateData: SourceUpdate = {
          name: formData.name,
        };

        await sourceService.updateSource(editingSource.id, updateData);
        await loadSources(); // Recharger les sources pour synchroniser toutes les données
        toast({
          title: "Source mise à jour",
          description: "La source a été modifiée avec succès",
        });
      } else {
        // Création
        const createData: SourceCreate = {
          name: formData.name,
        };

        await sourceService.createSource(createData);
        await loadSources(); // Recharger les sources pour synchroniser toutes les données
        toast({
          title: "Source créée",
          description: "La source a été créée avec succès",
        });
      }

      setIsDialogOpen(false);
      setFormData({ name: '' });
      setEditingSource(null);
    } catch (error) {
      console.error('Failed to save source:', error);
      toast({
        title: "Erreur",
        description: "Impossible de sauvegarder la source",
        variant: "destructive",
      });
    }
  };

  const filteredSources = sources.filter(source =>
    source.name.toLowerCase().includes(searchQuery.toLowerCase())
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
        <h1 className="text-3xl font-bold text-foreground">Gestion des sources</h1>
        <p className="text-muted-foreground mt-2">
          Gérez les sources de données pour le chatbot RAG
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col md:flex-row justify-between gap-4">
            <CardTitle>Liste des sources</CardTitle>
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
                      {editingSource ? 'Modifier la source' : 'Nouvelle source'}
                    </DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleSubmit} className="space-y-4 py-4">
                    <div className="space-y-2">
                      <Label htmlFor="name">Nom de la source</Label>
                      <Input
                        id="name"
                        placeholder="Ex: Documentation technique"
                        value={formData.name}
                        onChange={(e) => setFormData({...formData, name: e.target.value})}
                        required
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setIsDialogOpen(false)}
                        className="flex-1"
                      >
                        Annuler
                      </Button>
                      <Button type="submit" className="flex-1">
                        {editingSource ? 'Mettre à jour' : 'Créer'}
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
                <TableHead>Documents</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead>Créé par</TableHead>
                <TableHead>Date création</TableHead>
                <TableHead>Modifié par</TableHead>
                <TableHead>Date modification</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredSources.map((source) => (
                <TableRow key={source.id}>
                  <TableCell className="font-medium">{source.name}</TableCell>
                  <TableCell>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleViewDocuments(source)}
                      className="flex items-center gap-2"
                    >
                      <FileText className="h-4 w-4" />
                      {source.documents ? source.documents.length : 0} documents
                    </Button>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center space-x-2">
                      <Switch
                        checked={source.is_active}
                        onCheckedChange={() => handleToggleActive(source.id, source.is_active)}
                      />
                      <span className={`px-2 py-1 rounded-full text-xs ${
                        source.is_active
                          ? 'bg-green-100 text-green-700'
                          : 'bg-red-100 text-red-700'
                      }`}>
                        {source.is_active ? 'Actif' : 'Inactif'}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="text-sm">
                    {source.creator_email || 'N/A'}
                  </TableCell>
                  <TableCell className="text-sm">{formatDate(source.credat)}</TableCell>
                  <TableCell className="text-sm">
                    {source.updater_email || 'N/A'}
                  </TableCell>
                  <TableCell className="text-sm">
                    {source.upddat ? formatDate(source.upddat) : 'N/A'}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleEdit(source)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(source.id)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {filteredSources.length === 0 && (
            <div className="text-center py-8 text-muted-foreground">
              {searchQuery ? 'Aucune source trouvée' : 'Aucune source'}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Documents Dialog */}
      <Dialog open={isDocumentsDialogOpen} onOpenChange={setIsDocumentsDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[70vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Documents de la source
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            {selectedSourceDocuments.length > 0 ? (
              <div className="grid grid-cols-3 gap-3">
                {selectedSourceDocuments.map((document) => (
                  <div key={document.id} className="flex items-center gap-2 p-2 rounded-md hover:bg-muted/50 border">
                    <FileText className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                    <div className="font-medium text-xs truncate">
                      {document.title}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                Aucun document dans cette source
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
      </div>
    </div>
  );
};

export default Sources;
