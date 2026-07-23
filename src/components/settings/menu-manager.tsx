'use client'

import { useState, useEffect, useCallback } from 'react'
import { Plus, Pencil, Trash2, Loader2, ToggleLeft, ToggleRight, AlertCircle, EyeOff, Package } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { MenuCategory, MenuItem } from '@/types'

export function MenuManager() {
  const [categories, setCategories] = useState<MenuCategory[]>([])
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  // Modais de Categoria
  const [catDialogOpen, setCatDialogOpen] = useState(false)
  const [editingCategory, setEditingCategory] = useState<Partial<MenuCategory> | null>(null)
  const [catName, setCatName] = useState('')
  const [catDesc, setCatDesc] = useState('')
  const [catPos, setCatPos] = useState(0)

  // Modais de Item
  const [itemDialogOpen, setItemDialogOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<Partial<MenuItem> | null>(null)
  const [itemName, setItemName] = useState('')
  const [itemDesc, setItemDesc] = useState('')
  const [itemPrice, setItemPrice] = useState('')
  const [itemIngredients, setItemIngredients] = useState('')
  const [itemImageUrl, setItemImageUrl] = useState('')
  const [itemPos, setItemPos] = useState(0)
  const [itemAvailable, setItemAvailable] = useState(true)

  const [saving, setSaving] = useState(false)

  // Carrega o cardápio
  const loadMenu = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/delivery/menu', { cache: 'no-store' })
      const data = await res.json().catch(() => ({}))
      if (res.ok) {
        const cats = (data.categories as MenuCategory[]) ?? []
        setCategories(cats)
        if (cats.length > 0 && !selectedCategoryId) {
          setSelectedCategoryId(cats[0].id)
        }
      } else {
        toast.error(data.error ?? 'Erro ao carregar o cardápio.')
      }
    } catch (err) {
      toast.error('Erro de conexão ao carregar o cardápio.')
    } finally {
      setLoading(false)
    }
  }, [selectedCategoryId])

  useEffect(() => {
    void loadMenu()
  }, [])

  // Ações de Categoria
  const openCreateCategory = () => {
    setEditingCategory(null)
    setCatName('')
    setCatDesc('')
    setCatPos(categories.length)
    setCatDialogOpen(true)
  }

  const openEditCategory = (cat: MenuCategory) => {
    setEditingCategory(cat)
    setCatName(cat.name)
    setCatDesc(cat.description ?? '')
    setCatPos(cat.position)
    setCatDialogOpen(true)
  }

  const saveCategory = async () => {
    if (!catName.trim()) {
      toast.error('O nome da categoria é obrigatório.')
      return
    }

    setSaving(true)
    try {
      const payload = editingCategory
        ? {
            action: 'update_category',
            data: {
              id: editingCategory.id,
              name: catName,
              description: catDesc,
              position: catPos,
              is_active: editingCategory.is_active ?? true,
            },
          }
        : {
            action: 'add_category',
            data: {
              name: catName,
              description: catDesc,
              position: catPos,
            },
          }

      const res = await fetch('/api/delivery/menu', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const data = await res.json().catch(() => ({}))
      if (res.ok) {
        toast.success(editingCategory ? 'Categoria atualizada!' : 'Categoria criada!')
        setCatDialogOpen(false)
        await loadMenu()
      } else {
        toast.error(data.error ?? 'Não foi possível salvar a categoria.')
      }
    } catch (err) {
      toast.error('Erro de conexão ao salvar categoria.')
    } finally {
      setSaving(false)
    }
  }

  const deleteCategory = async (id: string) => {
    if (!confirm('Deseja realmente excluir esta categoria e todos os seus itens?')) return

    try {
      const res = await fetch('/api/delivery/menu', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'category', id }),
      })

      if (res.ok) {
        toast.success('Categoria excluída!')
        if (selectedCategoryId === id) {
          setSelectedCategoryId(null)
        }
        await loadMenu()
      } else {
        const data = await res.json().catch(() => ({}))
        toast.error(data.error ?? 'Erro ao excluir categoria.')
      }
    } catch (err) {
      toast.error('Erro de conexão ao excluir categoria.')
    }
  }

  // Ações de Itens
  const openCreateItem = () => {
    if (!selectedCategoryId) {
      toast.error('Por favor, selecione ou crie uma categoria antes.')
      return
    }
    setEditingItem(null)
    setItemName('')
    setItemDesc('')
    setItemPrice('')
    setItemIngredients('')
    setItemImageUrl('')
    setItemPos(0)
    setItemAvailable(true)
    setItemDialogOpen(true)
  }

  const openEditItem = (item: MenuItem) => {
    setEditingItem(item)
    setItemName(item.name)
    setItemDesc(item.description ?? '')
    setItemPrice((item.price_cents / 100).toFixed(2).replace('.', ','))
    setItemIngredients(item.ingredients ?? '')
    setItemImageUrl(item.image_url ?? '')
    setItemPos(item.position)
    setItemAvailable(item.is_available)
    setItemDialogOpen(true)
  }

  const saveItem = async () => {
    if (!itemName.trim() || !itemPrice.trim()) {
      toast.error('Nome e preço são obrigatórios.')
      return
    }

    const priceFloat = parseFloat(itemPrice.replace(',', '.'))
    if (isNaN(priceFloat) || priceFloat < 0) {
      toast.error('Preço inválido.')
      return
    }

    const priceCents = Math.round(priceFloat * 100)

    setSaving(true)
    try {
      const payload = editingItem
        ? {
            action: 'update_item',
            data: {
              id: editingItem.id,
              category_id: selectedCategoryId,
              name: itemName,
              description: itemDesc,
              price_cents: priceCents,
              ingredients: itemIngredients,
              image_url: itemImageUrl,
              is_available: itemAvailable,
              position: itemPos,
            },
          }
        : {
            action: 'add_item',
            data: {
              category_id: selectedCategoryId,
              name: itemName,
              description: itemDesc,
              price_cents: priceCents,
              ingredients: itemIngredients,
              image_url: itemImageUrl,
              is_available: itemAvailable,
              position: itemPos,
            },
          }

      const res = await fetch('/api/delivery/menu', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const data = await res.json().catch(() => ({}))
      if (res.ok) {
        toast.success(editingItem ? 'Item atualizado!' : 'Item criado!')
        setItemDialogOpen(false)
        await loadMenu()
      } else {
        toast.error(data.error ?? 'Não foi possível salvar o item.')
      }
    } catch (err) {
      toast.error('Erro de conexão ao salvar item.')
    } finally {
      setSaving(false)
    }
  }

  const deleteItem = async (id: string) => {
    if (!confirm('Deseja realmente excluir este item?')) return

    try {
      const res = await fetch('/api/delivery/menu', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'item', id }),
      })

      if (res.ok) {
        toast.success('Item excluído!')
        await loadMenu()
      } else {
        const data = await res.json().catch(() => ({}))
        toast.error(data.error ?? 'Erro ao excluir item.')
      }
    } catch (err) {
      toast.error('Erro de conexão ao excluir item.')
    }
  }

  const toggleAvailability = async (item: MenuItem, isAvailable: boolean) => {
    try {
      const res = await fetch('/api/delivery/menu', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'toggle_availability',
          data: { id: item.id, is_available: isAvailable },
        }),
      })

      if (res.ok) {
        toast.success(isAvailable ? 'Item disponível!' : 'Item indisponível!')
        setCategories((prev) =>
          prev.map((cat) => ({
            ...cat,
            items: (cat.items ?? []).map((i) =>
              i.id === item.id ? { ...i, is_available: isAvailable } : i
            ),
          }))
        )
      } else {
        const data = await res.json().catch(() => ({}))
        toast.error(data.error ?? 'Erro ao alterar disponibilidade.')
      }
    } catch (err) {
      toast.error('Erro de conexão.')
    }
  }

  const formatBRL = (cents: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100)
  }

  // Lista de itens inativos / indisponíveis para a aba de indisponíveis
  const allUnavailableItems = categories.flatMap((cat) =>
    (cat.items ?? []).filter((item) => !item.is_available)
  )

  const activeCategory = categories.find((cat) => cat.id === selectedCategoryId)
  const activeItems = activeCategory?.items ?? []

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-64 space-y-4">
        <Loader2 className="w-8 h-8 animate-spin text-[#6c5ce7]" />
        <p className="text-sm text-muted-foreground">Carregando cardápio...</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Gestão do Cardápio</h2>
          <p className="text-sm text-muted-foreground">
            Configure as categorias, itens e preços oferecidos pelo agente IA no WhatsApp.
          </p>
        </div>
        <Button onClick={openCreateCategory} className="bg-[#6c5ce7] hover:bg-[#5b4cc4]">
          <Plus className="w-4 h-4 mr-2" />
          Nova Categoria
        </Button>
      </div>

      <Tabs defaultValue="active" className="w-full">
        <TabsList className="grid w-full grid-cols-2 max-w-[400px] mb-6">
          <TabsTrigger value="active">Cardápio Ativo</TabsTrigger>
          <TabsTrigger value="unavailable">
            Itens Indisponíveis
            {allUnavailableItems.length > 0 && (
              <Badge variant="destructive" className="ml-2 px-1.5 py-0.5 text-[10px]">
                {allUnavailableItems.length}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="active" className="space-y-6">
          {categories.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 border border-dashed rounded-lg bg-card text-center">
              <Package className="w-12 h-12 text-muted-foreground mb-4" />
              <h3 className="font-semibold text-lg">Cardápio Vazio</h3>
              <p className="text-sm text-muted-foreground max-w-sm mt-1 mb-4">
                Você ainda não criou nenhuma categoria no seu cardápio. Adicione a primeira categoria para começar.
              </p>
              <Button onClick={openCreateCategory} className="bg-[#6c5ce7] hover:bg-[#5b4cc4]">
                Adicionar Categoria
              </Button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Grid Horizontal de Categorias */}
              <div className="flex flex-wrap gap-2 pb-2 border-b">
                {categories.map((cat) => (
                  <div
                    key={cat.id}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg border cursor-pointer transition-all duration-200 ${
                      selectedCategoryId === cat.id
                        ? 'bg-[#6c5ce7] text-white border-[#6c5ce7]'
                        : 'bg-card hover:bg-muted text-foreground border-border'
                    }`}
                    onClick={() => setSelectedCategoryId(cat.id)}
                  >
                    <span className="font-medium text-sm">{cat.name}</span>
                    <div className="flex items-center gap-1 ml-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          openEditCategory(cat)
                        }}
                        className={`p-1 rounded hover:bg-black/10 ${
                          selectedCategoryId === cat.id ? 'text-white' : 'text-muted-foreground'
                        }`}
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          void deleteCategory(cat.id)
                        }}
                        className={`p-1 rounded hover:bg-black/10 ${
                          selectedCategoryId === cat.id ? 'text-white' : 'text-red-500'
                        }`}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Seção de Itens da Categoria Selecionada */}
              {activeCategory && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <div>
                      <h3 className="text-lg font-semibold">{activeCategory.name}</h3>
                      {activeCategory.description && (
                        <p className="text-sm text-muted-foreground">{activeCategory.description}</p>
                      )}
                    </div>
                    <Button onClick={openCreateItem} variant="outline" className="border-[#6c5ce7] text-[#6c5ce7] hover:bg-[#6c5ce7]/10">
                      <Plus className="w-4 h-4 mr-2" />
                      Adicionar Item
                    </Button>
                  </div>

                  {activeItems.length === 0 ? (
                    <div className="flex flex-col items-center justify-center p-8 border border-dashed rounded-lg bg-card text-center">
                      <p className="text-sm text-muted-foreground mb-4">Nenhum item nesta categoria ainda.</p>
                      <Button onClick={openCreateItem} className="bg-[#6c5ce7] hover:bg-[#5b4cc4]">
                        Adicionar Primeiro Item
                      </Button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {activeItems.map((item) => (
                        <Card key={item.id} className={`overflow-hidden transition-all duration-200 ${!item.is_available ? 'opacity-60' : ''}`}>
                          {item.image_url && (
                            <div className="h-32 w-full overflow-hidden bg-muted relative">
                              <img src={item.image_url} alt={item.name} className="w-full h-full object-cover" />
                              {!item.is_available && (
                                <div className="absolute inset-0 bg-black/60 flex items-center justify-center text-white text-sm font-semibold gap-1">
                                  <EyeOff className="w-4 h-4" /> Indisponível
                                </div>
                              )}
                            </div>
                          )}
                          <CardHeader className="p-4 pb-2 flex flex-row justify-between items-start space-y-0">
                            <div>
                              <CardTitle className="text-base font-bold">{item.name}</CardTitle>
                              <span className="text-sm font-semibold text-[#6c5ce7]">{formatBRL(item.price_cents)}</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <Button variant="ghost" size="icon" className="w-8 h-8" onClick={() => openEditItem(item)}>
                                <Pencil className="w-4 h-4" />
                              </Button>
                              <Button variant="ghost" size="icon" className="w-8 h-8 text-red-500 hover:text-red-600" onClick={() => void deleteItem(item.id)}>
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </CardHeader>
                          <CardContent className="p-4 pt-0 space-y-3">
                            {item.description && (
                              <p className="text-xs text-muted-foreground line-clamp-2">{item.description}</p>
                            )}
                            {item.ingredients && (
                              <div className="flex flex-wrap gap-1">
                                {item.ingredients.split(',').map((ing, i) => (
                                  <Badge key={i} variant="secondary" className="text-[10px] px-1.5 py-0">
                                    {ing.trim()}
                                  </Badge>
                                ))}
                              </div>
                            )}
                            <div className="flex justify-between items-center pt-2 border-t text-xs">
                              <span className="text-muted-foreground">Disponível para venda</span>
                              <div className="flex items-center gap-2">
                                <Switch
                                  checked={item.is_available}
                                  onCheckedChange={(checked) => void toggleAvailability(item, checked)}
                                  className="data-[state=checked]:bg-[#6c5ce7]"
                                />
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </TabsContent>

        <TabsContent value="unavailable" className="space-y-6">
          {allUnavailableItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 border border-dashed rounded-lg bg-card text-center">
              <AlertCircle className="w-12 h-12 text-muted-foreground mb-4" />
              <h3 className="font-semibold text-lg">Tudo em Estoque</h3>
              <p className="text-sm text-muted-foreground max-w-sm mt-1">
                Todos os itens do seu cardápio estão disponíveis no momento.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {allUnavailableItems.map((item) => (
                <Card key={item.id} className="overflow-hidden bg-muted/40">
                  <CardHeader className="p-4 pb-2 flex flex-row justify-between items-start space-y-0">
                    <div>
                      <CardTitle className="text-base font-bold">{item.name}</CardTitle>
                      <span className="text-sm font-semibold text-[#6c5ce7]">{formatBRL(item.price_cents)}</span>
                    </div>
                    <Button variant="ghost" size="icon" className="w-8 h-8 text-red-500 hover:text-red-600" onClick={() => void deleteItem(item.id)}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </CardHeader>
                  <CardContent className="p-4 pt-0 space-y-3">
                    <p className="text-xs text-muted-foreground">Categoria ID: {item.category_id}</p>
                    <div className="flex justify-between items-center pt-2 border-t text-xs">
                      <span className="text-muted-foreground font-semibold flex items-center gap-1">
                        <EyeOff className="w-4 h-4 text-destructive" /> Indisponível
                      </span>
                      <Button
                        size="sm"
                        className="bg-[#6c5ce7] hover:bg-[#5b4cc4] text-white text-xs h-7 px-3"
                        onClick={() => void toggleAvailability(item, true)}
                      >
                        Ativar Item
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* DIALOG CATEGORY */}
      <Dialog open={catDialogOpen} onOpenChange={setCatDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>{editingCategory ? 'Editar Categoria' : 'Nova Categoria'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <label className="text-sm font-medium">Nome da Categoria</label>
              <Input
                placeholder="Ex: 🍕 Pizzas, 🥤 Bebidas, Sobremesas"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Descrição (Opcional)</label>
              <Textarea
                placeholder="Ex: Pizzas artesanais com massa de fermentação lenta"
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Posição na Listagem</label>
              <Input
                type="number"
                value={catPos}
                onChange={(e) => setCatPos(parseInt(e.target.value, 10) || 0)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCatDialogOpen(false)} disabled={saving}>
              Cancelar
            </Button>
            <Button onClick={saveCategory} disabled={saving} className="bg-[#6c5ce7] hover:bg-[#5b4cc4]">
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Salvar Categoria
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* DIALOG ITEM */}
      <Dialog open={itemDialogOpen} onOpenChange={setItemDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>{editingItem ? 'Editar Item' : 'Novo Item'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2 col-span-2">
                <label className="text-sm font-medium">Nome do Item</label>
                <Input
                  placeholder="Ex: Calabresa Especial, Suco de Laranja 500ml"
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                />
              </div>
              <div className="space-y-2 col-span-2">
                <label className="text-sm font-medium">Descrição (Opcional)</label>
                <Textarea
                  placeholder="Ex: Calabresa fatiada, cebola roxa, azeitona preta e orégano"
                  value={itemDesc}
                  onChange={(e) => setItemDesc(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Preço (R$)</label>
                <Input
                  placeholder="Ex: 38,90"
                  value={itemPrice}
                  onChange={(e) => setItemPrice(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Posição</label>
                <Input
                  type="number"
                  value={itemPos}
                  onChange={(e) => setItemPos(parseInt(e.target.value, 10) || 0)}
                />
              </div>
              <div className="space-y-2 col-span-2">
                <label className="text-sm font-medium">Ingredientes (Separados por vírgula)</label>
                <Input
                  placeholder="Ex: molho de tomate, mussarela, calabresa, cebola"
                  value={itemIngredients}
                  onChange={(e) => setItemIngredients(e.target.value)}
                />
              </div>
              <div className="space-y-2 col-span-2">
                <label className="text-sm font-medium">URL da Imagem (Opcional)</label>
                <Input
                  placeholder="https://sua-imagem.com/foto.jpg"
                  value={itemImageUrl}
                  onChange={(e) => setItemImageUrl(e.target.value)}
                />
              </div>
            </div>
            <div className="flex justify-between items-center pt-2 text-sm">
              <span className="text-muted-foreground font-medium">Disponível imediatamente</span>
              <Switch
                checked={itemAvailable}
                onCheckedChange={setItemAvailable}
                className="data-[state=checked]:bg-[#6c5ce7]"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setItemDialogOpen(false)} disabled={saving}>
              Cancelar
            </Button>
            <Button onClick={saveItem} disabled={saving} className="bg-[#6c5ce7] hover:bg-[#5b4cc4]">
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Salvar Item
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
