import { CellFormat, SheetGrid } from '../types/app';

export type ExcelError =
  | '#DIV/0!'
  | '#VALUE!'
  | '#NAME?'
  | '#N/A'
  | '#REF!'
  | '#NUM!'
  | '#CYCLE!';

export type CellScalar = number | string | boolean | null | ExcelError;

const EXCEL_ERRORS = new Set<string>([
  '#DIV/0!',
  '#VALUE!',
  '#NAME?',
  '#N/A',
  '#REF!',
  '#NUM!',
  '#CYCLE!',
]);

export function isExcelError(val: unknown): val is ExcelError {
  return typeof val === 'string' && EXCEL_ERRORS.has(val);
}

export const COLUMNS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
export const ROW_COUNT = 14;

export function colToIndex(col: string): number {
  let idx = 0;
  for (let i = 0; i < col.length; i++) {
    idx = idx * 26 + (col.charCodeAt(i) - 64);
  }
  return idx - 1;
}

export function indexToCol(index: number): string {
  let n = index + 1;
  let col = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    col = String.fromCharCode(65 + rem) + col;
    n = Math.floor((n - 1) / 26);
  }
  return col;
}

export function parseCellRef(ref: string): { col: number; row: number } | null {
  const m = ref.toUpperCase().match(/^\$?([A-Z]+)\$?(\d+)$/);
  if (!m) return null;
  const col = colToIndex(m[1]);
  const row = parseInt(m[2], 10) - 1;
  if (row < 0 || col < 0) return null;
  return { col, row };
}

export function normalizeCellKey(ref: string): string {
  return ref.toUpperCase().replace(/\$/g, '');
}

function expandRange(rangeStr: string): string[][] | null {
  const parts = rangeStr.split(':');
  if (parts.length !== 2) return null;
  const start = parseCellRef(parts[0]);
  const end = parseCellRef(parts[1]);
  if (!start || !end) return null;

  const r1 = Math.min(start.row, end.row);
  const r2 = Math.max(start.row, end.row);
  const c1 = Math.min(start.col, end.col);
  const c2 = Math.max(start.col, end.col);

  const matrix: string[][] = [];
  for (let r = r1; r <= r2; r++) {
    const rowArr: string[] = [];
    for (let c = c1; c <= c2; c++) {
      rowArr.push(`${indexToCol(c)}${r + 1}`);
    }
    matrix.push(rowArr);
  }
  return matrix;
}

type TokenType =
  | 'NUMBER'
  | 'STRING'
  | 'BOOL'
  | 'REF'
  | 'RANGE'
  | 'IDENT'
  | 'OP'
  | 'LPAREN'
  | 'RPAREN'
  | 'COMMA';

interface Token {
  type: TokenType;
  value: string;
}

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];

    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // String literal
    if (ch === '"') {
      let str = '';
      i++;
      while (i < input.length) {
        if (input[i] === '"' && input[i + 1] === '"') {
          str += '"';
          i += 2;
        } else if (input[i] === '"') {
          i++;
          break;
        } else {
          str += input[i++];
        }
      }
      tokens.push({ type: 'STRING', value: str });
      continue;
    }

    // Number literal
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(input[i + 1] || ''))) {
      let num = '';
      while (i < input.length && /[0-9.]/.test(input[i])) {
        num += input[i++];
      }
      tokens.push({ type: 'NUMBER', value: num });
      continue;
    }

    // Parentheses & separators (accept both , and ; for Indonesian Excel users)
    if (ch === '(') {
      tokens.push({ type: 'LPAREN', value: '(' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'RPAREN', value: ')' });
      i++;
      continue;
    }
    if (ch === ',' || ch === ';') {
      tokens.push({ type: 'COMMA', value: ',' });
      i++;
      continue;
    }

    // Multi-char operators
    const two = input.slice(i, i + 2);
    if (two === '<>' || two === '<=' || two === '>=') {
      tokens.push({ type: 'OP', value: two });
      i += 2;
      continue;
    }

    if ('+-*/^&=<>>%'.includes(ch)) {
      tokens.push({ type: 'OP', value: ch });
      i++;
      continue;
    }

    // Identifiers, refs, ranges
    if (/[A-Za-z_$]/.test(ch)) {
      let word = '';
      while (i < input.length && /[A-Za-z0-9_$.:]/.test(input[i])) {
        word += input[i++];
      }
      const upper = word.toUpperCase();
      if (upper === 'TRUE' || upper === 'FALSE') {
        tokens.push({ type: 'BOOL', value: upper });
      } else if (/^\$?[A-Z]+\$?\d+:\$?[A-Z]+\$?\d+$/.test(upper)) {
        tokens.push({ type: 'RANGE', value: upper });
      } else if (/^\$?[A-Z]+\$?\d+$/.test(upper)) {
        tokens.push({ type: 'REF', value: upper });
      } else {
        tokens.push({ type: 'IDENT', value: upper });
      }
      continue;
    }

    // Unknown char
    i++;
  }

  return tokens;
}

type EvalArg = CellScalar | CellScalar[][];

function toNumber(v: CellScalar): number | ExcelError {
  if (isExcelError(v)) return v;
  if (v === null || v === '') return 0;
  if (typeof v === 'number') return Number.isFinite(v) ? v : '#NUM!';
  if (typeof v === 'boolean') return v ? 1 : 0;
  const cleaned = String(v).trim().replace(/,/g, '');
  if (cleaned === '') return 0;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : '#VALUE!';
}

function toText(v: CellScalar): string {
  if (v === null) return '';
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  return String(v);
}

function toBool(v: CellScalar): boolean | ExcelError {
  if (isExcelError(v)) return v;
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v !== 0;
  if (v === null || v === '') return false;
  const upper = String(v).trim().toUpperCase();
  if (upper === 'TRUE') return true;
  if (upper === 'FALSE') return false;
  return '#VALUE!';
}

function flattenArgs(args: EvalArg[]): CellScalar[] {
  const out: CellScalar[] = [];
  for (const a of args) {
    if (Array.isArray(a)) {
      for (const row of a) {
        for (const cell of row) {
          out.push(cell);
        }
      }
    } else {
      out.push(a);
    }
  }
  return out;
}

function asMatrix(arg: EvalArg): CellScalar[][] {
  if (Array.isArray(arg)) return arg;
  return [[arg]];
}

function scalarOf(arg: EvalArg): CellScalar {
  if (Array.isArray(arg)) {
    return arg[0]?.[0] ?? null;
  }
  return arg;
}

function compareValues(a: CellScalar, b: CellScalar, op: string): boolean | ExcelError {
  if (isExcelError(a)) return a;
  if (isExcelError(b)) return b;

  const na = typeof a === 'number' ? a : (typeof a === 'string' && a.trim() !== '' && !Number.isNaN(Number(a)) ? Number(a) : null);
  const nb = typeof b === 'number' ? b : (typeof b === 'string' && b.trim() !== '' && !Number.isNaN(Number(b)) ? Number(b) : null);

  let cmp: number;
  if (na !== null && nb !== null) {
    cmp = na === nb ? 0 : na < nb ? -1 : 1;
  } else {
    const sa = toText(a).toLowerCase();
    const sb = toText(b).toLowerCase();
    cmp = sa === sb ? 0 : sa < sb ? -1 : 1;
  }

  switch (op) {
    case '=':
      return cmp === 0;
    case '<>':
      return cmp !== 0;
    case '<':
      return cmp < 0;
    case '<=':
      return cmp <= 0;
    case '>':
      return cmp > 0;
    case '>=':
      return cmp >= 0;
    default:
      return '#VALUE!';
  }
}

function matchesCriteria(value: CellScalar, criteria: CellScalar): boolean {
  if (isExcelError(value) || isExcelError(criteria)) return false;
  const critStr = toText(criteria).trim();

  const opMatch = critStr.match(/^(<>|<=|>=|<|>|=)(.*)$/);
  if (opMatch) {
    const op = opMatch[1];
    const rhsRaw = opMatch[2].trim();
    const rhsNum = rhsRaw !== '' && !Number.isNaN(Number(rhsRaw)) ? Number(rhsRaw) : rhsRaw;
    const res = compareValues(value, rhsNum, op);
    return res === true;
  }

  // Exact numeric or case-insensitive string equality
  const nv = typeof value === 'number' ? value : (typeof value === 'string' && value.trim() !== '' && !Number.isNaN(Number(value)) ? Number(value) : null);
  const nc = typeof criteria === 'number' ? criteria : (critStr !== '' && !Number.isNaN(Number(critStr)) ? Number(critStr) : null);
  if (nv !== null && nc !== null) return nv === nc;

  return toText(value).trim().toLowerCase() === critStr.toLowerCase();
}

function toProperCase(str: string): string {
  return str.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

function parseRawLiteral(raw: string): CellScalar {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  if (trimmed.toUpperCase() === 'TRUE') return true;
  if (trimmed.toUpperCase() === 'FALSE') return false;
  // Ignore plain dates like 01/12/2026 so they stay text
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(trimmed)) return raw;
  const numeric = Number(trimmed);
  if (Number.isFinite(numeric) && /^-?\d+(\.\d+)?$/.test(trimmed)) {
    return numeric;
  }
  return raw;
}

class FormulaParser {
  private tokens: Token[];
  private pos = 0;
  private getCell: (key: string) => CellScalar;

  constructor(tokens: Token[], getCell: (key: string) => CellScalar) {
    this.tokens = tokens;
    this.getCell = getCell;
  }

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private consume(): Token {
    return this.tokens[this.pos++];
  }

  parse(): EvalArg {
    if (this.tokens.length === 0) return '';
    return this.parseComparison();
  }

  private parseComparison(): EvalArg {
    let left = this.parseConcat();
    while (this.peek()?.type === 'OP' && ['=', '<>', '<', '<=', '>', '>='].includes(this.peek()!.value)) {
      const op = this.consume().value;
      const right = this.parseConcat();
      left = compareValues(scalarOf(left), scalarOf(right), op);
    }
    return left;
  }

  private parseConcat(): EvalArg {
    let left = this.parseAddSub();
    while (this.peek()?.type === 'OP' && this.peek()!.value === '&') {
      this.consume();
      const right = this.parseAddSub();
      const ls = scalarOf(left);
      const rs = scalarOf(right);
      if (isExcelError(ls)) return ls;
      if (isExcelError(rs)) return rs;
      left = toText(ls) + toText(rs);
    }
    return left;
  }

  private parseAddSub(): EvalArg {
    let left = this.parseMulDiv();
    while (this.peek()?.type === 'OP' && (this.peek()!.value === '+' || this.peek()!.value === '-')) {
      const op = this.consume().value;
      const right = this.parseMulDiv();
      const ln = toNumber(scalarOf(left));
      const rn = toNumber(scalarOf(right));
      if (isExcelError(ln)) return ln;
      if (isExcelError(rn)) return rn;
      left = op === '+' ? ln + rn : ln - rn;
    }
    return left;
  }

  private parseMulDiv(): EvalArg {
    let left = this.parsePower();
    while (this.peek()?.type === 'OP' && (this.peek()!.value === '*' || this.peek()!.value === '/')) {
      const op = this.consume().value;
      const right = this.parsePower();
      const ln = toNumber(scalarOf(left));
      const rn = toNumber(scalarOf(right));
      if (isExcelError(ln)) return ln;
      if (isExcelError(rn)) return rn;
      if (op === '/') {
        if (rn === 0) return '#DIV/0!';
        left = ln / rn;
      } else {
        left = ln * rn;
      }
    }
    return left;
  }

  private parsePower(): EvalArg {
    let base = this.parseUnary();
    if (this.peek()?.type === 'OP' && this.peek()!.value === '^') {
      this.consume();
      const exp = this.parsePower();
      const bn = toNumber(scalarOf(base));
      const en = toNumber(scalarOf(exp));
      if (isExcelError(bn)) return bn;
      if (isExcelError(en)) return en;
      const res = Math.pow(bn, en);
      return Number.isFinite(res) ? res : '#NUM!';
    }
    return base;
  }

  private parseUnary(): EvalArg {
    if (this.peek()?.type === 'OP' && (this.peek()!.value === '+' || this.peek()!.value === '-')) {
      const op = this.consume().value;
      const val = this.parseUnary();
      const n = toNumber(scalarOf(val));
      if (isExcelError(n)) return n;
      return op === '-' ? -n : n;
    }
    return this.parsePostfix();
  }

  private parsePostfix(): EvalArg {
    let val = this.parsePrimary();
    while (this.peek()?.type === 'OP' && this.peek()!.value === '%') {
      this.consume();
      const n = toNumber(scalarOf(val));
      if (isExcelError(n)) return n;
      val = n / 100;
    }
    return val;
  }

  private parsePrimary(): EvalArg {
    const tok = this.peek();
    if (!tok) return null;

    if (tok.type === 'NUMBER') {
      this.consume();
      return Number(tok.value);
    }

    if (tok.type === 'STRING') {
      this.consume();
      return tok.value;
    }

    if (tok.type === 'BOOL') {
      this.consume();
      return tok.value === 'TRUE';
    }

    if (tok.type === 'RANGE') {
      this.consume();
      const keys = expandRange(tok.value);
      if (!keys) return '#REF!';
      return keys.map((row) => row.map((k) => this.getCell(k)));
    }

    if (tok.type === 'REF') {
      this.consume();
      return this.getCell(normalizeCellKey(tok.value));
    }

    if (tok.type === 'LPAREN') {
      this.consume();
      const inner = this.parseComparison();
      if (this.peek()?.type === 'RPAREN') this.consume();
      return inner;
    }

    if (tok.type === 'IDENT') {
      const name = this.consume().value;
      if (this.peek()?.type === 'LPAREN') {
        this.consume(); // (
        const args: EvalArg[] = [];
        if (this.peek()?.type !== 'RPAREN') {
          while (true) {
            // Check empty arg
            if (this.peek()?.type === 'COMMA') {
              args.push(null);
              this.consume();
              continue;
            }
            if (this.peek()?.type === 'RPAREN') {
              break;
            }
            args.push(this.parseComparison());
            if (this.peek()?.type === 'COMMA') {
              this.consume();
            } else {
              break;
            }
          }
        }
        if (this.peek()?.type === 'RPAREN') this.consume();
        return this.evalFunction(name, args);
      }
      return '#NAME?';
    }

    this.consume();
    return '#VALUE!';
  }

  private evalFunction(name: string, args: EvalArg[]): EvalArg {
    try {
      switch (name) {
        case 'SUM': {
          let total = 0;
          for (const v of flattenArgs(args)) {
            if (isExcelError(v)) return v;
            if (typeof v === 'number') total += v;
          }
          return total;
        }
        case 'AVERAGE': {
          let total = 0;
          let count = 0;
          for (const v of flattenArgs(args)) {
            if (isExcelError(v)) return v;
            if (typeof v === 'number') {
              total += v;
              count++;
            }
          }
          return count === 0 ? '#DIV/0!' : total / count;
        }
        case 'MIN': {
          const nums: number[] = [];
          for (const v of flattenArgs(args)) {
            if (isExcelError(v)) return v;
            if (typeof v === 'number') nums.push(v);
          }
          return nums.length ? Math.min(...nums) : 0;
        }
        case 'MAX': {
          const nums: number[] = [];
          for (const v of flattenArgs(args)) {
            if (isExcelError(v)) return v;
            if (typeof v === 'number') nums.push(v);
          }
          return nums.length ? Math.max(...nums) : 0;
        }
        case 'COUNT': {
          return flattenArgs(args).filter((v) => typeof v === 'number').length;
        }
        case 'COUNTA': {
          return flattenArgs(args).filter((v) => v !== null && v !== '').length;
        }
        case 'COUNTBLANK': {
          return flattenArgs(args).filter((v) => v === null || v === '').length;
        }
        case 'ABS': {
          const n = toNumber(scalarOf(args[0] ?? 0));
          return isExcelError(n) ? n : Math.abs(n);
        }
        case 'ROUND': {
          const n = toNumber(scalarOf(args[0] ?? 0));
          const digits = toNumber(scalarOf(args[1] ?? 0));
          if (isExcelError(n)) return n;
          if (isExcelError(digits)) return digits;
          const factor = Math.pow(10, Math.trunc(digits));
          return Math.round(n * factor) / factor;
        }
        case 'ROUNDUP': {
          const n = toNumber(scalarOf(args[0] ?? 0));
          const digits = toNumber(scalarOf(args[1] ?? 0));
          if (isExcelError(n)) return n;
          if (isExcelError(digits)) return digits;
          const factor = Math.pow(10, Math.trunc(digits));
          return (n >= 0 ? Math.ceil(n * factor) : Math.floor(n * factor)) / factor;
        }
        case 'ROUNDDOWN': {
          const n = toNumber(scalarOf(args[0] ?? 0));
          const digits = toNumber(scalarOf(args[1] ?? 0));
          if (isExcelError(n)) return n;
          if (isExcelError(digits)) return digits;
          const factor = Math.pow(10, Math.trunc(digits));
          return (n >= 0 ? Math.floor(n * factor) : Math.ceil(n * factor)) / factor;
        }
        case 'IF': {
          const cond = toBool(scalarOf(args[0] ?? false));
          if (isExcelError(cond)) return cond;
          if (cond) return args[1] !== undefined ? scalarOf(args[1]) : true;
          return args[2] !== undefined ? scalarOf(args[2]) : false;
        }
        case 'IFS': {
          for (let i = 0; i < args.length; i += 2) {
            const cond = toBool(scalarOf(args[i] ?? false));
            if (isExcelError(cond)) return cond;
            if (cond) return args[i + 1] !== undefined ? scalarOf(args[i + 1]) : '#N/A';
          }
          return '#N/A';
        }
        case 'AND': {
          const vals = flattenArgs(args);
          for (const v of vals) {
            if (v === null || v === '') continue;
            const b = toBool(v);
            if (isExcelError(b)) return b;
            if (!b) return false;
          }
          return true;
        }
        case 'OR': {
          const vals = flattenArgs(args);
          for (const v of vals) {
            if (v === null || v === '') continue;
            const b = toBool(v);
            if (isExcelError(b)) return b;
            if (b) return true;
          }
          return false;
        }
        case 'NOT': {
          const b = toBool(scalarOf(args[0] ?? false));
          return isExcelError(b) ? b : !b;
        }
        case 'IFERROR': {
          const val = scalarOf(args[0] ?? null);
          if (isExcelError(val)) {
            return args[1] !== undefined ? scalarOf(args[1]) : '';
          }
          return val;
        }
        case 'COUNTIF': {
          if (args.length < 2) return '#VALUE!';
          const range = flattenArgs([args[0]]);
          const crit = scalarOf(args[1]);
          return range.filter((v) => matchesCriteria(v, crit)).length;
        }
        case 'COUNTIFS': {
          if (args.length < 2 || args.length % 2 !== 0) return '#VALUE!';
          const first = flattenArgs([args[0]]);
          let count = 0;
          for (let i = 0; i < first.length; i++) {
            let ok = true;
            for (let p = 0; p < args.length; p += 2) {
              const r = flattenArgs([args[p]]);
              const c = scalarOf(args[p + 1]);
              if (!matchesCriteria(r[i] ?? null, c)) {
                ok = false;
                break;
              }
            }
            if (ok) count++;
          }
          return count;
        }
        case 'SUMIF': {
          if (args.length < 2) return '#VALUE!';
          const range = flattenArgs([args[0]]);
          const crit = scalarOf(args[1]);
          const sumRange = args[2] !== undefined ? flattenArgs([args[2]]) : range;
          let sum = 0;
          for (let i = 0; i < range.length; i++) {
            if (matchesCriteria(range[i], crit)) {
              const sv = sumRange[i];
              if (typeof sv === 'number') sum += sv;
            }
          }
          return sum;
        }
        case 'SUMIFS': {
          if (args.length < 3 || (args.length - 1) % 2 !== 0) return '#VALUE!';
          const sumRange = flattenArgs([args[0]]);
          let sum = 0;
          for (let i = 0; i < sumRange.length; i++) {
            let ok = true;
            for (let p = 1; p < args.length; p += 2) {
              const r = flattenArgs([args[p]]);
              const c = scalarOf(args[p + 1]);
              if (!matchesCriteria(r[i] ?? null, c)) {
                ok = false;
                break;
              }
            }
            if (ok && typeof sumRange[i] === 'number') {
              sum += sumRange[i] as number;
            }
          }
          return sum;
        }
        case 'TRIM': {
          const s = scalarOf(args[0] ?? '');
          return isExcelError(s) ? s : toText(s).trim().replace(/\s+/g, ' ');
        }
        case 'UPPER': {
          const s = scalarOf(args[0] ?? '');
          return isExcelError(s) ? s : toText(s).toUpperCase();
        }
        case 'LOWER': {
          const s = scalarOf(args[0] ?? '');
          return isExcelError(s) ? s : toText(s).toLowerCase();
        }
        case 'PROPER': {
          const s = scalarOf(args[0] ?? '');
          return isExcelError(s) ? s : toProperCase(toText(s));
        }
        case 'LEN': {
          const s = scalarOf(args[0] ?? '');
          return isExcelError(s) ? s : toText(s).length;
        }
        case 'LEFT': {
          const s = scalarOf(args[0] ?? '');
          const n = toNumber(scalarOf(args[1] ?? 1));
          if (isExcelError(s)) return s;
          if (isExcelError(n)) return n;
          return toText(s).slice(0, Math.max(0, Math.trunc(n)));
        }
        case 'RIGHT': {
          const s = scalarOf(args[0] ?? '');
          const n = toNumber(scalarOf(args[1] ?? 1));
          if (isExcelError(s)) return s;
          if (isExcelError(n)) return n;
          const k = Math.max(0, Math.trunc(n));
          const txt = toText(s);
          return k === 0 ? '' : txt.slice(-k);
        }
        case 'MID': {
          const s = scalarOf(args[0] ?? '');
          const start = toNumber(scalarOf(args[1] ?? 1));
          const len = toNumber(scalarOf(args[2] ?? 0));
          if (isExcelError(s)) return s;
          if (isExcelError(start)) return start;
          if (isExcelError(len)) return len;
          if (start < 1 || len < 0) return '#VALUE!';
          return toText(s).slice(Math.trunc(start) - 1, Math.trunc(start) - 1 + Math.trunc(len));
        }
        case 'CONCAT':
        case 'CONCATENATE': {
          return flattenArgs(args)
            .map((v) => (isExcelError(v) ? '' : toText(v)))
            .join('');
        }
        case 'VLOOKUP': {
          if (args.length < 3) return '#VALUE!';
          const lookup = scalarOf(args[0]);
          if (isExcelError(lookup)) return lookup;
          const matrix = asMatrix(args[1]);
          const colIdx = toNumber(scalarOf(args[2]));
          if (isExcelError(colIdx)) return colIdx;
          const exact = args[3] !== undefined ? toBool(scalarOf(args[3])) : true;
          const ci = Math.trunc(colIdx) - 1;
          if (ci < 0 || ci >= (matrix[0]?.length ?? 0)) return '#REF!';

          const targetStr = toText(lookup).trim().toLowerCase();
          if (exact === false) {
            for (const row of matrix) {
              const key = row[0];
              if (toText(key).trim().toLowerCase() === targetStr) {
                return row[ci] ?? null;
              }
            }
            return '#N/A';
          }
          // Approximate match (last <= lookup)
          let found: CellScalar = '#N/A';
          for (const row of matrix) {
            const cmp = compareValues(row[0], lookup, '<=');
            if (cmp === true) found = row[ci] ?? null;
          }
          return found;
        }
        case 'HLOOKUP': {
          if (args.length < 3) return '#VALUE!';
          const lookup = scalarOf(args[0]);
          if (isExcelError(lookup)) return lookup;
          const matrix = asMatrix(args[1]);
          const rowIdx = toNumber(scalarOf(args[2]));
          if (isExcelError(rowIdx)) return rowIdx;
          const ri = Math.trunc(rowIdx) - 1;
          if (ri < 0 || ri >= matrix.length) return '#REF!';
          const targetStr = toText(lookup).trim().toLowerCase();
          const firstRow = matrix[0] || [];
          for (let c = 0; c < firstRow.length; c++) {
            if (toText(firstRow[c]).trim().toLowerCase() === targetStr) {
              return matrix[ri][c] ?? null;
            }
          }
          return '#N/A';
        }
        case 'MATCH': {
          if (args.length < 2) return '#VALUE!';
          const lookup = scalarOf(args[0]);
          if (isExcelError(lookup)) return lookup;
          const arr = flattenArgs([args[1]]);
          const targetStr = toText(lookup).trim().toLowerCase();
          for (let i = 0; i < arr.length; i++) {
            if (toText(arr[i]).trim().toLowerCase() === targetStr) {
              return i + 1;
            }
          }
          return '#N/A';
        }
        case 'INDEX': {
          if (args.length < 2) return '#VALUE!';
          const matrix = asMatrix(args[0]);
          const rIdx = toNumber(scalarOf(args[1]));
          if (isExcelError(rIdx)) return rIdx;
          const cIdx = args[2] !== undefined ? toNumber(scalarOf(args[2])) : 1;
          if (isExcelError(cIdx)) return cIdx;

          if (matrix.length === 1 && matrix[0].length > 1 && args[2] === undefined) {
            const ci = Math.trunc(rIdx) - 1;
            return ci >= 0 && ci < matrix[0].length ? matrix[0][ci] : '#REF!';
          }
          const ri = Math.trunc(rIdx) - 1;
          const ci = Math.trunc(cIdx) - 1;
          if (ri < 0 || ri >= matrix.length || ci < 0 || ci >= (matrix[ri]?.length ?? 0)) {
            return '#REF!';
          }
          return matrix[ri][ci] ?? null;
        }
        case 'TODAY': {
          const d = new Date();
          return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
        }
        case 'YEAR': {
          const s = toText(scalarOf(args[0] ?? ''));
          const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
          if (m) return Number(m[3]);
          const d = new Date(s);
          return Number.isNaN(d.getTime()) ? '#VALUE!' : d.getFullYear();
        }
        case 'MONTH': {
          const s = toText(scalarOf(args[0] ?? ''));
          const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
          if (m) return Number(m[2]);
          const d = new Date(s);
          return Number.isNaN(d.getTime()) ? '#VALUE!' : d.getMonth() + 1;
        }
        case 'DAY': {
          const s = toText(scalarOf(args[0] ?? ''));
          const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
          if (m) return Number(m[1]);
          const d = new Date(s);
          return Number.isNaN(d.getTime()) ? '#VALUE!' : d.getDate();
        }
        default:
          return '#NAME?';
      }
    } catch {
      return '#VALUE!';
    }
  }
}

export function evaluateSheet(sheet: SheetGrid): Record<string, CellScalar> {
  const cache: Record<string, CellScalar> = {};
  const visiting = new Set<string>();

  const getCell = (key: string): CellScalar => {
    const clean = normalizeCellKey(key);
    if (clean in cache) return cache[clean];
    const cell = sheet[clean];
    if (!cell || cell.raw === undefined || cell.raw === '') {
      cache[clean] = null;
      return null;
    }

    if (visiting.has(clean)) {
      return '#CYCLE!';
    }

    const raw = cell.raw;
    if (raw.startsWith('=')) {
      visiting.add(clean);
      try {
        const tokens = tokenize(raw.slice(1));
        const parser = new FormulaParser(tokens, getCell);
        const result = scalarOf(parser.parse());
        cache[clean] = result;
      } catch {
        cache[clean] = '#VALUE!';
      } finally {
        visiting.delete(clean);
      }
      return cache[clean];
    }

    const parsed = parseRawLiteral(raw);
    cache[clean] = parsed;
    return parsed;
  };

  for (const key of Object.keys(sheet)) {
    getCell(key);
  }

  return cache;
}

export function formatCellValue(value: CellScalar, format: CellFormat = 'general'): string {
  if (value === null || value === undefined) return '';
  if (isExcelError(value)) return value;
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
  if (typeof value === 'string') return value;

  if (format === 'currency') {
    return `Rp ${Math.round(value).toLocaleString('id-ID')}`;
  }
  if (format === 'percent') {
    return `${(value * 100).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`;
  }
  if (format === 'number') {
    return value.toLocaleString('id-ID', { maximumFractionDigits: 2 });
  }
  return Number.isInteger(value)
    ? value.toLocaleString('id-ID')
    : value.toLocaleString('id-ID', { maximumFractionDigits: 4 });
}

export function exportSheetToCSV(
  sheet: SheetGrid,
  evaluated: Record<string, CellScalar>,
  cols: string[] = COLUMNS,
  rows: number = ROW_COUNT,
): string {
  const lines: string[] = [];
  for (let r = 1; r <= rows; r++) {
    const rowVals = cols.map((c) => {
      const key = `${c}${r}`;
      const val = evaluated[key];
      const str = val === null || val === undefined ? (sheet[key]?.raw ?? '') : String(val);
      if (/[",\n]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    });
    lines.push(rowVals.join(','));
  }
  return lines.join('\n');
}
