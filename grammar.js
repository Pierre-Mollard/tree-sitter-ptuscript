/**
 * @file Parser for the PTUScript language from RTRT
 * @author Pierre Mollard <pierre.mollard@proton.me>
 * @license MIT
 *
 * Follows the C Test Script Language of the Test RealTime v2003 Reference Manual
 * (Component Testing Script Languages, pages 127-166). See SPEC.md for the coverage.
 *
 * Block nesting is deliberately lenient (any instruction is accepted in any block):
 * an editor grammar should keep a sensible tree while a script is being written, and
 * placement rules (e.g. FAMILY before the first ELEMENT) are the Test Compiler's job.
 */

/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

// Keywords are case insensitive (manual p.130); identifiers are case sensitive.
function caseInsensitive(keyword) {
  return new RegExp(
    keyword
      .split('')
      .map(letter => `[${letter.toLowerCase()}${letter.toUpperCase()}]`)
      .join('')
  );
}

function kw(keyword) {
  return alias(caseInsensitive(keyword), keyword);
}

function comma_sep(rule) {
  return seq(rule, repeat(seq(',', rule)));
}

module.exports = grammar({
  name: "ptuscript",

  // Tell tree sitter that identifier is the word token
  word: $ => $.identifier,

  // "--" and "++" start a comment anywhere on a line (manual p.158: these C operators
  // "are interpreted as comments"); inside native '#' lines they stay C.
  extras: $ => [/\s/, $.other_comment_instruction],

  conflicts: $ => [
    // int fd: "fd" can extend the type or be the parameter itself
    [$.c_type],
    // #foo(...): "foo" is the function (expression) or a return type word
    [$.c_type, $.expression],
    // #char *x: a pointer variable or a pointer return type, decided by "(" later
    [$.stub_call_signature, $.declarator],
    // (x) - 1 is a cast or a parenthesized expression, as in C
    [$.type_name, $.expression],
  ],

  rules: {

    source_file: $ => repeat($._statement),

    // Every instruction. Blocks accept all of them (see the file header).
    _statement: $ => choice(
      $.native_code,
      $.begin_instruction,
      $.comment_instruction,
      $.define_stub_block,
      $.element_block,
      $.environment_block,
      $.family_instruction,
      $.format_instruction,
      $.header_instruction,
      $.ifelse_block,
      $.simul_block,
      $.include_instruction,
      $.init_block,
      $.next_test_instruction,
      $.service_block,
      $.service_type_instruction,
      $.stub_instruction,
      $.termination_block,
      $.test_block,
      $.use_instruction,
      $.var_instruction,
      $.array_instruction,
      $.str_instruction,
    ),

    // Names of tests, services, stubs, environments, families: identifiers that may
    // start with a digit, e.g. TEST 1 (manual p.129).
    _label: $ => choice($.identifier, alias($._numeric_label, $.identifier)),
    _numeric_label: $ => /[0-9][a-zA-Z0-9_]*/,

    // BEGIN
    // e.g. BEGIN
    begin_instruction: $ => kw('BEGIN'),

    // COMMENT [<text>]
    // e.g. COMMENT histogram computation for a black image
    comment_instruction: $ => seq(
      kw('COMMENT'),
      field('text', $.rest_of_line)
    ),

    // DEFINE STUB <stub_name> [<stub_dim>] ... END DEFINE
    // e.g.
    //   DEFINE STUB Example 20
    //     #int open_file(char _in f[100]);
    //   END DEFINE
    define_stub_block: $ => seq(
      kw('DEFINE'),
      kw('STUB'),
      field('function', seq(
        field('function_name', $._label),
        optional('.'),
      )),
      optional(field('stub_dim', $.number)),
      repeat(choice(
        $.stub_code,
        alias($._stub_native_code, $.native_code), // function bodies, braces
        $.comment_instruction,
        $.ifelse_block,
        $.simul_block,
      )),
      kw('END'),
      kw('DEFINE'),
    ),

    // ELEMENT ... END ELEMENT
    // e.g.
    //   ELEMENT
    //     VAR x1, init = 0, ev = init
    //     #status = compute_histo(x1, y1, x2, y2, histo);
    //   END ELEMENT
    element_block: $ => seq(
      kw('ELEMENT'),
      repeat($._statement),
      kw('END'),
      kw('ELEMENT'),
    ),

    // ENVIRONMENT <name> [(<param> {, <param>})] ... END ENVIRONMENT
    // e.g.
    //   ENVIRONMENT compute_histo(size)
    //     VAR x1, init = size, ev = init
    //   END ENVIRONMENT
    environment_block: $ => seq(
      kw('ENVIRONMENT'),
      field('name', $._label),
      optional(seq(
        '(',
        field('parameter', $.identifier),
        repeat(seq(',', field('parameter', $.identifier))),
        ')'
      )),
      repeat($._statement),
      kw('END'),
      kw('ENVIRONMENT'),
    ),

    // FAMILY <family_name> {, <family_name>}
    // e.g. FAMILY nominal, robustness
    family_instruction: $ => prec.right(seq(
      kw('FAMILY'),
      field('family_name', $._label),
      repeat(seq(',', field('family_name', $._label))),
    )),

    // FORMAT <variable> | <type> | <field> = <format>
    // <format>: optional abstract C type, then an optional #h #b #u #d #f #e [size]
    // directive (int#h8, #f4, unsigned char*, int[]).
    // e.g.
    //   FORMAT x = int#h8
    //   FORMAT s.field = #f4
    format_instruction: $ => seq(
      kw('FORMAT'),
      field('field', $.lvalue),
      '=',
      field('format', $.format_spec),
    ),
    // No '-' inside, so a trailing "-- comment" stays a comment
    // e.g. int#h8   #f4   unsigned char*   int[]
    format_spec: $ => /[^\s-]([^\r\n-]*[^\s-])?/,

    // HEADER [<module_name>, <module_version>, <test_plan_version>]
    // Free text values (01a, $VERSION), only on the HEADER line itself.
    // e.g. HEADER histo, 01a, 01a
    header_instruction: $ => seq(
      kw('HEADER'),
      optional(field('arguments', $.header_arguments)),
    ),
    // Starts with a blank so it never reaches the next line
    // A single '-' is fine (my-module, v1.2-beta); "--" starts a comment
    // e.g. " histo, 01a, 01a" in HEADER histo, 01a, 01a
    header_arguments: $ => token(/[ \t]+([^\s-]|-[^\s-])([^\r\n-]|-[^\r\n-])*/),

    // IF <condition> {, <condition>} ... [ELSE ...] END IF
    // Conditions are identifiers given to the Test Compiler with -define.
    // e.g.
    //   IF test_on_target, on_board
    //     VAR register, init ==, ev = 0
    //   ELSE
    //     VAR register, init = 0, ev = 0
    //   END IF
    ifelse_block: $ => seq(
      kw('IF'),
      field('condition', $.identifier),
      repeat(seq(',', field('condition', $.identifier))),
      field('consequence', alias(repeat($._statement), $.block)),
      optional(seq(
        kw('ELSE'),
        field('alternative', alias(repeat($._statement), $.block))
      )),
      kw('END'),
      kw('IF'),
    ),

    // INCLUDE CODE <file> | INCLUDE PTU <file>
    // e.g.
    //   INCLUDE CODE ../file2.c
    //   INCLUDE PTU /usr/foo/test/file3.ptu
    include_instruction: $ => seq(
      kw('INCLUDE'),
      choice(kw('CODE'), kw('PTU')),
      field('path', $.path_value),
    ),

    // INITIALIZATION ... END INITIALIZATION: native code only
    // e.g.
    //   INITIALIZATION
    //     #init_target();
    //   END INITIALIZATION
    init_block: $ => seq(
      kw('INITIALIZATION'),
      repeat(choice($.native_code, $.comment_instruction)),
      kw('END'),
      kw('INITIALIZATION'),
    ),

    // NEXT_TEST [LOOP <nb>]
    // e.g. NEXT_TEST LOOP 2
    next_test_instruction: $ => prec.right(seq(
      kw('NEXT_TEST'),
      optional(seq(kw('LOOP'), field('nb', $.expression))),
    )),

    // SERVICE <service_name> ... END SERVICE
    // e.g.
    //   SERVICE COMPUTE_HISTO
    //     TEST 1 ... END TEST
    //   END SERVICE
    service_block: $ => seq(
      kw('SERVICE'),
      field('service_name', $._label),
      repeat($._statement),
      kw('END'),
      kw('SERVICE'),
    ),
    // SERVICE_TYPE (later RTRT versions, not in the v2003 manual)
    // e.g. SERVICE_TYPE extern
    service_type_instruction: $ => prec.right(seq(
      kw('SERVICE_TYPE'),
      optional(seq(
        field('service_name', $._label),
        repeat(seq(',', field('service_name', $._label))),
      )),
    )),

    // SIMUL ... [ELSE_SIMUL ...] END SIMUL
    // e.g.
    //   SIMUL
    //     #x = 0;
    //   ELSE_SIMUL
    //     VAR x, INIT = 0, EV = 0
    //   END SIMUL
    simul_block: $ => seq(
      kw('SIMUL'),
      field('consequence', alias(repeat($._statement), $.block)),
      optional(seq(
        kw('ELSE_SIMUL'),
        field('alternative', alias(repeat($._statement), $.block))
      )),
      kw('END'),
      kw('SIMUL'),
    ),

    // STUB [<stub_name>.]<function> <call> {, <call>}
    // e.g.
    //   STUB read_file (3, "line 1")1, (3, "")0
    //   STUB Example.close_file 1=>(3)1, others=>(4)0
    stub_instruction: $ => prec.right(seq(
      kw('STUB'),
      field('function', seq(
        optional(seq(field('stub_name', $._label), '.')),
        field('function_name', $.identifier)
      )),
      comma_sep($.stub_call),
    )),
    // [<call_range> =>] ([<param_val> {, <param_val>}]) [<return_val>]
    // e.g. (3, "line 1")1   1=>(3)1   others=>(4)0   ()
    stub_call: $ => prec.right(seq(
      optional(seq(field('range', $.call_range), '=>')),
      '(',
      optional(comma_sep(field('parameter', $._stub_value))),
      ')',
      optional(field('return', $._value)),
    )),
    // <call_num> | <call_num> .. <call_num> | others
    // e.g. 1   1..3   others
    call_range: $ => choice(
      $.number,
      seq($.number, '..', $.number),
      kw('OTHERS'),
    ),
    // _inout parameters: (<in_param_val>, <out_param_val>)
    _stub_value: $ => choice($._value, $.inout_value),
    // e.g. (1, 2): value passed in, value given back
    inout_value: $ => seq('(', field('in', $._value), ',', field('out', $._value), ')'),

    // TERMINATION ... END TERMINATION: native code only
    // e.g.
    //   TERMINATION
    //     #close_target();
    //   END TERMINATION
    termination_block: $ => seq(
      kw('TERMINATION'),
      repeat(choice($.native_code, $.comment_instruction)),
      kw('END'),
      kw('TERMINATION'),
    ),

    // TEST <test_name> [LOOP <nb>] ... END TEST
    // e.g.
    //   TEST 1 LOOP 3
    //     FAMILY nominal
    //     ELEMENT ... END ELEMENT
    //   END TEST
    test_block: $ => seq(
      kw('TEST'),
      field('test_name', $._label),
      optional(seq(kw('LOOP'), field('nb', $.expression))),
      repeat($._statement),
      kw('END'),
      kw('TEST'),
    ),

    // USE <name> [(<expression> {, <expression>})]
    // e.g.
    //   USE compute_histo
    //   USE with_params(SIZE - 1, f(2))
    use_instruction: $ => prec.right(seq(
      kw('USE'),
      field('name', $._label),
      optional(seq(
        '(',
        field('expression', $.expression),
        repeat(seq(',', field('expression', $.expression))),
        ')'
      )),
    )),

    // VAR | ARRAY | STR <variable>, <initialization>, <expected_value>
    // VAR | ARRAY | STR <expression>, <expected_value>
    // e.g.
    //   VAR x, init = 0, ev = 1
    //   VAR status, EV = 0
    var_instruction: $ => seq(kw('VAR'), choice($._var_triplet, $._var_doublet)),
    // e.g. ARRAY histo[1..SIZE_HISTO-1], init = 0, ev = 0
    array_instruction: $ => seq(kw('ARRAY'), choice($._var_triplet, $._var_doublet)),
    // e.g. STR *p, INIT = {value => 4.9, valid => 1}, EV = INIT
    str_instruction: $ => seq(kw('STR'), choice($._var_triplet, $._var_doublet)),

    // "--" / "++" to the end of the line
    // e.g.
    //   -- full line comment
    //   VAR x, init = 0, ev = 0 -- end of line comment
    other_comment_instruction: $ => token(seq(choice('--', '++'), /[^\r\n]*/)),

    // e.g.
    //   #status = compute_histo(x1, y1, x2, y2, histo);
    //   @setup();
    native_code: $ => prec(1, seq(
      field('marker', choice('#', '@')),
      field('content', alias(/[^\r\n]*/, $.c_code))
    )),

    // Native line inside DEFINE STUB that is not a declaration (function body, braces).
    // Its c_code token has the lowest lexical precedence, so a '#' line is first tried
    // as a stub declaration, and any token that starts the next line ('#', END, --)
    // wins over it. It starts at the first non-space so spaces stay skippable (else a
    // competing identifier would include them); hence optional, for a bare '#'.
    // e.g. #{   #}   #   (in DEFINE STUB)
    _stub_native_code: $ => prec(1, seq(
      field('marker', choice('#', '@')),
      optional(field('content', alias($._stub_c_code, $.c_code))),
    )),
    _stub_c_code: $ => token(prec(-1, /[^\s][^\r\n]*/)),

    // Declaration line inside DEFINE STUB
    // e.g.
    //   #int read_file(int _in fd, char _out l[100]);
    //   # int u;
    //   # foo1_b = 10 ;}
    stub_code: $ => prec(2, seq(
      field('marker', choice('#', '@')),
      choice($.stub_call_signature, $.stub_variable, $.stub_statement),
      optional(';'),
      // Leftover C on the same line, e.g. the "}" closing a function body
      optional(field('rest', alias($._stub_c_code, $.c_code))),
    )),
    // ANSI prototype (return type required): #int read_file(int _in fd, char _out l[100]);
    // Preferred when a line also reads as a variable plus leftover C (#char *f(...);)
    // e.g.
    //   int read_file(int _in fd, char _out l[100])
    //   char *strdup(const char _in *s)
    stub_call_signature: $ => prec.dynamic(1, seq(
      field('type', $.c_type),
      repeat('*'), // pointer return type: #char *strdup(const char _in *s);
      field('function', $.identifier),
      '(',
      optional(comma_sep($.stub_parameter)),
      ')'
    )),
    // [<type>] [_in | _out | _inout | _no] <name>, e.g. @const int _in *a
    // Above call_expression: in #int g(x), (x) is the parameter list, not a call to g
    // e.g. char _out l[100]   @const int _in *a   int fd   void
    stub_parameter: $ => prec(5, seq(
      optional(field('type', $.c_type)),
      optional(field('mode', choice(
        alias('_in', $.mode_in),
        alias('_out', $.mode_out),
        alias('_inout', $.mode_inout),
        alias('_no', $.mode_no)
      ))),
      field('value', $.expression)
    )),
    // Global variables replacing the real ones: #int u; #static unsigned int n = 0, *p;
    // e.g.
    //   static unsigned int counter
    //   int x1, x2 = 0, *p, buf[10]
    stub_variable: $ => seq(
      field('type', $.c_type),
      comma_sep(seq(
        field('name', $.declarator),
        optional(seq('=', field('value', $._value))),
      )),
    ),
    // x, *p, buf[10], t[] (never name(...): that is a prototype)
    // e.g. x   *p   buf[10]   t[]
    declarator: $ => choice(
      $.identifier,
      seq('*', $.declarator),
      prec(1, seq($.declarator, '[', optional($.expression), ']')),
    ),
    // Statement inside a stub function body: # foo1_b = 10 ;}
    // e.g. foo1_b = 10   in   # foo1_b = 10 ;}
    stub_statement: $ => field('statement', $.expression),
    // C type words; '@' marks a modifier kept on the test variables (manual p.151)
    // e.g. int   static unsigned int   @const int
    c_type: $ => repeat1(choice($.identifier, '@')),

    // Helpers
    // e.g. x, init = 0, ev = 1
    _var_triplet: $ => prec(2, seq(
      field('variable', $.expression),
      ',',
      field('initialization', $.init_spec),
      ',',
      field('expected_value', $.expected_spec),
    )),
    // e.g. status, EV = 0
    _var_doublet: $ => prec(1, seq(
      field('expression', $.expression),
      ',',
      field('expected_value', $.expected_spec),
    )),

    init_spec: $ => choice(
      $.init_equal,            // INIT = <exp>
      $.init_in,               // INIT IN { ... }
      $.init_with,             // INIT (<variable>) WITH { ... }
      $.init_from,             // INIT FROM ... TO ...
      $.init_reference         // INIT == [<exp>]
    ),
    // e.g. INIT = pi/4-1
    init_equal: $ => seq(
      kw('INIT'),
      '=',
      field('value', $.init_exp_field)
    ),
    // e.g. INIT IN { 0, 1, 2, 3 }
    init_in: $ => seq(
      kw('INIT'),
      kw('IN'),
      '{',
      comma_sep($.init_exp_field),
      '}'
    ),
    // e.g. INIT(y[4]) WITH { 10, 11, 12, 13 }
    init_with: $ => seq(
      kw('INIT'),
      '(',
      field('variable', $.expression),
      ')',
      kw('WITH'),
      '{',
      comma_sep($.init_exp_field),
      '}'
    ),
    // INIT FROM <exp> TO <exp> [STEP <exp> | NB_TIMES <nb> | NB_RANDOM <nb> [+ BOUNDS]]
    // e.g.
    //   INIT FROM 0 TO 100 STEP 10
    //   INIT FROM 0 TO 100 NB_RANDOM 3 + BOUNDS
    init_from: $ => prec.right(seq(
      kw('INIT'),
      kw('FROM'),
      field('start', $.init_exp_field),
      kw('TO'),
      field('end', $.init_exp_field),
      optional(choice(
        seq(kw('STEP'), field('step', $.init_exp_field)),
        seq(kw('NB_TIMES'), field('count', $.expression)),
        seq(
          kw('NB_RANDOM'),
          field('count', $.expression),
          optional(seq('+', kw('BOUNDS')))
        )
      ))
    )),
    // INIT == leaves the variable uninitialized; INIT == <exp> still gives the value
    // used by the INIT pseudo-variable in EV (manual p.161)
    // e.g. INIT ==   INIT == 5
    init_reference: $ => prec.right(seq(
      kw('INIT'),
      '==',
      optional(field('value', $.expression)),
    )),
    init_exp_field: $ => choice(
      $._value,
      seq(kw('CONST'), $.expression),
    ),

    expected_spec: $ => choice(
      $.expec_exp,           // EV = <exp>
      $.expec_delta,         // EV = <exp>, DELTA = <delta>
      $.expec_bounds,        // MIN = <exp>, MAX = <exp>
      $.expec_in,            // EV IN { <exp>, ... }
      $.expec_var_in,        // EV ( <var> ) IN { <exp>, ... }
      $.expec_reference      // EV ==
    ),
    // e.g. EV = cos(I)   EV = INIT
    expec_exp: $ => seq(
      kw('EV'),
      '=',
      field('value', $.expec_exp_field)
    ),
    // e.g. EV = 10, DELTA = 5%
    expec_delta: $ => seq(
      kw('EV'),
      '=',
      field('value', $.expec_exp_field),
      ',',
      kw('DELTA'),
      '=',
      field('delta', $.expression),
      optional('%')
    ),
    // e.g. MIN = 0, MAX = 100
    expec_bounds: $ => seq(
      kw('MIN'),
      '=',
      field('min', $.expec_exp_field),
      ',',
      kw('MAX'),
      '=',
      field('max', $.expec_exp_field),
    ),
    // e.g. EV IN { 0, 1, 2, 3 }
    expec_in: $ => seq(
      kw('EV'),
      kw('IN'),
      '{',
      comma_sep($.expec_exp_field),
      '}',
    ),
    // e.g. EV(y[4]) IN { 10, 11, 12, 13 }
    expec_var_in: $ => seq(
      kw('EV'),
      '(',
      field('value', $.expression),
      ')',
      kw('IN'),
      '{',
      comma_sep($.expec_exp_field),
      '}',
    ),
    // e.g. EV ==
    expec_reference: $ => seq(
      kw('EV'),
      '==',
    ),
    expec_exp_field: $ => choice(
      $._value,
      seq(kw('CONST'), $.expression),
      kw('INIT'),   // pseudo-variable: the initialization value
    ),

    // A value in INIT, EV and STUB: expression, NIL / NONIL (optionally CAST), or an
    // array / structure list.
    _value: $ => choice(
      $.expression,
      $.nil,
      $.value_list,
      $.field_list,
    ),
    // e.g. NIL   NONIL   CAST NIL
    nil: $ => seq(optional(kw('CAST')), choice(kw('NIL'), kw('NONIL'))),
    // { <value>, <index> => <value>, <a>..<b> => <value>, OTHERS => <value>, ... }
    // Empty entries skip structure fields: {1,,3}
    // e.g. {0, "", NIL}   {50 => 10, others => 0}   {1..3 => 1}   {1,,3}
    value_list: $ => seq(
      '{',
      optional($._list_item),
      repeat(seq(',', optional($._list_item))),
      '}',
    ),
    _list_item: $ => choice($._value, $.named_value),
    // e.g. 50 => 10   value => 4.9   OTHERS => 0
    named_value: $ => seq(
      field('name', choice($.expression, kw('OTHERS'))),
      '=>',
      field('value', $._value),
    ),
    // [ <fieldname> => <value>, ... ]
    // e.g. [a => 1, b => 2]
    field_list: $ => seq('[', comma_sep($.named_value), ']'),

    rest_of_line: $ => /[^\r\n]*/,

    // e.g. ../file2.c   "dir with space/file.c"   C:\tests\file.ptu
    path_value: $ => choice(
      $.string,
      token(/[^\s"][^\s]*/),
    ),

    // C assignable item: variable, field, array element or whole array (t[])
    // e.g. x   s.field   p->tab[]
    lvalue: $ => prec.left(seq(
      $.identifier,
      repeat(choice(
        seq(choice('.', '->'), $.identifier),
        seq('[', optional($.expression), ']'),
      )),
    )),

    // e.g. open_file   SIZE_IMAGE   _x1
    identifier: $ => /[a-zA-Z_]\w*/,
    // e.g. 42   3.67   1e-3   5%   0x1F   0FFH   0101B
    number: $ => choice(
      /0x[0-9a-fA-F]+/,
      /[0-9][0-9a-fA-F]*[hH]/,  // <hex_integer>H (manual p.162)
      /[01]+[bB]/,              // <binary_integer>B
      /(\d+(\.\d+)?([eE][+-]?\d+)?%?)/ // no trailing dot: 0..10 is a range
    ),
    // Double or single quoted (manual p.161: "single or double quotes")
    // e.g. "line 1"   'a'   'abc'
    string: $ => choice(
      /"([^"\\]|\\.)*"/,
      /'([^'\\]|\\.)*'/,
    ),
    expression: $ => choice(
      $.identifier,
      $.number,
      $.string,
      $.parenthesized_expression,
      $.cast_expression,
      $.call_expression,
      $.subscript_expression,
      $.field_expression,
      $.unary_expression,
      $.binary_expression,
      $.assignment_expression,
      $.range_expression
    ),
    parenthesized_expression: $ => seq('(', $.expression, ')'),
    // (int) x, (unsigned char *) p
    // e.g. (int) y   (unsigned char *) p
    cast_expression: $ => prec(3, seq(
      '(',
      field('type', $.type_name),
      ')',
      field('value', $.expression),
    )),
    type_name: $ => seq(repeat1($.identifier), repeat('*')),
    // e.g. sin(I)   compute(a, b)
    call_expression: $ => prec(4, seq(
      field('function', $.expression),
      '(',
      optional(comma_sep($.expression)),
      ')'
    )),
    // e.g. y[4]   y[0..100]
    subscript_expression: $ => prec(4, seq(
      field('argument', $.expression),
      '[',
      field('index', $.expression),
      ']'
    )),
    // e.g. z.field   p->value
    field_expression: $ => prec(4, seq(
      field('argument', $.expression),
      choice('.', '->'),
      field('field', $.identifier)
    )),
    // e.g. *p   &x   -1   !ok   ~mask
    unary_expression: $ => prec.right(3, seq(
      choice('*', '&', '!', '-', '~'),
      $.expression
    )),
    // e.g. SIZE_IMAGE*SIZE_IMAGE   a << 2 | b
    binary_expression: $ => {
      const table = [
        [2, choice('*', '/', '%')],
        [1, choice('+', '-')],
        [0, choice('<<', '>>')],
        [-1, choice('<', '>', '<=', '>=')],
        [-2, choice('==', '!=')],
        [-3, '&'],
        [-4, '^'],
        [-5, '|'],
        [-6, '&&'],
        [-7, '||'],
      ];
      return choice(...table.map(([p, op]) =>
        prec.left(p, seq(field('left', $.expression), field('operator', op), field('right', $.expression)))
      ));
    },
    // e.g. foo1_b = 10
    assignment_expression: $ => prec.right(-9, seq(
      $.expression,
      choice('=', '+=', '-='),
      $.expression
    )),
    // e.g. 0..100   1..SIZE_HISTO-1
    range_expression: $ => prec.left(-8, seq(
      $.expression,
      '..',
      $.expression
    )),

  }
});
