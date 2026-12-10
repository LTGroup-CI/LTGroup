import ExcelJS from "exceljs";

export type ImportedSheet = { name: string; cells: string[][] };

export async function importExcelWorkbook(buffer: ArrayBuffer): Promise<ImportedSheet[]> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  if (!workbook.worksheets.length) throw new Error("Le classeur ne contient aucune feuille exploitable.");
  return workbook.worksheets.map((sheet) => {
    const rowCount = Math.min(Math.max(sheet.rowCount, 18), 200);
    const columnCount = Math.min(Math.max(sheet.columnCount, 10), 26);
    const cells = Array.from({ length: rowCount }, (_, rowIndex) =>
      Array.from({ length: columnCount }, (_, columnIndex) => {
        const value = sheet.getCell(rowIndex + 1, columnIndex + 1).value;
        if (value === null || value === undefined) return "";
        if (typeof value === "object" && "formula" in value) return "=" + String(value.formula);
        if (typeof value === "object" && "richText" in value) return value.richText.map((part) => part.text).join("");
        if (value instanceof Date) return value.toISOString().slice(0, 10);
        if (typeof value === "object" && "text" in value) return String(value.text);
        return String(value);
      }),
    );
    return { name: sheet.name, cells };
  });
}
