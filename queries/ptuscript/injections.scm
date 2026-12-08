; queries/ptuscript/injections.scm

; Native C: '#' / '@' lines, and leftover C after a DEFINE STUB declaration ("}").
; One pattern only: native_code content is this same c_code node.
((c_code) @injection.content
 (#set! injection.language "c"))
