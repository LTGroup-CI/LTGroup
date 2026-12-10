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
    expect(evaluateFormula("=COUNT(A1:C3)", grid)).toBe("6");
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
  it("signale les divisions par zéro et les fonctions inconnues", () => {
    expect(evaluateFormula("=A1/0", grid)).toBe("#DIV/0!");
    expect(evaluateFormula("=UNKNOWN(A1)", grid)).toBe("#NOM?");
  });
});
