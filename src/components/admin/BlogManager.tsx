"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { saveBlog, deleteBlog } from "@/app/admin/actions";
import ImageUpload from "./ImageUpload";
import RichTextEditor from "./RichTextEditor";
import AdminSearch from "./AdminSearch";
import TranslateButton from "./TranslateButton";
import { useScrollJumpGuard } from "./use-scroll-jump-guard";
import { thrownSaveMessage } from "./save-error";
import { useDirtyGuard } from "./use-dirty-guard";
import { SECTION_PATH, sectionOf, withoutSectionTag, type BlogSection } from "@/lib/blog-sections";
import type { BlogPost } from "@/lib/types";

const SECTION_LABEL: Record<BlogSection, string> = { ai: "AI", data: "Data & Marketing" };

const field =
  "w-full rounded-lg border border-line/10 bg-surface/[0.03] px-3 py-2 text-sm text-ink placeholder:text-ink/30 outline-none focus:border-cyan/50";

export default function BlogManager({ posts }: { posts: BlogPost[] }) {
  const [editing, setEditing] = useState<BlogPost | "new" | null>(null);
  const [query, setQuery] = useState("");
  const [section, setSection] = useState<BlogSection | null>(null); // null = both

  const q = query.trim().toLowerCase();
  const inSection = section ? posts.filter((p) => sectionOf(p) === section) : posts;
  const filtered = q
    ? inSection.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.slug.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q))
      )
    : inSection;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow">// Content</p>
          <h1 className="font-display text-3xl font-bold">Blog</h1>
        </div>
        <div className="flex w-full items-center gap-3 sm:w-auto">
          <AdminSearch value={query} onChange={setQuery} placeholder="ค้นหาบทความ / สลัก / แท็ก…" />
          <button onClick={() => setEditing("new")} className="btn-neon shrink-0 whitespace-nowrap">
            + New Post
          </button>
        </div>
      </div>

      <div role="group" aria-label="หมวดบทความ" className="mb-4 flex flex-wrap gap-2">
        {([null, "ai", "data"] as const).map((s) => {
          const on = section === s;
          const count = s ? posts.filter((p) => sectionOf(p) === s).length : posts.length;
          return (
            <button
              key={s ?? "all"}
              type="button"
              onClick={() => setSection(s)}
              aria-pressed={on}
              className={`rounded-full border px-4 py-1.5 text-sm transition-colors ${
                on ? "border-cyan/60 bg-cyan/15 text-cyan" : "border-line/15 text-muted hover:text-ink"
              }`}
            >
              {s ? SECTION_LABEL[s] : "ทั้งหมด"} ({count})
            </button>
          );
        })}
      </div>

      {q && (
        <p className="mb-2 font-mono text-[11px] text-muted">
          พบ {filtered.length} จาก {inSection.length} บทความ
        </p>
      )}

      <div className="glass divide-y divide-line/[0.06]">
        {posts.length === 0 ? (
          <p className="p-6 font-mono text-sm text-muted">No posts yet.</p>
        ) : filtered.length === 0 ? (
          <p className="p-6 font-mono text-sm text-muted">
            {q ? `ไม่พบบทความที่ตรงกับ “${query}”` : "ยังไม่มีบทความในหมวดนี้"}
          </p>
        ) : (
          filtered.map((p) => {
            const scheduled =
              p.status === "published" &&
              !!p.published_at &&
              new Date(p.published_at) > new Date();
            return (
            <div key={p.id} className="flex items-center gap-4 p-4">
              <div className="min-w-0 flex-1">
                <p className="truncate font-body font-medium">{p.title}</p>
                <p className="mt-1 flex flex-wrap items-center gap-2 font-mono text-xs">
                  {scheduled ? (
                    <span className="rounded border border-amber-400/40 px-1.5 py-0.5 text-amber-300">
                      ⏰{" "}
                      {new Date(p.published_at!).toLocaleString("en-US", {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                        hour12: false,
                        timeZone: "Asia/Bangkok",
                      })}
                    </span>
                  ) : (
                    <Badge on={p.status === "published"} yes="published" no="draft" />
                  )}
                  <span
                    className={`rounded px-1.5 py-0.5 ${
                      p.is_public
                        ? "border border-cyan/30 text-cyan/80"
                        : "border border-purple/40 text-purple"
                    }`}
                  >
                    {p.is_public ? "public" : "⬡ members"}
                  </span>
                  <span className="rounded border border-line/15 px-1.5 py-0.5 text-ink/70">
                    {SECTION_LABEL[sectionOf(p)]}
                  </span>
                  <span className="text-ink/30">/{p.slug}</span>
                </p>
              </div>
              <Link
                href={`/admin/analytics/${p.slug}`}
                title="ดูสถิติ Views ของโพสต์นี้ (กราฟ + รายละเอียด)"
                className="flex shrink-0 items-center gap-1 font-mono text-xs uppercase tracking-wider text-cyan/70 hover:text-cyan"
              >
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden
                >
                  <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
                {(p.view_count ?? 0).toLocaleString()}
              </Link>
              <TranslateButton id={p.id} />
              <button
                onClick={() => setEditing(p)}
                className="font-mono text-xs uppercase tracking-wider text-cyan/70 hover:text-cyan"
              >
                Edit
              </button>
              <form action={deleteBlog}>
                <input type="hidden" name="id" value={p.id} />
                <button className="font-mono text-xs uppercase tracking-wider text-red-400/70 hover:text-red-400">
                  Delete
                </button>
              </form>
            </div>
            );
          })
        )}
      </div>

      {editing && (
        <Editor
          item={editing === "new" ? null : editing}
          defaultSection={section ?? "ai"}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

function Badge({ on, yes, no }: { on: boolean; yes: string; no: string }) {
  return (
    <span
      className={`rounded px-1.5 py-0.5 ${
        on ? "border border-green-400/30 text-green-400" : "border border-line/15 text-muted"
      }`}
    >
      {on ? yes : no}
    </span>
  );
}

function Editor({
  item,
  defaultSection,
  onClose,
}: {
  item: BlogPost | null;
  /** Section a new post starts in: the one the list is showing. */
  defaultSection: BlogSection;
  onClose: () => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  useScrollJumpGuard(scrollRef);
  const { guardClose, formProps } = useDirtyGuard();
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  return (
    <div ref={scrollRef} className="fixed inset-0 z-[90] flex items-start justify-center overflow-y-auto p-4 sm:p-8">
      <div className="absolute inset-0 bg-space" onClick={guardClose(onClose)} />
      <form
        {...formProps}
        // onSubmit, not `action`: React resets an action form's uncontrolled
        // fields (title, excerpt, the body's hidden input) when the action
        // finishes — so a failed save used to silently revert them, and a retry
        // submitted the OLD body while the editor still showed the new one.
        onSubmit={async (ev) => {
          ev.preventDefault();
          if (saving) return;
          const fd = new FormData(ev.currentTarget);
          setSaveError(null);
          // Convert the local (Thai) wall-clock publish time → UTC ISO so the
          // server stores an unambiguous instant (browser knows the timezone).
          const localPub = String(fd.get("published_at_local") ?? "").trim();
          if (localPub) {
            // Thai-locale browsers can put the Buddhist-era year (e.g. 2569)
            // into a datetime-local value instead of the Gregorian year (2026).
            // A year that far in the future is always BE — convert it (−543)
            // before parsing, so the post doesn't get scheduled 543 years out.
            const normalized = localPub.replace(/^(\d{4})/, (y) =>
              Number(y) > 2200 ? String(Number(y) - 543) : y
            );
            const d = new Date(normalized);
            if (!Number.isNaN(d.getTime())) fd.set("published_at", d.toISOString());
          }
          fd.delete("published_at_local");
          setSaving(true);
          let res: Awaited<ReturnType<typeof saveBlog>>;
          try {
            res = await saveBlog(fd);
          } catch (err) {
            setSaveError(thrownSaveMessage(err));
            return;
          } finally {
            setSaving(false);
          }
          if (res?.error) {
            setSaveError(res.error);
            return; // keep the editor open so the work isn't lost
          }
          onClose();
          // Auto-translate to EN + 简体中文 in the background (non-blocking).
          if (res?.id) {
            fetch("/api/translate-post", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ id: res.id }),
              keepalive: true,
            }).catch(() => {});
          }
        }}
        className="glass relative z-10 my-4 w-full max-w-2xl space-y-4 bg-space-light p-6"
      >
        <h2 className="font-display text-xl font-bold">
          {item ? "Edit post" : "New post"}
        </h2>
        {item && <input type="hidden" name="id" value={item.id} />}

        <L l="Title">
          <input name="title" required defaultValue={item?.title} className={field} />
        </L>
        <L l="หมวด (หน้าที่บทความจะไปแสดง)">
          <select name="section" defaultValue={item ? sectionOf(item) : defaultSection} className={field}>
            {(["ai", "data"] as const).map((s) => (
              <option key={s} value={s} className="bg-space">
                {SECTION_LABEL[s]} ({SECTION_PATH[s]})
              </option>
            ))}
          </select>
        </L>
        <L l="Slug (auto from title if blank)">
          <input name="slug" defaultValue={item?.slug} className={field} />
        </L>
        <ImageUpload
          name="cover_image_url"
          defaultValue={item?.cover_image_url ?? ""}
          bucket="blog-images"
          label="Cover image"
        />
        <L l="Excerpt (shown publicly as preview)">
          <textarea name="excerpt" rows={2} defaultValue={item?.excerpt ?? ""} className={`${field} resize-none`} />
        </L>
        <L l="Body (rich text) — public teaser, everyone can read">
          <RichTextEditor viz name="body" defaultValue={item?.body ?? ""} />
        </L>
        <div className="rounded-lg border border-purple/25 bg-purple/[0.04] p-3">
          <L l="⬡ Member-only content (เฉพาะสมาชิก) — optional">
            <RichTextEditor viz name="member_body" defaultValue={item?.member_body ?? ""} />
          </L>
          <p className="mt-1 font-mono text-[10px] text-muted">
            แสดงต่อจากเนื้อหาสาธารณะ เฉพาะสมาชิกที่ล็อกอินเท่านั้น · คนทั่วไปจะเห็นกล่องชวนสมัคร
          </p>
        </div>
        <L l="Tags (comma separated)">
          <input name="tags" defaultValue={item ? withoutSectionTag(item.tags).join(", ") : undefined} className={field} />
        </L>

        <L l="⏰ ตั้งเวลาเผยแพร่ (เว้นว่าง = ลงทันที / คงเวลาเดิม)">
          <input
            type="datetime-local"
            name="published_at_local"
            className={`${field} [color-scheme:dark]`}
          />
          <span className="mt-1 block font-mono text-[10px] text-muted">
            ใส่วัน-เวลาในอนาคต + ตั้ง Status เป็น <b>published</b> = โพสต์จะเผยแพร่เองตอนถึงเวลานั้น (เวลาไทย)
          </span>
        </L>

        <div className="grid grid-cols-2 gap-4">
          <L l="Status">
            <select name="status" defaultValue={item?.status ?? "draft"} className={field}>
              <option value="draft" className="bg-space">draft</option>
              <option value="published" className="bg-space">published</option>
            </select>
          </L>
          <label className="flex items-end gap-2 pb-2 font-mono text-xs text-muted">
            <input
              type="checkbox"
              name="is_public"
              defaultChecked={item ? item.is_public : true}
              className="accent-cyan"
            />
            Public (uncheck = members-only body)
          </label>
        </div>

        {saveError && (
          <p className="rounded-md border border-red-400/30 bg-red-400/10 px-3 py-2 text-sm text-red-400">
            ⚠ {saveError}
          </p>
        )}

        <div className="flex gap-3 pt-2">
          <button type="submit" disabled={saving} className="btn-neon flex-1 disabled:opacity-60">
            {saving ? "กำลังบันทึก…" : "Save"}
          </button>
          <button type="button" onClick={guardClose(onClose)} className="btn-ghost">
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}

function L({ l, children }: { l: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-muted">
        {l}
      </span>
      {children}
    </label>
  );
}
