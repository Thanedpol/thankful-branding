/**
 * Charts and diagrams pasted as code into an article.
 *
 * The saved article holds <figure class="blog-viz"> with the code (base64, so
 * no tag-stripping or translation step can damage it) next to real text: title,
 * summary, data table and source. Search engines and AI tools read that text;
 * they do not run the chart.
 *
 * The chart itself runs in an <iframe sandbox="allow-scripts"> built in the
 * reader's browser. Without allow-same-origin the code has its own empty origin:
 * it cannot read this site's cookies or sign-in, touch the page around it, or
 * navigate it away.
 */

export type VizKind = "html" | "svg" | "mermaid";

/** Longest code accepted, in characters. Saves travel through a 4 MB form. */
export const VIZ_MAX = 900_000;

export function encodeCode(code: string): string {
  const bytes = new TextEncoder().encode(code);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export function decodeCode(b64: string): string {
  try {
    return new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)));
  } catch {
    return "";
  }
}

const MERMAID_START =
  /^(?:---[\s\S]*?---\s*)?(?:%%[^\n]*\n\s*)*(?:(?:flowchart|graph)\s+(?:TB|TD|BT|RL|LR)\b|(?:sequenceDiagram|classDiagram|stateDiagram(?:-v2)?|erDiagram|journey|gantt|pie(?=\s*(?:\n|$|title\b|showData\b))|quadrantChart|requirementDiagram|gitGraph(?:\s+(?:LR|TB|BT))?|mindmap|timeline|sankey(?:-beta)?|xychart(?:-beta)?(?:\s+(?:horizontal|vertical))?|block(?:-beta)?|packet(?:-beta)?|architecture(?:-beta)?|kanban|radar(?:-beta)?|treemap(?:-beta)?)(?=[ \t]*(?:\n|$|:|title\b|showData\b)))/;

/** The code without a surrounding Markdown fence (```html … ```). */
export function unfence(code: string): string {
  const m = code.trim().match(/^```[\w-]*\s*\n([\s\S]*?)\n?```$/);
  return (m ? m[1] : code).trim();
}

/** What the code is, or null when a browser cannot draw it. */
export function detectKind(raw: string): VizKind | null {
  const code = unfence(raw);
  if (MERMAID_START.test(code)) return "mermaid";
  if (/^(?:<\?xml[\s\S]*?\?>\s*)?(?:<!--[\s\S]*?-->\s*)*(?:<!doctype svg[^>]*>\s*)?<svg[\s>]/i.test(code) && /<\/svg>\s*$/i.test(code)) return "svg";
  if (/<(?:!doctype html|html|head|body|script|style|canvas|svg|div|section|table|figure|main|p|h[1-6])\b[^>]*>/i.test(code)) return "html";
  return null;
}

/** Rows typed or pasted as text: tab, comma or | between cells. */
export function parseTable(text: string): string[][] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) return [];
  const sep = lines.some((l) => l.includes("\t")) ? "\t" : lines.every((l) => l.includes("|")) ? "|" : ",";
  const rows = lines
    .map((line) => {
      if (sep !== ",") return line.replace(sep === "|" ? /^\s*\||\|\s*$/g : /$^/, "").split(sep);
      // "1,234" in quotes is one cell
      return [...line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map((m) => (m[1] !== undefined ? m[1].replace(/""/g, '"') : m[2]));
    })
    .map((r) => r.map((c) => c.trim()))
    .filter((r) => !r.every((c) => /^:?-{2,}:?$/.test(c))); // Markdown's ruler line
  const width = Math.max(...rows.map((r) => r.length));
  return rows.map((r) => [...r, ...Array(width - r.length).fill("")]);
}

export const tableToText = (rows: string[][]) => rows.map((r) => r.join("\t")).join("\n");

// ─── The page inside the frame ───────────────────────────────────────────────

const FONTS =
  '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anuphan:wght@400;500;600&family=Kanit:wght@600&display=swap">';

// Runs first inside every frame. Sandboxed pages throw on localStorage, which
// some chart libraries touch, so they get an in-memory one.
const PRELUDE = `(function(){
  function mem(){var m={};return{getItem:function(k){return k in m?m[k]:null},setItem:function(k,v){m[k]=String(v)},removeItem:function(k){delete m[k]},clear:function(){m={}},key:function(i){return Object.keys(m)[i]||null},get length(){return Object.keys(m).length}}}
  ["localStorage","sessionStorage"].forEach(function(n){try{window[n].length}catch(e){try{Object.defineProperty(window,n,{value:mem()})}catch(_){}}});
  var last=0;
  function send(o){o.blogViz=1;parent.postMessage(o,"*")}
  window.__viz={send:send,size:size,wait:false};
  function size(){
    // while a diagram is still being drawn the page is empty: keep the frame as it is
    var b=document.body;if(!b||window.__viz.wait)return;var s=getComputedStyle(b);
    var h=Math.ceil(Math.max(b.getBoundingClientRect().height,b.scrollHeight)+parseFloat(s.marginTop)+parseFloat(s.marginBottom));
    if(h!==last){last=h;send({height:h})}
  }
  window.addEventListener("error",function(e){
    if(e.target&&e.target!==window){var u=e.target.src||e.target.href;if(u)send({error:"โหลดไฟล์ไม่ได้: "+String(u).slice(0,200)});return}
    send({error:String(e.message||"").slice(0,300)})
  },true);
  window.addEventListener("unhandledrejection",function(e){send({error:String(e.reason&&e.reason.message||e.reason).slice(0,300)})});
  function text(v){if(v==null)return"";if(typeof v==="number")return v.toLocaleString("en-US",{maximumFractionDigits:4});if(Array.isArray(v))return v.map(text).join(" ");if(typeof v==="object")return text("value"in v?v.value:"y"in v?v.y:"");return String(v)}
  function grid(labels,series){
    if(!labels.length||!series.length)return null;
    return [["รายการ"].concat(series.map(function(s,i){return text(s.name)||"ค่า "+(series.length>1?i+1:"")}))].concat(labels.map(function(l,i){return[text(l)].concat(series.map(function(s){return text(s.data[i])}))}))
  }
  // Read the numbers back out of whichever library drew the chart.
  function read(){
    var i,r;
    try{var C=window.Chart&&window.Chart.instances;if(C)for(i in C){var d=C[i].data;r=grid(d.labels||d.datasets[0].data.map(function(p){return p.x}),d.datasets.map(function(s){return{name:s.label,data:s.data}}));if(r)return r}}catch(e){}
    try{if(window.echarts){var els=document.querySelectorAll("[_echarts_instance_]");for(i=0;i<els.length;i++){var o=echarts.getInstanceByDom(els[i]).getOption(),ax=(o.xAxis&&o.xAxis[0]&&o.xAxis[0].data)||(o.yAxis&&o.yAxis[0]&&o.yAxis[0].data);
      if(ax&&ax.length)r=grid(ax,o.series);else r=grid(o.series[0].data.map(function(p){return p.name}),[o.series[0]]);if(r)return r}}}catch(e){}
    try{var p=document.querySelector(".js-plotly-plot");if(p){var t=p.data,h=t[0].orientation==="h",k=t[0].labels?"labels":h?"y":"x",v=t[0].values?"values":h?"x":"y";r=grid(Array.from(t[0][k]),t.map(function(s){return{name:s.name,data:Array.from(s[v])}}));if(r)return r}}catch(e){}
    try{var tb=document.querySelector("table");if(tb){r=Array.from(tb.rows).map(function(x){return Array.from(x.cells).map(function(c){return c.innerText.trim()})}).filter(function(x){return x.length});if(r.length>1)return r}}catch(e){}
    try{if(window.__vizRows)return window.__vizRows()}catch(e){}
    return null
  }
  window.addEventListener("message",function(e){
    if(e.source!==parent||!e.data||!e.data.blogViz)return;
    if(e.data.ask==="size"){last=0;size()}
    if(e.data.ask==="rows")send({rows:read()});
    if(e.data.theme){document.documentElement.dataset.theme=e.data.theme;if(window.__vizTheme)window.__vizTheme(e.data.theme)}
  });
  addEventListener("DOMContentLoaded",function(){size();if(window.ResizeObserver)new ResizeObserver(size).observe(document.body)});
  addEventListener("load",function(){size();setTimeout(size,400);setTimeout(size,1500);send({ready:1})});
})();`;

const MERMAID = {
  src: "https://cdn.jsdelivr.net/npm/mermaid@11.17.2/dist/mermaid.min.js",
  sri: "sha384-EOXBFmc3gx5mb+vn0vPvvGqACToJD24hhacX5Yx+8NUUQrHIle/Qi5Bg9o3zKwW2",
};

const mermaidPage = (code: string) => `<style>html{background:transparent}body{margin:0;padding:8px 0;overflow-x:auto}#d{display:flex;justify-content:safe center}#d svg{flex:none;height:auto}</style>
<div id="d"></div><script>__viz.wait=true</script>
<script src="${MERMAID.src}" integrity="${MERMAID.sri}" crossorigin="anonymous"></script>
<script>(function(){
  var src=${JSON.stringify(code).replace(/</g, "\\u003c")},n=0,box=document.getElementById("d");
  var dark={background:"#0a1020",primaryColor:"#12294a",primaryTextColor:"#f2f6ff",primaryBorderColor:"#0e9fb8",lineColor:"#8fa3bf",secondaryColor:"#3a2a08",tertiaryColor:"#101a30",textColor:"#f2f6ff",noteBkgColor:"#3a2a08",noteTextColor:"#ffe2a8",pieTitleTextColor:"#f2f6ff",pieLegendTextColor:"#f2f6ff",pieSectionTextColor:"#ffffff",pieStrokeColor:"#0a1020",pieOuterStrokeColor:"#0a1020",edgeLabelBackground:"#101a30"};
  var light={background:"#ffffff",primaryColor:"#e2f3f8",primaryTextColor:"#0d121c",primaryBorderColor:"#0080a8",lineColor:"#52607a",secondaryColor:"#fdf0dc",tertiaryColor:"#f1f5fb",textColor:"#0d121c",pieStrokeColor:"#ffffff",pieOuterStrokeColor:"#ffffff",pieSectionTextColor:"#ffffff",edgeLabelBackground:"#f1f5fb"};
  ["#0080a8","#b45309","#6d4bd1","#0f7a4d","#b8325e","#5b6b82","#8a6d00","#2f5fd0"].forEach(function(c,i){dark["pie"+(i+1)]=light["pie"+(i+1)]=c});
  function fit(){var s=box.querySelector("svg");if(!s||!s.viewBox.baseVal)return;var w=s.viewBox.baseVal.width,c=document.documentElement.clientWidth;
    // shrink to fit, but never so far that labels are unreadable: then it scrolls
    s.style.maxWidth="none";s.style.width=Math.round(Math.min(w,Math.max(c,w*(/^\\s*pie\\b/m.test(src)?0.4:0.7))))+"px"}
  async function draw(theme){
    try{
      mermaid.initialize({startOnLoad:false,securityLevel:"strict",theme:"base",fontFamily:"Anuphan, sans-serif",themeVariables:Object.assign({pieOpacity:"1",fontFamily:"Anuphan, sans-serif",fontSize:"16px"},theme==="light"?light:dark)});
      try{await Promise.race([document.fonts.load('16px Anuphan','กA'),new Promise(function(r){setTimeout(r,2500)})])}catch(e){}
      var out=await mermaid.render("m"+(++n),src);box.innerHTML=out.svg;fit();__viz.wait=false;__viz.size();
    }catch(e){document.querySelectorAll("body>[id^=dm]").forEach(function(x){x.remove()});__viz.wait=false;__viz.send({error:"โค้ด Mermaid มีจุดผิด: "+String(e&&e.message||e).slice(0,300)})}
  }
  window.__vizTheme=draw;
  window.__vizRows=function(){
    var pie=/^\\s*(?:%%[^\\n]*\\n\\s*)*pie\\b/.test(src)&&Array.from(src.matchAll(/^\\s*"([^"]+)"\\s*:\\s*([\\d.]+)/gm));
    if(pie&&pie.length)return[["รายการ","ค่า"]].concat(pie.map(function(m){return[m[1],Number(m[2]).toLocaleString("en-US")]}));
    var name={};box.querySelectorAll("g.node").forEach(function(g){var m=g.id.match(/flowchart-(.+)-\\d+$/);if(m)name[m[1]]=g.textContent.trim()});
    var rows=[];box.querySelectorAll("path.flowchart-link").forEach(function(p){var id=(p.id||"").replace(/^.*?L_/,"").replace(/_\\d+$/,"");Object.keys(name).forEach(function(a){if(id.indexOf(a+"_")===0&&name[id.slice(a.length+1)])rows.push([name[a],name[id.slice(a.length+1)]])})});
    return rows.length?[["จาก","ไปยัง"]].concat(rows):null};
  addEventListener("resize",fit);draw(document.documentElement.dataset.theme);
})();</script>`;

/** The full page for one chart, to use as an iframe's srcdoc. */
export function buildSrcDoc(kind: VizKind, raw: string, theme: "dark" | "light"): string {
  const code = unfence(raw);
  const body =
    kind === "mermaid"
      ? mermaidPage(code)
      : kind === "svg"
        ? `<style>body{display:flex;justify-content:center}svg{max-width:100%;height:auto}</style>${code.replace(/^<\?xml[\s\S]*?\?>/, "")}`
        : code.replace(/^\s*(?:<!--[\s\S]*?-->\s*)*<!doctype[^>]*>/i, "");
  return `<!doctype html><html lang="th" data-theme="${theme}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${FONTS}<style>html{background:#fff;color:#0d121c;font-family:Anuphan,system-ui,sans-serif}body{margin:16px}</style><script>${PRELUDE}</script>${body}`;
}

// ─── Putting frames on a page ────────────────────────────────────────────────

const pageTheme = () => (document.documentElement.dataset.theme === "light" ? "light" : "dark");

export interface VizFrameEvents {
  onError?: (message: string) => void;
  onReady?: () => void;
  onRows?: (rows: string[][] | null) => void;
}

/** Fill `slot` with the running chart. Returns the frame and a cleanup. */
export function runViz(
  slot: HTMLElement,
  v: { kind: VizKind; code: string; height?: number | null; title?: string },
  on: VizFrameEvents = {}
) {
  const frame = document.createElement("iframe");
  // A source link opens a normal tab. Without the last flag the new tab keeps
  // the chart's empty origin, and some sites then show a blank page.
  frame.setAttribute("sandbox", "allow-scripts allow-popups allow-popups-to-escape-sandbox");
  frame.title = v.title || "กราฟ";
  frame.style.height = `${v.height || 360}px`;
  let grown = 0;
  let grownAt = 0;
  const post = (m: object) => frame.contentWindow?.postMessage({ blogViz: 1, ...m }, "*");
  const onMessage = (e: MessageEvent) => {
    if (e.source !== frame.contentWindow || !e.data?.blogViz) return;
    const d = e.data as { height?: unknown; error?: unknown; ready?: unknown; rows?: unknown };
    if (typeof d.height === "number" && !v.height) {
      const h = Math.min(6000, Math.max(80, d.height));
      // A page sized to its own window grows a little each time it is resized;
      // stop following it after a while. Growth seconds apart is a reader
      // opening details, so only a quick run of it counts.
      if (h > frame.offsetHeight) {
        const now = Date.now();
        grown = now - grownAt > 400 ? 1 : grown + 1;
        grownAt = now;
        if (grown > 25) return;
      }
      frame.style.height = `${h}px`;
    }
    if (typeof d.error === "string") on.onError?.(d.error);
    if (d.ready) on.onReady?.();
    if ("rows" in d) on.onRows?.(Array.isArray(d.rows) ? (d.rows as unknown[][]).slice(0, 200).map((r) => r.map((c) => String(c ?? "").trim())) : null);
  };
  window.addEventListener("message", onMessage);
  const theme = new MutationObserver(() => post({ theme: pageTheme() }));
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  frame.srcdoc = buildSrcDoc(v.kind, v.code, pageTheme());
  slot.replaceChildren(frame);
  return {
    askRows: () => post({ ask: "rows" }),
    stop: () => {
      window.removeEventListener("message", onMessage);
      theme.disconnect();
      frame.remove();
    },
  };
}

/** Run every chart inside `root`, each one as it comes near the screen. */
export function runVizFigures(root: HTMLElement): () => void {
  const stops: (() => void)[] = [];
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const fig = entry.target as HTMLElement;
        io.unobserve(fig);
        const slot = fig.querySelector<HTMLElement>(".blog-viz-frame");
        const code = decodeCode(fig.dataset.code ?? "");
        const kind = fig.dataset.kind as VizKind;
        if (!slot || !code || !["html", "svg", "mermaid"].includes(kind)) continue;
        const run = runViz(slot, {
          kind,
          code,
          height: Number(fig.dataset.height) || null,
          title: fig.querySelector(".blog-viz-title")?.textContent ?? undefined,
        });
        stops.push(run.stop);
      }
    },
    { rootMargin: "600px 0px" }
  );
  root.querySelectorAll<HTMLElement>("figure.blog-viz[data-code]").forEach((f) => io.observe(f));
  return () => {
    io.disconnect();
    stops.forEach((s) => s());
  };
}
