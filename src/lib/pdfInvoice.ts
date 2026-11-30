import * as pdfjsLib from "pdfjs-dist";
import Tesseract from "tesseract.js";

// Set worker source
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url
).toString();

export async function extractPdfText(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  let fullText = "";

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    const pageText = textContent.items
      .map((item: any) => item.str)
      .join(" ");

    if (pageText.trim().length > 20) {
      // Text-based PDF
      fullText += pageText + "\n";
    } else {
      // Scanned PDF - use OCR
      const viewport = page.getViewport({ scale: 2 });
      const canvas = document.createElement("canvas");
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) continue;
      await page.render({ canvas, canvasContext: ctx, viewport }).promise;
      const { data: { text } } = await Tesseract.recognize(canvas, "eng", {
        logger: () => {},
      });
      fullText += text + "\n";
    }
  }

  return fullText;
}

export function parseInvoiceFromText(text: string): {
  invoiceNo?: string;
  supplier?: string;
  total?: number;
  dueDate?: string;
  poNo?: string;
  partNo?: string;
  description?: string;
  qty?: number;
  unitPrice?: number;
} {
  const result: any = {};

  // Try to extract invoice number
  const invMatch = text.match(/(?:INV|Invoice|Invoice No|Invoice Number|Inv\.?)[\s:#]*([A-Z0-9-]+)/i);
  if (invMatch) result.invoiceNo = invMatch[1].trim();

  // Try to extract total amount - look for various patterns
  // Pattern 1: "Total" followed by a number (handle extra spaces from OCR)
  // Match "Total" then skip any non-numeric chars (except spaces) and capture the number
  let totalMatch = text.match(/Total\s+(?:USD\s+)?([\d,]+\.\d{2})/i);
  if (!totalMatch) {
    // Try without requiring 2 decimal places
    totalMatch = text.match(/Total\s+(?:USD\s+)?([\d,]+\.?\d*)/i);
  }
  if (totalMatch) {
    const val = parseFloat(totalMatch[1].replace(/,/g, ""));
    if (!isNaN(val) && val > 0) result.total = val;
  }
  
  // Pattern 2: If total not found or is 0, look for the largest currency-like number
  if (!result.total || result.total === 0) {
    const numbers = text.match(/[\d,]+\.\d{2}/g);
    if (numbers && numbers.length > 0) {
      const parsed = numbers.map((n) => parseFloat(n.replace(/,/g, "")));
      result.total = Math.max(...parsed);
    }
  }

  // Try to extract PO number
  const poMatch = text.match(/(?:PO|Purchase Order|P\/O|PO No|PO Number)[\s:#]*([A-Z0-9-]+)/i);
  if (poMatch) result.poNo = poMatch[1].trim();

  // Try to extract supplier name - look for company name patterns
  // First try labeled patterns
  let supplierMatch = text.match(/(?:From|Supplier|Vendor|Bill From|Sold By|Customer)[\s:]*([A-Za-z\s&.,]+?)(?:\n|$)/i);
  if (!supplierMatch) {
    // Try to find company name with SDN BHD, LTD, etc.
    supplierMatch = text.match(/([A-Z][A-Za-z\s&.,]*(?:SDN|BHD|LTD|LLC|INC|CORP|CO\.?|TECHNOLOGIES|INDUSTRIES|ENTERPRISE)[A-Za-z\s&.,]*)/i);
  }
  if (supplierMatch) result.supplier = supplierMatch[1].trim().replace(/\s+/g, " ");

  // Try to extract due date
  const dateMatch = text.match(/(?:Due Date|Due|Payment Due|Due:)[\s:]*([\d]{1,2}[\/\-\.][\d]{1,2}[\/\-\.][\d]{2,4})/i);
  if (dateMatch) result.dueDate = dateMatch[1];

  // Try to extract part number
  const partMatch = text.match(/(?:Part No|Part Number|P\/N|Item No)[\s:]*([A-Z0-9-]+)/i);
  if (partMatch) result.partNo = partMatch[1].trim();

  // Try to extract quantity
  const qtyMatch = text.match(/(?:Qty|Quantity)[\s:]*([\d,]+)/i);
  if (qtyMatch) result.qty = parseInt(qtyMatch[1].replace(/,/g, ""));

  // Try to extract unit price
  const priceMatch = text.match(/(?:Unit Price|Price|Rate)[\s:]*[\$RM]*\s*([\d,]+\.?\d*)/i);
  if (priceMatch) result.unitPrice = parseFloat(priceMatch[1].replace(/,/g, ""));

  return result;
}