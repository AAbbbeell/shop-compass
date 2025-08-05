import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Loader2, ArrowLeft, Plus, DollarSign, TrendingUp, Package, FileText } from "lucide-react";
import { format } from "date-fns";

interface Product {
  id: string;
  name: string;
  price: number;
  quantity: number;
  sku: string;
}

interface Sale {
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

const Sales = () => {
  const { user, loading, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const [products, setProducts] = useState<Product[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [loadingSales, setLoadingSales] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  
  const [formData, setFormData] = useState({
    product_id: "",
    quantity_sold: "",
    unit_price: "",
    notes: ""
  });

  useEffect(() => {
    if (!loading && !isAuthenticated) {
      navigate("/auth");
    }
  }, [loading, isAuthenticated, navigate]);

  useEffect(() => {
    if (isAuthenticated) {
      fetchProducts();
      fetchSales();
    }
  }, [isAuthenticated]);

  const fetchProducts = async () => {
    try {
      const { data, error } = await supabase
        .from("products")
        .select("*")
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
      setLoadingProducts(false);
    }
  };

  const fetchSales = async () => {
    try {
      const { data, error } = await supabase
        .from("sales")
        .select(`
          *,
          products (name, sku)
        `)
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
      setLoadingSales(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.product_id || !formData.quantity_sold || !formData.unit_price) {
      toast({
        title: "Error",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }

    const selectedProduct = products.find(p => p.id === formData.product_id);
    const quantitySold = parseInt(formData.quantity_sold);
    const unitPrice = parseFloat(formData.unit_price);

    if (!selectedProduct) {
      toast({
        title: "Error",
        description: "Please select a valid product",
        variant: "destructive",
      });
      return;
    }

    if (quantitySold > selectedProduct.quantity) {
      toast({
        title: "Error",
        description: `Insufficient stock. Available: ${selectedProduct.quantity}`,
        variant: "destructive",
      });
      return;
    }

    setSubmitting(true);

    try {
      // Record the sale
      const { error: saleError } = await supabase
        .from("sales")
        .insert({
          user_id: user?.id,
          product_id: formData.product_id,
          quantity_sold: quantitySold,
          unit_price: unitPrice,
          total_amount: quantitySold * unitPrice,
          notes: formData.notes
        });

      if (saleError) throw saleError;

      // Update product quantity
      const { error: updateError } = await supabase
        .from("products")
        .update({
          quantity: selectedProduct.quantity - quantitySold
        })
        .eq("id", formData.product_id);

      if (updateError) throw updateError;

      toast({
        title: "Success",
        description: "Sale recorded successfully",
      });

      // Reset form
      setFormData({
        product_id: "",
        quantity_sold: "",
        unit_price: "",
        notes: ""
      });

      // Refresh data
      fetchProducts();
      fetchSales();
    } catch (error) {
      console.error("Error recording sale:", error);
      toast({
        title: "Error",
        description: "Failed to record sale",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleProductSelect = (productId: string) => {
    const product = products.find(p => p.id === productId);
    if (product) {
      setFormData(prev => ({
        ...prev,
        product_id: productId,
        unit_price: product.price.toString()
      }));
    }
  };

  const handleIssueInvoice = (sale: Sale) => {
    const invoiceHtml = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Invoice #INV-${sale.id.slice(0, 8).toUpperCase()}</title>
    <style>
        body {
            font-family: Arial, sans-serif;
            line-height: 1.6;
            color: #333;
            max-width: 600px;
            margin: 0 auto;
            padding: 20px;
            background-color: #f9f9f9;
        }
        .invoice-container {
            background: white;
            padding: 30px;
            border-radius: 8px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        }
        .header {
            text-align: center;
            border-bottom: 2px solid #007bff;
            padding-bottom: 20px;
            margin-bottom: 30px;
        }
        .invoice-title {
            color: #007bff;
            font-size: 28px;
            font-weight: bold;
            margin: 0;
        }
        .invoice-info {
            display: flex;
            justify-content: space-between;
            margin-bottom: 30px;
        }
        .info-section h3 {
            color: #007bff;
            margin-bottom: 10px;
            font-size: 16px;
        }
        .details-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 30px;
        }
        .details-table th,
        .details-table td {
            padding: 12px;
            text-align: left;
            border-bottom: 1px solid #ddd;
        }
        .details-table th {
            background-color: #f8f9fa;
            color: #007bff;
            font-weight: bold;
        }
        .total-section {
            text-align: right;
            margin-top: 20px;
        }
        .total-amount {
            font-size: 24px;
            font-weight: bold;
            color: #007bff;
            background-color: #f8f9fa;
            padding: 15px;
            border-radius: 5px;
            display: inline-block;
        }
        .footer {
            text-align: center;
            margin-top: 40px;
            padding-top: 20px;
            border-top: 1px solid #ddd;
            color: #666;
            font-size: 14px;
        }
        .notes {
            background-color: #f8f9fa;
            padding: 15px;
            border-radius: 5px;
            margin-top: 20px;
        }
    </style>
</head>
<body>
    <div class="invoice-container">
        <div class="header">
            <h1 class="invoice-title">INVOICE</h1>
            <p>Invoice #: INV-${sale.id.slice(0, 8).toUpperCase()}</p>
        </div>
        
        <div class="invoice-info">
            <div class="info-section">
                <h3>Invoice Date</h3>
                <p>${format(new Date(sale.sale_date), "MMMM dd, yyyy")}</p>
                <p>${format(new Date(sale.sale_date), "HH:mm")}</p>
            </div>
            <div class="info-section">
                <h3>Transaction ID</h3>
                <p>${sale.id.slice(0, 13).toUpperCase()}</p>
            </div>
        </div>
        
        <table class="details-table">
            <thead>
                <tr>
                    <th>Product</th>
                    <th>SKU</th>
                    <th>Quantity</th>
                    <th>Unit Price</th>
                    <th>Total</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td><strong>${sale.products.name}</strong></td>
                    <td>${sale.products.sku || 'N/A'}</td>
                    <td>${sale.quantity_sold}</td>
                    <td>$${sale.unit_price.toFixed(2)}</td>
                    <td><strong>$${sale.total_amount.toFixed(2)}</strong></td>
                </tr>
            </tbody>
        </table>
        
        <div class="total-section">
            <div class="total-amount">
                Total Amount: $${sale.total_amount.toFixed(2)}
            </div>
        </div>
        
        ${sale.notes ? `
        <div class="notes">
            <h3 style="color: #007bff; margin-bottom: 10px;">Notes</h3>
            <p>${sale.notes}</p>
        </div>
        ` : ''}
        
        <div class="footer">
            <p>Thank you for your business!</p>
            <p>This invoice was generated on ${format(new Date(), "MMMM dd, yyyy 'at' HH:mm")}</p>
        </div>
    </div>
</body>
</html>
    `.trim();

    const blob = new Blob([invoiceHtml], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `invoice-${sale.id.slice(0, 8)}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    toast({
      title: "Success",
      description: "Email-formatted invoice generated and downloaded",
    });
  };

  if (loading || loadingProducts) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  const totalSales = sales.reduce((sum, sale) => sum + sale.total_amount, 0);
  const totalQuantitySold = sales.reduce((sum, sale) => sum + sale.quantity_sold, 0);

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <div className=" items-center space-x-4">
            <Link to="/">
              <Button variant="ghost" size="sm">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back
              </Button>
            </Link>
            <div className="flex items-center space-x-2">
              <h1 className="text-xl font-bold">Sales Management</h1>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Sales</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">${totalSales.toFixed(2)}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Items Sold</CardTitle>
              <Package className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalQuantitySold}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Transactions</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{sales.length}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Avg Sale Value</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                ${sales.length > 0 ? (totalSales / sales.length).toFixed(2) : "0.00"}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Plus className="h-5 w-5 mr-2" />
                Record New Sale
              </CardTitle>
              <CardDescription>
                Record a new sales transaction
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="product">Product *</Label>
                  <Select
                    value={formData.product_id}
                    onValueChange={handleProductSelect}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select a product" />
                    </SelectTrigger>
                    <SelectContent>
                      {products.map((product) => (
                        <SelectItem key={product.id} value={product.id}>
                          {product.name} - ${product.price} (Stock: {product.quantity})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="quantity_sold">Quantity Sold *</Label>
                  <Input
                    id="quantity_sold"
                    type="number"
                    min="1"
                    value={formData.quantity_sold}
                    onChange={(e) => setFormData(prev => ({ ...prev, quantity_sold: e.target.value }))}
                    placeholder="Enter quantity"
                  />
                </div>

                <div>
                  <Label htmlFor="unit_price">Unit Price *</Label>
                  <Input
                    id="unit_price"
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.unit_price}
                    onChange={(e) => setFormData(prev => ({ ...prev, unit_price: e.target.value }))}
                    placeholder="0.00"
                  />
                </div>

                <div>
                  <Label htmlFor="notes">Notes</Label>
                  <Textarea
                    id="notes"
                    value={formData.notes}
                    onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                    placeholder="Optional notes about this sale"
                  />
                </div>

                {formData.quantity_sold && formData.unit_price && (
                  <div className="p-4 bg-muted rounded-lg">
                    <p className="text-sm text-muted-foreground">Total Amount:</p>
                    <p className="text-lg font-semibold">
                      ${(parseInt(formData.quantity_sold || "0") * parseFloat(formData.unit_price || "0")).toFixed(2)}
                    </p>
                  </div>
                )}

                <Button type="submit" className="w-full" disabled={submitting}>
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Recording Sale...
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4 mr-2" />
                      Record Sale
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent Sales</CardTitle>
              <CardDescription>
                Your latest sales transactions
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loadingSales ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : sales.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">
                  No sales recorded yet
                </p>
              ) : (
                <div className="space-y-4 max-h-96 overflow-y-auto">
                  {sales.slice(0, 10).map((sale) => (
                    <div key={sale.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div>
                        <p className="font-medium">{sale.products.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {format(new Date(sale.sale_date), "MMM dd, yyyy 'at' HH:mm")}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          Qty: {sale.quantity_sold} × ${sale.unit_price}
                        </p>
                      </div>
                      <Badge variant="secondary">
                        ${sale.total_amount.toFixed(2)}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {sales.length > 0 && (
          <Card className="mt-8">
            <CardHeader>
              <CardTitle>All Sales</CardTitle>
              <CardDescription>
                Complete sales transaction history
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Product</TableHead>
                    <TableHead>SKU</TableHead>
                    <TableHead>Quantity</TableHead>
                    <TableHead>Unit Price</TableHead>
                    <TableHead>Total</TableHead>
                    <TableHead>Notes</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sales.map((sale) => (
                    <TableRow key={sale.id}>
                      <TableCell>
                        {format(new Date(sale.sale_date), "MMM dd, yyyy HH:mm")}
                      </TableCell>
                      <TableCell className="font-medium">{sale.products.name}</TableCell>
                      <TableCell>{sale.products.sku || "-"}</TableCell>
                      <TableCell>{sale.quantity_sold}</TableCell>
                      <TableCell>${sale.unit_price.toFixed(2)}</TableCell>
                      <TableCell className="font-medium">${sale.total_amount.toFixed(2)}</TableCell>
                      <TableCell>{sale.notes || "-"}</TableCell>
                      <TableCell>
                        <Button
                          size="sm"
                          variant="outline"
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
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
};

export default Sales;

//DAY1
//DAY2
//DAY3
//DAY4
//DAY5