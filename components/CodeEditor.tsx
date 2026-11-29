"use client";
import CodeMirror from "@uiw/react-codemirror";
import { python } from "@codemirror/lang-python";
import { EditorView } from "@codemirror/view";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { tags as t } from "@lezer/highlight";

const theme = EditorView.theme(
  {
    "&": { color: "#2a2c28", backgroundColor: "transparent" },
    ".cm-content": { caretColor: "#1f3d33", padding: "14px 0" },
    ".cm-cursor, .cm-dropCursor": { borderLeftColor: "#1f3d33", borderLeftWidth: "2px" },
    "&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection": { backgroundColor: "#1f3d3326 !important" },
    ".cm-gutters": { backgroundColor: "transparent", border: "none" },
    ".cm-lineNumbers .cm-gutterElement": { padding: "0 12px 0 16px" },
    ".cm-matchingBracket": { backgroundColor: "#1f3d331f", outline: "none" },
  },
  { dark: false },
);

const highlight = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.definitionKeyword, t.operatorKeyword], color: "#7a3b36" },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], color: "#3b5c78" },
  { tag: [t.definition(t.variableName)], color: "#1f3d33" },
  { tag: [t.string], color: "#2f6b4f" },
  { tag: [t.number, t.bool, t.null], color: "#8a5a1e" },
  { tag: [t.comment], color: "#6f736b", fontStyle: "italic" },
  { tag: [t.operator], color: "#5e625c" },
  { tag: [t.className], color: "#7a3b36" },
  { tag: [t.self, t.special(t.variableName)], color: "#8a5a1e" },
]);

export function CodeEditor({ value, onChange, minHeight = "260px" }: { value: string; onChange: (v: string) => void; minHeight?: string }) {
  return (
    <CodeMirror
      value={value}
      onChange={onChange}
      theme="none"
      extensions={[python(), theme, syntaxHighlighting(highlight), EditorView.lineWrapping]}
      basicSetup={{ foldGutter: false, highlightActiveLine: true, autocompletion: true, indentOnInput: true, tabSize: 4 }}
      minHeight={minHeight}
      aria-label="Code editor"
    />
  );
}
