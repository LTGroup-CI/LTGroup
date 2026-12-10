import { describe, expect, it } from "vitest";
import { evaluateFormula } from "./spreadsheet";

const grid = [
  ["10", "20", "Alpha"],
  ["5", "15", "Beta"],
  ["", "25", ""],
];

describe("evaluateFormula", () => {
  it("calcule les opérations entre cellules", () => {
    expect(evaluateFormula("=A1+B1*2", grid)).toBe("50");
  });
  it("calcule les plages numériques", () => {
    expect(evaluateFormula("=SUM(A1:B3)", grid)).toBe("75");
    expect(evaluateFormula("=AVERAGE(A1:A2)", grid)).toBe("7.5");
    expect(evaluateFormula("=MIN(A1:B2)", grid)).toBe("5");
    expect(evaluateFormula("=MAX(A1:B2)", grid)).toBe("20");
    expect(evaluateFormula("=COUNT(A1:C3)", grid)).toBe("5");
  });
  it("prend en charge les fonctions conditionnelles et d'arrondi", () => {
    expect(evaluateFormula('=IF(A1>5,"Oui","Non")', grid)).toBe("Oui");
    expect(evaluateFormula("=ROUND(3.14159,2)", grid)).toBe("3.14");
    expect(evaluateFormula("=ABS(-12)", grid)).toBe("12");
  });
  it("gère le texte et les fonctions de texte", () => {
    expect(evaluateFormula('=CONCAT(C1," ",C2)', grid)).toBe("Alpha Beta");
    expect(evaluateFormula("=UPPER(C1)", grid)).toBe("ALPHA");
    expect(evaluateFormula("=COUNTA(A1:C3)", grid)).toBe("7");
  });
  it("prend en charge les statistiques et les calculs conditionnels", () => {
    expect(evaluateFormula("=MEDIAN(A1:B2)", grid)).toBe("12.5");
    expect(evaluateFormula('=COUNTIF(A1:A3,">5")', grid)).toBe("1");
    expect(evaluateFormula('=SUMIF(C1:C3,"Alpha",A1:A3)', grid)).toBe("10");
    expect(evaluateFormula('=AVERAGEIF(C1:C3,"Beta",B1:B3)', grid)).toBe("15");
    expect(evaluateFormula("=IFERROR(A1/0,42)", grid)).toBe("42");
  });
  it("prend en charge les fonctions de texte et de validation", () => {
    expect(evaluateFormula('=TRIM("  LT   GROUP  ")', grid)).toBe("LT GROUP");
    expect(evaluateFormula('=MID("LT GROUP",4,5)', grid)).toBe("GROUP");
    expect(evaluateFormula('=SUBSTITUTE("LT GROUP","GROUP","TEAM")', grid)).toBe("LT TEAM");
    expect(evaluateFormula("=ISNUMBER(A1)", grid)).toBe("VRAI");
    expect(evaluateFormula('=ISBLANK("")', grid)).toBe("VRAI");
  });
  it("signale les divisions par zéro et les fonctions inconnues", () => {
    expect(evaluateFormula("=A1/0", grid)).toBe("#DIV/0!");
    expect(evaluateFormula("=UNKNOWN(A1)", grid)).toBe("#NOM?");
  });
});
