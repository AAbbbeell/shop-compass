import { format } from "date-fns";
import { sanitizeString, validateInvoiceData, InvoiceDataValidation } from "@/utils/validation";

export interface InvoiceItem {
  id: string;
  productName: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface InvoiceData extends InvoiceDataValidation {
  thankYouMessage: string;
}

export class InvoiceService {
  private static sanitizeInvoiceData(data: InvoiceData): InvoiceData {
    return {
      invoiceNumber: sanitizeString(data.invoiceNumber),
      companyName: sanitizeString(data.companyName),
      companyAddress: sanitizeString(data.companyAddress),
      companyEmail: sanitizeString(data.companyEmail),
      customerName: data.customerName ? sanitizeString(data.customerName) : '',
      customerEmail: data.customerEmail ? sanitizeString(data.customerEmail) : '',
      notes: data.notes ? sanitizeString(data.notes) : '',
      thankYouMessage: sanitizeString(data.thankYouMessage)
    };
  }

  private static getInvoiceStyles(): string {
    return `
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
    `;
  }

  static generateSaleInvoiceHtml(
    sale: {
      id: string;
      quantity_sold: number;
      unit_price: number;
      total_amount: number;
      sale_date: string;
      products: { name: string; sku: string };
    },
    invoiceData: InvoiceData
  ): string {
    // Validate invoice data
    const validation = validateInvoiceData(invoiceData);
    if (!validation.isValid) {
      throw new Error(`Invalid invoice data: ${validation.errors.join(', ')}`);
    }

    const sanitizedData = this.sanitizeInvoiceData(invoiceData);
    const saleDate = new Date(sale.sale_date);

    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Invoice #${sanitizedData.invoiceNumber}</title>
    <style>${this.getInvoiceStyles()}</style>
</head>
<body>
    <div class="invoice-container">
        <div class="company-info">
            <h2>${sanitizedData.companyName}</h2>
            <p>${sanitizedData.companyAddress}</p>
            <p>Email: ${sanitizedData.companyEmail}</p>
        </div>
        
        <div class="header">
            <h1 class="invoice-title">INVOICE</h1>
            <p>Invoice #: ${sanitizedData.invoiceNumber}</p>
        </div>
        
        <div class="invoice-info">
            <div class="info-section">
                <h3>Invoice Date</h3>
                <p>${format(saleDate, "MMMM dd, yyyy")}</p>
                <p>${format(saleDate, "HH:mm")}</p>
            </div>
            <div class="info-section">
                <h3>Bill To</h3>
                ${sanitizedData.customerName ? `<p><strong>${sanitizedData.customerName}</strong></p>` : ''}
                ${sanitizedData.customerEmail ? `<p>${sanitizedData.customerEmail}</p>` : ''}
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
                    <td><strong>${sanitizeString(sale.products.name)}</strong></td>
                    <td>${sanitizeString(sale.products.sku || 'N/A')}</td>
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
        
        ${sanitizedData.notes ? `
        <div class="notes">
            <h3 style="color: #007bff; margin-bottom: 10px;">Notes</h3>
            <p>${sanitizedData.notes}</p>
        </div>
        ` : ''}
        
        <div class="footer">
            <p>${sanitizedData.thankYouMessage}</p>
            <p>This invoice was generated on ${format(new Date(), "MMMM dd, yyyy 'at' HH:mm")}</p>
        </div>
    </div>
</body>
</html>
    `.trim();
  }

  static generateManualInvoiceHtml(invoiceData: InvoiceData, items: InvoiceItem[]): string {
    // Validate invoice data
    const validation = validateInvoiceData(invoiceData);
    if (!validation.isValid) {
      throw new Error(`Invalid invoice data: ${validation.errors.join(', ')}`);
    }

    if (!items || items.length === 0) {
      throw new Error('Invoice must contain at least one item');
    }

    const sanitizedData = this.sanitizeInvoiceData(invoiceData);
    const totalAmount = items.reduce((sum, item) => sum + (item.total || 0), 0);

    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Invoice #${sanitizedData.invoiceNumber}</title>
    <style>${this.getInvoiceStyles()}</style>
</head>
<body>
    <div class="invoice-container">
        <div class="company-info">
            <h2>${sanitizedData.companyName}</h2>
            <p>${sanitizedData.companyAddress}</p>
            <p>Email: ${sanitizedData.companyEmail}</p>
        </div>
        
        <div class="header">
            <h1 class="invoice-title">INVOICE</h1>
            <p>Invoice #: ${sanitizedData.invoiceNumber}</p>
        </div>
        
        <div class="invoice-info">
            <div class="info-section">
                <h3>Invoice Date</h3>
                <p>${format(new Date(), "MMMM dd, yyyy")}</p>
                <p>${format(new Date(), "HH:mm")}</p>
            </div>
            <div class="info-section">
                <h3>Bill To</h3>
                ${sanitizedData.customerName ? `<p><strong>${sanitizedData.customerName}</strong></p>` : ''}
                ${sanitizedData.customerEmail ? `<p>${sanitizedData.customerEmail}</p>` : ''}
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
                    <td><strong>${sanitizeString(item.productName)}</strong></td>
                    <td>${sanitizeString(item.sku || 'N/A')}</td>
                    <td>${item.quantity}</td>
                    <td>₦${(item.unitPrice || 0).toFixed(2)}</td>
                    <td><strong>₦${(item.total || 0).toFixed(2)}</strong></td>
                </tr>
                `).join('')}
            </tbody>
        </table>
        
        <div class="total-section">
            <div class="total-amount">
                Total Amount: ₦${totalAmount.toFixed(2)}
            </div>
        </div>
        
        ${sanitizedData.notes ? `
        <div class="notes">
            <h3 style="color: #007bff; margin-bottom: 10px;">Notes</h3>
            <p>${sanitizedData.notes}</p>
        </div>
        ` : ''}
        
        <div class="footer">
            <p>${sanitizedData.thankYouMessage}</p>
            <p>This invoice was generated on ${format(new Date(), "MMMM dd, yyyy 'at' HH:mm")}</p>
        </div>
    </div>
</body>
</html>
    `.trim();
  }

  static downloadInvoice(htmlContent: string, filename: string): void {
    const blob = new Blob([htmlContent], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  static openInvoicePreview(htmlContent: string): void {
    const newWindow = window.open('', '_blank');
    if (newWindow) {
      newWindow.document.write(htmlContent);
      newWindow.document.close();
    }
  }
}