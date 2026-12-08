" PTUScript (RTRT C test scripts)
if exists('b:did_ftplugin')
  finish
endif
let b:did_ftplugin = 1

" "--" starts a comment (gc in vim-commentary, gcc in Vim 9.1 comment plugin)
setlocal commentstring=--\ %s
setlocal comments=:--,:++

let b:undo_ftplugin = 'setlocal commentstring< comments<'
