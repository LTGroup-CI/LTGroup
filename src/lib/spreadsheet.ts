export type CellGrid = string[][];

function columnIndex(label: string): number {
  let value = 0;
  for (const char of label.toUpperCase()) value = value * 26 + char.charCodeAt(0) - 64;
  return value - 1;
}

function cellReference(value: string): { row: number; col: number } | null {
  const match = value.trim().match(/^\$?([A-Z]+)\$?(\d+)$/i);
  return match ? { row: Number(match[2]) - 1, col: columnIndex(match[1]!) } : null;
}

function splitArguments(source: string): string[] {
  const result: string[] = [];
  let depth = 0, quoted = false, start = 0;
  for (let i = 0; i < source.length; i++) {
    const char = source[i]!;
    if (char === '"') quoted = !quoted;
    if (!quoted) {
      if (char === "(") depth++;
      if (char === ")") depth--;
      if ((char === "," || char === ";") && depth === 0) {
        result.push(source.slice(start, i).trim());
        start = i + 1;
      }
    }
  }
  if (source.slice(start).trim()) result.push(source.slice(start).trim());
  return result;
}

function rangeValues(reference: string, grid: CellGrid): unknown[] | null {
  const match = reference.trim().match(/^([A-Z]+\d+)\s*:\s*([A-Z]+\d+)$/i);
  if (!match) return null;
  const start = cellReference(match[1]!);
  const end = cellReference(match[2]!);
  if (!start || !end) return null;
  const values: unknown[] = [];
  for (let row = Math.min(start.row, end.row); row <= Math.max(start.row, end.row); row++) {
    for (let col = Math.min(start.col, end.col); col <= Math.max(start.col, end.col); col++) {
      values.push(grid[row]?.[col] ?? "");
    }
  }
  return values;
}

function asNumber(value: unknown): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value === "boolean") return value ? 1 : 0;
  const parsed = Number(String(value ?? "").trim().replace(",", "."));
  return Number.isFinite(parsed) ? parsed : 0;
}

function flatten(values: unknown[]): unknown[] {
  return values.flatMap((value) => Array.isArray(value) ? flatten(value) : [value]);
}


function matchesCriterion(value: unknown, criterion: unknown): boolean {
  const rule = String(criterion ?? "");
  const operator = rule.match(/^(>=|<=|<>|!=|=|>|<)(.*)$/);
  const expected = operator ? operator[2]!.trim() : rule;
  const actualText = String(value ?? "");
  const expectedNumber = Number(expected.replace(",", "."));
  const actualNumber = Number(actualText.replace(",", "."));
  if (operator && Number.isFinite(expectedNumber) && Number.isFinite(actualNumber)) {
    switch (operator[1]) {
      case ">": return actualNumber > expectedNumber;
      case "<": return actualNumber < expectedNumber;
      case ">=": return actualNumber >= expectedNumber;
      case "<=": return actualNumber <= expectedNumber;
      case "<>": case "!=": return actualNumber !== expectedNumber;
      default: return actualNumber === expectedNumber;
    }
  }
  const pattern = expected.replace(/[.*+?^${}()|[\]\\]/g, "\\function evaluateExpression(source: string, grid: CellGrid): unknown {").replace(/\*/g, ".*").replace(/\?/g, ".");
  const equal = new RegExp("^" + pattern + "$", "i").test(actualText);
  return operator?.[1] === "<>" || operator?.[1] === "!=" ? !equal : equal;
}

function evaluateExpression(source: string, grid: CellGrid): unknown {
  const input = source.trim();
  if (!input) return 0;

  let comparison: RegExpMatchArray | null = null;
  let comparisonDepth = 0, comparisonQuoted = false;
  for (let i = 0; i < input.length; i++) {
    const char = input[i]!;
    if (char === '"') comparisonQuoted = !comparisonQuoted;
    if (comparisonQuoted) continue;
    if (char === "(") comparisonDepth++;
    else if (char === ")") comparisonDepth--;
    else if (comparisonDepth === 0) {
      const candidate = input.slice(i).match(/^(>=|<=|<>|!=|=|>|<)/);
      if (candidate) {
        comparison = [input, input.slice(0, i), candidate[0], input.slice(i + candidate[0].length)] as unknown as RegExpMatchArray;
        break;
      }
    }
  }
  if (comparison) {
    const left = evaluateExpression(comparison[1]!, grid);
    const right = evaluateExpression(comparison[3]!, grid);
    const operator = comparison[2]!;
    if (operator === "=") return String(left).toLowerCase() === String(right).toLowerCase();
    if (operator === "<>" || operator === "!=") return String(left).toLowerCase() !== String(right).toLowerCase();
    const a = asNumber(left), b = asNumber(right);
    return operator === ">" ? a > b : operator === "<" ? a < b : operator === ">=" ? a >= b : a <= b;
  }

  const arithmetic = (operators: string[]) => {
    let depth = 0, quoted = false;
    for (let i = input.length - 1; i >= 0; i--) {
      const char = input[i]!;
      if (char === '"') quoted = !quoted;
      if (quoted) continue;
      if (char === ")") depth++;
      else if (char === "(") depth--;
      else if (depth === 0 && operators.includes(char) && i > 0) {
        const previous = input[i - 1];
        if ((char === "+" || char === "-") && (previous === "e" || previous === "E")) continue;
        const left = asNumber(evaluateExpression(input.slice(0, i), grid));
        const right = asNumber(evaluateExpression(input.slice(i + 1), grid));
        if (char === "+") return left + right;
        if (char === "-") return left - right;
        if (char === "*") return left * right;
        if (char === "/") return right === 0 ? "#DIV/0!" : left / right;
        if (char === "^") return left ** right;
      }
    }
    return undefined;
  };
  const additive = arithmetic(["+", "-"]);
  if (additive !== undefined) return additive;
  const multiplicative = arithmetic(["*", "/", "^"]);
  if (multiplicative !== undefined) return multiplicative;

  if (input.startsWith('"') && input.endsWith('"')) return input.slice(1, -1).replace(/""/g, '"');
  if (/^(TRUE|FALSE)$/i.test(input)) return input.toUpperCase() === "TRUE";
  if (/^\d+(?:[.,]\d+)?$/.test(input)) return asNumber(input);

  const functionMatch = input.match(/^([A-Z_][A-Z0-9_.]*)\((.*)\)$/i);
  if (functionMatch) {
    const name = functionMatch[1]!.toUpperCase();
    const args = splitArguments(functionMatch[2]!).map((arg) => {
      const range = rangeValues(arg, grid);
      return range ?? evaluateExpression(arg, grid);
    });
    const values = flatten(args);
    const numbers = values.filter((value) => value !== "" && value !== null && value !== undefined && Number.isFinite(Number(value))).map(asNumber);
    switch (name) {
      case "SUM": return numbers.reduce((sum, value) => sum + value, 0);
      case "AVERAGE": return numbers.length ? numbers.reduce((sum, value) => sum + value, 0) / numbers.length : 0;
      case "MIN": return numbers.length ? Math.min(...numbers) : 0;
      case "MAX": return numbers.length ? Math.max(...numbers) : 0;
      case "COUNT": return numbers.length;
      case "COUNTA": return values.filter((value) => value !== "" && value !== null && value !== undefined).length;
      case "MEDIAN": {
        const sorted = [...numbers].sort((a, b) => a - b);
        if (!sorted.length) return 0;
        const middle = Math.floor(sorted.length / 2);
        return sorted.length % 2 ? sorted[middle] : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
      }
      case "STDEV": case "STDEV.S": case "VAR": case "VAR.S": {
        if (numbers.length < 2) return "#NOMBRE!";
        const mean = numbers.reduce((sum, value) => sum + value, 0) / numbers.length;
        const variance = numbers.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (numbers.length - 1);
        return name.startsWith("STDEV") ? Math.sqrt(variance) : variance;
      }
      case "STDEVP": case "STDEV.P": case "VARP": case "VAR.P": {
        if (!numbers.length) return 0;
        const mean = numbers.reduce((sum, value) => sum + value, 0) / numbers.length;
        const variance = numbers.reduce((sum, value) => sum + (value - mean) ** 2, 0) / numbers.length;
        return name.startsWith("STDEV") ? Math.sqrt(variance) : variance;
      }
      case "COUNTIF": case "SUMIF": case "AVERAGEIF": {
        const criteriaRange = Array.isArray(args[0]) ? args[0] : [args[0]];
        const criterion = values[1] ?? "";
        const targetRange = Array.isArray(args[2]) ? args[2] : criteriaRange;
        const selected = criteriaRange.map((value, index) => ({ value, target: targetRange[index] }))
          .filter((entry) => matchesCriterion(entry.value, criterion));
        if (name === "COUNTIF") return selected.length;
        const selectedNumbers = selected.map((entry) => asNumber(entry.target));
        if (name === "SUMIF") return selectedNumbers.reduce((sum, value) => sum + value, 0);
        return selectedNumbers.length ? selectedNumbers.reduce((sum, value) => sum + value, 0) / selectedNumbers.length : "#DIV/0!";
      }
      case "IFERROR": {
        const first = args[0] ?? "";
        return typeof first === "string" && first.startsWith("#") ? args[1] ?? "" : first;
      }
      case "ISNUMBER": return values[0] !== "" && values[0] !== null && Number.isFinite(Number(values[0]));
      case "ISBLANK": return values[0] === "" || values[0] === null || values[0] === undefined;
      case "TRIM": return String(values[0] ?? "").trim().replace(/\\s+/g, " ");
      case "PROPER": return String(values[0] ?? "").toLowerCase().replace(/\\b[a-zà-ÿ]/g, (letter) => letter.toUpperCase());
      case "MID": return String(values[0] ?? "").slice(Math.max(0, asNumber(values[1]) - 1), Math.max(0, asNumber(values[1]) - 1) + Math.max(0, asNumber(values[2])));
      case "SUBSTITUTE": return String(values[0] ?? "").split(String(values[1] ?? "")).join(String(values[2] ?? ""));
      case "FIND": case "SEARCH": {
        const haystack = String(values[1] ?? "");
        const needle = String(values[0] ?? "");
        const position = name === "SEARCH" ? haystack.toLowerCase().indexOf(needle.toLowerCase()) : haystack.indexOf(needle);
        return position < 0 ? "#VALEUR!" : position + 1;
      }
      case "PRODUCT": return numbers.reduce((product, value) => product * value, 1);
      case "ABS": return Math.abs(asNumber(values[0]));
      case "SQRT": return asNumber(values[0]) < 0 ? "#NOMBRE!" : Math.sqrt(asNumber(values[0]));
      case "POWER": return asNumber(values[0]) ** asNumber(values[1]);
      case "MOD": return asNumber(values[1]) === 0 ? "#DIV/0!" : asNumber(values[0]) % asNumber(values[1]);
      case "ROUND": return Number(asNumber(values[0]).toFixed(Math.max(0, Math.min(12, asNumber(values[1])))));
      case "ROUNDUP": return Math.sign(asNumber(values[0])) * Math.ceil(Math.abs(asNumber(values[0])) * 10 ** asNumber(values[1])) / 10 ** asNumber(values[1]);
      case "ROUNDDOWN": return Math.sign(asNumber(values[0])) * Math.floor(Math.abs(asNumber(values[0])) * 10 ** asNumber(values[1])) / 10 ** asNumber(values[1]);
      case "IF": return values[0] ? args[1] ?? 0 : args[2] ?? 0;
      case "AND": return values.every(Boolean);
      case "OR": return values.some(Boolean);
      case "NOT": return !values[0];
      case "CONCAT": case "CONCATENATE": return values.map(String).join("");
      case "LEN": return String(values[0] ?? "").length;
      case "UPPER": return String(values[0] ?? "").toUpperCase();
      case "LOWER": return String(values[0] ?? "").toLowerCase();
      case "LEFT": return String(values[0] ?? "").slice(0, Math.max(0, asNumber(values[1] ?? 1)));
      case "RIGHT": return String(values[0] ?? "").slice(-Math.max(0, asNumber(values[1] ?? 1)));
      default: return "#NOM?";
    }
  }

  const range = rangeValues(input, grid);
  if (range) return range;
  const ref = cellReference(input);
  if (ref) {
    const value = grid[ref.row]?.[ref.col] ?? "";
    if (value.startsWith("=")) return evaluateExpression(value.slice(1), grid);
    return value === "" ? 0 : Number.isFinite(Number(value)) ? asNumber(value) : value;
  }
  return input;
}

export function evaluateFormula(raw: string, grid: CellGrid): string {
  if (!raw.startsWith("=")) return raw;
  try {
    const value = evaluateExpression(raw.slice(1), grid);
    if (typeof value === "number") return Number.isFinite(value) ? String(Number(value.toFixed(10))) : "#NOMBRE!";
    if (typeof value === "boolean") return value ? "VRAI" : "FAUX";
    return String(value ?? "");
  } catch {
    return "#FORMULE?";
  }
}
