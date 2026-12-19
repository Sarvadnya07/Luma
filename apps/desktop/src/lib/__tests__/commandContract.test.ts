import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

/**
 * Transport ↔ command contract.
 *
 * The classic desktop-only failure is a frontend `invoke("some_command")` that
 * no Rust command is registered for, or an argument key that does not match the
 * Rust parameter after Tauri's camelCase → snake_case mapping. This test parses
 * both sides and fails on any drift.
 */

const DESKTOP_ROOT = process.cwd();
const FRONTEND_SOURCE = path.resolve(DESKTOP_ROOT, "src/lib/tauri.ts");
const TAURI_SRC = path.resolve(DESKTOP_ROOT, "src-tauri/src");
const COMMANDS_DIR = path.resolve(TAURI_SRC, "commands");
const MAIN_RS = path.resolve(TAURI_SRC, "main.rs");

interface FrontendCall {
  command: string;
  keys: string[];
  line: number;
}

function isIdentStart(ch: string): boolean {
  return /[A-Za-z_$]/.test(ch);
}

function readQuoted(source: string, start: number): string {
  // start points at the opening quote
  let out = "";
  for (let i = start + 1; i < source.length; i++) {
    const ch = source[i];
    if (ch === "\\") {
      out += source[i + 1] ?? "";
      i++;
    } else if (ch === '"') {
      return out;
    } else {
      out += ch;
    }
  }
  throw new Error("unterminated string literal");
}

/** Skips whitespace and comments. */
function skipWs(source: string, start: number): number {
  let i = start;
  while (i < source.length) {
    const ch = source[i];
    if (ch === " " || ch === "\n" || ch === "\r" || ch === "\t") {
      i++;
    } else if (ch === "/" && source[i + 1] === "/") {
      const nl = source.indexOf("\n", i);
      i = nl === -1 ? source.length : nl + 1;
    } else if (ch === "/" && source[i + 1] === "*") {
      const end = source.indexOf("*/", i);
      i = end === -1 ? source.length : end + 2;
    } else {
      break;
    }
  }
  return i;
}

/** Returns index just past the closing `}` of the object starting at `start`. */
function findObjectEnd(source: string, start: number): number {
  let depth = 0;
  for (let i = start; i < source.length; i++) {
    const ch = source[i];
    if (ch === '"') {
      i = readStringEnd(source, i);
    } else if (ch === "{") {
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0) return i + 1;
    }
  }
  throw new Error("unterminated object literal");
}

function readStringEnd(source: string, start: number): number {
  for (let i = start + 1; i < source.length; i++) {
    if (source[i] === "\\") {
      i++;
    } else if (source[i] === '"') {
      return i;
    }
  }
  throw new Error("unterminated string literal");
}

/**
 * Collects argument keys from an object literal: top-level names, plus
 * one-level-deep paths for inline nested objects (`payload.book_ids`).
 */
function topLevelKeys(source: string, start: number, end: number): string[] {
  const keys: string[] = [];
  const stack: string[] = [];
  let depth = 0;
  let lastSignificant = "";
  for (let i = start; i < end; i++) {
    const ch = source[i];
    if (/\s/.test(ch!)) continue;

    if (ch === '"') {
      i = readStringEnd(source, i);
      lastSignificant = '"';
      continue;
    }
    if (ch === "{") {
      depth++;
      lastSignificant = "{";
      continue;
    }
    if (ch === "[" || ch === "(") {
      depth++;
      lastSignificant = ch;
      continue;
    }
    if (ch === "}" || ch === "]" || ch === ")") {
      depth--;
      lastSignificant = ch;
      continue;
    }
    if ((depth === 1 || depth === 2) && isIdentStart(ch!)) {
      const atEntry = lastSignificant === "{" || lastSignificant === ",";
      let j = i;
      while (j < end && /[\w$]/.test(source[j]!)) j++;
      const ident = source.slice(i, j);
      const after = skipWs(source, j);
      const next = source[after];
      if (atEntry && (next === ":" || depth === 1)) {
        if (depth === 1) {
          keys.push(ident);
          stack[0] = ident;
        } else if (stack[0] && next === ":") {
          keys.push(`${stack[0]}.${ident}`);
        }
      }
      i = j - 1;
      lastSignificant = "x";
      continue;
    }
    lastSignificant = ch!;
  }
  return keys;
}

function extractFrontendCalls(): FrontendCall[] {
  const source = readFileSync(FRONTEND_SOURCE, "utf8");
  const calls: FrontendCall[] = [];
  let searchFrom = 0;

  while (true) {
    const idx = source.indexOf("_call", searchFrom);
    if (idx === -1) break;
    searchFrom = idx + 5;

    // Must be a call, not a declaration/substring.
    const prev = source[idx - 1];
    if (prev && /[\w$.]/.test(prev) && prev !== ".") continue;

    let i = idx + "_call".length;
    i = skipWs(source, i);

    // Optional generics: _call<T>(...)
    if (source[i] === "<") {
      let depth = 0;
      for (; i < source.length; i++) {
        if (source[i] === "<") depth++;
        if (source[i] === ">") {
          depth--;
          if (depth === 0) {
            i++;
            break;
          }
        }
      }
      i = skipWs(source, i);
    }

    if (source[i] !== "(") continue;
    i = skipWs(source, i + 1);
    if (source[i] !== '"') continue;

    const command = readQuoted(source, i);
    const line = source.slice(0, idx).split("\n").length;

    let keys: string[] = [];
    let j = skipWs(source, readStringEnd(source, i) + 1); // past closing quote
    if (source[j] === ",") {
      j = skipWs(source, j + 1);
      if (source[j] === "{") {
        const end = findObjectEnd(source, j);
        keys = topLevelKeys(source, j, end);
      }
      // else: variable / undefined / null argument — no literal keys to check
    }

    calls.push({ command, keys, line });
  }

  return calls;
}

function extractRegisteredCommands(): Set<string> {
  const source = readFileSync(MAIN_RS, "utf8");
  const start = source.indexOf("generate_handler![");
  if (start === -1) throw new Error("generate_handler! not found in main.rs");
  const end = source.indexOf("])", start);
  const block = source.slice(start, end === -1 ? undefined : end);
  const commands = new Set<string>();
  for (const match of block.matchAll(/commands::([a-z0-9_]+)/g)) {
    commands.add(match[1]!);
  }
  return commands;
}

interface RustParam {
  name: string;
  type: string;
}

interface RustCommand {
  name: string;
  params: RustParam[];
}

function splitTopLevel(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const ch of text) {
    if (ch === "<" || ch === "(" || ch === "[" || ch === "{") depth++;
    if (ch === ">" || ch === ")" || ch === "]" || ch === "}") depth--;
    if (ch === "," && depth === 0) {
      parts.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current);
  return parts;
}

function extractRustCommands(): Map<string, RustCommand> {
  const commands = new Map<string, RustCommand>();
  const files = readdirSync(COMMANDS_DIR).filter((f) => f.endsWith(".rs"));

  for (const file of files) {
    const source = readFileSync(path.join(COMMANDS_DIR, file), "utf8");
    const attr = /#\[tauri::command(?:\s*\([^)]*\))?\]/g;
    for (const match of source.matchAll(attr)) {
      const rest = source.slice(match.index! + match[0].length);
      const fn = /pub\s+(?:async\s+)?fn\s+([a-z0-9_]+)\s*\(/.exec(rest);
      if (!fn) continue;

      const name = fn[1]!;
      const paramsStart = match.index! + match[0].length + fn.index! + fn[0].length;
      const paramsEnd = findClosingParen(source, paramsStart - 1);
      const rawParams = source.slice(paramsStart, paramsEnd);

      const params = splitTopLevel(rawParams)
        .map((p) => p.trim())
        .filter(Boolean)
        .map((p) => {
          const colon = p.indexOf(":");
          const paramName = (colon === -1 ? p : p.slice(0, colon)).trim().replace(/^mut\s+/, "");
          const paramType = colon === -1 ? "" : p.slice(colon + 1).trim();
          return { name: paramName, type: paramType };
        })
        // Injected by Tauri; never part of the frontend payload.
        .filter(({ type }) => !/^(State|AppHandle|Window|WebviewWindow)\b/.test(type));

      commands.set(name, { name, params });
    }
  }

  return commands;
}

function findClosingParen(source: string, openIndex: number): number {
  let depth = 0;
  for (let i = openIndex; i < source.length; i++) {
    if (source[i] === "(") depth++;
    if (source[i] === ")") {
      depth--;
      if (depth === 0) return i;
    }
  }
  throw new Error("unterminated parameter list");
}

function toSnake(key: string): string {
  return key.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`);
}

function extractLocalStructs(): Map<string, Set<string>> {
  const structs = new Map<string, Set<string>>();
  const files = readdirSync(COMMANDS_DIR).filter((f) => f.endsWith(".rs"));
  for (const file of files) {
    const source = readFileSync(path.join(COMMANDS_DIR, file), "utf8");
    for (const match of source.matchAll(/pub\s+struct\s+(\w+)\s*\{([\s\S]*?)\n\}/g)) {
      const fields = new Set<string>();
      for (const field of match[2]!.matchAll(/pub\s+(\w+)\s*:/g)) {
        fields.add(field[1]!);
      }
      if (fields.size > 0) structs.set(match[1]!, fields);
    }
  }
  return structs;
}

function unwrapOption(type: string): string {
  return type.replace(/^Option<(.+)>$/, "$1").trim();
}

describe("transport ↔ Rust command contract", () => {
  const calls = extractFrontendCalls();
  const registered = extractRegisteredCommands();
  const rustCommands = extractRustCommands();
  const localStructs = extractLocalStructs();

  it("parses every frontend transport call", () => {
    expect(calls.length).toBeGreaterThan(50);
    expect(calls.every((c) => c.command.length > 0)).toBe(true);
    expect(registered.size).toBeGreaterThan(50);
    expect(rustCommands.size).toBeGreaterThan(50);
    expect(calls.some((c) => c.keys.some((k) => k.includes(".")))).toBe(true);
  });

  it("only invokes commands registered in the Rust handler", () => {
    const missing = calls
      .filter((c) => !registered.has(c.command))
      .map((c) => `${c.command} (tauri.ts:${c.line})`);
    expect(missing, `unregistered commands: ${missing.join(", ")}`).toEqual([]);
  });

  it("sends only argument names that map onto Rust command parameters", () => {
    const problems: string[] = [];

    for (const call of calls) {
      const rust = rustCommands.get(call.command);
      if (!rust) {
        problems.push(`${call.command}: no #[tauri::command] definition found`);
        continue;
      }
      for (const key of call.keys) {
        if (key.includes(".")) continue; // nested payload keys checked below
        const snake = toSnake(key);
        if (!rust.params.some((p) => p.name === snake)) {
          problems.push(
            `${call.command}: frontend arg "${key}" → "${snake}" not in Rust params [${rust.params
              .map((p) => p.name)
              .join(", ")}]`
          );
        }
      }
    }

    expect(problems, problems.join("\n")).toEqual([]);
  });

  it("sends only nested payload fields declared on the Rust payload struct", () => {
    const problems: string[] = [];
    let checked = 0;

    for (const call of calls) {
      const rust = rustCommands.get(call.command);
      if (!rust) continue;

      for (const key of call.keys) {
        if (!key.includes(".")) continue;
        const [parent, child] = key.split(".") as [string, string];
        const param = rust.params.find((p) => p.name === toSnake(parent));
        if (!param) continue;

        const structName = unwrapOption(param.type);
        const fields = localStructs.get(structName);
        if (!fields) continue; // struct lives outside the command layer

        checked++;
        if (!fields.has(child)) {
          problems.push(
            `${call.command}: ${parent}.${child} is not a field of ${structName} [${[...fields].join(
              ", "
            )}]`
          );
        }
      }
    }

    expect(checked, "nested payload fields were actually inspected").toBeGreaterThanOrEqual(3);
    expect(problems, problems.join("\n")).toEqual([]);
  });
});
