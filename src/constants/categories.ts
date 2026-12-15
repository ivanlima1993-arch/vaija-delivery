import { 
  UtensilsCrossed, 
  ShoppingCart, 
  Pill, 
  Gift, 
  Coffee, 
  IceCream, 
  Pizza, 
  Sandwich,
  Wine,
  Croissant,
  Beef,
  Flower2,
  Dog,
  Zap,
  Shirt,
  FileText,
  Store,
  HardHat,
  Hammer,
  Home,
  Flame,
  Droplets,
  Scissors,
  ShoppingBag as FashionIcon,
  BookOpen,
  LucideIcon
} from "lucide-react";

export interface Category {
  id: string;
  name: string;
  icon: LucideIcon;
  color: string;
  image: string;
}

// Categories for display on homepage and category pages
export const DISPLAY_CATEGORIES: Category[] = [
  { id: "restaurant", name: "Restaurantes", icon: UtensilsCrossed, color: "bg-primary/10 text-primary", image: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=500&q=85" },
  { id: "market", name: "Mercados", icon: ShoppingCart, color: "bg-success/10 text-success", image: "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=500&q=85" },
  { id: "pharmacy", name: "Farmácias", icon: Pill, color: "bg-info/10 text-info", image: "https://images.unsplash.com/photo-1586015555751-63bb77f4322a?auto=format&fit=crop&w=500&q=85" },
  { id: "real-estate", name: "Imóveis", icon: Home, color: "bg-emerald-100 text-emerald-600", image: "https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=500&q=85" },
  { id: "gas", name: "Gás", icon: Flame, color: "bg-orange-100 text-orange-600", image: "https://images.unsplash.com/photo-1625759161128-3fef8fefb768?auto=format&fit=crop&w=500&q=85" },
  { id: "fast-food", name: "Lanches", icon: Sandwich, color: "bg-yellow-100 text-yellow-600", image: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=500&q=85" },
  { id: "drinks", name: "Bebidas", icon: Wine, color: "bg-purple-100 text-purple-600", image: "https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&w=500&q=85" },
  { id: "pizza", name: "Pizzarias", icon: Pizza, color: "bg-orange-100 text-orange-600", image: "https://images.unsplash.com/photo-1579751626657-72bc17010498?auto=format&fit=crop&w=500&q=85" },
  { id: "bakery", name: "Padarias", icon: Croissant, color: "bg-amber-100 text-amber-600", image: "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=500&q=85" },
  { id: "butcher", name: "Açougue", icon: Beef, color: "bg-red-100 text-red-600", image: "https://images.unsplash.com/photo-1607623814075-e51df1bdc82f?auto=format&fit=crop&w=500&q=85" },
  { id: "fashion", name: "Moda", icon: FashionIcon, color: "bg-pink-100 text-pink-600", image: "https://images.unsplash.com/photo-1445205170230-053b83016050?auto=format&fit=crop&w=500&q=85" },
  { id: "water", name: "Água", icon: Droplets, color: "bg-cyan-100 text-cyan-600", image: "https://images.unsplash.com/photo-1548839140-29a749e1cf4d?auto=format&fit=crop&w=500&q=85" },
  { id: "beauty", name: "Beleza", icon: Scissors, color: "bg-purple-100 text-purple-600", image: "https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=500&q=85" },
  { id: "stationery", name: "Papelaria", icon: BookOpen, color: "bg-indigo-100 text-indigo-600", image: "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=500&q=85" },
  { id: "coffee", name: "Cafeteria", icon: Coffee, color: "bg-brown-100 text-amber-700", image: "https://images.unsplash.com/photo-1445116572660-236099ec97a0?auto=format&fit=crop&w=500&q=85" },
  { id: "ice-cream", name: "Sorvetes", icon: IceCream, color: "bg-pink-100 text-pink-600", image: "https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=500&q=85" },
  { id: "florist", name: "Floricultura", icon: Flower2, color: "bg-rose-100 text-rose-600", image: "https://images.unsplash.com/photo-1487412947147-5cebf100ffc2?auto=format&fit=crop&w=500&q=85" },
  { id: "gifts", name: "Presentes", icon: Gift, color: "bg-warning/10 text-warning", image: "https://images.unsplash.com/photo-1549465220-1a8b9238cd48?auto=format&fit=crop&w=500&q=85" },
  { id: "pet-shop", name: "Pet Shop", icon: Dog, color: "bg-cyan-100 text-cyan-600", image: "https://images.unsplash.com/photo-1450778869180-41d0601e046e?auto=format&fit=crop&w=500&q=85" },
  { id: "convenience", name: "Conveniência", icon: Store, color: "bg-slate-100 text-slate-600", image: "https://images.unsplash.com/photo-1604719312566-8912e9227c6a?auto=format&fit=crop&w=500&q=85" },
  { id: "electronics", name: "Eletrônicos", icon: Zap, color: "bg-blue-100 text-blue-600", image: "https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=500&q=85" },
  { id: "laundry", name: "Lavanderia", icon: Shirt, color: "bg-sky-100 text-sky-600", image: "https://images.unsplash.com/photo-1545173168-9f1947eebb7f?auto=format&fit=crop&w=500&q=85" },
  { id: "documents", name: "Documentos", icon: FileText, color: "bg-gray-100 text-gray-600", image: "https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=500&q=85" },
  { id: "construction", name: "Pedreiro", icon: HardHat, color: "bg-orange-100 text-orange-700", image: "https://images.unsplash.com/photo-1504917595217-d4dc5ebe6122?auto=format&fit=crop&w=500&q=85" },
  { id: "services", name: "Reformas", icon: Hammer, color: "bg-slate-100 text-slate-600", image: "https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=500&q=85" },
];

// Categories for establishment registration forms (includes subcategories)
export const ESTABLISHMENT_CATEGORIES = [
  // Main categories (matching display categories)
  { value: "restaurant", label: "Restaurante" },
  { value: "market", label: "Mercado" },
  { value: "pharmacy", label: "Farmácia" },
  { value: "fast-food", label: "Lanches/Fast Food" },
  { value: "pizza", label: "Pizzaria" },
  { value: "drinks", label: "Bebidas/Adega" },
  { value: "bakery", label: "Padaria" },
  { value: "coffee", label: "Cafeteria" },
  { value: "ice-cream", label: "Sorveteria" },
  { value: "butcher", label: "Açougue" },
  { value: "florist", label: "Floricultura" },
  { value: "gifts", label: "Presentes" },
  { value: "pet-shop", label: "Pet Shop" },
  { value: "convenience", label: "Conveniência" },
  { value: "electronics", label: "Eletrônicos" },
  { value: "laundry", label: "Lavanderia" },
  { value: "documents", label: "Documentos/Entregas" },
  { value: "construction", label: "Pedreiro" },
  { value: "services", label: "Reformas/Serviços" },
  { value: "real-estate", label: "Imóveis/Corretor" },
  { value: "gas", label: "Gás" },
  { value: "water", label: "Água" },
  { value: "fashion", label: "Moda/Acessórios" },
  { value: "beauty", label: "Beleza/Estética" },
  { value: "stationery", label: "Papelaria" },
  // Subcategories for restaurants
  { value: "hamburgueria", label: "Hamburgueria" },
  { value: "japonesa", label: "Comida Japonesa" },
  { value: "brasileira", label: "Comida Brasileira" },
  { value: "italiana", label: "Comida Italiana" },
  { value: "chinesa", label: "Comida Chinesa" },
  { value: "mexicana", label: "Comida Mexicana" },
  { value: "arabe", label: "Comida Árabe" },
  { value: "acai", label: "Açaí" },
  { value: "doceria", label: "Doceria" },
  { value: "saudavel", label: "Saudável/Fit" },
  { value: "vegano", label: "Vegano/Vegetariano" },
  { value: "marmita", label: "Marmitex" },
  { value: "outros", label: "Outros" },
];

// Get category info by ID
export const getCategoryById = (id: string): Category | undefined => {
  return DISPLAY_CATEGORIES.find(cat => cat.id === id);
};

// Get establishment category label by value
export const getEstablishmentCategoryLabel = (value: string): string => {
  const category = ESTABLISHMENT_CATEGORIES.find(cat => cat.value === value);
  return category?.label || value;
};
