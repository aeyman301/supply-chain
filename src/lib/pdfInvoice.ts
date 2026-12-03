import { extractText, registerImageDecoders } from "unpdf";
import Tesseract from "tesseract.js";

export async function extractPdfText(file: File): Promise<string> {
  registerImageDecoders();
  const arrayBuffer = await file.arrayBuffer();
  const bufferCopy = arrayBuffer.slice(0);
  try {
    const { text } = await extractText(bufferCopy, { mergePages: true });
    if (text && text.trim().length > 20) {
      return text;
    }
  } catch (e) {
    // fall through to OCR
  }
  // OCR fallback
  const pdfjsLib = await import("pdfjs-dist");
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.min.mjs",
    import.meta.url
  ).toString();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  let fullText = "";
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale: 2 });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) continue;
    try {
      await page.render({ canvas, canvasContext: ctx, viewport }).promise;
    } catch (e) {
      console.warn("Render failed for page", i, e);
      continue;
    }
    const { data: { text } } = await Tesseract.recognize(canvas, "eng", { logger: () => {} });
    fullText += text + "\n";
  }
  if (!fullText.trim()) throw new Error("No text could be extracted (possibly JBig2 scanned PDF)");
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

  // Try to extract invoice number (longer patterns first)
  const invMatch = text.match(/(?:Invoice Number|Invoice No|Invoice|INV\.?)[\s:#]*([A-Z0-9-]+)/i);
  if (invMatch) result.invoiceNo = invMatch[1].trim();

  // Collect all Total-adjacent numbers and pick the largest (avoids matching subtotals/qty)
  const totalRegex = /(?:Grand\s*Total|Total\s*(?:Amount|Due)?|Amount\s*Due)[^\d]*([\d,]+\.\d{2})/gi;
  const matches = [...text.matchAll(totalRegex)];
  if (matches.length) {
    const vals = matches.map((m) => parseFloat(m[1].replace(/,/g, ""))).filter((n) => !isNaN(n) && n > 0);
    if (vals.length) result.total = Math.max(...vals);
  }
  // Fallback: any Total-adjacent number without decimals
  if (!result.total) {
    const totalRegex2 = /(?:Grand\s*Total|Total\s*(?:Amount|Due)?|Amount\s*Due)[^\d]*([\d,]+\.?\d*)/gi;
    const matches2 = [...text.matchAll(totalRegex2)];
    if (matches2.length) {
      const vals2 = matches2.map((m) => parseFloat(m[1].replace(/,/g, ""))).filter((n) => !isNaN(n) && n > 0);
      if (vals2.length) result.total = Math.max(...vals2);
    }
  }

  // Try to extract PO number
  const poMatch = text.match(/(?:PO|Purchase Order|P\/O|PO No|PO Number)[\s:#]*([A-Z0-9-]+)/i);
  if (poMatch) result.poNo = poMatch[1].trim();

  // Try to extract supplier/customer - prefer known customer names
  const knownCustomers = ["ASSB", "ISUZU", "PGMSB", "PMSB", "PSSB", "SMI"];
  const lowerText = text.toLowerCase();
  const foundCustomer = knownCustomers.find((c) => lowerText.includes(c.toLowerCase()));
  if (foundCustomer) {
    result.supplier = foundCustomer;
  } else {
    let supplierMatch = text.match(/(?:From|Supplier|Vendor|Bill From|Sold By|Customer)[\s:]*([A-Za-z\s&.,]+?)(?:\n|$)/i);
    if (!supplierMatch) {
      supplierMatch = text.match(/([A-Z][A-Za-z\s&.,]*(?:SDN|BHD|LTD|LLC|INC|CORP|CO\.?|TECHNOLOGIES|INDUSTRIES|ENTERPRISE)[A-Za-z\s&.,]*)/i);
    }
    if (supplierMatch) result.supplier = supplierMatch[1].trim().replace(/\s+/g, " ");
  }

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

  // Fallback: largest currency-like number excluding invoice number
  if (!result.total) {
    const numbers = text.match(/[\d,]+\.\d{2}/g);
    if (numbers && numbers.length > 0) {
      const invNo = result.invoiceNo || "";
      const candidates = numbers
        .map((n) => parseFloat(n.replace(/,/g, "")))
        .filter((n) => !isNaN(n) && n > 0 && String(n) !== invNo);
      if (candidates.length) result.total = Math.max(...candidates);
    }
  }
  return result;
}