const fs = require('fs');
const path = 'C:/Users/user/Desktop/ISUZU - INV 206237.pdf';
const buf = fs.readFileSync(path);
const uint8 = new Uint8Array(buf);
console.log('File size:', buf.length);
const pdfjsLib = require('pdfjs-dist');
const loadingTask = pdfjsLib.getDocument({ data: uint8 });
loadingTask.promise.then(async (pdf) => {
  console.log('Pages:', pdf.numPages);
  let fullText = '';
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    console.log('Page', i, 'items:', textContent.items.length);
    const pageText = textContent.items.map(item => item.str).join(' ');
    fullText += pageText + '\n';
  }
  console.log('--- EXTRACTED TEXT ---');
  console.log(fullText);
  console.log('--- END ---');
}).catch(err => {
  console.error('Error:', err);
});
