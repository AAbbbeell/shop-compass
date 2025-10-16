import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Scan } from "lucide-react";
import { Product } from "@/hooks/useProducts";
import { validateSaleForm } from "@/utils/validation";
import { useToast } from "@/hooks/use-toast";
import { BarcodeScanner } from "./BarcodeScanner";

interface SaleFormData {
  product_id: string;
  quantity_sold: string;
  unit_price: string;
  notes: string;
}

interface SaleFormProps {
  products: Product[];
  onSubmit: (data: {
    product_id: string;
    quantity_sold: number;
    unit_price: number;
    notes: string;
  }) => Promise<void>;
  submitting: boolean;
}

export const SaleForm: React.FC<SaleFormProps> = ({ products, onSubmit, submitting }) => {
  const { toast } = useToast();
  const [formData, setFormData] = useState<SaleFormData>({
    product_id: "",
    quantity_sold: "",
    unit_price: "",
    notes: ""
  });
  const [scannerOpen, setScannerOpen] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const parsedData = {
      product_id: formData.product_id,
      quantity_sold: parseInt(formData.quantity_sold) || 0,
      unit_price: parseFloat(formData.unit_price) || 0,
      notes: formData.notes
    };

    // Validate form data
    const validation = validateSaleForm(parsedData);
    if (!validation.isValid) {
      toast({
        title: "Validation Error",
        description: validation.errors.join(", "),
        variant: "destructive",
      });
      return;
    }

    // Check stock availability
    const selectedProduct = products.find(p => p.id === parsedData.product_id);
    if (!selectedProduct) {
      toast({
        title: "Error",
        description: "Please select a valid product",
        variant: "destructive",
      });
      return;
    }

    if (parsedData.quantity_sold > selectedProduct.quantity) {
      toast({
        title: "Insufficient Stock",
        description: `Available quantity: ${selectedProduct.quantity}`,
        variant: "destructive",
      });
      return;
    }

    await onSubmit(parsedData);
    
    // Reset form on success
    setFormData({
      product_id: "",
      quantity_sold: "",
      unit_price: "",
      notes: ""
    });
  };

  const handleProductSelect = (productId: string) => {
    const product = products.find(p => p.id === productId);
    if (product) {
      setFormData(prev => ({
        ...prev,
        product_id: productId,
        unit_price: (product.price || 0).toString()
      }));
    }
  };

  const handleBarcodeScan = (code: string) => {
    // Find product by SKU matching the scanned barcode
    const product = products.find(p => p.sku === code);
    
    if (product) {
      handleProductSelect(product.id);
      toast({
        title: "Product Found",
        description: `${product.name} selected`,
      });
    } else {
      toast({
        title: "Product Not Found",
        description: `No product found with barcode: ${code}`,
        variant: "destructive",
      });
    }
  };

  const selectedProduct = products.find(p => p.id === formData.product_id);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Record New Sale</CardTitle>
        <CardDescription>Add a new sale transaction to your records</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="product">Product *</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setScannerOpen(true)}
                disabled={submitting}
              >
                <Scan className="h-4 w-4 mr-2" />
                Scan Barcode
              </Button>
            </div>
            <Select value={formData.product_id} onValueChange={handleProductSelect}>
              <SelectTrigger>
                <SelectValue placeholder="Select a product" />
              </SelectTrigger>
              <SelectContent>
                {products.map((product) => (
                  <SelectItem key={product.id} value={product.id}>
                    {product.name} - Stock: {product.quantity}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedProduct && (
              <p className="text-sm text-muted-foreground">
                Available stock: {selectedProduct.quantity} units
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="quantity">Quantity Sold *</Label>
              <Input
                id="quantity"
                type="number"
                min="1"
                placeholder="Enter quantity"
                value={formData.quantity_sold}
                onChange={(e) => setFormData(prev => ({ ...prev, quantity_sold: e.target.value }))}
                disabled={submitting}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="price">Unit Price (₦) *</Label>
              <Input
                id="price"
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={formData.unit_price}
                onChange={(e) => setFormData(prev => ({ ...prev, unit_price: e.target.value }))}
                disabled={submitting}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Notes (Optional)</Label>
            <Textarea
              id="notes"
              placeholder="Add any additional notes about this sale"
              value={formData.notes}
              onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
              disabled={submitting}
              maxLength={500}
            />
            <p className="text-xs text-muted-foreground">
              {formData.notes.length}/500 characters
            </p>
          </div>

          {formData.quantity_sold && formData.unit_price && (
            <div className="p-4 bg-muted rounded-lg">
              <div className="flex justify-between items-center">
                <span className="font-medium">Total Amount:</span>
                <span className="text-lg font-bold">
                  ₦{(parseFloat(formData.unit_price) * parseInt(formData.quantity_sold) || 0).toFixed(2)}
                </span>
              </div>
            </div>
          )}

          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Record Sale
          </Button>
        </form>
      </CardContent>

      <BarcodeScanner
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScan={handleBarcodeScan}
      />
    </Card>
  );
};