package tree_sitter_ptuscript_test

import (
	"testing"

	tree_sitter "github.com/tree-sitter/go-tree-sitter"
	tree_sitter_ptuscript "github.com/pierre-mollard/tree-sitter-ptuscript/bindings/go"
)

func TestCanLoadGrammar(t *testing.T) {
	language := tree_sitter.NewLanguage(tree_sitter_ptuscript.Language())
	if language == nil {
		t.Errorf("Error loading PTUScript grammar")
	}
}
