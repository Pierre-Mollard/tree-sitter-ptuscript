/**
 * @file Parser for the PTUScript language from RTRT
 * @author Pierre Mollard <pierre.mollard@proton.me>
 * @license MIT
 */

/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

function caseInsensitive(keyword) {
  return new RegExp(
    keyword
      .split('')
      .map(letter => `[${letter.toLowerCase()}${letter.toUpperCase()}]`)
      .join('')
  );
}

function comma_sep(rule) {
  return seq(rule, repeat(seq(',', rule)));
}

module.exports = grammar({
  name: "ptuscript",
  
  // Tell tree sitter that identifier is the word token
  word: $ => $.identifier,

  rules: {

    source_file: $ => repeat($._definition),
  
    // List all definitions (instructions, blocks) here
    _definition: $ => choice(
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
      $.stub_instruction,
      $.termination_block,
      $.test_block,
      $.use_instruction,
      $.other_comment_instruction,
    ),

    // BEGIN
    begin_instruction: $ => alias(caseInsensitive('BEGIN'), 'BEGIN'),

    // COMMENT
    comment_instruction: $ => seq(
        alias(caseInsensitive('COMMENT'), 'COMMENT'),
        field('text', $.rest_of_line)
    ),

    // DEFINE STUB BLOCK
    define_stub_block: $ => seq(
      alias(caseInsensitive('DEFINE'), 'DEFINE'),
      alias(caseInsensitive('STUB'), 'STUB'),
      field('function', seq(
         field('function_name', $.identifier),
         optional('.'),
      )),
      optional(field('stub_dim', $.number)),
      repeat(choice(
        $.stub_code,
        alias($._stub_native_code, $.native_code), // function bodies, braces
        $.comment_instruction,
        $.other_comment_instruction,
        $.ifelse_block,
        $.simul_block,
      )),
      alias(caseInsensitive('END'), 'END'),
      alias(caseInsensitive('DEFINE'), 'DEFINE'),
    ),

    // ELEMENT BLOCK
    element_block: $ => seq(
      alias(caseInsensitive('ELEMENT'), 'ELEMENT'),
      repeat(choice(
        $.native_code,
        $.comment_instruction,
        $.other_comment_instruction,
        $.var_instruction,
        $.array_instruction,
        $.str_instruction,
        $.stub_instruction,
        $.ifelse_block,
        $.simul_block,
        $.use_instruction,
        $.identifier,
      )),
      alias(caseInsensitive('END'), 'END'),
      alias(caseInsensitive('ELEMENT'), 'ELEMENT'),
    ),

    // ENVIRONMENT BLOCK
    environment_block: $ => seq(
      alias(caseInsensitive('ENVIRONMENT'), 'ENVIRONMENT'),
      field('name', $.identifier),
      optional(seq(
        '(',
        field('parameter', $.identifier),
        repeat(seq(',', field('parameter', $.identifier))),
        ')'
      )),
      repeat(choice(
        $.native_code,
        $.comment_instruction,
        $.other_comment_instruction,
        $.var_instruction,
        $.array_instruction,
        $.str_instruction,
        $.stub_instruction,
        $.format_instruction,
        $.ifelse_block,
        $.simul_block,
        $.identifier
      )),
      alias(caseInsensitive('END'), 'END'),
      alias(caseInsensitive('ENVIRONMENT'), 'ENVIRONMENT'),
    ),

    // FAMILY
    family_instruction: $ => seq(
      alias(caseInsensitive('FAMILY'), 'FAMILY'),
      field('family_name', $.identifier), // family_name
      optional(seq(
        repeat(seq(',', field('family_name', $.identifier))),
      )),
    ),

    // FORMAT
    format_instruction: $ => seq(
      alias(caseInsensitive('FORMAT'), 'FORMAT'),
      field('field', $.identifier), // variable, type or field
      '=',
      field('format', alias(/[^\r\n]*/, $.rest_of_line)), // format
    ),

    // HEADER
    header_instruction: $ => seq(
      alias(caseInsensitive('HEADER'), 'HEADER'),
      optional(
        seq(
          field('module_name', $.identifier), // module_name
          ',',
          optional(field('module_version', $.expression)), // module_version
          ',',
          optional(field('test_plan_version', $.expression))  // test_plan_version
        )
      )
    ),

    // IF ELSE BLOCK
    ifelse_block: $ => seq(
      alias(caseInsensitive('IF'), 'IF'),
      field('condition', alias(/[^\r\n]+/, $.until_new_line)), // C code so anything goes
      field('consequence', alias(repeat($._definition), $.block)),
      optional(seq(
        alias(caseInsensitive('ELSE'), 'ELSE'),
        field('alternative', alias(repeat($._definition), $.block))
      )),
      alias(caseInsensitive('END'), 'END'),
      alias(caseInsensitive('IF'), 'IF'),
    ),

    // INCLUDE
    include_instruction: $ => seq(
      alias(caseInsensitive('INCLUDE'), 'INCLUDE'),
      optional(choice(
        alias(caseInsensitive('CODE'), 'CODE'),
        alias(caseInsensitive('PTU'), 'PTU'),
      )),
      field('path', $.path_value), // file
    ),

    // INIT BLOCK
    init_block: $ => seq(
      alias(caseInsensitive('INITIALIZATION'), 'INITIALIZATION'),
      repeat(choice(
        $.native_code,
      )),
      alias(caseInsensitive('END'), 'END'),
      alias(caseInsensitive('INITIALIZATION'), 'INITIALIZATION'),
    ),

    // NEXT_TEST
    next_test_instruction: $ => seq(
      alias(caseInsensitive('NEXT_TEST'), 'NEXT_TEST'),
      optional(seq(
        alias(caseInsensitive('LOOP'), 'LOOP'),
        field('nb', alias(/[^\r\n]+/, $.number_expression)), // integer expression can be C code
      )),
    ),

    // SERVICE BLOCK
    service_block: $ => seq(
      alias(caseInsensitive('SERVICE'), 'SERVICE'),
      field('service_name', $.identifier), // service_name
      repeat(choice(
        $.service_type_instruction,
        $.test_block,
        $.environment_block,
        $.comment_instruction,
        $.other_comment_instruction,
        $.native_code,
        $.ifelse_block,
        $.simul_block,
        $.var_instruction,
        $.array_instruction,
        $.str_instruction,
        $.use_instruction,
      )),
      alias(caseInsensitive('END'), 'END'),
      alias(caseInsensitive('SERVICE'), 'SERVICE'),
    ),
    service_type_instruction: $ => seq(
      alias(caseInsensitive('SERVICE_TYPE'), 'SERVICE_TYPE'),
      optional(seq(
        field('service_name', $.identifier),
        repeat(seq(',', field('service_name', $.identifier))),
      )),
    ),

    // SIMUL BLOCK
    simul_block: $ => seq(
      alias(caseInsensitive('SIMUL'), 'SIMUL'),
      field('consequence', alias(repeat($._definition), $.block)),
      optional(seq(
        alias(caseInsensitive('ELSE_SIMUL'), 'ELSE_SIMUL'),
        field('alternative', alias(repeat($._definition), $.block))
      )),
      alias(caseInsensitive('END'), 'END'),
      alias(caseInsensitive('SIMUL'), 'SIMUL'),
    ),

    // STUB (simple)
    stub_instruction: $ => seq(
      alias(caseInsensitive('STUB'), 'STUB'),
      field('function', seq(
         optional(seq(field('stub_name', $.identifier), '.')),
         field('function_name', $.identifier)
      )),
      field('calls', alias(/[^\r\n]*/, $.rest_of_line)), // calls
    ),

    // TERMINATION BLOCK
    termination_block: $ => seq(
      alias(caseInsensitive('TERMINATION'), 'TERMINATION'),
      repeat(choice(
        $.native_code,
      )),
      alias(caseInsensitive('END'), 'END'),
      alias(caseInsensitive('TERMINATION'), 'TERMINATION'),
    ),

    // TEST BLOCK
    test_block: $ => seq(
      alias(caseInsensitive('TEST'), 'TEST'),
      field('test_name', $.identifier), // test name
      optional(seq(
        alias(caseInsensitive('LOOP'), 'LOOP'),
        field('nb', alias(/[^\r\n]+/, $.number_expression)), // integer expression can be C code
      )),
      repeat(choice(
        $.element_block,
        $.family_instruction,
        $.next_test_instruction,
        $.ifelse_block,
        $.simul_block,
        $.comment_instruction,
        $.other_comment_instruction,
        $.var_instruction,
        $.array_instruction,
        $.str_instruction,
        $.native_code,
        $.use_instruction,
      )),
      alias(caseInsensitive('END'), 'END'),
      alias(caseInsensitive('TEST'), 'TEST'),
    ),

    // USE
    use_instruction: $ => seq(
      alias(caseInsensitive('USE'), 'USE'),
      field('name', $.identifier),
      optional(seq(
        '(',
        field('expression', $.identifier),
        repeat(seq(',', field('expression', $.identifier))),
        ')'
      )),
    ),

    // VAR ARRAY STR (simple)
    var_instruction: $ => seq(
      alias(caseInsensitive('VAR'), 'VAR'),
      choice(
        $._var_triplet,
        $._var_doublet,
      ),
    ),
    array_instruction: $ => seq(
      alias(caseInsensitive('ARRAY'), 'ARRAY'),
      choice(
        $._var_triplet,
        $._var_doublet,
      ),
    ),
    str_instruction: $ => seq(
      alias(caseInsensitive('STR'), 'STR'),
      choice(
        $._var_triplet,
        $._var_doublet,
      ),
    ),

    other_comment_instruction: $ => seq(
        choice('--', '++'),
        field('text', $.rest_of_line)
    ),

    native_code: $ => prec(1, seq(
      field('marker', choice('#', '@')),
      field('content', alias(/[^\r\n]*/, $.c_code))
    )),

    // Native line inside DEFINE STUB that is not a declaration (function body, braces).
    // Its c_code token has the lowest lexical precedence, so a '#' line is first tried
    // as a stub declaration, and any token that starts the next line ('#', END, --)
    // wins over it. It starts at the first non-space so spaces stay skippable (else a
    // competing identifier would include them); hence optional, for a bare '#'.
    _stub_native_code: $ => prec(1, seq(
      field('marker', choice('#', '@')),
      optional(field('content', alias($._stub_c_code, $.c_code))),
    )),
    _stub_c_code: $ => token(prec(-1, /[^\s][^\r\n]*/)),

    stub_code: $ => prec(2, seq(
      field('marker', choice('#', '@')),
      choice($.stub_call_signature, $.stub_variable, $.stub_statement),
      optional(';'),
      // Leftover C on the same line, e.g. the "}" closing a function body
      optional(field('rest', alias($._stub_c_code, $.c_code))),
    )),
    // Global variable replacing the real one: #int u; #char buf[10]; #int n = 0;
    stub_variable: $ => seq(
      field('type', $.expression),
      field('name', $.expression),
    ),
    // Statement inside a stub function body: # foo1_b = 10 ;}
    stub_statement: $ => field('statement', $.expression),
    stub_call_signature: $ => seq(
      optional(field('type', $.expression)),
      field('function', $.expression),
      '(',
      optional(comma_sep($.stub_parameter)),
      ')'
    ),
    stub_parameter: $ => seq(
      optional(field('type', $.expression)),
      optional(field('mode', choice(
        alias('_in', $.mode_in),
        alias('_out', $.mode_out),
        alias('_inout', $.mode_inout),
        alias('_no', $.mode_no)
      ))),
      field('value', $.expression)
    ),

    // Helpers
    _var_triplet: $ => prec(2, seq(
      field('variable', $.expression),
      ',',
      field('initialization', $.init_spec),
      ',',
      field('expected_value', $.expected_spec),
    )),
    _var_doublet: $ => prec(1, seq(
      field('expression', $.expression),
      ',',
      field('expected_value', $.expected_spec),
    )),

    init_spec: $ => choice(
      $.init_equal,       // INIT = <expr>
      $.init_in,               // INIT IN { ... }
      $.init_with,             // INIT (...) WITH { ... }
      $.init_from,             // INIT FROM ... TO ...
      $.init_reference         // INIT ==
    ),
    init_equal: $ => seq(
      alias(caseInsensitive('INIT'), 'INIT'),
      '=',
      field('value', $.init_exp_field)
    ),
    init_in: $ => seq(
      alias(caseInsensitive('INIT'), 'INIT'),
      alias(caseInsensitive('IN'), 'IN'),
      '{',
      comma_sep($.init_exp_field),
      '}'
    ),
    init_with: $ => seq(
      alias(caseInsensitive('INIT'), 'INIT'),
      '(',
      comma_sep($.expression),
      ')',
      alias(caseInsensitive('WITH'), 'WITH'),
      '{',
      comma_sep($.init_exp_field),
      '}'
    ),
    init_from: $ => seq(
      alias(caseInsensitive('INIT'), 'INIT'),
      alias(caseInsensitive('FROM'), 'FROM'),
      field('start', $.init_exp_field),
      alias(caseInsensitive('TO'), 'TO'),
      field('end', $.init_exp_field),
      optional(choice(
        seq(alias(caseInsensitive('STEP'), 'STEP'), field('step', $.init_exp_field)),
        seq(alias(caseInsensitive('NB_TIMES'), 'NB_TIMES'), field('count', $.expression)),
        seq(
          alias(caseInsensitive('NB_RANDOM'), 'NB_RANDOM'),
          field('count', $.expression),
          optional(alias(caseInsensitive('BOUNDS'), 'BOUNDS'))
        )
      ))
    ),
    init_reference: $ => seq(
      alias(caseInsensitive('INIT'), 'INIT'),
      '==',
    ),
    init_exp_field: $ => choice(
      $.rtrt_vars,
      $.expression,
      seq(alias(caseInsensitive('CONST'), 'CONST'), $.expression),
      seq('{', comma_sep($.expression), '}'),
      seq($.expression, '=>', $.expression),
      seq(alias(caseInsensitive('OTHERS'), 'OTHERS'), '=>', $.expression)
    ),

    expected_spec: $ => choice(
      $.expec_exp,           // EV = <expr>
      $.expec_delta,         // EV = <expr>, DELTA = <delta>
      $.expec_bounds,        // MIN = <expr>, MAX = <expr>
      $.expec_in,            // EV IN { <expr>, ... }
      $.expec_var_in,        // EV ( <var> ) IN { <expr>, ... }
      $.expec_reference      // EV ==
    ),
    expec_exp: $ => seq(
      alias(caseInsensitive('EV'), 'EV'),
      '=',
      field('value', $.expec_exp_field)
    ),
    expec_delta: $ => seq(
      alias(caseInsensitive('EV'), 'EV'),
      '=',
      field('value', $.expec_exp_field),
      ',',
      alias(caseInsensitive('DELTA'), 'DELTA'),
      '=',
      field('delta', $.expression),
      optional('%')
    ),
    expec_bounds: $ => seq(
      alias(caseInsensitive('MIN'), 'MIN'),
      '=',
      field('min', $.expec_exp_field),
      ',',
      alias(caseInsensitive('MAX'), 'MAX'),
      '=',
      field('max', $.expec_exp_field),
    ),
    expec_in: $ => seq(
      alias(caseInsensitive('EV'), 'EV'),
      alias(caseInsensitive('IN'), 'IN'),
      '{',
      comma_sep($.expec_exp_field),
      '}',
    ),
    expec_var_in: $ => seq(
      alias(caseInsensitive('EV'), 'EV'),
      '(',
      field('value', $.expression),
      ')',
      alias(caseInsensitive('IN'), 'IN'),
      '{',
      comma_sep($.expec_exp_field),
      '}',
    ),
    expec_reference: $ => seq(
      alias(caseInsensitive('EV'), 'EV'),
      '==',
    ),
    expec_exp_field: $ => choice(
      $.rtrt_vars,
      $.expression,
      seq(alias(caseInsensitive('CONST'), 'CONST'), $.expression),
      seq('{', comma_sep($.expression), '}'),
      seq($.expression, '=>', $.expression),
      seq(alias(caseInsensitive('OTHERS'), 'OTHERS'), '=>', $.expression),
      alias(caseInsensitive('INIT'), 'INIT'),
      alias(caseInsensitive('NIL'), 'NIL'),
      alias(caseInsensitive('NONIL'), 'NONIL'),
    ),

    rtrt_vars: $ => choice(
      seq('J', $.number),
      seq('j', $.number),
      seq('I', $.number),
      seq('i', $.number),
    ),

    rest_of_line: $ => /[^\r\n]*/,
    until_new_line: $ => /[^\r\n]+/,

    path_value: $ => choice(
      $.string,
      token(/[a-zA-Z0-9_./\\]+/),
    ),

    identifier: $ => /[a-zA-Z_]\w*/,
    number: $ => choice(
      /0x[0-9a-fA-F]+/,
      /(\d+(\.\d+)?([eE][+-]?\d+)?%?)/ // no trailing dot: 0..10 is a range
    ),
    string: $ => /"([^"\\]|\\.)*"/,
    char_literal: $ => /'([^'\\]|\\.)'/,
    expression: $ => choice(
      $.identifier,
      $.number,
      $.string,
      $.char_literal,
      $.parenthesized_expression,
      $.call_expression,
      $.subscript_expression,
      $.field_expression,
      $.unary_expression,
      $.binary_expression,
      $.assignment_expression,
      $.range_expression
    ),
    parenthesized_expression: $ => seq('(', $.expression, ')'),
    call_expression: $ => prec(1, seq(
      field('function', $.expression),
      '(',
      optional(comma_sep($.expression)), // Defined below
      ')'
    )),
    subscript_expression: $ => prec(1, seq(
      field('argument', $.expression),
      '[',
      field('index', $.expression),
      ']'
    )),
    field_expression: $ => prec(1, seq(
      field('argument', $.expression),
      choice('.', '->'),
      field('field', $.identifier)
    )),
    unary_expression: $ => prec.right(2, seq(
      choice('*', '&', '!', '-', '~'),
      $.expression
    )),
    binary_expression: $ => prec.left(1, seq(
      $.expression,
      choice('+', '-', '*', '/', '%', '==', '!=', '>', '<', '>=', '<=', '&&', '||', '&', '|', '^'),
      $.expression
    )),
    assignment_expression: $ => prec.right(0, seq(
      $.expression,
      choice('=', '+=', '-='),
      $.expression
    )),
    range_expression: $ => prec.left(1, seq(
      $.expression,
      '..',
      $.expression
    )),
    
  }
});
