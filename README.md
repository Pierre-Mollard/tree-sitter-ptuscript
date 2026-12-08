https://public.dhe.ibm.com/software/rational/docs/v2003/test_realtime/rtrt-ref.pdf 

Coverage of that reference (C Test Script Language): [SPEC.md](SPEC.md)

https://tree-sitter.github.io/tree-sitter/5-implementation.html

https://tree-sitter.github.io/tree-sitter/creating-parsers/2-the-grammar-dsl.html

## Neovim

With [nvim-treesitter](https://github.com/nvim-treesitter/nvim-treesitter) (`main` branch), register the parser
before it installs anything, map `*.ptu` files to it, then `:TSInstall ptuscript`:

```lua
vim.filetype.add({ extension = { ptu = "ptuscript" } })

vim.api.nvim_create_autocmd("User", {
  pattern = "TSUpdate",
  callback = function()
    require("nvim-treesitter.parsers").ptuscript = {
      install_info = {
        url = "https://github.com/Pierre-Mollard/tree-sitter-ptuscript",
        queries = "queries/ptuscript", -- highlights, injections (C), indents, folds
      },
    }
  end,
})
```

For grammar development, use `path = "~/path/to/tree-sitter-ptuscript"` instead of `url`: the parser is built
from the checkout and the queries are linked, so query edits show on the next file open. After changing
`grammar.js`, run `tree-sitter generate` and `:TSInstall! ptuscript`.

Then start highlighting for the filetype, unless your config already does it (LazyVim does):

```lua
vim.api.nvim_create_autocmd("FileType", {
  pattern = "ptuscript",
  callback = function() vim.treesitter.start() end,
})
```

## Vim

Vim has no tree-sitter, so the `vim/` folder is a classic Vim plugin: filetype detection for `*.ptu`, regex
syntax highlighting (keywords, `--` / `++` comments, names, values, `_in` / `_out` modes, and native `#` / `@`
lines highlighted as C) and `--` as the comment string. No folds or indent rules.

Add the `vim/` folder to Vim's `runtimepath` in your `.vimrc`. Vim reads `ftdetect/` only when filetype
detection starts, and on Debian/Ubuntu the system `/etc/vim/vimrc` starts it before your `.vimrc`, so load
it again in that case:

```vim
set runtimepath+=~/path/to/tree-sitter-ptuscript/vim
if exists('g:did_load_filetypes')
  augroup filetypedetect
    runtime! ftdetect/ptuscript.vim
  augroup END
endif
```

With vim-plug:

```vim
Plug 'Pierre-Mollard/tree-sitter-ptuscript', { 'rtp': 'vim' }
```

With Vim's own packages, link the folder as a package:

```sh
git clone https://github.com/Pierre-Mollard/tree-sitter-ptuscript ~/src/tree-sitter-ptuscript
mkdir -p ~/.vim/pack/ptuscript/start
ln -s ~/src/tree-sitter-ptuscript/vim ~/.vim/pack/ptuscript/start/ptuscript
```
