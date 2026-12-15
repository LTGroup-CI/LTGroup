import ExcelJS from "exceljs";

export type ImportedCellStyle = {
  font?: Partial<ExcelJS.Font>;
  fill?: ExcelJS.Fill;
  alignment?: Partial<ExcelJS.Alignment>;
  border?: Partial<ExcelJS.Borders>;
  numFmt?: string;
};
export type ImportedSheet = {
  name: string;
  cells: string[][];
  cellStyles: (ImportedCellStyle | null)[][];
  columnWidths: (number | undefined)[];
  rowHeights: (number | undefined)[];
  merges: string[];
};

function displayValue(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "object" && "formula" in value) return "=" + String(value.formula);
  if (typeof value === "object" && "richText" in value) return value.richText.map((part) => part.text).join("");
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "object" && "text" in value) return String(value.text);
  if (typeof value === "object" && "hyperlink" in value) return String(value.text || value.hyperlink);
  if (typeof value === "object" && "error" in value) return String(value.error);
  return String(value);
}

export async function importExcelWorkbook(buffer: ArrayBuffer): Promise<ImportedSheet[]> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  if (!workbook.worksheets.length) throw new Error("Le classeur ne contient aucune feuille exploitable.");
  return workbook.worksheets.map((sheet) => {
    const rowCount = Math.min(Math.max(sheet.rowCount, 18), 500);
    const columnCount = Math.min(Math.max(sheet.columnCount, 10), 60);
    const cells = Array.from({ length: rowCount }, (_, rowIndex) =>
      Array.from({ length: columnCount }, (_, columnIndex) =>
        displayValue(sheet.getCell(rowIndex + 1, columnIndex + 1).value),
      ),
    );
    const cellStyles = Array.from({ length: rowCount }, (_, rowIndex) =>
      Array.from({ length: columnCount }, (_, columnIndex) => {
        const cell = sheet.getCell(rowIndex + 1, columnIndex + 1);
        const style: ImportedCellStyle = {};
        if (cell.font) style.font = structuredClone(cell.font);
        if (cell.fill && cell.fill.type !== "pattern" || cell.fill && cell.fill.pattern) style.fill = structuredClone(cell.fill);
        if (cell.alignment) style.alignment = structuredClone(cell.alignment);
        if (cell.border) style.border = structuredClone(cell.border);
        if (cell.numFmt) style.numFmt = cell.numFmt;
        return Object.keys(style).length ? style : null;
      }),
    );
    const columnWidths = Array.from({ length: columnCount }, (_, index) => sheet.getColumn(index + 1).width);
    const rowHeights = Array.from({ length: rowCount }, (_, index) => sheet.getRow(index + 1).height);
    const merges = [...sheet.model.merges];
    return { name: sheet.name, cells, cellStyles, columnWidths, rowHeights, merges };
  });
}
