import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export interface Sale {
  id: string;
  product_id: string;
  quantity_sold: number;
  unit_price: number;
  total_amount: number;
  sale_date: string;
  notes: string;
  products: {
    name: string;
    sku: string;
  };
}

export interface SaleFormData {
  product_id: string;
  quantity_sold: number;
  unit_price: number;
  notes: string;
}

export const useSales = (userId?: string) => {
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const fetchSales = async () => {
    if (!userId) return;
    
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from("sales")
        .select(`
          *,
          products (name, sku)
        `)
        .eq("user_id", userId)
        .order("sale_date", { ascending: false });

      if (error) throw error;
      setSales(data || []);
    } catch (error) {
      console.error("Error fetching sales:", error);
      toast({
        title: "Error",
        description: "Failed to load sales",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const recordSale = async (saleData: SaleFormData) => {
    if (!userId) return { success: false, error: "User not authenticated" };

    try {
      const { error } = await supabase
        .from("sales")
        .insert({
          user_id: userId,
          product_id: saleData.product_id,
          quantity_sold: saleData.quantity_sold,
          unit_price: saleData.unit_price,
          total_amount: saleData.quantity_sold * saleData.unit_price,
          notes: saleData.notes
        });

      if (error) throw error;

      toast({
        title: "Success",
        description: "Sale recorded successfully",
      });

      return { success: true };
    } catch (error) {
      console.error("Error recording sale:", error);
      toast({
        title: "Error",
        description: "Failed to record sale",
        variant: "destructive",
      });
      return { success: false, error };
    }
  };

  useEffect(() => {
    if (userId) {
      fetchSales();
    }
  }, [userId]);

  return {
    sales,
    loading,
    recordSale,
    refetch: fetchSales
  };
};