import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card } from '@/components/ui/card';
import { Send, Bot, User, Trash2, Plus, MessageSquare, Menu, X } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { chatService, sourceService, type Chat, type ChatMessage, AskRequest, AskResponse } from '@/lib/api';
import { userService } from '@/lib/api';

interface Message {
  id: string;
  content: string;
  role: 'user' | 'assistant';
  timestamp: Date;
  chatId?: number;
  messageId?: number;
}
const Chat = () => {
  const { user } = useAuth();
  const [selectedSource, setSelectedSource] = useState<string>('');
  const [selectedChat, setSelectedChat] = useState<string>('');
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      content: 'Bonjour ! Je suis votre assistant GLMASK. Sélectionnez une source ci-dessus et créez un nouveau chat pour commencer.',
      role: 'assistant',
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [sources, setSources] = useState<any[]>([]);
  const [allSources, setAllSources] = useState<any[]>([]); // Toutes les sources pour l'affichage des chats
  const [chats, setChats] = useState<Chat[]>([]);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Charger les sources et les chats au montage du composant
  useEffect(() => {
    let isMounted = true;
    
    const initChat = async () => {
      try {
        // Charger d'abord les sources
        await loadSources();
        
        // Ensuite charger les chats
        const loadedChats = await loadChats();
        
        if (!isMounted) return;
        
        // Restaurer le chat précédent s'il existe
        const savedChatId = localStorage.getItem('selectedChatId');
        if (savedChatId) {
          const chat = loadedChats.find((chat: any) => chat.id.toString() === savedChatId);
          if (chat) {
            setSelectedSource(chat.source_id.toString());
            setSelectedChat(savedChatId);
            await loadChatMessages(parseInt(savedChatId));
          }
        }
      } catch (error) {
        console.error('Erreur lors de l\'initialisation du chat:', error);
      }
    };
    
    initChat();
    
    // Nettoyage
    return () => {
      isMounted = false;
    };
  }, []); // Pas de dépendance pour éviter les boucles infinies

  const loadSources = async () => {
    try {
      // Récupérer toutes les sources
      const sourcesData = await sourceService.getSources();
      setAllSources(sourcesData);
      // Récupérer les habilitations de l'utilisateur
      let allowedSourceIds: number[] = [];
      if (user && user.id) {
        const userHabs = await userService.getUserHabilitations(user.id);
        // Extraire tous les source_ids des habilitations
        allowedSourceIds = userHabs.flatMap(h => h.source_ids || []);
      }
      // Filtrer pour n'afficher que les sources actives ET associées à l'utilisateur
      const activeSources = sourcesData.filter(source => source.is_active && allowedSourceIds.includes(source.id));
      setSources(activeSources);
    } catch (error) {
      console.error('Erreur lors du chargement des sources:', error);
    }
  };

  const loadChats = async (): Promise<any[]> => {
    try {
      const chatsData = await chatService.getChats();
      const chatsList = chatsData.chats || [];
      setChats(chatsList);
      return chatsList;
    } catch (error) {
      console.error('Erreur lors du chargement des chats:', error);
      return [];
    }
  };

  const cleanChatTitle = (title: string): string => {
    // Patterns plus flexibles pour nettoyer les titres
    const patterns = [
      // Format: "Chat avec [source] - [question]"
      /^Chat avec [^-]+ - (.+)$/i,
      // Format: "[source] - [question]"
      /^[^-]+ - (.+)$/i,
      // Format: "Chat: [question]"
      /^Chat[:\s]+(.+)$/i,
      // Format: "Discussion: [question]"
      /^Discussion[:\s]+(.+)$/i,
      // Format: "Nouveau chat: [question]"
      /^Nouveau chat[:\s]+(.+)$/i,
      // Format: "[timestamp] - [question]" (format timestamp)
      /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} - (.+)$/,
      // Format: "Question: [question]"
      /^Question[:\s]+(.+)$/i,
      // Format générique avec deux points
      /^[^:]+:\s*(.+)$/,
      // Format avec tiret simple
      /^[^-]+-\s*(.+)$/
    ];

    for (const pattern of patterns) {
      const match = title.match(pattern);
      if (match && match[1]) {
        return match[1].trim();
      }
    }

    // Si aucun pattern ne correspond, nettoyer les préfixes génériques
    const genericPatterns = [
      /^Chat\s+/i,
      /^Discussion\s+/i,
      /^Question\s+/i,
      /^Message\s+/i,
      /^Conversation\s+/i
    ];

    let cleanedTitle = title;
    for (const pattern of genericPatterns) {
      cleanedTitle = cleanedTitle.replace(pattern, '');
    }

    return cleanedTitle.trim();
  };

  const handleChatChange = async (chatId: string) => {
    setSelectedChat(chatId);
    setIsSidebarOpen(false); // Close sidebar on mobile
    localStorage.setItem('selectedChatId', chatId); // Sauvegarder l'ID du chat
    await loadChatMessages(parseInt(chatId));
  };

  const handleSourceChange = (sourceId: string) => {
    setSelectedSource(sourceId);
    setSelectedChat(''); // Reset chat selection when source changes
    localStorage.removeItem('selectedChatId'); // Effacer le chat précédent du stockage
    setMessages([
      {
        id: '1',
        content: `Source "${allSources.find(s => s.id === parseInt(sourceId))?.name}" sélectionnée. Créez un nouveau chat pour commencer.`,
        role: 'assistant',
        timestamp: new Date(),
      },
    ]);
  };

  const loadChatMessages = async (chatId: number) => {
    try {
      const chatData = await chatService.getChat(chatId);
      
      // Mettre à jour la source sélectionnée si nécessaire
      if (chatData.source_id) {
        setSelectedSource(chatData.source_id.toString());
      }
      
      const messageList: Message[] = [];

      if (chatData.messages) {
        chatData.messages.forEach(msg => {
          messageList.push({
            id: msg.id.toString(),
            content: msg.content,
            role: msg.message_type === 'question' ? 'user' : 'assistant',
            timestamp: new Date(msg.created_at),
            chatId: msg.chat_id,
            messageId: msg.id,
          });
        });
      }

      setMessages(messageList.length > 0 ? messageList : [
        {
          id: '1',
          content: 'Ce chat est vide. Posez votre première question.',
          role: 'assistant',
          timestamp: new Date(),
        },
      ]);
    } catch (error) {
      console.error('Erreur lors du chargement des messages:', error);
    }
  };

  const handleNewChat = async () => {
    // Si aucune source n'est sélectionnée, on ne peut pas créer de chat
    if (!selectedSource) {
      setMessages([
        {
          id: '1',
          content: 'Veuillez d\'abord sélectionner une source dans la liste ci-dessus avant de créer un nouveau chat.',
          role: 'assistant',
          timestamp: new Date(),
        },
      ]);
      return;
    }
    
    // Effacer le chat précédent du stockage
    localStorage.removeItem('selectedChatId');

    try {
      const sourceId = parseInt(selectedSource);
      const newChat = await chatService.createChat({
        source_id: sourceId,
      });

      await loadChats(); // Recharger la liste des chats
      setSelectedChat(newChat.id.toString());
      setIsSidebarOpen(false);

      setMessages([
        {
          id: '1',
          content: `Nouveau chat créé avec ${allSources.find(s => s.id === sourceId)?.name}. Posez votre première question.`,
          role: 'assistant',
          timestamp: new Date(),
        },
      ]);
    } catch (error) {
      console.error('Erreur lors de la création du chat:', error);
    }
  };

  const handleDeleteChat = async (chatId: number, e: React.MouseEvent) => {
    e.stopPropagation();

    // Confirmation avant suppression
    const confirmed = window.confirm('Êtes-vous sûr de vouloir supprimer cette conversation ?');
    if (!confirmed) return;

    try {
      await chatService.deleteChat(chatId);

      // Mise à jour optimiste de la liste des chats
      setChats(prevChats => prevChats.filter(chat => chat.id !== chatId));

      if (selectedChat === chatId.toString()) {
        setSelectedChat('');
        setMessages([
          {
            id: '1',
            content: 'Chat supprimé. Créez un nouveau chat ou sélectionnez-en un autre.',
            role: 'assistant',
            timestamp: new Date(),
          },
        ]);
      }
    } catch (error) {
      console.error('Erreur lors de la suppression du chat:', error);
      // Recharger la liste en cas d'erreur pour rester synchronisé
      await loadChats();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading || !selectedSource) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      content: input,
      role: 'user',
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const sourceId = parseInt(selectedSource);
      let chatId: number | undefined;

      // Créer un nouveau chat si nécessaire
      if (!selectedChat) {
        const newChat = await chatService.createChat({
          source_id: sourceId,
        });
        chatId = newChat.id;
        setSelectedChat(chatId.toString());
        await loadChats(); // Recharger la liste des chats
      } else {
        chatId = parseInt(selectedChat);
      }

      // Poser la question
      const request: AskRequest = {
        question: userMessage.content,
        source_id: sourceId,
        chat_id: chatId,
        top_k: 3,
      };

      const response = await chatService.askQuestion(request);

      // Debug: Afficher la réponse complète dans la console
      console.log('Réponse du backend:', response);

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        content: response.answer || 'Aucune réponse reçue',
        role: 'assistant',
        timestamp: new Date(),
        chatId: response.chat_id,
        messageId: response.message_id,
      };

      setMessages(prev => [...prev, assistantMessage]);

      // Note: Nous ne rechargeons plus les messages du chat ici car cela écraserait
      // les messages locaux. La synchronisation se fait automatiquement lors du rechargement de la page.

      // Recharger les chats pour mettre à jour les titres si c'est le premier message
      if (messages.length === 1) { // Premier message = titre par défaut
        await loadChats();
      }

    } catch (error) {
      console.error('Erreur lors de l\'envoi de la question:', error);
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        content: 'Désolé, une erreur s\'est produite. Veuillez réessayer.',
        role: 'assistant',
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="h-full flex flex-col bg-background">
      {/* Main content - scroll indépendant */}
      <div className="flex-1 flex overflow-hidden h-full">
        {/* Sidebar - Desktop */}
        <div className="hidden md:flex md:w-56 md:flex-col md:border-r bg-muted/30 md:h-full">
          <SidebarContent onNewChat={handleNewChat} />
        </div>

        {/* Chat area */}
        <div className="flex-1 flex flex-col">
          {/* Header with new chat button */}
          <div className="flex-shrink-0 p-4 border-b bg-background/50 backdrop-blur-sm">
            <div className="max-w-4xl mx-auto flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-foreground">Assistant RAG</h2>
                <div className="flex items-center gap-2 mt-1">
                  <Label htmlFor="source-select" className="text-xs font-medium text-muted-foreground">
                    Source:
                  </Label>
                  <Select value={selectedSource} onValueChange={handleSourceChange}>
                    <SelectTrigger id="source-select" className="w-[180px] h-8 text-xs">
                      <SelectValue placeholder="Choisir une source..." />
                    </SelectTrigger>
                    <SelectContent>
                      {sources.map((source) => (
                        <SelectItem key={source.id} value={source.id.toString()}>
                          {source.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <Button
                onClick={handleNewChat}
                className="gap-2 rounded-xl"
                disabled={!selectedSource}
              >
                <Plus className="h-4 w-4" />
                Nouveau chat
              </Button>
            </div>
          </div>

          {/* Messages - zone scrollable */}
          <div className="flex-1 overflow-hidden">
            <ScrollArea className="h-full p-4">
              <div className="max-w-4xl mx-auto space-y-6">
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={`flex gap-4 ${
                      message.role === 'user' ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    {message.role === 'assistant' && (
                      <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center mt-1">
                        <Bot className="h-5 w-5 text-green-500" />
                      </div>
                    )}
                    <div
                      className={`max-w-[80%] rounded-2xl px-4 py-3 ${
                        message.role === 'user'
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-muted'
                      }`}
                    >
                      <p className="text-sm whitespace-pre-wrap leading-relaxed">
                        {message.content}
                      </p>
                      <p className="text-xs opacity-70 mt-2">
                        {message.timestamp.toLocaleTimeString()}
                      </p>
                    </div>
                    {message.role === 'user' && (
                      <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary flex items-center justify-center mt-1">
                        <User className="h-5 w-5 text-primary-foreground" />
                      </div>
                    )}
                  </div>
                ))}

                {isLoading && (
                  <div className="flex gap-4 justify-start">
                    <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center mt-1">
                      <Bot className="h-5 w-5 text-green-500" />
                    </div>
                    <div className="bg-muted rounded-2xl px-4 py-3">
                      <div className="flex gap-1">
                        <div className="w-2 h-2 rounded-full bg-green-500 animate-bounce"></div>
                        <div className="w-2 h-2 rounded-full bg-green-500 animate-bounce delay-100"></div>
                        <div className="w-2 h-2 rounded-full bg-green-500 animate-bounce delay-200"></div>
                      </div>
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>
            </ScrollArea>
          </div>

          {/* Input area fixe en bas */}
          <div className="flex-shrink-0 border-t p-4 bg-background">
            <div className="max-w-4xl mx-auto">
              <form onSubmit={handleSubmit} className="flex gap-3 items-end">
                <div className="flex-1">
                  <Textarea
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={selectedSource ? "Posez votre question..." : "Sélectionnez d'abord une source..."}
                    className="min-h-[60px] max-h-[200px] resize-none rounded-2xl border-muted-foreground/20 focus:border-primary"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSubmit(e);
                      }
                    }}
                  />
                </div>
                <Button
                  type="submit"
                  size="icon"
                  className="h-[60px] w-[60px] rounded-2xl"
                  disabled={isLoading || !selectedSource || !input.trim()}
                >
                  <Send className="h-5 w-5" />
                </Button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  function SidebarContent({ onNewChat }: { onNewChat: () => Promise<void> }) {
    const getDisplayTitle = (chat: Chat): string => {
      // Trouver le nom de la source associé au chat (peut être inactive)
      const source = allSources.find(s => s.id === chat.source_id);
      return source ? source.name : 'Source inconnue';
    };

    // Filtrer les chats pour n'afficher que ceux dont la source est active
    const activeChats = chats.filter(chat => {
      const source = allSources.find(s => s.id === chat.source_id);
      return source?.is_active === true;
    });

    return (
      <div className="flex flex-col h-full">
        {/* Chat list */}
        <div className="flex-1 min-h-0 overflow-hidden">
          <ScrollArea className="h-full w-full">
            <div className="space-y-1">
            {activeChats.length === 0 ? (
              <div className="text-center text-muted-foreground py-8 px-4">
                <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">Aucune conversation</p>
                <p className="text-xs">Les nouveaux chats apparaîtront ici</p>
              </div>
            ) : (
              activeChats.map((chat) => (
                <div
                  key={chat.id}
                  className={`flex items-center gap-2 p-2 rounded-xl cursor-pointer transition-colors h-12 ${
                    selectedChat === chat.id.toString()
                      ? 'bg-primary/10 border border-primary/20'
                      : 'hover:bg-muted/50'
                  }`}
                  onClick={() => handleChatChange(chat.id.toString())}
                >
                  <MessageSquare className="h-4 w-4 flex-shrink-0 text-muted-foreground" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{getDisplayTitle(chat)}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(chat.updated_at).toLocaleDateString()}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 flex-shrink-0 hover:bg-destructive/10 hover:text-destructive transition-colors opacity-60 hover:opacity-100"
                    onClick={(e) => handleDeleteChat(chat.id, e)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))
            )}
          </div>
        </ScrollArea>
        </div>
      </div>
    );
  }
};

export default Chat;
