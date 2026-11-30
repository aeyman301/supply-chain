import * as pdfjsLib from "pdfjs-dist";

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
    fullText += pageText + "\n";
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
  const invMatch = text.match(/(?:INV|Invoice|Invoice No|Invoice Number)[\s:#]*([A-Z0-9-]+)/i);
  if (invMatch) result.invoiceNo = invMatch[1];

  // Try to extract total amount
  const totalMatch = text.match(/(?:Total|Grand Total|Amount Due|Total Amount)[\s:]*[\$RM]*\s*([\d,]+\.?\d*)/i);
  if (totalMatch) result.total = parseFloat(totalMatch[1].replace(/,/g, ""));

  // Try to extract PO number
  const poMatch = text.match(/(?:PO|Purchase Order|P\/O)[\s:#]*([A-Z0-9-]+)/i);
  if (poMatch) result.poNo = poMatch[1];

  // Try to extract supplier name (first line or company name)
  const lines = text.split("\n").filter((l) => l.trim().length > 0);
  if (lines.length > 0) {
    // Look for company name patterns
    const supplierMatch = text.match(/(?:From|Supplier|Vendor|Bill From)[\s:]*([A-Za-z\s&.,]+?)(?:\n|$)/i);
    if (supplierMatch) result.supplier = supplierMatch[1].trim();
  }

  // Try to extract due date
  const dateMatch = text.match(/(?:Due Date|Due|Payment Due)[\s:]*([\d]{1,2}[\/\-\.][\d]{1,2}[\/\-\.][\d]{2,4})/i);
  if (dateMatch) result.dueDate = dateMatch[1];

  return result;
}