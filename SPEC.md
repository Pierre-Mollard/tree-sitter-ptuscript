# Spec coverage

Checked against the **C Test Script Language** chapter of the *Test RealTime v2003 Reference Manual*
(Component Testing Script Languages, pages 127-166):
<https://public.dhe.ibm.com/software/rational/docs/v2003/test_realtime/rtrt-ref.pdf>

Every example of the chapter, and the forms its text describes, are corpus tests in
[`test/corpus/spec_manual.txt`](test/corpus/spec_manual.txt) (`tree-sitter test`).
Ada and C++ script languages are out of scope.

## Instructions

| Instruction (page) | Syntax in the manual | Status |
|---|---|---|
| Identifiers (129) | letters, digits, `_`; may start with a digit (`TEST 1`) | Yes: test, service, stub, environment and family names accept a leading digit |
| Keywords (130) | case insensitive | Yes |
| `BEGIN` (131) | `BEGIN` | Yes |
| `COMMENT` (132) | `COMMENT [<text>]` | Yes |
| `DEFINE STUB` (133-134) | `DEFINE STUB <stub_name> [<stub_dim>]` ... `END DEFINE` | Yes: ANSI prototypes (multi-word and pointer return types, `_in` `_out` `_inout` `_no` modes), global variables (`#int u;`, several declarators, initial values), function bodies (other `#` lines are native C) |
| `@` type modifier (151) | `#void f(@const int _in *a);` | Yes |
| `ELEMENT` (135) | `ELEMENT` ... `END ELEMENT` | Yes |
| `ENVIRONMENT` (137) | `ENVIRONMENT <name> [(<param> {, <param>})]` ... `END ENVIRONMENT` | Yes |
| `FAMILY` (138) | `FAMILY <family_name> {, <family_name>}` | Yes |
| `FORMAT` (139-140) | `FORMAT <variable> \| <type> \| <field> = <format>` | Yes: fields and array paths (`s.f`, `t[]`), formats like `int#h8`, `#f4`, `unsigned char*`, trailing `--` comments |
| `HEADER` (141) | `HEADER <module_name>, <module_version>, <test_plan_version>` | Yes: free text values (`01a`, `$VERSION`, `v1.2-beta`), arguments optional |
| `IF ... ELSE ... END IF` (142-143) | `IF <condition> {, <condition>}` | Yes: conditions are identifiers, bodies take any instruction |
| `INCLUDE` (144) | `INCLUDE CODE <file>`, `INCLUDE PTU <file>` | Yes: any path or quoted path |
| `INITIALIZATION` (145) | native code only | Yes |
| `NEXT_TEST` (146) | `NEXT_TEST [LOOP <nb>]` | Yes: `<nb>` is an expression |
| `SERVICE` (147) | `SERVICE <service_name>` ... `END SERVICE` | Yes |
| `SIMUL ... ELSE_SIMUL ... END SIMUL` (148-149) | | Yes: bodies take any instruction |
| `STUB` (150-152) | `STUB [<stub_name>.]<function> [<call_range> =>] ([<param_val> {, <param_val>}]) [<return_val>] {, ...}` | Yes: call ranges `1=>`, `1..3=>`, `others=>`, `_inout` pairs `(in, out)`, return values, lists, `NIL` |
| `TERMINATION` (153) | native code only | Yes |
| `TEST` (154) | `TEST <test_name> [LOOP <nb>]` ... `END TEST` | Yes |
| `USE` (155-156) | `USE <name> [(<expression> {, <expression>})]` | Yes: C expressions as arguments |
| `VAR` `ARRAY` `STR` (157-158) | `<variable>, <init>, <ev>` or `<expression>, <ev>` | Yes |
| `<variable>` (159) | `x`, `y[4]`, `z.field`, `p->value`, `y[0..100]`, `*p` | Yes, multi-dimension ranges too |
| `<initialization>` (160-162) | `INIT = <exp>`, `INIT IN {...}`, `INIT (<var>) WITH {...}`, `INIT FROM <exp> TO <exp> [STEP <exp> \| NB_TIMES <nb> \| NB_RANDOM <nb> [+ BOUNDS]]`, `INIT == [<exp>]` | Yes |
| `<expected>` (163-165) | `EV = <exp>`, `EV = <exp>, DELTA = <delta>[%]`, `MIN = <exp>, MAX = <exp>`, `EV IN {...}`, `EV (<var>) IN {...}`, `EV ==`, pseudo-variable `INIT` | Yes |
| Comments (158) | `--` and `++` are comments | Yes: anywhere on a line, outside native `#` lines |

## Expressions (pages 150-151, 161-165)

| Form | Status |
|---|---|
| Integer, float, character and string literals, single or double quoted | Yes |
| `<hex>H` and `<binary>B` integers | Yes |
| C operators `+ - * / % & \| ^ && \|\| << >>`, comparisons, unary `* & ! - ~` | Yes, with C precedence |
| Casts `(int) x`, `(unsigned char *) p` | Yes (see limitations) |
| Function calls, subscripts, fields `.` `->`, ranges `a..b` | Yes |
| `NIL`, `NONIL`, `CAST NIL`, `CAST NONIL` | Yes |
| Lists `{...}`, `index => value`, `a..b => value`, `OTHERS => value` | Yes |
| Partial structures `{1,,3}` | Yes |
| Field lists `[name => value, ...]` | Yes |
| Pseudo-variables `I`, `I1`, `J`, `J2` | Yes, highlighted as built-in variables |

## Deliberate choices and limitations

- **Lenient nesting**: any instruction is accepted in any block. Placement rules (FAMILY before
  the first ELEMENT, DEFINE STUB outside SERVICE, ...) are left to the Test Compiler, so the tree
  stays sensible while a script is being written.
- **`END DEFINE STUB`**: only `END DEFINE` is supported. The syntax section uses `END DEFINE`;
  `END DEFINE STUB` appears once in prose (p.150) and would be ambiguous with a STUB instruction
  on the next line.
- **Casts**: `(x) - 1` is read as a cast of `-1`, as `(int) -1` would be. C has the same ambiguity
  and only resolves it by knowing type names.
- **`IF` without condition** is invalid; the parser then takes the first word of the next line as
  the condition instead of reporting it.
- **`HEADER` with no arguments** followed by an indented line takes that line as its arguments.
- **Stub function bodies**: a body line that starts like a declaration (`#  return x;`) is parsed
  as a stub variable; other lines (`#{`, `# x = 1;}`) are native C or statements.
- **`FORMAT`** values cannot contain `-` (so trailing `--` comments work); C abstract types do not
  use it.
- **Beyond the v2003 manual**: `SERVICE_TYPE` (later RTRT versions) and a `CONST <exp>` value are
  kept from earlier versions of this grammar.
