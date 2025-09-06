import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export interface Product {
  id: string;
  name: string;
  price: number;
  quantity: number;
  sku: string;
  description: string | null;
  category: string | null;
  created_at: string;
  updated_at: string;
}

export const useProducts = (userId?: string) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const fetchProducts = async () => {
    if (!userId) return;
    
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .eq("user_id", userId)
        .order("name");

      if (error) throw error;
      setProducts(data || []);
    } catch (error) {
      console.error("Error fetching products:", error);
      toast({
        title: "Error",
        description: "Failed to load products",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const updateProductQuantity = async (productId: string, newQuantity: number) => {
    try {
      const { error } = await supabase
        .from("products")
        .update({ quantity: newQuantity })
        .eq("id", productId);

      if (error) throw error;
      
      // Update local state
      setProducts(prev => 
        prev.map(p => p.id === productId ? { ...p, quantity: newQuantity } : p)
      );
      
      return { success: true };
    } catch (error) {
      console.error("Error updating product quantity:", error);
      return { success: false, error };
    }
  };

  useEffect(() => {
    if (userId) {
      fetchProducts();
    }
  }, [userId]);

  return {
    products,
    loading,
    refetch: fetchProducts,
    updateProductQuantity
  };
};