import DOMPurify from 'dompurify';

// Input validation utilities
export const validateEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

export const validatePositiveNumber = (value: number): boolean => {
  return typeof value === 'number' && value > 0 && isFinite(value);
};

export const validateInteger = (value: number): boolean => {
  return Number.isInteger(value) && value >= 0;
};

export const validateString = (value: string, maxLength: number = 255): boolean => {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= maxLength;
};

// Sanitization utilities
export const sanitizeString = (input: string): string => {
  if (typeof input !== 'string') return '';
  return DOMPurify.sanitize(input.trim());
};

export const sanitizeHtml = (html: string): string => {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ['div', 'p', 'h1', 'h2', 'h3', 'span', 'strong', 'em', 'table', 'tr', 'td', 'th', 'thead', 'tbody'],
    ALLOWED_ATTR: ['class', 'style']
  });
};

// Form validation schemas
export interface SaleFormValidation {
  product_id: string;
  quantity_sold: number;
  unit_price: number;
  notes: string;
}

export const validateSaleForm = (data: Partial<SaleFormValidation>): { isValid: boolean; errors: string[] } => {
  const errors: string[] = [];

  if (!data.product_id || !validateString(data.product_id)) {
    errors.push("Please select a valid product");
  }

  if (!data.quantity_sold || !validateInteger(data.quantity_sold) || data.quantity_sold <= 0) {
    errors.push("Quantity must be a positive integer");
  }

  if (!data.unit_price || !validatePositiveNumber(data.unit_price)) {
    errors.push("Unit price must be a positive number");
  }

  if (data.notes && data.notes.length > 500) {
    errors.push("Notes cannot exceed 500 characters");
  }

  return {
    isValid: errors.length === 0,
    errors
  };
};

export interface InvoiceDataValidation {
  invoiceNumber: string;
  companyName: string;
  companyAddress: string;
  companyEmail: string;
  customerName?: string;
  customerEmail?: string;
  notes?: string;
}

export const validateInvoiceData = (data: Partial<InvoiceDataValidation>): { isValid: boolean; errors: string[] } => {
  const errors: string[] = [];

  if (!data.invoiceNumber || !validateString(data.invoiceNumber, 50)) {
    errors.push("Invoice number is required and must be under 50 characters");
  }

  if (!data.companyName || !validateString(data.companyName, 100)) {
    errors.push("Company name is required and must be under 100 characters");
  }

  if (!data.companyAddress || !validateString(data.companyAddress, 200)) {
    errors.push("Company address is required and must be under 200 characters");
  }

  if (!data.companyEmail || !validateEmail(data.companyEmail)) {
    errors.push("Valid company email is required");
  }

  if (data.customerEmail && !validateEmail(data.customerEmail)) {
    errors.push("Customer email must be valid if provided");
  }

  if (data.notes && data.notes.length > 1000) {
    errors.push("Notes cannot exceed 1000 characters");
  }

  return {
    isValid: errors.length === 0,
    errors
  };
};