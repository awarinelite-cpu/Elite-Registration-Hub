// Download rows (array of arrays, first row = header) as an .xlsx file. Loaded on demand so it stays out of the main bundle.
export async function downloadXlsx(filename, rows, sheet = 'Applications') {
	const { default: writeExcelFile } = await import('write-excel-file/browser');
	const cell = (v) => (v == null || v === '' ? null : { value: typeof v === 'number' ? v : String(v) });
	const data = rows.map((r, i) => r.map((v) => (i === 0 ? { value: String(v ?? ''), fontWeight: 'bold' } : cell(v))));
	const widest = rows.reduce((n, r) => Math.max(n, r.length), 0);
	const columns = Array.from({ length: widest }, (_, c) => ({
		width: Math.min(40, Math.max(12, ...rows.slice(0, 200).map((r) => String(r[c] ?? '').length + 2)))
	}));
	await writeExcelFile(data, { columns, sheet }).toFile(filename);
}
