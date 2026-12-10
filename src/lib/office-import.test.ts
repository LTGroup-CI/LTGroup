import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { importExcelWorkbook } from "./office-import";

describe("importExcelWorkbook", () => {
  it("importe toutes les feuilles et conserve les formules", async () => {
    const source = new ExcelJS.Workbook();
    const summary = source.addWorksheet("Synthèse");
    summary.getCell("A1").value = "LT GROUP";
    summary.getCell("A2").value = 125;
    summary.getCell("A3").value = { formula: "A2*2" };
    const detail = source.addWorksheet("Détails");
    detail.getCell("A1").value = "Projet";
    detail.getCell("B1").value = "Budget";
    detail.getCell("A2").value = "VRD";
    detail.getCell("B2").value = 450000;
    const output = await source.xlsx.writeBuffer();
    const bytes = new Uint8Array(output);
    const imported = await importExcelWorkbook(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);

    expect(imported).toHaveLength(2);
    expect(imported[0]?.name).toBe("Synthèse");
    expect(imported[0]?.cells[0]?.[0]).toBe("LT GROUP");
    expect(imported[0]?.cells[2]?.[0]).toBe("=A2*2");
    expect(imported[1]?.name).toBe("Détails");
    expect(imported[1]?.cells[1]?.[1]).toBe("450000");
  });

  it("rejette un classeur sans feuille", async () => {
    const source = new ExcelJS.Workbook();
    const output = await source.xlsx.writeBuffer();
    const bytes = new Uint8Array(output);
    await expect(importExcelWorkbook(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer))
      .rejects.toThrow("aucune feuille exploitable");
  });
});
