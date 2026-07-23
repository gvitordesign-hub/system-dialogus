'use client';

import { useState, useEffect, useCallback } from 'react';
import { toast } from 'sonner';
import {
  Loader2,
  Bot,
  Plus,
  Trash2,
  Edit2,
  Key,
  BookOpen,
  Check,
  X,
  RefreshCw,
  Search,
  Sliders,
  HelpCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { SettingsPanelHead } from './settings-panel-head';
import type { AgentConfig, AgentKnowledge } from '@/types';
import { useAuth } from '@/hooks/use-auth';

const MASKED_KEY = '••••••••';

const DEFAULT_MODELS = [
  { id: 'meta-llama/llama-3-8b-instruct:free', name: 'Llama 3 8B Instruct (Free)' },
  { id: 'google/gemini-flash-1.5', name: 'Gemini 1.5 Flash' },
  { id: 'google/gemini-flash-2.0', name: 'Gemini 2.0 Flash' },
  { id: 'openai/gpt-4o-mini', name: 'GPT-4o Mini' },
  { id: 'anthropic/claude-3-haiku', name: 'Claude 3 Haiku' },
];

export function AgentSettings() {
  const { isSuperAdmin } = useAuth();
  const [loading, setLoading] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);
  const [loadingModels, setLoadingModels] = useState(false);
  
  // Agent Config State
  const [enabled, setEnabled] = useState(false);
  const [openRouterKey, setOpenRouterKey] = useState('');
  const [modelId, setModelId] = useState('meta-llama/llama-3-8b-instruct:free');
  const [instructions, setInstructions] = useState('');
  const [hasKey, setHasKey] = useState(false);
  
  // OpenRouter Models State
  const [models, setModels] = useState(DEFAULT_MODELS);
  const [customModel, setCustomModel] = useState('');
  const [showCustomModel, setShowCustomModel] = useState(false);

  // Knowledge Base (RAG) State
  const [knowledge, setKnowledge] = useState<AgentKnowledge[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [editingItem, setEditingItem] = useState<Partial<AgentKnowledge> | null>(null);
  const [isAddingKnowledge, setIsAddingKnowledge] = useState(false);
  const [savingKnowledge, setSavingKnowledge] = useState(false);

  // Carrega as configurações iniciais
  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      // 1. Carregar Configuração da IA
      const configRes = await fetch('/api/agent/config');
      if (configRes.ok) {
        const { config } = await configRes.json();
        setEnabled(config.enabled);
        setOpenRouterKey(config.has_key ? MASKED_KEY : '');
        setHasKey(config.has_key);
        setInstructions(config.instructions);
        
        // Verifica se o model_id está na lista padrão, senão exibe input customizado
        const isDefault = DEFAULT_MODELS.some(m => m.id === config.model_id);
        if (isDefault) {
          setModelId(config.model_id);
          setShowCustomModel(false);
        } else if (config.model_id) {
          setModelId('custom');
          setCustomModel(config.model_id);
          setShowCustomModel(true);
        }
      }

      // 2. Carregar Itens de Conhecimento
      const knowledgeRes = await fetch('/api/agent/knowledge');
      if (knowledgeRes.ok) {
        const { knowledge: items } = await knowledgeRes.json();
        setKnowledge(items || []);
      }
    } catch (e) {
      console.error('Failed to load settings:', e);
      toast.error('Erro ao carregar as configurações do agente');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  // Carrega modelos dinamicamente do OpenRouter
  const fetchOpenRouterModels = async () => {
    setLoadingModels(true);
    try {
      const res = await fetch('https://openrouter.ai/api/v1/models');
      if (!res.ok) throw new Error('Failed to fetch');
      const json = await res.json();
      
      if (json.data && json.data.length > 0) {
        const formatted = json.data.map((m: { id: string; name: string }) => ({
          id: m.id,
          name: m.name || m.id,
        }));
        setModels(formatted);
        toast.success('Lista de modelos atualizada do OpenRouter!');
      }
    } catch (e) {
      console.error(e);
      toast.error('Erro ao buscar modelos do OpenRouter. Usando padrão local.');
    } finally {
      setLoadingModels(false);
    }
  };

  // Salvar Configurações Gerais
  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);

    try {
      const finalModel = modelId === 'custom' ? customModel : modelId;
      
      const res = await fetch('/api/agent/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enabled,
          openrouter_key: openRouterKey,
          model_id: finalModel,
          instructions,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to save config');
      }

      setHasKey(data.config.has_key);
      setOpenRouterKey(data.config.has_key ? MASKED_KEY : '');
      toast.success('Configurações do Agente salvas com sucesso!');
    } catch (err) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : 'Falha ao salvar configurações');
    } finally {
      setSavingConfig(false);
    }
  };

  // Salvar ou Adicionar Conhecimento (RAG)
  const handleSaveKnowledge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem?.title || !editingItem?.content) {
      toast.error('Título e conteúdo são obrigatórios');
      return;
    }

    setSavingKnowledge(true);
    try {
      const isEdit = !!editingItem.id;
      const url = '/api/agent/knowledge';
      const method = isEdit ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingItem.id,
          title: editingItem.title,
          content: editingItem.content,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to save knowledge item');
      }

      if (isEdit) {
        setKnowledge(prev => prev.map(item => item.id === data.item.id ? data.item : item));
        toast.success('Documento de conhecimento atualizado!');
      } else {
        setKnowledge(prev => [data.item, ...prev]);
        toast.success('Novo documento de conhecimento adicionado!');
      }

      setEditingItem(null);
      setIsAddingKnowledge(false);
    } catch (err) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : 'Falha ao salvar item de conhecimento');
    } finally {
      setSavingKnowledge(false);
    }
  };

  // Excluir Conhecimento (RAG)
  const handleDeleteKnowledge = async (id: string) => {
    if (!confirm('Deseja realmente excluir este item de conhecimento?')) return;

    try {
      const res = await fetch(`/api/agent/knowledge?id=${id}`, {
        method: 'DELETE',
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to delete knowledge item');
      }

      setKnowledge(prev => prev.filter(item => item.id !== id));
      toast.success('Item de conhecimento removido!');
    } catch (err) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : 'Falha ao excluir item');
    }
  };

  // Filtra itens de conhecimento por termo de busca
  const filteredKnowledge = knowledge.filter(
    item =>
      item.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.content.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex h-[400px] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <SettingsPanelHead
        title="AI Agent (WhatsApp)"
        description={
          isSuperAdmin
            ? "Configure o comportamento de atendimento inteligente e a base de conhecimento do seu assistente virtual."
            : "Gerencie a base de conhecimento do seu assistente virtual para responder aos clientes."
        }
      />

      <div className={isSuperAdmin ? "grid grid-cols-1 xl:grid-cols-2 gap-6" : "space-y-6"}>
        
        {/* COLUNA ESQUERDA: CONFIGURAÇÕES E CHAVES */}
        {isSuperAdmin && (
          <div className="space-y-6">
          <Card className="border-border bg-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-foreground">
                <Bot className="h-5 w-5 text-primary" />
                Configurações Gerais
              </CardTitle>
              <CardDescription>
                Habilite o robô e forneça a sua chave de acesso ao OpenRouter.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveConfig} className="space-y-4">
                
                {/* Global Toggle */}
                <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 p-4">
                  <div className="space-y-0.5">
                    <Label htmlFor="agent-toggle" className="text-sm font-semibold text-foreground">
                      Ativar Agente de IA
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Se desativado, o robô não responderá às conversas do WhatsApp.
                    </p>
                  </div>
                  <div className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      id="agent-toggle"
                      checked={enabled}
                      onChange={(e) => setEnabled(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-muted peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary"></div>
                  </div>
                </div>

                {/* OpenRouter Key */}
                <div className="space-y-2">
                  <Label htmlFor="openrouter-key" className="flex items-center gap-1.5 text-foreground">
                    <Key className="h-3.5 w-3.5 text-muted-foreground" />
                    OpenRouter API Key
                  </Label>
                  <Input
                    id="openrouter-key"
                    type="password"
                    placeholder={hasKey ? '••••••••' : 'Insira a chave do OpenRouter (sk-or-...)'}
                    value={openRouterKey}
                    onChange={(e) => setOpenRouterKey(e.target.value)}
                    className="border-border bg-background text-foreground"
                  />
                  <p className="text-[10px] text-muted-foreground">
                    A chave de API é criptografada em trânsito e em repouso de forma segura.
                  </p>
                </div>

                {/* Model Selection */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="model-select" className="flex items-center gap-1.5 text-foreground">
                      <Sliders className="h-3.5 w-3.5 text-muted-foreground" />
                      Modelo de IA
                    </Label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={fetchOpenRouterModels}
                      disabled={loadingModels}
                      className="h-6 text-[10px] text-primary hover:bg-muted"
                    >
                      {loadingModels ? (
                        <Loader2 className="h-3 w-3 animate-spin mr-1" />
                      ) : (
                        <RefreshCw className="h-3 w-3 mr-1" />
                      )}
                      Atualizar Modelos
                    </Button>
                  </div>

                  <select
                    id="model-select"
                    value={modelId}
                    onChange={(e) => {
                      setModelId(e.target.value);
                      if (e.target.value === 'custom') {
                        setShowCustomModel(true);
                      } else {
                        setShowCustomModel(false);
                      }
                    }}
                    className="w-full h-9 rounded-md border border-border bg-background px-3 py-1 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    {models.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                    <option value="custom">Outro Modelo (Digitar ID)</option>
                  </select>
                </div>

                {/* Custom Model ID Input */}
                {showCustomModel && (
                  <div className="space-y-2">
                    <Label htmlFor="custom-model" className="text-foreground">ID do Modelo Personalizado</Label>
                    <Input
                      id="custom-model"
                      placeholder="ex: anthropic/claude-3.5-sonnet"
                      value={customModel}
                      onChange={(e) => setCustomModel(e.target.value)}
                      className="border-border bg-background text-foreground"
                    />
                  </div>
                )}

                {/* System Prompt / Instructions */}
                <div className="space-y-2">
                  <Label htmlFor="instructions" className="text-foreground">Instruções do Agente (Prompt de Sistema)</Label>
                  <textarea
                    id="instructions"
                    rows={8}
                    placeholder="Ex: Você é o Vitor, assistente virtual da GVitor Sistemas. Seja educado, tire dúvidas sobre nossos softwares CRM e agende reuniões enviando o link gvitor.com/agendar..."
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  <p className="text-[10px] text-muted-foreground">
                    Estas instruções definem a personalidade, tom de voz e regras de negócios do assistente.
                  </p>
                </div>

                <Button type="submit" disabled={savingConfig} className="w-full bg-primary hover:bg-primary/90 text-primary-foreground">
                  {savingConfig && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                  Salvar Configuração
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
        )}

        {/* COLUNA DIREITA: BASE DE CONHECIMENTO (RAG) */}
        <div className="space-y-6">
          <Card className="border-border bg-card">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <div>
                <CardTitle className="flex items-center gap-2 text-foreground">
                  <BookOpen className="h-5 w-5 text-primary" />
                  Base de Conhecimento (RAG)
                </CardTitle>
                <CardDescription>
                  Adicione documentos e FAQs. O robô usará isso como base de respostas.
                </CardDescription>
              </div>
              {!isAddingKnowledge && !editingItem && (
                <Button
                  onClick={() => {
                    setEditingItem({ title: '', content: '' });
                    setIsAddingKnowledge(true);
                  }}
                  className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs h-8 px-2"
                >
                  <Plus className="h-4 w-4 mr-1" />
                  Novo
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              
              {/* Formulário de Criação/Edição */}
              {(isAddingKnowledge || editingItem) && editingItem && (
                <form onSubmit={handleSaveKnowledge} className="space-y-4 border border-border bg-muted/20 p-4 rounded-lg">
                  <h3 className="text-sm font-semibold text-foreground">
                    {editingItem.id ? 'Editar Documento' : 'Novo Documento'}
                  </h3>
                  
                  <div className="space-y-2">
                    <Label htmlFor="kb-title" className="text-foreground">Título / Assunto</Label>
                    <Input
                      id="kb-title"
                      placeholder="Ex: Horário de Funcionamento"
                      value={editingItem.title || ''}
                      onChange={(e) => setEditingItem(prev => ({ ...prev, title: e.target.value }))}
                      className="border-border bg-background text-foreground"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="kb-content" className="text-foreground">Conteúdo / Detalhes</Label>
                    <textarea
                      id="kb-content"
                      rows={6}
                      placeholder="Escreva aqui todas as informações sobre este assunto..."
                      value={editingItem.content || ''}
                      onChange={(e) => setEditingItem(prev => ({ ...prev, content: e.target.value }))}
                      className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </div>

                  <div className="flex gap-2">
                    <Button
                      type="submit"
                      disabled={savingKnowledge}
                      className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs h-8 px-3"
                    >
                      {savingKnowledge && <Loader2 className="h-3 w-3 animate-spin mr-1" />}
                      Salvar
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => {
                        setEditingItem(null);
                        setIsAddingKnowledge(false);
                      }}
                      className="text-muted-foreground hover:bg-muted text-xs h-8 px-3"
                    >
                      Cancelar
                    </Button>
                  </div>
                </form>
              )}

              {/* Barra de Pesquisa */}
              {!isAddingKnowledge && !editingItem && (
                <div className="relative">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    type="text"
                    placeholder="Pesquisar na base de conhecimento..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-9 border-border bg-background text-foreground h-9 text-xs"
                  />
                </div>
              )}

              {/* Lista de Documentos */}
              {!isAddingKnowledge && !editingItem && (
                <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                  {filteredKnowledge.length === 0 ? (
                    <div className="text-center py-8 text-xs text-muted-foreground">
                      Nenhum documento cadastrado ou encontrado.
                    </div>
                  ) : (
                    filteredKnowledge.map((item) => (
                      <div
                        key={item.id}
                        className="group flex flex-col justify-between border border-border bg-muted/10 p-3 rounded-lg hover:bg-muted/20 transition-all"
                      >
                        <div className="flex items-start justify-between">
                          <h4 className="text-xs font-semibold text-foreground truncate max-w-[250px]">{item.title}</h4>
                          <div className="flex gap-1.5 opacity-60 group-hover:opacity-100 transition-opacity">
                            <button
                              type="button"
                              onClick={() => setEditingItem(item)}
                              className="text-muted-foreground hover:text-primary transition-colors"
                              title="Editar"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteKnowledge(item.id)}
                              className="text-red-400 hover:text-red-500 transition-colors"
                              title="Excluir"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                        <p className="mt-1 text-[11px] text-muted-foreground line-clamp-3 whitespace-pre-wrap">
                          {item.content}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              )}

            </CardContent>
          </Card>
        </div>

      </div>
    </div>
  );
}
