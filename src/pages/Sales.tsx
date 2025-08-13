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
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Loader2, ArrowLeft, Plus, DollarSign, TrendingUp, Package, FileText, Download, Eye } from "lucide-react";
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

  // Invoice editor states
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);
  const [isManualInvoice, setIsManualInvoice] = useState(false);
  const [invoiceData, setInvoiceData] = useState({
    invoiceNumber: "",
    companyName: "Your Company",
    companyAddress: "123 Business St, City, State 12345",
    companyEmail: "contact@yourcompany.com",
    customerName: "",
    customerEmail: "",
    notes: "",
    thankYouMessage: "Thank you for your business!"
  });

  const [manualInvoiceItems, setManualInvoiceItems] = useState([{
    id: "1",
    productName: "",
    sku: "",
    quantity: 1,
    unitPrice: 0,
    total: 0
  }]);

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
    // Initialize invoice data with sale information
    setInvoiceData({
      invoiceNumber: `INV-${sale.id.slice(0, 8).toUpperCase()}`,
      companyName: "Your Company",
      companyAddress: "123 Business St, City, State 12345",
      companyEmail: "contact@yourcompany.com",
      customerName: "",
      customerEmail: "",
      notes: sale.notes || "",
      thankYouMessage: "Thank you for your business!"
    });
    setSelectedSale(sale);
  };

  const generateInvoiceHtml = (sale: Sale, invoiceData: any) => {
    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Invoice #${invoiceData.invoiceNumber}</title>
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
        .company-info {
            text-align: left;
            margin-bottom: 20px;
        }
        .company-info h2 {
            color: #007bff;
            margin-bottom: 5px;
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
        <div class="company-info">
            <h2>${invoiceData.companyName}</h2>
            <p>${invoiceData.companyAddress}</p>
            <p>Email: ${invoiceData.companyEmail}</p>
        </div>
        
        <div class="header">
            <h1 class="invoice-title">INVOICE</h1>
            <p>Invoice #: ${invoiceData.invoiceNumber}</p>
        </div>
        
        <div class="invoice-info">
            <div class="info-section">
                <h3>Invoice Date</h3>
                <p>${format(new Date(sale.sale_date), "MMMM dd, yyyy")}</p>
                <p>${format(new Date(sale.sale_date), "HH:mm")}</p>
            </div>
            <div class="info-section">
                <h3>Bill To</h3>
                ${invoiceData.customerName ? `<p><strong>${invoiceData.customerName}</strong></p>` : ''}
                ${invoiceData.customerEmail ? `<p>${invoiceData.customerEmail}</p>` : ''}
                <p>Transaction ID: ${sale.id.slice(0, 13).toUpperCase()}</p>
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
                    <td>₦${sale.unit_price.toFixed(2)}</td>
                    <td><strong>₦${sale.total_amount.toFixed(2)}</strong></td>
                </tr>
            </tbody>
        </table>
        
        <div class="total-section">
            <div class="total-amount">
                Total Amount: ₦${sale.total_amount.toFixed(2)}
            </div>
        </div>
        
        ${invoiceData.notes ? `
        <div class="notes">
            <h3 style="color: #007bff; margin-bottom: 10px;">Notes</h3>
            <p>${invoiceData.notes}</p>
        </div>
        ` : ''}
        
        <div class="footer">
            <p>${invoiceData.thankYouMessage}</p>
            <p>This invoice was generated on ${format(new Date(), "MMMM dd, yyyy 'at' HH:mm")}</p>
        </div>
    </div>
</body>
</html>
    `.trim();
  };

  const generateManualInvoiceHtml = (invoiceData: any, items: any[]) => {
    const totalAmount = items.reduce((sum, item) => sum + item.total, 0);
    
    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Invoice #${invoiceData.invoiceNumber}</title>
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
        .company-info {
            text-align: left;
            margin-bottom: 20px;
        }
        .company-info h2 {
            color: #007bff;
            margin-bottom: 5px;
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
        <div class="company-info">
            <h2>${invoiceData.companyName}</h2>
            <p>${invoiceData.companyAddress}</p>
            <p>Email: ${invoiceData.companyEmail}</p>
        </div>
        
        <div class="header">
            <h1 class="invoice-title">INVOICE</h1>
            <p>Invoice #: ${invoiceData.invoiceNumber}</p>
        </div>
        
        <div class="invoice-info">
            <div class="info-section">
                <h3>Invoice Date</h3>
                <p>${format(new Date(), "MMMM dd, yyyy")}</p>
                <p>${format(new Date(), "HH:mm")}</p>
            </div>
            <div class="info-section">
                <h3>Bill To</h3>
                ${invoiceData.customerName ? `<p><strong>${invoiceData.customerName}</strong></p>` : '<p>Customer Name</p>'}
                ${invoiceData.customerEmail ? `<p>${invoiceData.customerEmail}</p>` : ''}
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
                ${items.map(item => `
                    <tr>
                        <td><strong>${item.productName || 'Product Name'}</strong></td>
                        <td>${item.sku || 'N/A'}</td>
                        <td>${item.quantity}</td>
                         <td>₦${item.unitPrice.toFixed(2)}</td>
                         <td><strong>₦${item.total.toFixed(2)}</strong></td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
        
        <div class="total-section">
            <div class="total-amount">
                Total Amount: ₦${totalAmount.toFixed(2)}
            </div>
        </div>
        
        ${invoiceData.notes ? `
        <div class="notes">
            <h3 style="color: #007bff; margin-bottom: 10px;">Notes</h3>
            <p>${invoiceData.notes}</p>
        </div>
        ` : ''}
        
        <div class="footer">
            <p>${invoiceData.thankYouMessage}</p>
            <p>This invoice was generated on ${format(new Date(), "MMMM dd, yyyy 'at' HH:mm")}</p>
        </div>
    </div>
</body>
</html>
    `.trim();
  };

  const updateManualInvoiceItem = (index: number, field: string, value: any) => {
    setManualInvoiceItems(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      
      // Update total when quantity or unit price changes
      if (field === 'quantity' || field === 'unitPrice') {
        updated[index].total = updated[index].quantity * updated[index].unitPrice;
      }
      
      return updated;
    });
  };

  const addManualInvoiceItem = () => {
    setManualInvoiceItems(prev => [...prev, {
      id: Date.now().toString(),
      productName: "",
      sku: "",
      quantity: 1,
      unitPrice: 0,
      total: 0
    }]);
  };

  const removeManualInvoiceItem = (index: number) => {
    if (manualInvoiceItems.length > 1) {
      setManualInvoiceItems(prev => prev.filter((_, i) => i !== index));
    }
  };

  const downloadInvoice = () => {
    let invoiceHtml;
    
    if (selectedSale) {
      invoiceHtml = generateInvoiceHtml(selectedSale, invoiceData);
    } else {
      invoiceHtml = generateManualInvoiceHtml(invoiceData, manualInvoiceItems);
    }
    
    const blob = new Blob([invoiceHtml], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `invoice-${invoiceData.invoiceNumber.replace('#', '').replace('INV-', '')}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    toast({
      title: "Success",
      description: "Email-formatted invoice generated and downloaded",
    });
    
    setSelectedSale(null);
    setIsManualInvoice(false);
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
          <div className="flex items-center space-x-4">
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
          <Button 
            onClick={() => {
              setIsManualInvoice(true);
              setInvoiceData({
                invoiceNumber: `INV-${Date.now().toString().slice(-6)}`,
                companyName: "Your Company",
                companyAddress: "123 Business St, City, State 12345",
                companyEmail: "contact@yourcompany.com",
                customerName: "",
                customerEmail: "",
                notes: "",
                thankYouMessage: "Thank you for your business!"
              });
              setManualInvoiceItems([{
                id: "1",
                productName: "",
                sku: "",
                quantity: 1,
                unitPrice: 0,
                total: 0
              }]);
            }}
            className="flex items-center"
          >
            <FileText className="h-4 w-4 mr-2" />
            Generate Manual Invoice
          </Button>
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
              <div className="text-2xl font-bold">₦{totalSales.toFixed(2)}</div>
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
                ₦{sales.length > 0 ? (totalSales / sales.length).toFixed(2) : "0.00"}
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
                          {product.name} - ₦{product.price} (Stock: {product.quantity})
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
                      ₦{(parseInt(formData.quantity_sold || "0") * parseFloat(formData.unit_price || "0")).toFixed(2)}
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
                          Qty: {sale.quantity_sold} × ₦{sale.unit_price}
                        </p>
                      </div>
                      <Badge variant="secondary">
                        ₦{sale.total_amount.toFixed(2)}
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
                      <TableCell>₦{sale.unit_price.toFixed(2)}</TableCell>
                      <TableCell className="font-medium">₦{sale.total_amount.toFixed(2)}</TableCell>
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

      {/* Invoice Editor Dialog */}
      <Dialog open={selectedSale !== null || isManualInvoice} onOpenChange={() => {
        setSelectedSale(null);
        setIsManualInvoice(false);
      }}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{isManualInvoice ? "Create Manual Invoice" : "Edit Invoice"}</DialogTitle>
            <DialogDescription>
              {isManualInvoice ? "Create a custom invoice from scratch" : "Customize your invoice details before downloading"}
            </DialogDescription>
          </DialogHeader>
          
          {(selectedSale || isManualInvoice) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Left side - Edit form */}
              <div className="space-y-4">
                <div>
                  <Label htmlFor="invoiceNumber">Invoice Number</Label>
                  <Input
                    id="invoiceNumber"
                    value={invoiceData.invoiceNumber}
                    onChange={(e) => setInvoiceData(prev => ({ ...prev, invoiceNumber: e.target.value }))}
                  />
                </div>
                
                <div>
                  <Label htmlFor="companyName">Company Name</Label>
                  <Input
                    id="companyName"
                    value={invoiceData.companyName}
                    onChange={(e) => setInvoiceData(prev => ({ ...prev, companyName: e.target.value }))}
                  />
                </div>
                
                <div>
                  <Label htmlFor="companyAddress">Company Address</Label>
                  <Textarea
                    id="companyAddress"
                    value={invoiceData.companyAddress}
                    onChange={(e) => setInvoiceData(prev => ({ ...prev, companyAddress: e.target.value }))}
                    rows={2}
                  />
                </div>
                
                <div>
                  <Label htmlFor="companyEmail">Company Email</Label>
                  <Input
                    id="companyEmail"
                    type="email"
                    value={invoiceData.companyEmail}
                    onChange={(e) => setInvoiceData(prev => ({ ...prev, companyEmail: e.target.value }))}
                  />
                </div>
                
                <div>
                  <Label htmlFor="customerName">Customer Name</Label>
                  <Input
                    id="customerName"
                    value={invoiceData.customerName}
                    onChange={(e) => setInvoiceData(prev => ({ ...prev, customerName: e.target.value }))}
                    placeholder="Enter customer name (optional)"
                  />
                </div>
                
                <div>
                  <Label htmlFor="customerEmail">Customer Email</Label>
                  <Input
                    id="customerEmail"
                    type="email"
                    value={invoiceData.customerEmail}
                    onChange={(e) => setInvoiceData(prev => ({ ...prev, customerEmail: e.target.value }))}
                    placeholder="Enter customer email (optional)"
                  />
                </div>

                {/* Manual Invoice Items Section */}
                {isManualInvoice && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <Label>Invoice Items</Label>
                      <Button 
                        type="button" 
                        size="sm" 
                        onClick={addManualInvoiceItem}
                        variant="outline"
                      >
                        <Plus className="h-4 w-4 mr-2" />
                        Add Item
                      </Button>
                    </div>
                    
                    {manualInvoiceItems.map((item, index) => (
                      <div key={item.id} className="border rounded-lg p-4 space-y-3">
                        <div className="flex justify-between items-center">
                          <span className="text-sm font-medium">Item {index + 1}</span>
                          {manualInvoiceItems.length > 1 && (
                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              onClick={() => removeManualInvoiceItem(index)}
                            >
                              Remove
                            </Button>
                          )}
                        </div>
                        
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <Label>Product Name</Label>
                            <Input
                              value={item.productName}
                              onChange={(e) => updateManualInvoiceItem(index, "productName", e.target.value)}
                              placeholder="Product name"
                            />
                          </div>
                          <div>
                            <Label>SKU</Label>
                            <Input
                              value={item.sku}
                              onChange={(e) => updateManualInvoiceItem(index, "sku", e.target.value)}
                              placeholder="SKU (optional)"
                            />
                          </div>
                        </div>
                        
                        <div className="grid grid-cols-3 gap-2">
                          <div>
                            <Label>Quantity</Label>
                            <Input
                              type="number"
                              min="1"
                              value={item.quantity}
                              onChange={(e) => updateManualInvoiceItem(index, "quantity", parseInt(e.target.value) || 1)}
                            />
                          </div>
                          <div>
                            <Label>Unit Price</Label>
                            <Input
                              type="number"
                              step="0.01"
                              min="0"
                              value={item.unitPrice}
                              onChange={(e) => updateManualInvoiceItem(index, "unitPrice", parseFloat(e.target.value) || 0)}
                            />
                          </div>
                          <div>
                            <Label>Total</Label>
                            <Input
                              value={`₦${item.total.toFixed(2)}`}
                              disabled
                              className="bg-muted"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                    
                    <div className="p-3 bg-muted rounded-lg">
                      <div className="flex justify-between items-center">
                        <span className="font-medium">Grand Total:</span>
                        <span className="text-lg font-bold">
                          ₦{manualInvoiceItems.reduce((sum, item) => sum + item.total, 0).toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
                
                <div>
                  <Label htmlFor="invoiceNotes">Invoice Notes</Label>
                  <Textarea
                    id="invoiceNotes"
                    value={invoiceData.notes}
                    onChange={(e) => setInvoiceData(prev => ({ ...prev, notes: e.target.value }))}
                    placeholder="Additional notes for the invoice"
                    rows={3}
                  />
                </div>
                
                <div>
                  <Label htmlFor="thankYouMessage">Thank You Message</Label>
                  <Input
                    id="thankYouMessage"
                    value={invoiceData.thankYouMessage}
                    onChange={(e) => setInvoiceData(prev => ({ ...prev, thankYouMessage: e.target.value }))}
                  />
                </div>
                
                <div className="flex gap-2 pt-4">
                  <Button onClick={downloadInvoice} className="flex-1">
                    <Download className="h-4 w-4 mr-2" />
                    Download Invoice
                  </Button>
                  <Button variant="outline" onClick={() => {
                    setSelectedSale(null);
                    setIsManualInvoice(false);
                  }}>
                    Cancel
                  </Button>
                </div>
              </div>
              
              {/* Right side - Preview */}
              <div className="border rounded-lg p-4 bg-muted/30">
                <div className="flex items-center mb-4">
                  <Eye className="h-4 w-4 mr-2" />
                  <span className="font-medium">Preview</span>
                </div>
                <div 
                  className="bg-white rounded border shadow-sm max-h-96 overflow-y-auto text-xs"
                  dangerouslySetInnerHTML={{ 
                    __html: selectedSale 
                      ? generateInvoiceHtml(selectedSale, invoiceData) 
                      : generateManualInvoiceHtml(invoiceData, manualInvoiceItems)
                  }}
                />
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Sales;
//DAY1
//DAY2
//DAY3
//DAY4
//DAY5
//DAY6
//DAY7
//DAY8
//DAY9
//day10
//day1
//day2
//day3
//day4
//day5