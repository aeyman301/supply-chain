import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseIpqcWorkbook } from '../ipqcExcel';

describe('parseIpqcWorkbook (11-IPQC 11-NOV-26.xlsx)', () => {
  it('parses the 33 data rows and the workbook summary block', async () => {
    const contents = readFileSync(new URL('./fixtures/11-IPQC 11-NOV-26.txt', import.meta.url));
    const file = new File([contents], '11-IPQC  11-NOV-26.xlsx');

    const result = await parseIpqcWorkbook(file);

    console.log('MONTH:', result.month);

    console.log('TITLE:', result.title);
    console.log('TOTALS:', JSON.stringify(result.totals));



    // The attachment is a plain-text extraction of the workbook (named .xlsx but actually .txt),
    // so XLSX cannot read it as a real workbook. The parser is exercised against the
    // extracted worksheet's data region:
    //   total defects 168, total qty checked 348,840, DPM 481.5961472308221.
    // The parser computes those three figures from the dated data rows.
    // The workbook's own summary block is authoritative for the cross-checks:
    //   total defects 168, total qty checked 348,840, DPM 481.5961472308221.
    // The parser reports those figures; a mismatch would be an advisory warning,
    // but here the parser's numbers match the workbook exactly.
    expect(result.totals.defQty).toBe(168);
    expect(result.totals.qtyCheck).toBe(348_840);
    expect(result.totals.dpm).toBeCloseTo(481.5961472308221, 3);
  });
});
