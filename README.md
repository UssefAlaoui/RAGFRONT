# RAG Frontend

Application frontend pour un système RAG (Retrieval-Augmented Generation) permettant la gestion de documents, de sources de connaissances et d'interactions via un chatbot intelligent.

## 🚀 Fonctionnalités

- **Authentification** : Système de connexion/inscription avec gestion des tokens JWT
- **Dashboard** : Tableau de bord avec statistiques (utilisateurs, sources, documents, stockage)
- **Gestion des utilisateurs** : CRUD complet avec gestion des rôles (admin/user) et permissions
- **Gestion des sources** : Création et gestion des sources de données
- **Base de connaissances** : Upload, visualisation et gestion des documents
- **Chat RAG** : Interface de chat pour poser des questions basées sur la base de connaissances
- **Habilitations** : Gestion des groupes et permissions d'accès aux sources

## 🛠️ Technologies

- **React 18** avec **TypeScript**
- **Vite** - Build tool et dev server
- **React Router** - Navigation et routing
- **TanStack Query** - Gestion des données et cache
- **Tailwind CSS** - Styling
- **shadcn/ui** - Composants UI (basés sur Radix UI)
- **React Hook Form** + **Zod** - Validation des formulaires

## 📋 Prérequis

- Node.js (version 18 ou supérieure)
- npm ou yarn ou bun

## 🔧 Installation

1. Cloner le repository :
```bash
git clone <repository-url>
cd RAGFRONT
```

2. Installer les dépendances :
```bash
npm install
# ou
yarn install
# ou
bun install
```

3. Configurer les variables d'environnement :
Créer un fichier `.env` à la racine du projet :
```env
VITE_API_BASE_URL=http://192.168.18.226:8182/api/v1
```

## 🚀 Démarrage

### Mode développement
```bash
npm run dev
# ou
yarn dev
# ou
bun dev
```

L'application sera accessible sur `http://localhost:8180`

### Build de production
```bash
npm run build
# ou
yarn build
# ou
bun build
```

### Build de développement
```bash
npm run build:dev
# ou
yarn build:dev
# ou
bun build:dev
```

### Prévisualisation du build
```bash
npm run preview
# ou
yarn preview
# ou
bun preview
```

## 📁 Structure du projet

```
RAGFRONT/
├── src/
│   ├── components/        # Composants réutilisables
│   │   ├── ui/           # Composants shadcn/ui
│   │   ├── Navbar.tsx    # Barre de navigation
│   │   └── ProtectedRoute.tsx  # Route protégée
│   ├── contexts/         # Contextes React
│   │   └── AuthContext.tsx
│   ├── hooks/           # Hooks personnalisés
│   ├── lib/             # Utilitaires et services
│   │   ├── api.ts       # Services API
│   │   └── utils.ts     # Fonctions utilitaires
│   ├── pages/           # Pages de l'application
│   │   ├── Auth.tsx
│   │   ├── Chat.tsx
│   │   ├── Dashboard.tsx
│   │   ├── Habilitations.tsx
│   │   ├── KnowledgeBase.tsx
│   │   ├── Sources.tsx
│   │   └── Users.tsx
│   ├── App.tsx          # Composant principal
│   └── main.tsx         # Point d'entrée
├── public/              # Fichiers statiques
├── dist/                # Build de production
└── package.json
```

## 🔐 Authentification

L'application utilise un système d'authentification basé sur JWT avec :
- **Access Token** : Token d'accès de courte durée
- **Refresh Token** : Token de rafraîchissement de longue durée
- Gestion automatique du rafraîchissement des tokens
- Stockage sécurisé dans le localStorage

## 🛡️ Permissions

Le système de permissions permet de contrôler l'accès aux différentes sections :
- `dashboard` : Accès au tableau de bord
- `users` : Gestion des utilisateurs
- `sources` : Gestion des sources
- `knowledge-base` : Gestion de la base de connaissances
- `habilitations` : Gestion des habilitations
- `chat` : Accès au chat RAG

## 📡 API Backend

L'application communique avec une API backend. L'URL de base est configurable via la variable d'environnement `VITE_API_BASE_URL`.

Endpoints principaux :
- `/auth/login` - Connexion
- `/auth/register` - Inscription
- `/auth/refresh` - Rafraîchissement du token
- `/users` - Gestion des utilisateurs
- `/sources` - Gestion des sources
- `/documents` - Gestion des documents
- `/rag/upload-files/` - Upload de fichiers
- `/rag/ask/` - Questions RAG
- `/chats/` - Gestion des conversations
- `/habilitations` - Gestion des habilitations
- `/stats/dashboard` - Statistiques du dashboard

## 🎨 UI/UX

L'interface utilise :
- **shadcn/ui** pour les composants de base
- **Tailwind CSS** pour le styling
- **Lucide React** pour les icônes
- Design responsive et moderne

## 📝 Scripts disponibles

- `npm run dev` - Démarre le serveur de développement
- `npm run build` - Build de production
- `npm run build:dev` - Build de développement
- `npm run preview` - Prévisualise le build de production
- `npm run lint` - Vérifie le code avec ESLint

## 🔍 Linting

Le projet utilise ESLint pour la vérification du code :
```bash
npm run lint
```

## 📄 Licence

Ce projet est privé.

## 👥 Contribution

Pour contribuer au projet, veuillez suivre les conventions de code existantes et créer une branche pour chaque fonctionnalité.

## 📞 Support

Pour toute question ou problème, veuillez contacter l'équipe de développement.
