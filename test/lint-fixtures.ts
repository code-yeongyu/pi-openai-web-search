import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Keys track the old recommended rules applicable to .ts files (Biome 2.5.14).
// Check the diagnostic in its own file, not just the process exit status.
type Fixtures = Record<string, [diagnostic: string, code: string]>;
const violations: Fixtures = {
	// Explicit project rules.
	noExplicitAny: ["typescript(no-explicit-any)", "export type Result = any;"],
	noNonNullAssertion: ["typescript(no-non-null-assertion)", "export const get = (x?: number) => x!;"],
	useConst: ["eslint(prefer-const)", "export function read() { let n = 1; return n; }"],
	useImportType: ["typescript(consistent-type-imports)", 'import { Stats } from "node:fs"; export type Data = Stats;'],

	// Recommended checks and additional regression cases.
	noAccumulatingSpread: ["oxc(no-accumulating-spread)", "export const data = [1].reduce((xs, x) => [...xs, x], []);"],
	noAdjacentSpacesInRegex: ["eslint(no-regex-spaces)", "export const re = /a   b/;"],
	noApproximativeNumericConstant: ["oxc(approx-constant)", "export const pi = 3.14159;"],
	noArguments: ["eslint(prefer-rest-params)", "export function first() {return arguments[0];}"],
	noAssignInExpressions: ["eslint(no-restricted-syntax)", "export function set(n: number) { return (n = 1); }"],
	noAsyncPromiseExecutor: [
		"eslint(no-async-promise-executor)",
		"export const p = new Promise(async (resolve) => resolve(1));",
	],
	noBannedTypes: ["typescript(no-unsafe-function-type)", "export type Callback = Function;"],
	noCatchAssign: ["eslint(no-ex-assign)", "try { foo(); } catch (e) { e = 2; }"],
	noClassAssign: ["eslint(no-class-assign)", "class A {} A = 1;"],
	noCommaOperator: ["eslint(no-sequences)", "export const x = (foo(), 2);"],
	noCompareNegZero: ["eslint(no-compare-neg-zero)", "export const check = (n: number) => n === -0;"],
	noConfusingLabels: ["eslint(no-labels)", "label: { f(); break label; }"],
	noConfusingVoidType: ["typescript(no-invalid-void-type)", "export type T = void | number;"],
	noConstAssign: ["eslint(no-const-assign)", "const a = 1; a = 2;"],
	noConstEnum: ["oxc(no-const-enum)", "export const enum Color { Red }"],
	noConstantCondition: ["eslint(no-constant-condition)", "if (true) foo();"],
	noConstantMathMinMaxClamp: [
		"oxc(bad-min-max-func)",
		"export const clamp = (n: number) => Math.min(0, Math.max(1, n));",
	],
	noConstructorReturn: ["eslint(no-constructor-return)", "export class C { constructor(){ return {}; } }"],
	noDebugger: ["eslint(no-debugger)", "debugger;"],
	noDocumentCookie: ["unicorn(no-document-cookie)", 'document.cookie = "";'],
	noDoubleEquals: ["eslint(eqeqeq)", "export const zero = (x: unknown) => x == 0;"],
	noDuplicateCase: ["eslint(no-duplicate-case)", "switch (x) { case 1: break; case 1: break; }"],
	noDuplicateClassMembers: ["Identifier `x` has already been declared [Error]", "export class C { x() {} x() {} }"],
	noDuplicateElseIf: ["eslint(no-dupe-else-if)", "if (a) f(); else if (a) g();"],
	noDuplicateEnumValues: ["typescript(no-duplicate-enum-values)", "export enum Color { Red = 1, Blue = 1 }"],
	noDuplicateObjectKeys: ["eslint(no-dupe-keys)", "export const x = {a: 1, a: 2};"],
	noDuplicateParameters: ["Identifier `a` has already been declared [Error]", "export function f(a, a) {return a;}"],
	noDynamicNamespaceImportAccess: [
		"import(namespace)",
		'import * as m from "../valid.js"; export const read = (key: string) => m[key];',
	],
	noEmptyCharacterClassInRegex: ["eslint(no-empty-character-class)", "export const re = /[]/;"],
	noEmptyPattern: ["eslint(no-empty-pattern)", "const {} = {};"],
	noEmptyTypeParameters: ["TS(1098)", "export type Result<> = string;"],
	noExtraBooleanCast: ["eslint(no-extra-boolean-cast)", "if (!!x) f();"],
	noExtraNonNullAssertion: ["typescript(no-extra-non-null-assertion)", "export const get = (x?: number) => x!!;"],
	noFallthroughSwitchClause: [
		"eslint(no-fallthrough)",
		"export function f(n: number) { switch(n) { case 0: n++; case 1: return n; } }",
	],
	noFlatMapIdentity: ["unicorn(prefer-array-flat)", "export const values = [[1]].flatMap(x => x);"],
	noFunctionAssign: ["eslint(no-func-assign)", "function f() {} f = g;"],
	noGlobalAssign: ["eslint(no-global-assign)", "undefined = 1;"],
	noGlobalEval: ["eslint(no-eval)", 'export const value = eval("1");'],
	noGlobalIsFinite: ["eslint(no-restricted-globals)", "export const bad = isFinite(0);"],
	noGlobalIsNan: ["eslint(no-restricted-globals)", "export const bad = isNaN(0);"],
	noGlobalObjectCalls: ["eslint(no-obj-calls)", "Math();"],
	noImplicitAnyLet: ["eslint(no-restricted-syntax)", "export function f() { let n; n = 1; return n; }"],
	noImportAssign: ["eslint(no-import-assign)", 'import {ok} from "../valid.js"; ok = false;'],
	noInnerDeclarations: ["eslint(no-inner-declarations)", "if (test) { var a = 1; } f(a);"],
	noInvalidBuiltinInstantiation: ["unicorn(new-for-builtins)", "export const m = Map();"],
	noInvalidConstructorSuper: ["eslint(constructor-super)", "export class Child extends Parent { constructor() {} }"],
	noInvalidUseBeforeDeclaration: ["eslint(no-use-before-define)", "f(x); const x = 1;"],
	noIrregularWhitespace: ["eslint(no-irregular-whitespace)", "export\u00a0const x = 1;"],
	noLabelVar: ["eslint(no-label-var)", "let x = 2; x: while (x--) break x;"],
	noMisleadingCharacterClass: ["eslint(no-misleading-character-class)", "export const re = /[a\\u0301]/;"],
	noMisleadingInstantiator: ["typescript(no-misused-new)", "export interface C { new(): C; }"],
	noMisrefactoredShorthandAssign: [
		"oxc(misrefactored-assign-op)",
		"export function f(n: number) { n += n + 1; return n; }",
	],
	noNonNullAssertedOptionalChain: [
		"typescript(no-non-null-asserted-optional-chain)",
		"export const f = (x?: string) => x?.length!;",
	],
	noNonoctalDecimalEscape: ["Invalid escape sequence [Error]", 'export const x = "\\8";'],
	noOctalEscape: ["octal escape sequences are deprecated [Error]", 'export const x = "\\123";'],
	noPrecisionLoss: ["eslint(no-loss-of-precision)", "export const n = 9007199254740993;"],
	noProto: ["eslint(no-proto)", "export const p = obj.__proto__;"],
	noPrototypeBuiltins: ["eslint(no-prototype-builtins)", 'export const ok = (x: object) => x.hasOwnProperty("id");'],
	noRedeclare: ["eslint(no-redeclare)", "var x = 1; var x = 2; f(x);"],
	noRedundantUseStrict: ["eslint(strict)", '"use strict"; export const x = 1;'],
	noScriptUrl: ["eslint(no-script-url)", 'export const link = "javascript:void(0)";'],
	noSelfAssign: ["eslint(no-self-assign)", "export function f(n: number) { n = n; return n; }"],
	noSelfCompare: ["eslint(no-self-compare)", "export const same = (x: number) => x === x;"],
	noSetterReturn: ["eslint(no-setter-return)", "export const obj = {set value(n: number) {return n;}};"],
	noShadowRestrictedNames: [
		"eslint(no-shadow-restricted-names)",
		"export function f(undefined: number) {return undefined;}",
	],
	noSparseArray: ["eslint(no-sparse-arrays)", "export const list = [1,,2];"],
	noStaticOnlyClass: ["unicorn(no-static-only-class)", "export class C { static f() {} }"],
	noStringCaseMismatch: ["eslint(no-restricted-syntax)", 'export const bad = (x: string) => x.toLowerCase() === "A";'],
	noSwitchDeclarations: ["eslint(no-case-declarations)", "switch(x) {case 0: const y = 1; f(y);}"],
	noTemplateCurlyInString: ["eslint(no-template-curly-in-string)", `export const text = "\${name}";`],
	noThenProperty: ["unicorn(no-thenable)", "export const data = {then() {}};"],
	noThisInStatic: ["eslint(no-restricted-syntax)", "export class C { static get() { return this; } }"],
	noTsExpectError: ["typescript(ban-ts-comment)", "// @ts-expect-error: with a reason\nexport const x = 1;"],
	noTsIgnore: ["typescript(ban-ts-comment)", "// @ts-ignore\nexport const x = 1;"],
	noUnreachable: ["eslint(no-unreachable)", "export function f() { return 1; f(); }"],
	noUnreachableSuper: [
		"eslint(no-this-before-super)",
		"export class C extends B {constructor() {this.x = 1; super();}}",
	],
	noUnsafeDeclarationMerging: [
		"typescript(no-unsafe-declaration-merging)",
		"export class C {} export interface C {x: number;}",
	],
	noUnsafeFinally: ["eslint(no-unsafe-finally)", "export function f() { try { g(); } finally { return 1; } }"],
	noUnsafeNegation: ["eslint(no-unsafe-negation)", "export const result = !x in obj;"],
	noUnsafeOptionalChaining: ["eslint(no-unsafe-optional-chaining)", "export const result = (x?.y).z;"],
	noUnusedFunctionParameters: ["eslint(no-unused-vars)", "export const pick = (a: number, b: number) => b;"],
	noUnusedImports: ["eslint(no-unused-vars)", 'import { ok } from "../valid.js";'],
	noUnusedLabels: ["eslint(no-unused-labels)", "label: while (n--) f();"],
	noUnusedPrivateClassMembers: ["eslint(no-unused-private-class-members)", "export class C { #unused = 1; }"],
	noUnusedVariables: ["eslint(no-unused-vars)", "const unused = 1;"],
	noUpperCaseMismatch: ["eslint(no-restricted-syntax)", 'export const bad = (x: string) => "a" === x.toUpperCase();'],
	noUselessCatch: ["eslint(no-useless-catch)", "try { f(); } catch(e) { throw e; }"],
	noUselessConstructor: ["eslint(no-useless-constructor)", "export class C { constructor() {} }"],
	noUselessContinue: ["eslint(no-restricted-syntax)", "export function f(n: number) { while (n--) { continue; } }"],
	noUselessEmptyExport: ["typescript(no-useless-empty-export)", "export const x = 1; export {};"],
	noUselessEscapeInRegex: ["eslint(no-useless-escape)", "export const re = /\\a/;"],
	noUselessEscapeInString: ["eslint(no-useless-escape)", 'export const text = "\\a";'],
	noUselessLabel: ["eslint(no-extra-label)", "loop: while (n--) { break loop; }"],
	noUselessLoneBlockStatements: ["eslint(no-lone-blocks)", "{ f(); }"],
	noUselessRegexBackrefs: ["eslint(no-useless-backreference)", "export const re = /(a)|b\\1/;"],
	noUselessRename: ["eslint(no-useless-rename)", "export const {a: a} = obj;"],
	noUselessStringRaw: ["eslint(no-restricted-syntax)", "export const text = String.raw`abc`;"],
	noUselessSwitchCase: ["unicorn(no-useless-switch-case)", "switch (x) { case 1: default: f(); }"],
	noUselessTernary: ["eslint(no-unneeded-ternary)", "export const result = ok ? true : false;"],
	noUselessThisAlias: ["typescript(no-this-alias)", "export class C { get() { const self = this; return self; } }"],
	noUselessTypeConstraint: [
		"typescript(no-unnecessary-type-constraint)",
		"export type Box<T extends unknown> = {value: T};",
	],
	noUselessUndefinedInitialization: ["eslint(no-undef-init)", "let x = undefined; x = 2; f(x);"],
	noVoidTypeReturn: ["eslint(no-restricted-syntax)", "export function f(): void { return undefined; }"],
	noWith: ["'with' statements are not allowed [Error]", "with (obj) { f(); }"],
	useAdjacentOverloadSignatures: [
		"typescript(adjacent-overload-signatures)",
		"export interface A { x(): string; y(): void; x(n: number): string; }",
	],
	useArrayLiterals: ["eslint(no-array-constructor)", "export const list = new Array(1,2);"],
	useArrowFunction: ["eslint(no-restricted-syntax)", "export const read = function () { return 1; };"],
	useDateNow: ["unicorn(prefer-date-now)", "export const time = new Date().getTime();"],
	useDefaultSwitchClauseLast: ["eslint(default-case-last)", "switch(x) { default: break; case 1: break; }"],
	useExponentiationOperator: [
		"eslint(prefer-exponentiation-operator)",
		"export const square = (x: number) => Math.pow(x, 2);",
	],
	useFlatMap: ["unicorn(prefer-array-flat-map)", "export const list = [1].map(x => [x]).flat();"],
	useIndexOf: ["unicorn(prefer-array-index-of)", "export const index = [1].findIndex(x => x === 1);"],
	useIsArray: ["unicorn(no-instanceof-array)", "export const check = (x: unknown) => x instanceof Array;"],
	useIsNan: ["eslint(use-isnan)", "export const result = (x: number) => x === NaN;"],
	useIterableCallbackReturn: ["eslint(array-callback-return)", "export const data = [1].map(() => {});"],
	useLiteralEnumMembers: ["typescript(prefer-literal-enum-member)", "export enum Color { Red = getValue() }"],
	useNamespaceKeyword: ["typescript(prefer-namespace-keyword)", "export module Data {export type T = string;}"],
	useNumericLiterals: ["eslint(prefer-numeric-literals)", 'export const n = parseInt("111", 2);'],
	useParseIntRadix: ["eslint(radix)", 'export const n = parseInt("10");'],
	useRegexLiterals: ["eslint(prefer-regex-literals)", 'export const re = new RegExp("abc");'],
	useShorthandFunctionType: ["typescript(prefer-function-type)", "export type F = { (): number };"],
	useSimpleNumberKeys: ["eslint(no-restricted-syntax)", "export const data = { 0x1: true };"],
	useTemplate: ["eslint(prefer-template)", 'export const text = (x: string) => "a" + x;'],
	useValidForDirection: ["eslint(for-direction)", "for (let i = 0; i < 10; i--) f(i);"],
	useValidTypeof: ["eslint(valid-typeof)", 'export const check = (x: unknown) => typeof x === "str";'],
	useYield: ["eslint(require-yield)", "export function* gen() {return 1;}"],
};

const typedViolations: Fixtures = {
	useGetterReturn: ["typescript(TS2378)", "export const obj = { get value() {} };"],
	useExportType: ["typescript(consistent-type-exports)", "type Data = string; export {Data};"],
	useOptionalChain: ["typescript(prefer-optional-chain)", "export const f = (x?: {a: number}) => x && x.a;"],
	noUnnecessaryTypeAssertion: [
		"typescript(no-unnecessary-type-assertion)",
		"export const get = (n: number) => n as number;",
	],
	noFloatingPromises: ["typescript(no-floating-promises)", "export function fire() { Promise.resolve(); }"],
};

const cwd = mkdtempSync(join(tmpdir(), "pi-lint-"));
function run(status: number, ...args: string[]): string {
	const result = spawnSync("bun", ["run", ...args], { cwd, encoding: "utf8" });
	if (result.error) throw result.error;
	assert.equal(result.status, status, `${result.stdout}${result.stderr}`);
	return result.stdout;
}

function checkViolations(script: string, fixtures: Fixtures): void {
	const dir = join(cwd, "test/negative");
	mkdirSync(dir);
	for (const [name, [, code]] of Object.entries(fixtures)) {
		writeFileSync(join(dir, `${name}.ts`), code);
	}
	const lines = run(1, script, "--format=unix").replaceAll("\\", "/").split(/\r?\n/);
	for (const [name, [rule]] of Object.entries(fixtures)) {
		// Syntax errors from the parser have a message, not a rule ID.
		const expected = rule.endsWith("[Error]") ? rule : `[Error/${rule}]`;
		const diagnostics = lines.filter((line) => line.includes(`/${name}.ts:`));
		assert(
			diagnostics.some((line) => line.endsWith(expected)),
			`${name}: missing ${rule} in ${diagnostics.join(", ")}`,
		);
	}
	rmSync(dir, { recursive: true });
}

try {
	for (const file of ["package.json", ".oxlintrc.json", ".oxfmtrc.json"]) copyFileSync(file, join(cwd, file));
	for (const dir of ["src/dist", "test/node_modules"]) mkdirSync(join(cwd, dir), { recursive: true });
	for (const file of ["src/dist/ignored.ts", "test/node_modules/ignored.ts", "src/ignored.js"]) {
		writeFileSync(join(cwd, file), "not valid code");
	}
	writeFileSync(join(cwd, "tsconfig.json"), '{"compilerOptions":{"strict":true,"target":"ES2022"}}');
	writeFileSync(
		join(cwd, "src/path.d.ts"),
		'declare module "path" {\n\texport function basename(path: string): string;\n}\n',
	);
	writeFileSync(join(cwd, "vitest.config.ts"), "export default {};\n");
	writeFileSync(join(cwd, "test/valid.ts"), "export const ok = true;\n");
	// The four explicit opt-outs and the recommended equality rule's null exception.
	writeFileSync(
		join(cwd, "src/valid.ts"),
		`import { basename } from "path";

export interface Empty {}
export const name = basename("file");
export const control = /\\x01/;
export const key = (x: Record<string, unknown>) => x["key"];
export const absent = (x: unknown) => x == null;
`,
	);
	run(0, "lint");

	checkViolations("lint:code", violations);
	checkViolations("lint:typed", typedViolations);

	const config = join(cwd, "vitest.config.ts");
	writeFileSync(
		config,
		'import { ok } from "./test/valid.js";\nimport { name, control } from "./src/valid.js";\nexport default {ok,name,control}\n',
	);
	run(1, "lint:format", "--check");
	run(0, "lint:fix");
	run(0, "lint");
	assert.equal(
		readFileSync(config, "utf8"),
		'import { control, name } from "./src/valid.js";\nimport { ok } from "./test/valid.js";\n\nexport default { ok, name, control };\n',
	);
	const malformed = "export const x = ;\n";
	writeFileSync(config, malformed);
	run(2, "lint:format");
	assert.equal(readFileSync(config, "utf8"), malformed);
	console.log(
		`${Object.keys(violations).length} syntax fixtures, ${Object.keys(typedViolations).length} type-aware fixtures, opt-outs, scope and formatting passed`,
	);
} finally {
	rmSync(cwd, { recursive: true, force: true });
}
