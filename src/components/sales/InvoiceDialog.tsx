import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Download, Eye, Plus, Trash2 } from "lucide-react";
import { Sale } from "@/hooks/useSales";
import { InvoiceService, InvoiceData, InvoiceItem } from "@/services/invoiceService";
import { validateInvoiceData } from "@/utils/validation";
import { useToast } from "@/hooks/use-toast";

interface InvoiceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sale?: Sale | null;
  isManual?: boolean;
}

export const InvoiceDialog: React.FC<InvoiceDialogProps> = ({ 
  open, 
  onOpenChange, 
  sale, 
  isManual = false 
}) => {
  const { toast } = useToast();
  const [invoiceData, setInvoiceData] = useState<InvoiceData>({
    invoiceNumber: sale ? `INV-${sale.id.slice(0, 8).toUpperCase()}` : `INV-${Date.now()}`,
    companyName: "Your Company",
    companyAddress: "123 Business St, City, State 12345",
    companyEmail: "contact@yourcompany.com",
    customerName: "",
    customerEmail: "",
    notes: sale?.notes || "",
    thankYouMessage: "Thank you for your business!"
  });

  const [manualItems, setManualItems] = useState<InvoiceItem[]>([{
    id: "1",
    productName: "",
    sku: "",
    quantity: 1,
    unitPrice: 0,
    total: 0
  }]);

  const updateInvoiceData = (field: keyof InvoiceData, value: string) => {
    setInvoiceData(prev => ({ ...prev, [field]: value }));
  };

  const addManualItem = () => {
    const newItem: InvoiceItem = {
      id: Date.now().toString(),
      productName: "",
      sku: "",
      quantity: 1,
      unitPrice: 0,
      total: 0
    };
    setManualItems(prev => [...prev, newItem]);
  };

  const removeManualItem = (id: string) => {
    if (manualItems.length > 1) {
      setManualItems(prev => prev.filter(item => item.id !== id));
    }
  };

  const updateManualItem = (id: string, field: keyof InvoiceItem, value: string | number) => {
    setManualItems(prev => prev.map(item => {
      if (item.id === id) {
        const updated = { ...item, [field]: value };
        if (field === 'quantity' || field === 'unitPrice') {
          updated.total = updated.quantity * updated.unitPrice;
        }
        return updated;
      }
      return item;
    }));
  };

  const handleGenerateInvoice = (action: 'preview' | 'download') => {
    try {
      // Validate invoice data
      const validation = validateInvoiceData(invoiceData);
      if (!validation.isValid) {
        toast({
          title: "Validation Error",
          description: validation.errors.join(", "),
          variant: "destructive",
        });
        return;
      }

      let htmlContent: string;
      let filename: string;

      if (isManual) {
        // Validate manual items
        const validItems = manualItems.filter(item => 
          item.productName.trim() && item.quantity > 0 && item.unitPrice > 0
        );

        if (validItems.length === 0) {
          toast({
            title: "Error", 
            description: "Please add at least one valid item",
            variant: "destructive",
          });
          return;
        }

        htmlContent = InvoiceService.generateManualInvoiceHtml(invoiceData, validItems);
        filename = `manual-invoice-${invoiceData.invoiceNumber}.html`;
      } else if (sale) {
        htmlContent = InvoiceService.generateSaleInvoiceHtml(sale, invoiceData);
        filename = `invoice-${invoiceData.invoiceNumber}.html`;
      } else {
        toast({
          title: "Error",
          description: "No sale data available",
          variant: "destructive",
        });
        return;
      }

      if (action === 'preview') {
        InvoiceService.openInvoicePreview(htmlContent);
      } else {
        InvoiceService.downloadInvoice(htmlContent, filename);
      }

      toast({
        title: "Success",
        description: `Invoice ${action === 'preview' ? 'opened' : 'downloaded'} successfully`,
      });

    } catch (error) {
      console.error('Error generating invoice:', error);
      toast({
        title: "Error",
        description: "Failed to generate invoice",
        variant: "destructive",
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {isManual ? "Create Manual Invoice" : "Generate Invoice"}
          </DialogTitle>
          <DialogDescription>
            {isManual 
              ? "Create a custom invoice with multiple items"
              : "Generate an invoice for this sale"
            }
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-6">
          {/* Company Information */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium">Company Information</h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="invoiceNumber">Invoice Number</Label>
                <Input
                  id="invoiceNumber"
                  value={invoiceData.invoiceNumber}
                  onChange={(e) => updateInvoiceData('invoiceNumber', e.target.value)}
                  maxLength={50}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="companyName">Company Name</Label>
                <Input
                  id="companyName"
                  value={invoiceData.companyName}
                  onChange={(e) => updateInvoiceData('companyName', e.target.value)}
                  maxLength={100}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="companyAddress">Company Address</Label>
              <Textarea
                id="companyAddress"
                value={invoiceData.companyAddress}
                onChange={(e) => updateInvoiceData('companyAddress', e.target.value)}
                maxLength={200}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="companyEmail">Company Email</Label>
              <Input
                id="companyEmail"
                type="email"
                value={invoiceData.companyEmail}
                onChange={(e) => updateInvoiceData('companyEmail', e.target.value)}
                maxLength={100}
              />
            </div>
          </div>

          {/* Customer Information */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium">Customer Information (Optional)</h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="customerName">Customer Name</Label>
                <Input
                  id="customerName"
                  value={invoiceData.customerName}
                  onChange={(e) => updateInvoiceData('customerName', e.target.value)}
                  maxLength={100}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="customerEmail">Customer Email</Label>
                <Input
                  id="customerEmail"
                  type="email"
                  value={invoiceData.customerEmail}
                  onChange={(e) => updateInvoiceData('customerEmail', e.target.value)}
                  maxLength={100}
                />
              </div>
            </div>
          </div>

          {/* Manual Items (only for manual invoices) */}
          {isManual && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-medium">Invoice Items</h3>
                <Button type="button" onClick={addManualItem} size="sm">
                  <Plus className="h-4 w-4 mr-2" />
                  Add Item
                </Button>
              </div>
              {manualItems.map((item, index) => (
                <div key={item.id} className="p-4 border rounded-lg space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">Item {index + 1}</span>
                    {manualItems.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removeManualItem(item.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      placeholder="Product name"
                      value={item.productName}
                      onChange={(e) => updateManualItem(item.id, 'productName', e.target.value)}
                      maxLength={100}
                    />
                    <Input
                      placeholder="SKU"
                      value={item.sku}
                      onChange={(e) => updateManualItem(item.id, 'sku', e.target.value)}
                      maxLength={50}
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <Input
                      type="number"
                      placeholder="Qty"
                      min="1"
                      value={item.quantity}
                      onChange={(e) => updateManualItem(item.id, 'quantity', parseInt(e.target.value) || 0)}
                    />
                    <Input
                      type="number"
                      placeholder="Price"
                      step="0.01"
                      min="0"
                      value={item.unitPrice}
                      onChange={(e) => updateManualItem(item.id, 'unitPrice', parseFloat(e.target.value) || 0)}
                    />
                    <Input
                      placeholder="Total"
                      value={`₦${item.total.toFixed(2)}`}
                      readOnly
                      className="bg-muted"
                    />
                  </div>
                </div>
              ))}
              <div className="text-right">
                <span className="text-lg font-bold">
                  Grand Total: ₦{manualItems.reduce((sum, item) => sum + item.total, 0).toFixed(2)}
                </span>
              </div>
            </div>
          )}

          {/* Additional Notes */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium">Additional Information</h3>
            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                placeholder="Add any additional notes..."
                value={invoiceData.notes}
                onChange={(e) => updateInvoiceData('notes', e.target.value)}
                maxLength={1000}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="thankYouMessage">Thank You Message</Label>
              <Input
                id="thankYouMessage"
                value={invoiceData.thankYouMessage}
                onChange={(e) => updateInvoiceData('thankYouMessage', e.target.value)}
                maxLength={200}
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex justify-end space-x-2">
            <Button variant="outline" onClick={() => handleGenerateInvoice('preview')}>
              <Eye className="h-4 w-4 mr-2" />
              Preview
            </Button>
            <Button onClick={() => handleGenerateInvoice('download')}>
              <Download className="h-4 w-4 mr-2" />
              Download
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};