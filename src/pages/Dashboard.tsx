import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Users, FileText, HardDrive, Database } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { statsService } from '@/lib/api';

const formatFileSize = (bytes: number): string => {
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

// Fonction pour formater les nombres avec séparateur de milliers
const formatNumber = (num: number): string => {
  return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
};

const Dashboard = () => {
  // Récupérer les statistiques du tableau de bord
  const { data: statsData, isLoading, error } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: () => statsService.getDashboardStats(),
  });

  // Données par défaut pendant le chargement
  const defaultStats = {
    total_users: 0,
    active_users_this_month: 0,
    total_sources: 0,
    active_sources: 0,
    documents_this_month: 0,
    total_documents: 0,
    storage_used_this_month: 0,
    total_storage_used: 0,
    active_users_count: 0,
    new_users_this_month: 0,
  };

  const stats = [
    {
      title: 'Total Utilisateurs',
      value: formatNumber(statsData?.total_users || 0),
      description: `${formatNumber(statsData?.new_users_this_month || 0)} ce mois-ci`,
      icon: Users,
      color: 'text-blue-600',
    },
    {
      title: 'Stockage total',
      value: formatFileSize(statsData?.total_storage_used || 0),
      description: `${formatFileSize(statsData?.storage_used_this_month || 0)} ce mois-ci`,
      icon: HardDrive,
      color: 'text-green-600',
    },
    {
      title: 'Total Sources',
      value: formatNumber(statsData?.total_sources || 0),
      description: `${formatNumber(statsData?.active_sources || 0)} sources actives`,
      icon: Database,
      color: 'text-purple-600',
    },
    {
      title: 'Total Documents',
      value: formatNumber(statsData?.total_documents || 0),
      description: `${formatNumber(statsData?.documents_this_month || 0)} ajoutés ce mois`,
      icon: FileText,
      color: 'text-orange-600',
    }
  ];

  return (
    <div className="h-full overflow-auto">
      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground">Dashboard Admin</h1>
          <p className="text-muted-foreground mt-2">
            Vue d'ensemble de votre système RAG
          </p>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            {[1, 2, 3, 4].map((i) => (
              <Card key={i} className="animate-pulse">
                <CardHeader className="pb-2">
                  <div className="h-4 bg-muted rounded w-3/4"></div>
                </CardHeader>
                <CardContent>
                  <div className="h-8 bg-muted rounded w-1/2 mb-2"></div>
                  <div className="h-3 bg-muted rounded w-3/4"></div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : error ? (
          <div className="bg-destructive/10 text-destructive p-4 rounded-md mb-8">
            <p>Erreur lors du chargement des statistiques. Veuillez réessayer plus tard.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
            {stats.map((stat, index) => {
              const Icon = stat.icon;
              return (
                <Card key={index} className="hover:shadow-md transition-shadow h-full">
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      {stat.title}
                    </CardTitle>
                    <div className={`p-2 rounded-full ${stat.color.replace('text-', 'bg-')} bg-opacity-10`}>
                      <Icon className={`h-4 w-4 ${stat.color}`} />
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{stat.value}</div>
                    <p className="text-xs text-muted-foreground mt-1">
                      {stat.description}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default Dashboard;
