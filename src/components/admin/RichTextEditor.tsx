"use client";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useEffect } from "react";

/**
 * Rich text editor for policy content (TipTap). Limited on purpose to the formatting the public page
 * supports: H2/H3, paragraphs, bold, italic, bullet/numbered lists and links. The server sanitises
 * the HTML again on save and on render.
 */
function B({ on, label, title, onClick, disabled }: { on?: boolean; label: string; title: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={on}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`h-8 min-w-8 rounded px-2 text-xs font-medium ${on ? "bg-slate-900 text-white" : "text-slate-700 hover:bg-slate-100"} disabled:opacity-40`}
    >
      {label}
    </button>
  );
}

export default function RichTextEditor({ id, value, onChange }: { id?: string; value: string; onChange: (html: string) => void }) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        blockquote: false,
        code: false,
        codeBlock: false,
        horizontalRule: false,
        strike: false,
        underline: false,
        link: { openOnClick: false, autolink: true, protocols: ["mailto", "tel"], HTMLAttributes: { rel: "noopener noreferrer" } },
      }),
    ],
    content: value || "<p></p>",
    editorProps: {
      attributes: {
        ...(id ? { id } : {}),
        role: "textbox",
        "aria-multiline": "true",
        class: "rte-prose min-h-[360px] max-h-[70vh] overflow-y-auto rounded-b-md border border-t-0 border-slate-300 bg-white px-4 py-3 text-sm leading-relaxed outline-none focus:border-slate-500",
      },
    },
    onUpdate: ({ editor }) => onChange(editor.isEmpty ? "" : editor.getHTML()),
  });

  // keep in sync when the value is replaced from outside (e.g. revision restored → page refresh)
  useEffect(() => {
    if (editor && !editor.isFocused && value !== editor.getHTML()) editor.commands.setContent(value || "<p></p>", { emitUpdate: false });
  }, [value, editor]);

  const state = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e
        ? {
            h2: e.isActive("heading", { level: 2 }),
            h3: e.isActive("heading", { level: 3 }),
            p: e.isActive("paragraph"),
            bold: e.isActive("bold"),
            italic: e.isActive("italic"),
            ul: e.isActive("bulletList"),
            ol: e.isActive("orderedList"),
            link: e.isActive("link"),
            canUndo: e.can().undo(),
            canRedo: e.can().redo(),
          }
        : null,
  });

  const setLink = () => {
    if (!editor) return;
    const prev = (editor.getAttributes("link").href as string) ?? "";
    const url = window.prompt("Link URL (https://…, /page, mailto: or tel:)", prev);
    if (url === null) return;
    const v = url.trim();
    if (!v) return void editor.chain().focus().extendMarkRange("link").unsetLink().run();
    if (!/^(https?:\/\/|\/|mailto:|tel:|#)/i.test(v)) return void window.alert("Use a link starting with https://, /, mailto: or tel:");
    editor.chain().focus().extendMarkRange("link").setLink({ href: v }).run();
  };

  const c = () => editor!.chain().focus();
  return (
    <div>
      <div role="toolbar" aria-label="Formatting" className="sticky top-14 z-10 flex flex-wrap items-center gap-1 rounded-t-md border border-slate-300 bg-slate-50 px-2 py-1 lg:top-0">
        <B label="P" title="Paragraph" on={state?.p} disabled={!editor} onClick={() => c().setParagraph().run()} />
        <B label="H2" title="Heading" on={state?.h2} disabled={!editor} onClick={() => c().toggleHeading({ level: 2 }).run()} />
        <B label="H3" title="Subheading" on={state?.h3} disabled={!editor} onClick={() => c().toggleHeading({ level: 3 }).run()} />
        <span className="mx-1 h-5 w-px bg-slate-300" />
        <B label="B" title="Bold" on={state?.bold} disabled={!editor} onClick={() => c().toggleBold().run()} />
        <B label="I" title="Italic" on={state?.italic} disabled={!editor} onClick={() => c().toggleItalic().run()} />
        <span className="mx-1 h-5 w-px bg-slate-300" />
        <B label="• List" title="Bulleted list" on={state?.ul} disabled={!editor} onClick={() => c().toggleBulletList().run()} />
        <B label="1. List" title="Numbered list" on={state?.ol} disabled={!editor} onClick={() => c().toggleOrderedList().run()} />
        <B label="Link" title="Add or edit link" on={state?.link} disabled={!editor} onClick={setLink} />
        <span className="mx-1 h-5 w-px bg-slate-300" />
        <B label="↶" title="Undo" disabled={!state?.canUndo} onClick={() => c().undo().run()} />
        <B label="↷" title="Redo" disabled={!state?.canRedo} onClick={() => c().redo().run()} />
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}
