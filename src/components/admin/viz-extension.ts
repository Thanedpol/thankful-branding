import { Node } from "@tiptap/core";
import { decodeCode, runViz, type VizKind } from "@/lib/viz";

/** Everything the chart dialog edits. */
export interface VizAttrs {
  kind: VizKind;
  /** base64, see encodeCode */
  code: string;
  /** px, or null to follow the chart's own height */
  height: number | null;
  title: string;
  summary: string;
  rows: string[][];
  source: string;
  sourceUrl: string;
}

const text = (el: HTMLElement, sel: string) => el.querySelector(sel)?.textContent?.trim() ?? "";
const attr = (parse: (el: HTMLElement) => unknown, fallback: unknown) => ({
  default: fallback,
  parseHTML: parse,
  rendered: false,
});

/**
 * A chart or diagram run from pasted code, saved with its text around it:
 * <figure class="blog-viz" data-kind data-code data-height>
 *   <p class="blog-viz-title">…</p>
 *   <div class="blog-viz-frame"></div>            ← filled by lib/viz.ts
 *   <figcaption>
 *     <p class="blog-viz-summary">…</p>
 *     <details class="blog-viz-data"><summary>…</summary><table>…</table></details>
 *     <p class="blog-viz-source">ที่มา: <a>…</a></p>
 *   </figcaption>
 * </figure>
 */
export const Viz = Node.create<{ onEdit: (pos: number, attrs: VizAttrs) => void }>({
  name: "viz",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,

  addOptions() {
    return { onEdit: () => {} };
  },

  addAttributes() {
    return {
      kind: attr((el) => el.dataset.kind || "html", "html"),
      code: attr((el) => el.dataset.code || "", ""),
      height: attr((el) => Number(el.dataset.height) || null, null),
      title: attr((el) => text(el, ".blog-viz-title"), ""),
      summary: attr((el) => text(el, ".blog-viz-summary"), ""),
      rows: attr(
        (el) =>
          Array.from(el.querySelectorAll<HTMLTableRowElement>(".blog-viz-data tr")).map((r) =>
            Array.from(r.cells).map((c) => c.textContent?.trim() ?? "")
          ),
        []
      ),
      source: attr((el) => text(el, ".blog-viz-source").replace(/^ที่มา:\s*/, ""), ""),
      sourceUrl: attr((el) => el.querySelector(".blog-viz-source a")?.getAttribute("href") ?? "", ""),
    };
  },

  parseHTML() {
    return [{ tag: "figure.blog-viz", priority: 70 }];
  },

  renderHTML({ node }) {
    const a = node.attrs as VizAttrs;
    const caption: unknown[] = [];
    if (a.summary) caption.push(["p", { class: "blog-viz-summary" }, a.summary]);
    if (a.rows.length)
      caption.push([
        "details",
        { class: "blog-viz-data" },
        ["summary", {}, "ดูข้อมูลเป็นตาราง"],
        [
          "table",
          {},
          ["tbody", {}, ...a.rows.map((r, i) => ["tr", {}, ...r.map((c) => (i ? ["td", {}, c] : ["th", {}, c]))])],
        ],
      ]);
    if (a.source || a.sourceUrl) {
      const name = a.source || a.sourceUrl;
      caption.push([
        "p",
        { class: "blog-viz-source" },
        "ที่มา: ",
        a.sourceUrl
          ? ["a", { href: a.sourceUrl, target: "_blank", rel: "noopener noreferrer" }, name]
          : ["span", {}, name],
      ]);
    }
    return [
      "figure",
      {
        class: "blog-viz",
        "data-kind": a.kind,
        "data-code": a.code,
        ...(a.height ? { "data-height": String(a.height) } : {}),
      },
      ...(a.title ? [["p", { class: "blog-viz-title" }, a.title]] : []),
      ["div", { class: "blog-viz-frame" }],
      ["figcaption", {}, ...caption],
    ] as never;
  },

  // In the editor: the live chart, its text, and buttons to edit or remove it.
  addNodeView() {
    return ({ node, editor, getPos }) => {
      const dom = document.createElement("figure");
      dom.className = "blog-viz blog-viz-editing";
      dom.contentEditable = "false";
      let run: ReturnType<typeof runViz> | null = null;
      let current = node;

      const draw = () => {
        const a = current.attrs as VizAttrs;
        run?.stop();
        dom.replaceChildren();
        const line = (cls: string, value: string) => {
          if (!value) return;
          const p = document.createElement("p");
          p.className = cls;
          p.textContent = value;
          dom.append(p);
        };
        line("blog-viz-title", a.title);
        const slot = document.createElement("div");
        slot.className = "blog-viz-frame";
        dom.append(slot);
        run = runViz(slot, { kind: a.kind, code: decodeCode(a.code), height: a.height, title: a.title });
        line("blog-viz-summary", a.summary);
        line(
          "blog-viz-source",
          [a.rows.length ? `ตารางข้อมูล ${a.rows.length - 1} แถว` : "", a.source ? `ที่มา: ${a.source}` : ""].filter(Boolean).join(" · ")
        );
        const bar = document.createElement("div");
        bar.className = "blog-viz-bar";
        const button = (label: string, act: (pos: number) => void) => {
          const b = document.createElement("button");
          b.type = "button";
          b.textContent = label;
          b.onclick = () => {
            const pos = getPos();
            if (typeof pos === "number") act(pos);
          };
          bar.append(b);
        };
        button("แก้ไขกราฟ", (pos) => this.options.onEdit(pos, current.attrs as VizAttrs));
        button("ลบกราฟ", (pos) =>
          editor.chain().focus().deleteRange({ from: pos, to: pos + current.nodeSize }).run()
        );
        dom.append(bar);
      };
      draw();

      return {
        dom,
        update: (next) => {
          if (next.type !== current.type) return false;
          const changed = JSON.stringify(next.attrs) !== JSON.stringify(current.attrs);
          current = next;
          if (changed) draw();
          return true;
        },
        selectNode: () => dom.classList.add("ProseMirror-selectednode"),
        deselectNode: () => dom.classList.remove("ProseMirror-selectednode"),
        stopEvent: (e) => (e.target as HTMLElement).tagName === "BUTTON",
        ignoreMutation: () => true,
        destroy: () => run?.stop(),
      };
    };
  },
});
