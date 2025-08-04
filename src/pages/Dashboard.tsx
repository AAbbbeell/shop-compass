import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, ArrowLeft, TrendingUp, Package, DollarSign, ShoppingCart, AlertTriangle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface DashboardStats {
  totalSales: number;
  totalRevenue: number;
  totalProducts: number;
  lowStockProducts: number;
}

interface RecentSale {
  id: string;
  product_name: string;
  quantity_sold: number;
  total_amount: number;
  sale_date: string;
}

interface TopProduct {
  product_name: string;
  total_quantity: number;
  total_revenue: number;
}

const Dashboard = () => {
  const { user, loading: authLoading, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<DashboardStats>({
    totalSales: 0,
    totalRevenue: 0,
    totalProducts: 0,
    lowStockProducts: 0
  });
  const [recentSales, setRecentSales] = useState<RecentSale[]>([]);
  const [topProducts, setTopProducts] = useState<TopProduct[]>([]);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      navigate("/auth");
    }
  }, [authLoading, isAuthenticated, navigate]);

  useEffect(() => {
    if (isAuthenticated && user) {
      fetchDashboardData();
    }
  }, [isAuthenticated, user]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);

      // Fetch sales stats
      const { data: salesData, error: salesError } = await supabase
        .from('sales')
        .select('quantity_sold, total_amount')
        .eq('user_id', user?.id);

      if (salesError) throw salesError;

      // Fetch products count and low stock
      const { data: productsData, error: productsError } = await supabase
        .from('products')
        .select('quantity')
        .eq('user_id', user?.id);

      if (productsError) throw productsError;

      // Fetch recent sales with product names
      const { data: recentSalesData, error: recentSalesError } = await supabase
        .from('sales')
        .select(`
          id,
          quantity_sold,
          total_amount,
          sale_date,
          products!inner(name)
        `)
        .eq('user_id', user?.id)
        .order('sale_date', { ascending: false })
        .limit(5);

      if (recentSalesError) throw recentSalesError;

      // Fetch top products
      const { data: topProductsData, error: topProductsError } = await supabase
        .from('sales')
        .select(`
          quantity_sold,
          total_amount,
          products!inner(name)
        `)
        .eq('user_id', user?.id);

      if (topProductsError) throw topProductsError;

      // Calculate stats
      const totalSales = salesData?.length || 0;
      const totalRevenue = salesData?.reduce((sum, sale) => sum + Number(sale.total_amount), 0) || 0;
      const totalProducts = productsData?.length || 0;
      const lowStockProducts = productsData?.filter(product => product.quantity < 10).length || 0;

      setStats({
        totalSales,
        totalRevenue,
        totalProducts,
        lowStockProducts
      });

      // Format recent sales
      const formattedRecentSales = recentSalesData?.map(sale => ({
        id: sale.id,
        product_name: (sale.products as any).name,
        quantity_sold: sale.quantity_sold,
        total_amount: Number(sale.total_amount),
        sale_date: sale.sale_date
      })) || [];

      setRecentSales(formattedRecentSales);

      // Calculate top products
      const productSales = topProductsData?.reduce((acc, sale) => {
        const productName = (sale.products as any).name;
        if (!acc[productName]) {
          acc[productName] = { total_quantity: 0, total_revenue: 0 };
        }
        acc[productName].total_quantity += sale.quantity_sold;
        acc[productName].total_revenue += Number(sale.total_amount);
        return acc;
      }, {} as Record<string, { total_quantity: number; total_revenue: number }>) || {};

      const topProductsList = Object.entries(productSales)
        .map(([name, data]) => ({
          product_name: name,
          total_quantity: data.total_quantity,
          total_revenue: data.total_revenue
        }))
        .sort((a, b) => b.total_revenue - a.total_revenue)
        .slice(0, 5);

      setTopProducts(topProductsList);

    } catch (error) {
      console.error('Error fetching dashboard data:', error);
      toast({
        title: "Error",
        description: "Failed to load dashboard data. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 py-4 flex items-center space-x-4">
          <Button variant="ghost" size="sm" onClick={() => navigate("/")}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
          <h1 className="text-xl font-bold">Dashboard</h1>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Sales</CardTitle>
              <ShoppingCart className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalSales}</div>
              <p className="text-xs text-muted-foreground">Total transactions</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">${stats.totalRevenue.toFixed(2)}</div>
              <p className="text-xs text-muted-foreground">Total earnings</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Products</CardTitle>
              <Package className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalProducts}</div>
              <p className="text-xs text-muted-foreground">In inventory</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Low Stock</CardTitle>
              <AlertTriangle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-destructive">{stats.lowStockProducts}</div>
              <p className="text-xs text-muted-foreground">Items below 10</p>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Recent Sales */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <TrendingUp className="h-5 w-5" />
                <span>Recent Sales</span>
              </CardTitle>
              <CardDescription>Your latest transactions</CardDescription>
            </CardHeader>
            <CardContent>
              {recentSales.length === 0 ? (
                <p className="text-muted-foreground text-center py-4">No sales recorded yet</p>
              ) : (
                <div className="space-y-4">
                  {recentSales.map((sale) => (
                    <div key={sale.id} className="flex justify-between items-center border-b pb-2">
                      <div>
                        <p className="font-medium">{sale.product_name}</p>
                        <p className="text-sm text-muted-foreground">
                          Qty: {sale.quantity_sold} • {new Date(sale.sale_date).toLocaleDateString()}
                        </p>
                      </div>
                      <p className="font-semibold">${sale.total_amount.toFixed(2)}</p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Top Products */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Package className="h-5 w-5" />
                <span>Top Products</span>
              </CardTitle>
              <CardDescription>Best performing products by revenue</CardDescription>
            </CardHeader>
            <CardContent>
              {topProducts.length === 0 ? (
                <p className="text-muted-foreground text-center py-4">No sales data available</p>
              ) : (
                <div className="space-y-4">
                  {topProducts.map((product, index) => (
                    <div key={product.product_name} className="flex justify-between items-center border-b pb-2">
                      <div className="flex items-center space-x-2">
                        <span className="text-sm font-medium text-muted-foreground">#{index + 1}</span>
                        <div>
                          <p className="font-medium">{product.product_name}</p>
                          <p className="text-sm text-muted-foreground">
                            {product.total_quantity} units sold
                          </p>
                        </div>
                      </div>
                      <p className="font-semibold">${product.total_revenue.toFixed(2)}</p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Quick Actions */}
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
            <CardDescription>Common tasks and shortcuts</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-4">
              <Button onClick={() => navigate("/sales")}>
                <ShoppingCart className="h-4 w-4 mr-2" />
                Record New Sale
              </Button>
              <Button variant="outline" onClick={() => navigate("/inventory")}>
                <Package className="h-4 w-4 mr-2" />
                Manage Inventory
              </Button>
              <Button variant="outline" onClick={fetchDashboardData}>
                <TrendingUp className="h-4 w-4 mr-2" />
                Refresh Data
              </Button>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default Dashboard;