https://public.dhe.ibm.com/software/rational/docs/v2003/test_realtime/rtrt-ref.pdf 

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
