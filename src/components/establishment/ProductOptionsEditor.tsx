import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Plus, Trash2, Pencil, GripVertical, X } from "lucide-react";
import { toast } from "sonner";
import { AnimatePresence } from "framer-motion";
import ImageUpload from "@/components/admin/ImageUpload";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { Database } from "@/integrations/supabase/types";

type ProductOptionGroup = Database["public"]["Tables"]["product_option_groups"]["Row"] & {
  product_options: Database["public"]["Tables"]["product_options"]["Row"][];
};
type ProductOption = Database["public"]["Tables"]["product_options"]["Row"];

interface ProductOptionsEditorProps {
  productId: string;
  onClose: () => void;
}

const ProductOptionsEditor = ({ productId, onClose }: ProductOptionsEditorProps) => {
  const [groups, setGroups] = useState<ProductOptionGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingGroup, setEditingGroup] = useState<ProductOptionGroup | null>(null);
  const [showGroupModal, setShowGroupModal] = useState(false);
  const [groupForm, setGroupForm] = useState({
    name: "",
    min_options: 0,
    max_options: 1,
    is_required: false,
    is_variant_group: false,
  });

  const [editingOption, setEditingOption] = useState<ProductOption | null>(null);
  const [showOptionModal, setShowOptionModal] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [optionForm, setOptionForm] = useState({
    name: "",
    price: "0",
    is_available: true,
    sku: "",
    stock_quantity: "",
    image_url: "",
  });

  useEffect(() => {
    fetchGroups();
  }, [productId]);

  const fetchGroups = async () => {
    setLoading(true);
    const { data: groupsData, error } = await supabase
      .from("product_option_groups")
      .select(`
        *,
        product_options (*)
      `)
      .eq("product_id", productId)
      .order("sort_order");

    if (error) {
      console.error("Erro ao carregar opções do produto:", error);
      toast.error("Não foi possível carregar as opções do produto");
    } else {
      setGroups(groupsData || []);
    }
    setLoading(false);
  };

  const handleSaveGroup = async () => {
    if (!groupForm.name.trim()) {
      toast.error("Informe o nome do grupo");
      return;
    }
    if (
      groupForm.is_variant_group
      && groups.some((group) => group.is_variant_group && group.id !== editingGroup?.id)
    ) {
      toast.error("Cada produto pode ter apenas um grupo de variações. Cadastre combinações como tamanho e cor nele.");
      return;
    }
    if (
      !groupForm.is_variant_group
      && (!Number.isInteger(groupForm.min_options)
        || !Number.isInteger(groupForm.max_options)
        || groupForm.min_options < 0
        || groupForm.max_options < groupForm.min_options)
    ) {
      toast.error("Informe limites válidos para a quantidade de opções");
      return;
    }

    try {
      const data = {
        product_id: productId,
        name: groupForm.name.trim(),
        min_options: groupForm.is_variant_group ? 1 : groupForm.min_options,
        max_options: groupForm.is_variant_group ? 1 : groupForm.max_options,
        is_required: groupForm.is_variant_group || groupForm.is_required,
        is_variant_group: groupForm.is_variant_group,
      };

      if (editingGroup) {
        const { error } = await supabase.from("product_option_groups").update(data).eq("id", editingGroup.id);
        if (error) throw error;
        toast.success("Grupo atualizado!");
      } else {
        const { error } = await supabase.from("product_option_groups").insert({ ...data, sort_order: groups.length });
        if (error) throw error;
        toast.success("Grupo criado!");
      }

      setShowGroupModal(false);
      setEditingGroup(null);
      setGroupForm({ name: "", min_options: 0, max_options: 1, is_required: false, is_variant_group: false });
      fetchGroups();
    } catch (error) {
      console.error("Erro ao salvar grupo de opções:", error);
      toast.error("Erro ao salvar grupo");
    }
  };

  const handleDeleteGroup = async (id: string) => {
    if (!confirm("Excluir este grupo e todas as suas opções?")) return;
    const { error } = await supabase.from("product_option_groups").delete().eq("id", id);
    if (error) {
      console.error("Erro ao excluir grupo de opções:", error);
      toast.error("Erro ao excluir grupo");
      return;
    }
    toast.success("Grupo excluído");
    fetchGroups();
  };

  const handleSaveOption = async () => {
    if (!selectedGroupId) return;
    const price = Number(optionForm.price);
    const stock = optionForm.stock_quantity === "" ? null : Number(optionForm.stock_quantity);
    if (!optionForm.name.trim() || !Number.isFinite(price) || price < 0) {
      toast.error("Informe um nome e um preço válido para a opção");
      return;
    }
    if (stock !== null && (!Number.isInteger(stock) || stock < 0)) {
      toast.error("O estoque deve ser um número inteiro igual ou maior que zero");
      return;
    }

    try {
      const data = {
        group_id: selectedGroupId,
        name: optionForm.name.trim(),
        price,
        is_available: optionForm.is_available,
        sku: optionForm.sku.trim() || null,
        stock_quantity: stock,
        image_url: optionForm.image_url || null,
      };

      if (editingOption) {
        const { error } = await supabase.from("product_options").update(data).eq("id", editingOption.id);
        if (error) throw error;
        toast.success("Opção atualizada!");
      } else {
        const group = groups.find(g => g.id === selectedGroupId);
        const { error } = await supabase.from("product_options").insert({ ...data, sort_order: group?.product_options?.length || 0 });
        if (error) throw error;
        toast.success("Opção criada!");
      }

      setShowOptionModal(false);
      setEditingOption(null);
      setOptionForm({ name: "", price: "0", is_available: true, sku: "", stock_quantity: "", image_url: "" });
      fetchGroups();
    } catch (error) {
      console.error("Erro ao salvar opção do produto:", error);
      toast.error("Erro ao salvar opção");
    }
  };

  const handleDeleteOption = async (id: string) => {
    if (!confirm("Excluir esta opção?")) return;
    const { error } = await supabase.from("product_options").delete().eq("id", id);
    if (error) {
      console.error("Erro ao excluir opção:", error);
      toast.error("Erro ao excluir opção");
      return;
    }
    toast.success("Opção excluída");
    fetchGroups();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold">Variações e opções</h3>
          <p className="text-sm text-muted-foreground">Cadastre tamanhos, cores, adicionais e outras escolhas do cliente.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Fechar opções">
            <X className="w-4 h-4" />
          </Button>
          <Button size="sm" onClick={() => {
            setEditingGroup(null);
            setGroupForm({ name: "", min_options: 0, max_options: 1, is_required: false, is_variant_group: false });
            setShowGroupModal(true);
          }}>
            <Plus className="w-4 h-4 mr-2" />
            Novo Grupo
          </Button>
        </div>
      </div>

      <div className="space-y-4">
        {groups.map((group) => (
          <Card key={group.id} className="overflow-hidden border-border/50">
            <div className="bg-muted/30 p-4 flex items-center justify-between border-b">
              <div className="flex items-center gap-3">
                <GripVertical className="w-4 h-4 text-muted-foreground/30 cursor-grab" />
                <div>
                  <h4 className="font-bold flex items-center gap-2">
                    {group.name}
                    {group.is_variant_group
                      ? <Badge variant="secondary" className="text-[10px]">Variação com estoque</Badge>
                      : group.is_required && <Badge variant="secondary" className="text-[10px]">Obrigatório</Badge>}
                  </h4>
                  <p className="text-[10px] text-muted-foreground uppercase">
                    {group.is_variant_group ? "Cliente escolhe 1 • preço final da combinação" : `Min: ${group.min_options} | Max: ${group.max_options}`}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => {
                  setEditingGroup(group);
                  setGroupForm({
                    name: group.name,
                    min_options: group.min_options,
                    max_options: group.max_options,
                    is_required: group.is_required,
                    is_variant_group: group.is_variant_group,
                  });
                  setShowGroupModal(true);
                }}>
                  <Pencil className="w-3.5 h-3.5" />
                </Button>
                <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => handleDeleteGroup(group.id)}>
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
            
            <div className="p-4 space-y-3">
              {group.product_options?.map((option) => (
                <div key={option.id} className="flex items-center justify-between p-2 rounded-lg bg-card border border-border/40 text-sm">
                  <div className="flex items-center gap-3">
                    {group.is_variant_group && option.image_url && (
                      <img src={option.image_url} alt="" className="w-10 h-10 rounded-md object-cover" />
                    )}
                    <div>
                      <span className={!option.is_available || option.stock_quantity === 0 ? "text-muted-foreground line-through" : ""}>
                        {option.name}
                      </span>
                      <div className="flex flex-wrap gap-x-2 text-[10px] text-muted-foreground">
                        {option.sku && <span>SKU: {option.sku}</span>}
                        {option.stock_quantity !== null && <span>Estoque: {option.stock_quantity}</span>}
                      </div>
                    </div>
                    {(group.is_variant_group || option.price > 0) && (
                      <span className="text-primary font-bold">
                        {group.is_variant_group ? `R$ ${Number(option.price).toFixed(2)}` : `+ R$ ${Number(option.price).toFixed(2)}`}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => {
                      setSelectedGroupId(group.id);
                      setEditingOption(option);
                      setOptionForm({
                        name: option.name,
                        price: String(option.price),
                        is_available: option.is_available,
                        sku: option.sku || "",
                        stock_quantity: option.stock_quantity === null ? "" : String(option.stock_quantity),
                        image_url: option.image_url || "",
                      });
                      setShowOptionModal(true);
                    }}>
                      <Pencil className="w-3 h-3" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => handleDeleteOption(option.id)}>
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              ))}
              <Button 
                variant="outline" 
                size="sm" 
                className="w-full border-dashed py-5 rounded-xl text-xs gap-2"
                onClick={() => {
                  setSelectedGroupId(group.id);
                  setEditingOption(null);
                  setOptionForm({ name: "", price: "0", is_available: true, sku: "", stock_quantity: "", image_url: "" });
                  setShowOptionModal(true);
                }}
              >
                <Plus className="w-3 h-3" />
                Adicionar Opção em "{group.name}"
              </Button>
            </div>
          </Card>
        ))}

        {groups.length === 0 && !loading && (
          <div className="text-center py-10 border-2 border-dashed rounded-2xl bg-muted/5">
            <p className="text-sm text-muted-foreground">Nenhum adicional configurado.</p>
          </div>
        )}
      </div>

      {/* Group Modal */}
      <AnimatePresence>
        {showGroupModal && (
          <div className="fixed inset-0 z-[60] bg-black/60 flex items-center justify-center p-4">
            <Card className="w-full max-w-md p-6">
              <h3 className="text-lg font-bold mb-4">{editingGroup ? "Editar Grupo" : "Novo Grupo"}</h3>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Nome do Grupo (Ex: Escolha o sabor)</Label>
                  <Input 
                    value={groupForm.name} 
                    onChange={e => setGroupForm({...groupForm, name: e.target.value})}
                    placeholder="Nome do grupo"
                  />
                </div>
                <div className="flex items-center justify-between gap-4 p-3 bg-muted rounded-xl">
                  <div>
                    <Label className="cursor-pointer">Grupo de variações</Label>
                    <p className="text-xs text-muted-foreground">Use para combinações como tamanho e cor, com preço e estoque próprios.</p>
                  </div>
                  <Switch
                    checked={groupForm.is_variant_group}
                    onCheckedChange={(value) => setGroupForm({
                      ...groupForm,
                      is_variant_group: value,
                      is_required: value || groupForm.is_required,
                      min_options: value ? 1 : groupForm.min_options,
                      max_options: value ? 1 : groupForm.max_options,
                    })}
                  />
                </div>
                {!groupForm.is_variant_group && <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Qtd Mínima</Label>
                    <Input 
                      type="number" 
                      min="0"
                      step="1"
                      value={groupForm.min_options} 
                      onChange={e => setGroupForm({...groupForm, min_options: Number.parseInt(e.target.value, 10)})}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Qtd Máxima</Label>
                    <Input 
                      type="number" 
                      min="0"
                      step="1"
                      value={groupForm.max_options} 
                      onChange={e => setGroupForm({...groupForm, max_options: Number.parseInt(e.target.value, 10)})}
                    />
                  </div>
                </div>}
                {!groupForm.is_variant_group && <div className="flex items-center justify-between p-3 bg-muted rounded-xl">
                  <Label className="cursor-pointer">Obrigatório?</Label>
                  <Switch 
                    checked={groupForm.is_required} 
                    onCheckedChange={val => setGroupForm({...groupForm, is_required: val})}
                  />
                </div>}
                <div className="flex gap-2 pt-4">
                  <Button variant="outline" className="flex-1" onClick={() => setShowGroupModal(false)}>Cancelar</Button>
                  <Button className="flex-1" onClick={handleSaveGroup}>Salvar</Button>
                </div>
              </div>
            </Card>
          </div>
        )}
      </AnimatePresence>

      {/* Option Modal */}
      <AnimatePresence>
        {showOptionModal && (
          <div className="fixed inset-0 z-[60] bg-black/60 flex items-center justify-center p-4">
            <Card className="w-full max-w-md p-6">
              <h3 className="text-lg font-bold mb-4">{editingOption ? "Editar Opção" : "Nova Opção"}</h3>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Nome da Opção (Ex: M / Azul, Bacon)</Label>
                  <Input 
                    value={optionForm.name} 
                    onChange={e => setOptionForm({...optionForm, name: e.target.value})}
                    placeholder="Nome ou combinação"
                  />
                </div>
                <div className="space-y-2">
                  <Label>{groups.find((group) => group.id === selectedGroupId)?.is_variant_group ? "Preço final (R$)" : "Preço adicional (R$)"}</Label>
                  <Input 
                    type="number" 
                    step="0.01"
                    min="0"
                    value={optionForm.price} 
                    onChange={e => setOptionForm({...optionForm, price: e.target.value})}
                  />
                </div>
                {groups.find((group) => group.id === selectedGroupId)?.is_variant_group && (
                  <>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>SKU / Código</Label>
                        <Input
                          value={optionForm.sku}
                          onChange={(event) => setOptionForm({ ...optionForm, sku: event.target.value })}
                          placeholder="Ex.: CAM-M-AZ"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Estoque disponível</Label>
                        <Input
                          type="number"
                          min="0"
                          step="1"
                          value={optionForm.stock_quantity}
                          onChange={(event) => setOptionForm({ ...optionForm, stock_quantity: event.target.value })}
                          placeholder="Vazio = ilimitado"
                        />
                      </div>
                    </div>
                    <ImageUpload
                      value={optionForm.image_url}
                      onChange={(url) => setOptionForm({ ...optionForm, image_url: url || "" })}
                      folder="product-variants"
                      label="Imagem desta variação"
                    />
                  </>
                )}
                <div className="flex items-center justify-between p-3 bg-muted rounded-xl">
                  <Label className="cursor-pointer">Disponível?</Label>
                  <Switch 
                    checked={optionForm.is_available} 
                    onCheckedChange={val => setOptionForm({...optionForm, is_available: val})}
                  />
                </div>
                <div className="flex gap-2 pt-4">
                  <Button variant="outline" className="flex-1" onClick={() => setShowOptionModal(false)}>Cancelar</Button>
                  <Button className="flex-1" onClick={handleSaveOption}>Salvar</Button>
                </div>
              </div>
            </Card>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ProductOptionsEditor;
