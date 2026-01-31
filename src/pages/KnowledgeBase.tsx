import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Upload, FileText, Trash2, Search, X, ChevronUp, ChevronDown, ChevronsUpDown } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { knowledgeBaseService, DocumentRead, SourceRead, KnowledgeBaseDocument, userService } from '@/lib/api';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination';
import { useAuth } from '@/contexts/AuthContext';

type SortField = 'filename' | 'file_size' | 'created_at' | 'source_name';
type SortDirection = 'asc' | 'desc';

interface SortConfig {
  field: SortField;
  direction: SortDirection;
}

const KnowledgeBase = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSource, setSelectedSource] = useState<string>('all');
  const [selectedUploadSource, setSelectedUploadSource] = useState<string>('');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [sources, setSources] = useState<SourceRead[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);

  // Sort state
  const [sortConfig, setSortConfig] = useState<{ field: string; direction: 'asc' | 'desc' }>({
    field: '',
    direction: 'asc',
  });

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);

    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      const pdfFiles = Array.from(files).filter(file => file.type === 'application/pdf');
      if (pdfFiles.length > 0) {
        setSelectedFiles(pdfFiles);
      }
    }
  };
  const { data: documents = [], isLoading: documentsLoading } = useQuery({
    queryKey: ['documents'],
    queryFn: () => knowledgeBaseService.getDocuments(),
  });

  const loadSources = async () => {
    try {
      // Récupérer toutes les sources
      const sourcesData = await knowledgeBaseService.getSources();
      // Récupérer les habilitations de l'utilisateur
      let allowedSourceIds: number[] = [];
      if (user && user.id) {
        const userHabs = await userService.getUserHabilitations(user.id);
        allowedSourceIds = userHabs.flatMap(h => h.source_ids || []);
      }
      // Filtrer pour n'afficher que les sources actives ET associées à l'utilisateur
      const activeSources = sourcesData.filter(source => source.is_active && allowedSourceIds.includes(source.id));
      setSources(activeSources);
    } catch (error) {
      console.error('Erreur lors du chargement des sources:', error);
    }
  };

  useEffect(() => {
    loadSources();
  }, []);

  // Filtrer pour n'afficher que les sources actives
  const activeSources = sources.filter(source => source.is_active);

  // Mutations for file upload and document deletion
  const uploadMutation = useMutation({
    mutationFn: ({ files, sourceId }: { files: File[], sourceId: number }) =>
      knowledgeBaseService.uploadFiles(files, sourceId),
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      queryClient.invalidateQueries({ queryKey: ['sources'] });
      
      // Handle ignored files
      if (data.ignored_files && data.ignored_files.length > 0) {
        const ignoredFileNames = data.ignored_files.map((file: any) => file.filename).join(', ');
        if (data.documents_created.length === 0) {
          // Tous les fichiers ont été ignorés
          toast({
            title: "Upload échoué",
            description: `Fichiers déjà existants dans la base de connaissance: ${ignoredFileNames}`,
            variant: "destructive",
          });
        } else {
          // Certains fichiers uploadés, d'autres ignorés
          toast({
            title: "Upload partiel",
            description: `${data.documents_created.length} fichiers uploadés, ${data.ignored_files.length} fichiers déjà existants: ${ignoredFileNames}`,
            variant: "default",
          });
        }
      } else {
        toast({
          title: "Upload réussi",
          description: "Les fichiers ont été uploadés et traités avec succès",
        });
      }
      
      // Reset the form after successful upload
      setSelectedFiles([]);
      setSelectedUploadSource('');
      // Reset pagination
      setCurrentPage(1);
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur d'upload",
        description: error.message || "Une erreur est survenue lors de l'upload",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (documentId: number) => knowledgeBaseService.deleteDocument(documentId),
    onMutate: async (documentId: number) => {
      // Cancel any outgoing refetches so they don't overwrite our optimistic update
      await queryClient.cancelQueries({ queryKey: ['documents'] });

      // Snapshot the previous value
      const previousDocuments = queryClient.getQueryData<DocumentRead[]>(['documents']);

      // Optimistically remove the document from the cache
      if (previousDocuments) {
        queryClient.setQueryData<DocumentRead[]>(['documents'], (old) =>
          old?.filter(doc => doc.id !== documentId) || []
        );
      }

      // Show immediate feedback
      toast({
        title: "Suppression en cours...",
        description: "Le document est en cours de suppression",
      });

      // Return a context object with the snapshotted value
      return { previousDocuments };
    },
    onSuccess: () => {
      // Wait a bit before invalidating to give backend time to process
      setTimeout(() => {
        queryClient.invalidateQueries({ queryKey: ['documents'] });
      }, 1000);

      toast({
        title: "Document supprimé",
        description: "Le document a été supprimé de la base de connaissance",
      });

      // Reset pagination after data is refreshed
      setTimeout(() => {
        setCurrentPage(1);
      }, 1500);
    },
    onError: (error: Error, documentId: number, context) => {
      // Only show error if we have a real error, not just a slow operation
      if (context?.previousDocuments) {
        // Restore the previous documents if we have them
        queryClient.setQueryData(['documents'], context.previousDocuments);
      }

      // Only show error toast for certain types of errors
      const errorMessage = error.message || '';
      if (errorMessage.includes('404') || errorMessage.includes('403') || errorMessage.includes('401')) {
        toast({
          title: "Erreur de suppression",
          description: errorMessage,
          variant: "destructive",
        });
      } else {
        // For other errors (like timeout, server errors), just log and don't show error to user
        console.warn('Document deletion may be slow or server error, but operation might succeed:', errorMessage);
        // Still invalidate queries after a delay in case it succeeds
        setTimeout(() => {
          queryClient.invalidateQueries({ queryKey: ['documents'] });
        }, 2000);
      }
    },
    onSettled: () => {
      // Always refresh data after some time, regardless of success/error
      setTimeout(() => {
        queryClient.invalidateQueries({ queryKey: ['documents'] });
      }, 3000);
    },
  });

  // Transform documents to include source information and format data for display
  const transformedDocuments: KnowledgeBaseDocument[] = documents.map(doc => {
    const source = activeSources.find(s => s.id === doc.source_id);
    return {
      id: doc.id,
      title: doc.title,
      filename: doc.filename,
      file_size: doc.file_size,
      credat: doc.credat,
      creusr: doc.creusr,
      upddat: doc.upddat,
      updusr: doc.updusr,
      creator_email: doc.creator_email,
      updater_email: doc.updater_email,
      status: 'processed', // All documents from API are processed
      source_name: source?.name,
    };
  });

  // Filter and sort documents based on search query, selected source, and sort configuration
  const filteredAndSortedDocuments = (() => {
    // First filter the documents
    const filtered = transformedDocuments.filter(doc => {
      const matchesSearch = doc.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                           (doc.filename && doc.filename.toLowerCase().includes(searchQuery.toLowerCase()));
      const matchesSource = selectedSource === 'all' || doc.source_name === selectedSource;
      return matchesSearch && matchesSource;
    });

    // Then sort if a sort field is selected
    if (sortConfig.field) {
      filtered.sort((a, b) => {
        let aValue: any, bValue: any;

        switch (sortConfig.field) {
          case 'filename':
            aValue = (a.filename || a.title || '').toLowerCase();
            bValue = (b.filename || b.title || '').toLowerCase();
            break;
          case 'file_size':
            aValue = a.file_size || 0;
            bValue = b.file_size || 0;
            break;
          case 'created_at':
            aValue = new Date(a.credat).getTime();
            bValue = new Date(b.credat).getTime();
            break;
          case 'source_name':
            aValue = (a.source_name || '').toLowerCase();
            bValue = (b.source_name || '').toLowerCase();
            break;
          default:
            return 0;
        }

        if (aValue < bValue) {
          return sortConfig.direction === 'asc' ? -1 : 1;
        }
        if (aValue > bValue) {
          return sortConfig.direction === 'asc' ? 1 : -1;
        }
        return 0;
      });
    }

    return filtered;
  })();

  // Calculate pagination
  const totalPages = Math.ceil(filteredAndSortedDocuments.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedDocuments = filteredAndSortedDocuments.slice(startIndex, endIndex);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  const handleDelete = (id: number) => {
    deleteMutation.mutate(id);
  };

  const handleCancelSelection = () => {
    setSelectedFiles([]);
    setSelectedUploadSource('');
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files && files.length > 0) {
      setSelectedFiles(Array.from(files));
      // Reset the input
      event.target.value = '';
    }
  };

  const handleUploadSubmit = () => {
    if (selectedFiles.length === 0) {
      toast({
        title: "Aucun fichier sélectionné",
        description: "Veuillez sélectionner des fichiers PDF à uploader",
        variant: "destructive",
      });
      return;
    }

    if (!selectedUploadSource) {
      toast({
        title: "Aucune source sélectionnée",
        description: "Veuillez choisir une source avant d'uploader",
        variant: "destructive",
      });
      return;
    }

    // Find the source ID by name
    const selectedSourceData = activeSources.find(s => s.name === selectedUploadSource);
    if (!selectedSourceData) {
      toast({
        title: "Source introuvable",
        description: "La source sélectionnée n'existe plus",
        variant: "destructive",
      });
      return;
    }

    uploadMutation.mutate({ files: selectedFiles, sourceId: selectedSourceData.id });
  };

  const formatDate = (dateString: string): string => {
    return new Date(dateString).toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setCurrentPage(1); // Reset to first page when searching
    if (sortConfig.field) {
      // Keep current sort when searching
    }
  };

  const handleSourceFilterChange = (value: string) => {
    setSelectedSource(value);
    setCurrentPage(1); // Reset to first page when filtering
    if (sortConfig.field) {
      // Keep current sort when filtering
    }
  };

  const handleSort = (field: string) => {
    setSortConfig(prev => ({
      field,
      direction: prev.field === field && prev.direction === 'asc' ? 'desc' : 'asc',
    }));
    setCurrentPage(1); // Reset to first page when sorting
  };

  const getSortIcon = (field: string) => {
    if (sortConfig.field !== field) {
      return <ChevronsUpDown className="h-3 w-3" />;
    }
    return sortConfig.direction === 'asc' ?
      <ChevronUp className="h-3 w-3" /> :
      <ChevronDown className="h-3 w-3" />;
  };

  const formatFileSize = (bytes: number | undefined): string => {
    if (!bytes) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    let size = bytes;
    let unitIndex = 0;
    while (size >= 1024 && unitIndex < units.length - 1) {
      size /= 1024;
      unitIndex++;
    }
    return `${size.toFixed(1)} ${units[unitIndex]}`;
  };

  return (
    <div className="h-full flex flex-col">
      {/* Header fixe */}
      <div className="flex-shrink-0 px-4 py-6 border-b bg-background">
        <div className="container mx-auto">
          <div className="mb-2">
            <h1 className="text-3xl font-bold text-foreground">Base de connaissance</h1>
            <p className="text-muted-foreground mt-2">
              Gérez vos documents PDF pour le système RAG
            </p>
          </div>
        </div>
      </div>

      {/* Contenu principal - 2 colonnes fixes */}
      <div className="flex-1 flex overflow-hidden">
        {/* Colonne gauche - Upload fixe */}
        <div className="flex-shrink-0 w-[25%] border-r bg-muted/20 p-4 overflow-hidden">
          <div className="h-full flex flex-col">
            <Card className="hover:shadow-md transition-shadow border-primary/20 h-full flex flex-col">
              <CardHeader className="pb-3 flex-shrink-0">
                <CardTitle className="text-base font-medium text-foreground">
                  Ajouter des documents
                </CardTitle>
                <p className="text-sm text-muted-foreground mt-1">
                  Importez vos fichiers PDF dans la base de connaissance
                </p>
              </CardHeader>

              <CardContent className="p-3 space-y-3 overflow-hidden">
                <div className="flex flex-col space-y-3 h-full">
                  {/* Étape 1 : Sélection de la source */}
                  <div className="flex-shrink-0 space-y-1">
                    <label className="text-sm font-medium text-foreground">
                      1. Choisir une source
                    </label>
                    <Select value={selectedUploadSource} onValueChange={setSelectedUploadSource}>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Sélectionner une source de données" />
                      </SelectTrigger>
                      <SelectContent>
                        {activeSources.map((source) => (
                          <SelectItem key={source.id} value={source.name}>
                            {source.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Étape 2 : Zone d'import */}
                  <div className="flex-shrink-0 space-y-1">
                    <label className="text-sm font-medium text-foreground">
                      2. Importer des fichiers
                    </label>
                    <div
                      className={`border-2 border-dashed rounded-lg p-3 text-center transition-all duration-200 ${
                        isDragOver
                          ? 'border-primary bg-primary/5 scale-[1.02]'
                          : 'border-muted-foreground/25 hover:border-primary/50 hover:bg-muted/20'
                      }`}
                      onDragOver={handleDragOver}
                      onDragLeave={handleDragLeave}
                      onDrop={handleDrop}
                    >
                      <Upload className="h-5 w-5 mx-auto mb-2 text-muted-foreground" />
                      <p className="text-sm font-medium text-foreground mb-1">
                        Glissez vos fichiers PDF ici
                      </p>
                      <p className="text-xs text-muted-foreground mb-2">
                        ou cliquez pour sélectionner
                      </p>
                      <Button asChild variant="outline" size="sm" className="w-full">
                        <label className="cursor-pointer">
                          <input
                            type="file"
                            accept=".pdf"
                            multiple
                            className="hidden"
                            onChange={handleFileUpload}
                            disabled={uploadMutation.isPending}
                          />
                          Choisir des fichiers
                        </label>
                      </Button>
                    </div>
                  </div>

                  {/* Étape 3 : Compteur et boutons */}
                  <div className="flex-shrink-0 space-y-2">
                    {/* Compteur de fichiers ou espace fixe */}
                    <div className="text-center min-h-[24px] flex items-center justify-center">
                      {selectedFiles.length > 0 ? (
                        <span className="text-xs text-muted-foreground bg-muted px-2 py-1 rounded-full">
                          {selectedFiles.length} fichier{selectedFiles.length > 1 ? 's' : ''} sélectionné{selectedFiles.length > 1 ? 's' : ''}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground/30">
                          Aucun fichier sélectionné
                        </span>
                      )}
                    </div>

                    <div className="flex gap-2">
                      <Button
                        onClick={handleCancelSelection}
                        variant="outline"
                        className="flex-1"
                        disabled={uploadMutation.isPending}
                      >
                        <X className="h-4 w-4 mr-2" />
                        Annuler
                      </Button>
                      <Button
                        onClick={handleUploadSubmit}
                        disabled={selectedFiles.length === 0 || !selectedUploadSource || uploadMutation.isPending}
                        className="flex-1"
                      >
                        {uploadMutation.isPending ? (
                          <>
                            <div className="animate-spin h-4 w-4 border-2 border-current border-t-transparent rounded-full mr-2" />
                            Importation...
                          </>
                        ) : (
                          <>
                            <Upload className="h-4 w-4 mr-2" />
                            Importer
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Colonne droite - Liste des documents avec scroll */}
        <div className="flex-1 p-3 overflow-hidden">
          <div className="h-full flex flex-col">
            <Card className="h-full flex flex-col">
              <CardHeader className="flex-shrink-0 pb-2">
                <div className="flex flex-col justify-between gap-2">
                  <CardTitle className="text-base">Documents</CardTitle>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Search className="absolute left-2 top-2 h-3 w-3 text-muted-foreground" />
                      <Input
                        placeholder="Rechercher..."
                        className="pl-7 h-8 text-sm"
                        value={searchQuery}
                        onChange={(e) => handleSearchChange(e.target.value)}
                      />
                    </div>
                    <Select value={selectedSource} onValueChange={handleSourceFilterChange}>
                      <SelectTrigger className="w-36 h-8 text-sm">
                        <SelectValue placeholder="Toutes les sources" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Toutes les sources</SelectItem>
                        {activeSources.map((source) => (
                          <SelectItem key={source.id} value={source.name}>
                            {source.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="flex-1 overflow-hidden p-0 min-h-0">
                <div className="h-full flex flex-col">
                  {/* Header du tableau fixe */}
                  <div className="flex-shrink-0 p-3 pt-0 border-b bg-background">
                    <div className="min-w-[600px]">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="text-xs py-2 w-1/2 min-w-0">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-auto p-0 font-medium hover:bg-transparent"
                                onClick={() => handleSort('filename')}
                              >
                                <span className="mr-1">Nom du fichier</span>
                                {getSortIcon('filename')}
                              </Button>
                            </TableHead>
                            <TableHead className="text-xs py-2 w-20">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-auto p-0 font-medium hover:bg-transparent"
                                onClick={() => handleSort('file_size')}
                              >
                                <span className="mr-1">Taille</span>
                                {getSortIcon('file_size')}
                              </Button>
                            </TableHead>
                            <TableHead className="text-xs py-2 w-32">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-auto p-0 font-medium hover:bg-transparent"
                                onClick={() => handleSort('created_at')}
                              >
                                <span className="mr-1">Date d'upload</span>
                                {getSortIcon('created_at')}
                              </Button>
                            </TableHead>
                            <TableHead className="text-xs py-2 w-1/4 min-w-0">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-auto p-0 font-medium hover:bg-transparent"
                                onClick={() => handleSort('source_name')}
                              >
                                <span className="mr-1">Source</span>
                                {getSortIcon('source_name')}
                              </Button>
                            </TableHead>
                            <TableHead className="text-xs py-2 text-right w-16">Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                      </Table>
                    </div>
                  </div>

                  {/* Zone scrollable - seulement les lignes */}
                  <div className="flex-1 overflow-hidden">
                    <ScrollArea className="h-full">
                      <div className="p-3">
                        <div className="min-w-[600px]">
                          <Table className="table-fixed">
                          <TableBody>
                            {documentsLoading ? (
                              <TableRow>
                                <TableCell colSpan={5} className="text-center py-4 text-sm">
                                  Chargement...
                                </TableCell>
                              </TableRow>
                            ) : paginatedDocuments.length === 0 ? (
                              <TableRow>
                                <TableCell colSpan={5} className="text-center py-4 text-sm text-muted-foreground">
                                  {filteredAndSortedDocuments.length === 0
                                    ? 'Aucun document trouvé'
                                    : 'Aucun document sur cette page'
                                  }
                                </TableCell>
                              </TableRow>
                            ) : (
                              paginatedDocuments.map((doc) => (
                                <TableRow key={doc.id} className="h-10">
                                  <TableCell className="font-medium py-2 w-1/2 min-w-0">
                                    <div className="flex items-center gap-2">
                                      <FileText className="h-3 w-3 text-muted-foreground flex-shrink-0" />
                                      <span className="truncate text-sm">{doc.filename || doc.title}</span>
                                    </div>
                                  </TableCell>
                                  <TableCell className="text-sm py-2 w-20 whitespace-nowrap">{formatFileSize(doc.file_size)}</TableCell>
                                  <TableCell className="text-sm py-2 w-32 whitespace-nowrap">{formatDate(doc.credat)}</TableCell>
                                  <TableCell className="text-sm py-2 truncate w-1/4 min-w-0 max-w-0">{doc.source_name || 'N/A'}</TableCell>
                                  <TableCell className="text-right py-2 w-16">
                                    <div className="flex justify-end gap-1">
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        className="h-6 w-6 p-0"
                                        onClick={() => handleDelete(doc.id)}
                                        disabled={deleteMutation.isPending}
                                      >
                                        {deleteMutation.isPending ? (
                                          <div className="animate-spin h-3 w-3 border-2 border-current border-t-transparent rounded-full" />
                                        ) : (
                                          <Trash2 className="h-3 w-3 text-destructive" />
                                        )}
                                      </Button>
                                    </div>
                                  </TableCell>
                                </TableRow>
                              ))
                            )}
                          </TableBody>
                        </Table>
                        </div>
                      </div>
                    </ScrollArea>
                  </div>

                  {/* Pagination fixe en bas */}
                  {filteredAndSortedDocuments.length > 0 && totalPages > 1 && (
                    <div className="flex-shrink-0 border-t bg-background p-3">
                      <div className="flex justify-center">
                        <Pagination>
                          <PaginationContent>
                            <PaginationItem>
                              <PaginationPrevious
                                onClick={() => handlePageChange(Math.max(1, currentPage - 1))}
                                className={`cursor-pointer text-xs ${currentPage === 1 ? 'pointer-events-none opacity-50' : ''}`}
                              />
                            </PaginationItem>

                            {/* Page numbers */}
                            {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                              <PaginationItem key={page}>
                                <PaginationLink
                                  onClick={() => handlePageChange(page)}
                                  isActive={currentPage === page}
                                  className="cursor-pointer text-xs"
                                >
                                  {page}
                                </PaginationLink>
                              </PaginationItem>
                            ))}

                            <PaginationItem>
                              <PaginationNext
                                onClick={() => handlePageChange(Math.min(totalPages, currentPage + 1))}
                                className={`cursor-pointer text-xs ${currentPage === totalPages ? 'pointer-events-none opacity-50' : ''}`}
                              />
                            </PaginationItem>
                          </PaginationContent>
                        </Pagination>
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

export default KnowledgeBase;
