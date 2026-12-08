" Vim syntax file
" Language:    PTUScript (C Test Script Language of RTRT / Test RealTime, *.ptu)
" Maintainer:  Pierre Mollard
" Source:      https://github.com/Pierre-Mollard/tree-sitter-ptuscript (vim/)
"
" Regex highlighting for Vim, which has no tree-sitter. Neovim users get the
" tree-sitter parser instead (see the README). Native '#' / '@' lines are
" highlighted with Vim's C syntax.

if exists('b:current_syntax')
  finish
endif

let s:cpo_save = &cpo
set cpo&vim

" Keywords are case insensitive, identifiers are not (manual p.130)
syntax case ignore

" Native C: '#' or '@' at the start of a line, highlighted as C
syntax include @ptuC syntax/c.vim
unlet! b:current_syntax
syntax case ignore  " c.vim switched to case match
" _in _out _inout _no, also inside C parentheses of prototypes
syntax match ptuMode /\<_\(inout\|in\|out\|no\)\>/ contained containedin=ptuNative,cParen,cCppParen,cBracket
syntax region ptuNative matchgroup=ptuNativeMarker start=/^\s*[#@]/ end=/$/ oneline keepend contains=@ptuC,ptuMode

" Comments: "--" / "++" anywhere outside native lines, and COMMENT <text>
syntax match ptuComment /\(--\|++\).*$/ contains=@Spell
syntax match ptuCommentInstr /^\s*COMMENT\>.*$/ contains=@Spell

" Instructions and blocks, grouped like the tree-sitter highlights in Neovim
syntax keyword ptuPreProc HEADER BEGIN
syntax keyword ptuBlock TEST ELEMENT STUB
syntax keyword ptuService SERVICE SERVICE_TYPE INITIALIZATION TERMINATION
syntax keyword ptuDefine DEFINE
syntax keyword ptuScope ENVIRONMENT FAMILY
syntax keyword ptuInclude VAR ARRAY STR USE INCLUDE CODE PTU
syntax keyword ptuFlow IF ELSE END SIMUL ELSE_SIMUL NEXT_TEST
syntax keyword ptuKeyword FORMAT WITH

" INIT / EV parameters
syntax keyword ptuQualifier INIT EV IN FROM TO STEP NB_TIMES NB_RANDOM BOUNDS
syntax keyword ptuQualifier MIN MAX DELTA CONST OTHERS CAST LOOP
syntax keyword ptuConstant NIL NONIL

" Literals (defined first: names and free text below win where they start at the same place)
syntax region ptuString start=/"/ skip=/\\./ end=/"/ oneline
syntax region ptuString start=/'/ skip=/\\./ end=/'/ oneline
syntax match ptuNumber /\<\d\+\(\.\d\+\)\=\([eE][+-]\=\d\+\)\=%\=/
syntax match ptuNumber /\<0x\x\+\>/
syntax match ptuNumber /\<\d\x*h\>/
syntax match ptuNumber /\<[01]\+b\>/
syntax match ptuOperator /=>\|==\|\.\./

" Names given after the instruction keywords
syntax match ptuName /\(\<\(TEST\|SERVICE\|SERVICE_TYPE\)\s\+\)\@<=\w\+/
syntax match ptuName /\(\<DEFINE\s\+STUB\s\+\)\@<=\w\+/
" Environment and family names
syntax match ptuScopeName /\(\<\(ENVIRONMENT\|USE\|FAMILY\)\s\+\)\@<=\w\+/
syntax match ptuScopeName /\(\<FAMILY\s\+.*,\s*\)\@<=\w\+/
syntax match ptuFunction /\(^\s*STUB\s\+\(\w\+\.\)\=\)\@<=\w\+/
syntax match ptuStubName /\(^\s*STUB\s\+\)\@<=\w\+\ze\./
syntax match ptuCondition /\(^\s*IF\s\+\)\@<=[^-]*/

" Free text values
syntax match ptuHeaderArgs /\(^\s*HEADER\s\+\)\@<=\([^-]\|-[^-]\)*/
syntax match ptuFormat /\(^\s*FORMAT\s\+[^=]*=\s*\)\@<=[^ \t-]\([^-]*[^ \t-]\)\=/
syntax match ptuPath /\(^\s*INCLUDE\s\+\(CODE\|PTU\)\s\+\)\@<=\S\+/

" Pseudo-variables I, I1, J, J2... (case sensitive: i and j stay plain variables)
syntax case match
syntax match ptuPseudoVar /\<[IJ]\d*\>/
syntax case ignore

highlight default link ptuNativeMarker PreProc
highlight default link ptuMode         StorageClass
highlight default link ptuComment      Comment
highlight default link ptuCommentInstr Comment
highlight default link ptuPreProc      PreProc
highlight default link ptuBlock        Statement
highlight default link ptuService      Exception
highlight default link ptuDefine       Define
highlight default link ptuScope        Statement
highlight default link ptuInclude      Include
highlight default link ptuFlow         Conditional
highlight default link ptuKeyword      Keyword
highlight default link ptuQualifier    StorageClass
highlight default link ptuConstant     Constant
highlight default link ptuName         Constant
highlight default link ptuScopeName    Identifier
highlight default link ptuFunction     Function
highlight default link ptuStubName     Identifier
highlight default link ptuCondition    Macro
highlight default link ptuHeaderArgs   String
highlight default link ptuFormat       Special
highlight default link ptuPath         String
highlight default link ptuString       String
highlight default link ptuNumber       Number
highlight default link ptuOperator     Operator
highlight default link ptuPseudoVar    Special

let b:current_syntax = 'ptuscript'

let &cpo = s:cpo_save
unlet s:cpo_save
