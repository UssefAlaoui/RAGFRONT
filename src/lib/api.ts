/**
 * Service API pour la gestion des requêtes vers le backend
 */

// Types pour la gestion des utilisateurs
export interface UserCreate {
  email: string;
  password: string;
  role?: 'admin' | 'user';
}

export interface UserUpdate {
  email?: string;
  is_active?: boolean;
  password?: string;
  role?: 'admin' | 'user';
}

export interface UserRead {
  id: number;
  email: string;
  is_active: boolean;
  role: 'admin' | 'user';
  credat: string;
  creusr?: number;
  upddat?: string;
  updusr?: number;
  creator_email?: string;
  updater_email?: string;
  permissions?: UserPermission[];
}

export interface UserPermission {
  id: number;
  user_id: number;
  menu_item: string;
  can_access: boolean;
  credat: string;
  creusr?: number;
}

export interface PermissionCreate {
  user_id: number;
  menu_item: string;
  can_access: boolean;
}

export interface PermissionUpdate {
  can_access: boolean;
}

export interface MenuItem {
  key: string;
  label: string;
  path: string;
  icon?: string;
}

export interface DocumentRead {
  id: number;
  title: string;
  credat: string;
  creusr?: number;
  upddat?: string;
  updusr?: number;
  uploaded_by?: number;
  source_id: number;
  filename?: string;
  mime_type?: string;
  file_size?: number;
  creator_email?: string;
  updater_email?: string;
}

export interface SourceRead {
  id: number;
  name: string;
  is_active: boolean;
  credat: string;
  creusr?: number;
  upddat?: string;
  updusr?: number;
  creator_email?: string;
  updater_email?: string;
  documents?: DocumentRead[];
}

export interface KnowledgeBaseDocument {
  id: number;
  title: string;
  filename?: string;
  file_size?: number;
  credat: string;
  creusr?: number;
  upddat?: string;
  updusr?: number;
  creator_email?: string;
  updater_email?: string;
  status: 'processed' | 'processing' | 'error';
  source_name?: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface TokenPair {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  refresh_expires_in: number;
}

export interface AuthResponse {
  user: UserRead;
  tokens: TokenPair;
}

// Configuration
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://192.168.18.226:8182/api/v1';

// Gestion du stockage local
const STORAGE_KEYS = {
  ACCESS_TOKEN: 'access_token',
  REFRESH_TOKEN: 'refresh_token',
  USER: 'user'
} as const;

// Classe pour gérer les tokens
class TokenManager {
  private static instance: TokenManager;

  private constructor() { }

  static getInstance(): TokenManager {
    if (!TokenManager.instance) {
      TokenManager.instance = new TokenManager();
    }
    return TokenManager.instance;
  }

  setTokens(tokens: TokenPair): void {
    localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, tokens.access_token);
    localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, tokens.refresh_token);
  }

  getAccessToken(): string | null {
    return localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
  }

  getRefreshToken(): string | null {
    return localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
  }

  clearTokens(): void {
    localStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
    localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
  }

  setUser(user: UserRead): void {
    localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
  }

  getUser(): UserRead | null {
    const userStr = localStorage.getItem(STORAGE_KEYS.USER);
    return userStr ? JSON.parse(userStr) : null;
  }

  clearUser(): void {
    localStorage.removeItem(STORAGE_KEYS.USER);
  }

  clearAll(): void {
    this.clearTokens();
    this.clearUser();
  }
}

// Instance singleton
export const tokenManager = TokenManager.getInstance();

// Fonction utilitaire pour les requêtes HTTP
async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;
  const token = tokenManager.getAccessToken();

  const config: RequestInit = {
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
      ...options.headers,
    },
    ...options,
  };

  const response = await fetch(url, config);

  if (!response.ok) {
    if (response.status === 401) {
      // Token expiré, essayer de le rafraîchir
      const refreshed = await refreshAccessToken();
      if (refreshed) {
        // Réessayer la requête originale
        const newToken = tokenManager.getAccessToken();
        config.headers = {
          ...config.headers,
          Authorization: `Bearer ${newToken}`,
        };
        const retryResponse = await fetch(url, config);
        if (!retryResponse.ok) {
          // Récupérer le message d'erreur du backend pour la requête retry
          const errorData = await retryResponse.json().catch(() => ({ detail: `Request failed after token refresh: ${retryResponse.status}` }));
          throw new Error(errorData.detail || `Request failed after token refresh: ${retryResponse.status}`);
        }
        // Réponse retry OK
        if (retryResponse.status === 204) {
          // @ts-expect-error allow undefined for void endpoints
          return undefined as T;
        }
        return retryResponse.json();
      } else {
        // Refresh failed, redirect to login
        tokenManager.clearAll();
        window.location.href = '/';
        throw new Error('Authentication failed');
      }
    }
    // Récupérer le message d'erreur du backend
    const errorData = await response.json().catch(() => ({ detail: `HTTP error! status: ${response.status}` }));
    throw new Error(errorData.detail || `HTTP error! status: ${response.status}`);
  }

  // Réponse initiale OK
  if (response.status === 204) {
    // @ts-expect-error allow undefined for void endpoints
    return undefined as T;
  }
  return response.json();
}

// Service utilitaire pour les requêtes HTTP génériques
export const apiService = {
  get: <T>(endpoint: string) => apiRequest<T>(endpoint),
  post: <T>(endpoint: string, data: any) => apiRequest<T>(endpoint, { method: 'POST', body: JSON.stringify(data) }),
  put: <T>(endpoint: string, data: any) => apiRequest<T>(endpoint, { method: 'PUT', body: JSON.stringify(data) }),
  patch: <T>(endpoint: string, data: any) => apiRequest<T>(endpoint, { method: 'PATCH', body: JSON.stringify(data) }),
  delete: <T>(endpoint: string) => apiRequest<T>(endpoint, { method: 'DELETE' }),
};

// Fonction pour rafraîchir le token d'accès
async function refreshAccessToken(): Promise<boolean> {
  const refreshToken = tokenManager.getRefreshToken();
  if (!refreshToken) return false;

  try {
    const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });

    if (response.ok) {
      const tokens: TokenPair = await response.json();
      tokenManager.setTokens(tokens);
      return true;
    } else {
      // Pour les erreurs de refresh, on ne propage pas l'erreur mais on retourne false
      // car c'est géré dans la logique de retry
      return false;
    }
  } catch (error) {
    console.error('Token refresh failed:', error);
    return false;
  }
}

// Services d'authentification
export const authService = {
  async login(credentials: LoginCredentials): Promise<AuthResponse> {
    const response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(credentials),
    });

    if (!response.ok) {
      // Récupérer le message d'erreur du backend
      const errorData = await response.json().catch(() => ({ detail: 'Login failed' }));
      throw new Error(errorData.detail || 'Login failed');
    }

    const tokens: TokenPair = await response.json();

    // Récupérer les informations utilisateur
    const userResponse = await fetch(`${API_BASE_URL}/users/me`, {
      headers: {
        Authorization: `Bearer ${tokens.access_token}`,
      },
    });

    if (!userResponse.ok) {
      throw new Error('Failed to get user info');
    }

    const user: UserRead = await userResponse.json();

    // Stocker les tokens et l'utilisateur
    tokenManager.setTokens(tokens);
    tokenManager.setUser(user);

    return { user, tokens };
  },

  async register(credentials: LoginCredentials & { role?: 'admin' | 'user' }): Promise<AuthResponse> {
    const response = await fetch(`${API_BASE_URL}/auth/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(credentials),
    });

    if (!response.ok) {
      // Récupérer le message d'erreur du backend
      const errorData = await response.json().catch(() => ({ detail: 'Registration failed' }));
      throw new Error(errorData.detail || 'Registration failed');
    }

    const tokens: TokenPair = await response.json();

    // Récupérer les informations utilisateur
    const userResponse = await fetch(`${API_BASE_URL}/users/me`, {
      headers: {
        Authorization: `Bearer ${tokens.access_token}`,
      },
    });

    if (!userResponse.ok) {
      throw new Error('Failed to get user info');
    }

    const user: UserRead = await userResponse.json();

    // Stocker les tokens et l'utilisateur
    tokenManager.setTokens(tokens);
    tokenManager.setUser(user);

    return { user, tokens };
  },

  async logout(): Promise<void> {
    tokenManager.clearAll();
  },

  async getCurrentUser(): Promise<UserRead | null> {
    const user = tokenManager.getUser();
    const token = tokenManager.getAccessToken();

    if (!user || !token) return null;

    try {
      const response = await fetch(`${API_BASE_URL}/users/me`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const currentUser = await response.json();
        tokenManager.setUser(currentUser);
        return currentUser;
      } else {
        // Récupérer le message d'erreur du backend
        const errorData = await response.json().catch(() => ({ detail: 'Failed to get current user' }));
        throw new Error(errorData.detail || 'Failed to get current user');
      }
    } catch (error) {
      console.error('Failed to get current user:', error);
      return null;
    }
  },

  async refreshToken(): Promise<TokenPair | null> {
    const refreshToken = tokenManager.getRefreshToken();
    if (!refreshToken) return null;

    try {
      const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });

      if (response.ok) {
        const tokens: TokenPair = await response.json();
        tokenManager.setTokens(tokens);
        return tokens;
      } else {
        // Récupérer le message d'erreur du backend
        const errorData = await response.json().catch(() => ({ detail: 'Token refresh failed' }));
        throw new Error(errorData.detail || 'Token refresh failed');
      }
    } catch (error) {
      console.error('Token refresh failed:', error);
      // Si c'est une erreur de réseau ou de parsing, throw l'erreur originale
      if (error instanceof Error) {
        throw error;
      }
      return null;
    }
  },
};

// Types pour la gestion des sources
export interface SourceCreate {
  name: string;
}

export interface SourceUpdate {
  name?: string;
  is_active?: boolean;
}

// Services de gestion des sources
export const sourceService = {
  async getSources(): Promise<SourceRead[]> {
    return apiService.get<SourceRead[]>('/sources');
  },

  async getSource(sourceId: number): Promise<SourceRead> {
    return apiService.get<SourceRead>(`/sources/${sourceId}`);
  },

  async createSource(sourceData: SourceCreate): Promise<SourceRead> {
    return apiService.post<SourceRead>('/sources', sourceData);
  },

  async updateSource(sourceId: number, sourceData: SourceUpdate): Promise<SourceRead> {
    return apiService.patch<SourceRead>(`/sources/${sourceId}`, sourceData);
  },

  async deleteSource(sourceId: number): Promise<void> {
    return apiService.delete(`/sources/${sourceId}`);
  },
};

// Services de gestion des documents pour la base de connaissance
export const knowledgeBaseService = {
  async getDocuments(): Promise<DocumentRead[]> {
    return apiService.get<DocumentRead[]>('/documents');
  },

  async deleteDocument(documentId: number): Promise<void> {
    const url = `${API_BASE_URL}/documents/${documentId}`;
    const token = tokenManager.getAccessToken();

    const config: RequestInit = {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
      },
    };

    const response = await fetch(url, config);

    // For DELETE operations, we consider 404 as success (already deleted)
    // and 204/200 as success, but we don't throw errors for 5xx if the operation might succeed
    if (response.status === 404) {
      // Document already deleted or doesn't exist - this is fine
      return;
    }

    if (response.status === 204 || response.status === 200) {
      return;
    }

    if (response.status >= 500) {
      // Server error - don't throw immediately, let the UI handle it gracefully
      console.warn(`Server error during document deletion (ID: ${documentId}): ${response.status}`);
      // Still consider this as potentially successful since the document might be deleted
      return;
    }

    // For other errors (400, 401, 403), we should throw
    const errorData = await response.json().catch(() => ({ detail: `HTTP error! status: ${response.status}` }));
    throw new Error(errorData.detail || `HTTP error! status: ${response.status}`);
  },

  async getSources(): Promise<SourceRead[]> {
    return apiService.get<SourceRead[]>('/sources');
  },

  async uploadFiles(files: File[], sourceId: number): Promise<any> {
    const formData = new FormData();
    files.forEach(file => {
      formData.append('files', file);
    });
    formData.append('source_id', sourceId.toString());

    const response = await fetch(`${API_BASE_URL}/rag/upload-files/`, {
      method: 'POST',
      headers: {
        ...(tokenManager.getAccessToken() && {
          Authorization: `Bearer ${tokenManager.getAccessToken()}`
        }),
      },
      body: formData,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ detail: 'Upload failed' }));
      throw new Error(errorData.detail || 'Upload failed');
    }

    return response.json();
  },
};

// Services de gestion des utilisateurs
// Types et services pour les habilitations
export interface HabilitationRead {
  id: number;
  name: string;
  description?: string | null;
  user_ids?: number[];
  source_ids?: number[];
}
export interface HabilitationCreate { name: string; description?: string }
export interface HabilitationUpdate { name?: string; description?: string }
export interface HabilitationAttachSources { source_ids: number[] }
export interface HabilitationAssignToUser { habilitation_ids: number[] }

export const habilitationService = {
  list: (): Promise<HabilitationRead[]> => apiService.get('/habilitations'),
  create: (data: HabilitationCreate): Promise<HabilitationRead> => apiService.post('/habilitations', data),
  update: (id: number, data: HabilitationUpdate): Promise<HabilitationRead> => apiService.patch(`/habilitations/${id}`, data),
  remove: (id: number): Promise<void> => apiService.delete(`/habilitations/${id}`),
  attachSources: (id: number, data: HabilitationAttachSources): Promise<void> => apiService.post(`/habilitations/${id}/sources`, data),
  detachSource: (id: number, sourceId: number): Promise<void> => apiService.delete(`/habilitations/${id}/sources/${sourceId}`),
  assignToUser: (userId: number, data: HabilitationAssignToUser): Promise<void> => apiService.post(`/habilitations/users/${userId}`, data),
  removeFromUser: (userId: number, habId: number): Promise<void> => apiService.delete(`/habilitations/users/${userId}/${habId}`),
};

export const userService = {
  async getUsers(): Promise<UserRead[]> {
    return apiService.get<UserRead[]>('/users');
  },

  async getUser(userId: number): Promise<UserRead> {
    return apiService.get<UserRead>(`/users/${userId}`);
  },

  async createUser(userData: UserCreate): Promise<UserRead> {
    return apiService.post<UserRead>('/users', userData);
  },

  async updateUser(userId: number, userData: UserUpdate): Promise<UserRead> {
    return apiService.patch<UserRead>(`/users/${userId}`, userData);
  },

  async deleteUser(userId: number): Promise<void> {
    return apiService.delete(`/users/${userId}`);
  },

  getUserHabilitations(userId: number): Promise<HabilitationRead[]> {
    return apiService.get<HabilitationRead[]>(`/habilitations/users/${userId}`);
  },

  async getUserPermissions(userId: number): Promise<UserPermission[]> {
    return apiService.get<UserPermission[]>(`/users/${userId}/permissions`);
  },

  async updateUserPermission(userId: number, menuItem: string, data: PermissionUpdate): Promise<UserPermission> {
    return apiService.patch<UserPermission>(`/users/${userId}/permissions/${menuItem}`, data);
  },

  async createUserPermission(userId: number, data: PermissionCreate): Promise<UserPermission> {
    return apiService.post<UserPermission>(`/users/${userId}/permissions`, data);
  },

  async deleteUserPermission(userId: number, menuItem: string): Promise<void> {
    return apiService.delete(`/users/${userId}/permissions/${menuItem}`);
  },
};

export const permissionService = {
  async getAvailableMenuItems(): Promise<MenuItem[]> {
    return [
      { key: 'dashboard', label: 'Dashboard', path: '/dashboard', icon: 'LayoutDashboard' },
      { key: 'users', label: 'Utilisateurs', path: '/users', icon: 'Users' },
      { key: 'sources', label: 'Sources', path: '/sources', icon: 'Database' },
      { key: 'knowledge-base', label: 'Base de connaissance', path: '/knowledge-base', icon: 'BookOpen' },
      { key: 'habilitations', label: 'Groupes', path: '/habilitations', icon: 'Shield' },
      { key: 'chat', label: 'Chat', path: '/chat', icon: 'MessageSquare' },
    ];
  }
};

// Interface pour les statistiques du tableau de bord
export interface DashboardStats {
  total_users: number;
  active_users_this_month: number;
  total_sources: number;
  active_sources: number;
  documents_this_month: number;
  total_documents: number;
  storage_used_this_month: number;
  total_storage_used: number;
  active_users_count: number;
  new_users_this_month: number;
}

// Service pour les statistiques
export const statsService = {
  getDashboardStats: (): Promise<DashboardStats> => {
    return apiRequest<DashboardStats>('/stats/dashboard');
  },
};

// Services de gestion des chats
export const chatService = {
  async getChats(): Promise<ChatListResponse> {
    return apiRequest<ChatListResponse>('/chats/');
  },

  async getChat(chatId: number): Promise<Chat> {
    return apiRequest<Chat>(`/chats/${chatId}`);
  },

  async createChat(chatData: ChatCreate): Promise<Chat> {
    return apiRequest<Chat>('/chats/', {
      method: 'POST',
      body: JSON.stringify(chatData)
    });
  },

  async deleteChat(chatId: number): Promise<void> {
    return apiRequest<void>(`/chats/${chatId}`, { method: 'DELETE' });
  },

  async askQuestion(request: AskRequest): Promise<AskResponse> {
    const formData = new FormData();
    formData.append('question', request.question);
    formData.append('source_id', request.source_id.toString());
    if (request.chat_id) {
      formData.append('chat_id', request.chat_id.toString());
    }
    if (request.top_k) {
      formData.append('top_k', request.top_k.toString());
    }

    const token = tokenManager.getAccessToken();
    const response = await fetch(`${API_BASE_URL}/rag/ask/`, {
      method: 'POST',
      headers: {
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: formData,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ detail: 'Ask failed' }));
      throw new Error(errorData.detail || 'Ask failed');
    }

    return response.json();
  },
};
export interface ChatMessage {
  id: number;
  content: string;
  message_type: 'question' | 'answer';
  created_at: string;
  chat_id: number;
  user_id: number;
  message_metadata?: string;
}

export interface Chat {
  id: number;
  title: string;
  created_at: string;
  updated_at: string;
  user_id: number;
  source_id: number;
  source_name?: string;
  user_email?: string;
  messages?: ChatMessage[];
}

export interface ChatCreate {
  title?: string;
  source_id: number;
}

export interface ChatListResponse {
  chats: Chat[];
  total: number;
}

export interface AskRequest {
  question: string;
  source_id: number;
  chat_id?: number;
  top_k?: number;
}

export interface AskResponse {
  answer: string;
  contexts: Array<{
    content: string;
    document_id: number;
    filename?: string;
    uploaded_by?: string;
  }>;
  num_chunks_found: number;
  filtered_by_source_id: number;
  source_name: string;
  chat_id?: number;
  message_id?: number;
}
