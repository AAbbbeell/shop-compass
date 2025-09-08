import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useAuth } from "@/hooks/useAuth";
import { useProducts } from "@/hooks/useProducts";
import { useSales, Sale } from "@/hooks/useSales";
import { SaleForm } from "@/components/sales/SaleForm";
import { InvoiceDialog } from "@/components/sales/InvoiceDialog";
import { Loader2, ArrowLeft, Plus, DollarSign, TrendingUp, Package, FileText } from "lucide-react";
import { format } from "date-fns";

const Sales = () => {
  const { user, loading: authLoading, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  
  // Use custom hooks for data management
  const { products, loading: loadingProducts, updateProductQuantity } = useProducts(user?.id);
  const { sales, loading: loadingSales, recordSale, refetch: refetchSales } = useSales(user?.id);
  
  // Invoice dialog states
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);
  const [invoiceDialogOpen, setInvoiceDialogOpen] = useState(false);
  const [isManualInvoice, setIsManualInvoice] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      navigate("/auth");
    }
  }, [authLoading, isAuthenticated, navigate]);

  const handleSaleSubmit = async (saleData: {
    product_id: string;
    quantity_sold: number;
    unit_price: number;
    notes: string;
  }) => {
    setSubmitting(true);
    
    try {
      // Record the sale
      const saleResult = await recordSale(saleData);
      
      if (saleResult.success) {
        // Update product quantity
        const selectedProduct = products.find(p => p.id === saleData.product_id);
        if (selectedProduct) {
          await updateProductQuantity(
            saleData.product_id,
            selectedProduct.quantity - saleData.quantity_sold
          );
        }
        
        // Refresh sales data
        refetchSales();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleIssueInvoice = (sale: Sale) => {
    setSelectedSale(sale);
    setIsManualInvoice(false);
    setInvoiceDialogOpen(true);
  };

  const handleManualInvoice = () => {
    setSelectedSale(null);
    setIsManualInvoice(true);
    setInvoiceDialogOpen(true);
  };

  const calculateStats = () => {
    const totalSales = sales.length;
    const totalRevenue = sales.reduce((sum, sale) => sum + sale.total_amount, 0);
    const todaySales = sales.filter(sale => {
      const saleDate = new Date(sale.sale_date);
      const today = new Date();
      return saleDate.toDateString() === today.toDateString();
    }).length;

    return { totalSales, totalRevenue, todaySales };
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  const stats = calculateStats();
  const loading = loadingProducts || loadingSales;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <Button variant="ghost" size="sm" onClick={() => navigate("/")}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back
            </Button>
            <div>
              <h1 className="text-xl font-bold">Sales Management</h1>
              <p className="text-sm text-muted-foreground">Record sales and generate invoices</p>
            </div>
          </div>
          <div className="flex space-x-2">
            <Button variant="outline" onClick={handleManualInvoice}>
              <FileText className="h-4 w-4 mr-2" />
              Manual Invoice
            </Button>
            <Link to="/inventory">
              <Button variant="outline">
                <Package className="h-4 w-4 mr-2" />
                Manage Inventory
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Sales</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalSales}</div>
              <p className="text-xs text-muted-foreground">All time transactions</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">₦{stats.totalRevenue.toFixed(2)}</div>
              <p className="text-xs text-muted-foreground">Total earnings</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Today's Sales</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.todaySales}</div>
              <p className="text-xs text-muted-foreground">Sales today</p>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Sale Form */}
          <SaleForm 
            products={products}
            onSubmit={handleSaleSubmit}
            submitting={submitting}
          />

          {/* Sales History */}
          <Card>
            <CardHeader>
              <CardTitle>Recent Sales</CardTitle>
              <CardDescription>Your sales transaction history</CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : sales.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-muted-foreground mb-4">No sales recorded yet</p>
                  <p className="text-sm text-muted-foreground">
                    Record your first sale using the form on the left
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Product</TableHead>
                        <TableHead>Qty</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {sales.slice(0, 10).map((sale) => (
                        <TableRow key={sale.id}>
                          <TableCell>
                            <div>
                              <div className="font-medium">{sale.products.name}</div>
                              <div className="text-sm text-muted-foreground">
                                SKU: {sale.products.sku || 'N/A'}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="secondary">
                              {sale.quantity_sold}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="font-medium">₦{sale.total_amount.toFixed(2)}</div>
                            <div className="text-sm text-muted-foreground">
                              ₦{sale.unit_price.toFixed(2)} each
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="text-sm">
                              {format(new Date(sale.sale_date), "MMM dd, yyyy")}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {format(new Date(sale.sale_date), "HH:mm")}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleIssueInvoice(sale)}
                            >
                              <FileText className="h-4 w-4 mr-2" />
                              Invoice
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  
                  {sales.length > 10 && (
                    <div className="text-center">
                      <p className="text-sm text-muted-foreground">
                        Showing 10 of {sales.length} sales
                      </p>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Invoice Dialog */}
        <InvoiceDialog
          open={invoiceDialogOpen}
          onOpenChange={setInvoiceDialogOpen}
          sale={selectedSale}
          isManual={isManualInvoice}
        />
      </main>
    </div>
  );
};

export default Sales;
acfb