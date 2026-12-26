"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { BLOG_PREVIEWS_TAG, SITE_PROFILE_TAG } from "@/lib/blog-cache";
import { after } from "next/server";
import { pingIndexNow } from "@/lib/indexnow";
import { isAdminAuthed } from "@/lib/admin-auth";
import { postPath, SECTION_PATH, sectionOf, tagsForSection } from "@/lib/blog-sections";
import { createAdminClient } from "@/lib/supabase/admin";
import { hasContent } from "@/lib/portfolio-sessions";
import { parseHireUrl } from "@/lib/hire";
import { buildEventRows, buildGroupMeta } from "@/lib/portfolio-events";
import { collectionDefault } from "@/lib/portfolio-collections";
import type { PortfolioCategory, PortfolioCollection } from "@/lib/types";

/**
 * Verify the admin passcode and return a service-role client. Writes go
 * through service-role because there's no Supabase auth session under the
 * passcode model (RLS would otherwise block them).
 */
async function assertAdmin() {
  if (!(await isAdminAuthed())) throw new Error("Unauthorized");
  return createAdminClient();
}

/** For editors that read `{ error }` back: production hides a thrown message,
 *  so an expired session is RETURNED as readable text instead of thrown. */
const SESSION_EXPIRED =
  "เซสชันแอดมินหมดอายุ — ยังไม่ได้บันทึก เปิดแท็บใหม่ไปที่ /admin/login เข้าสู่ระบบ แล้วกลับมากด Save อีกครั้ง (งานในหน้านี้ยังอยู่)";

/**
 * For actions wired straight to a `<form action>` (no result is read back):
 * a failed write must not look like a success, so throw and let the admin
 * error boundary say the change wasn't saved.
 */
function failIf(error: { message: string } | null, what: string) {
  if (error) throw new Error(`${what}: ${error.message}`);
}

function slugify(s: string) {
  return s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, ""); // no leading/trailing dashes
}

/**
 * Guarantee a non-empty, unique blog slug. Thai-only titles slugify to ""
 * (all non-ASCII stripped); the `slug` column is UNIQUE + NOT NULL, so without
 * this a second empty slug collided and the insert failed silently. Falls back
 * to "post" and appends -2, -3… until the slug is free.
 */
async function uniqueBlogSlug(
  supabase: ReturnType<typeof createAdminClient>,
  base: string,
  excludeId: string | null
): Promise<string> {
  const root = base || "post";
  for (let i = 1; i <= 100; i++) {
    const candidate = i === 1 ? root : `${root}-${i}`;
    const { data } = await supabase
      .from("blog_posts")
      .select("id")
      .eq("slug", candidate)
      .maybeSingle();
    const taken = !!data && (!excludeId || (data as { id: string }).id !== excludeId);
    if (!taken) return candidate;
  }
  return `${root}-${Date.now().toString(36)}`;
}

function tagsFromString(s: FormDataEntryValue | null): string[] {
  return String(s ?? "")
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
}

function refreshPublic() {
  revalidatePath("/");
  revalidatePath(SECTION_PATH.ai);
  revalidatePath(SECTION_PATH.data);
  revalidatePath("/press-kit");
  // Cached reads behind every article page (side rail, related posts, byline).
  revalidateTag(BLOG_PREVIEWS_TAG);
  revalidateTag(SITE_PROFILE_TAG);
}

// ─── Portfolio ──────────────────────────────────────────────────────────────
export async function savePortfolio(formData: FormData): Promise<{ error?: string }> {
  if (!(await isAdminAuthed())) return { error: SESSION_EXPIRED };
  const supabase = createAdminClient();
  const id = formData.get("id") as string | null;

  const row = {
    title: String(formData.get("title")),
    description: String(formData.get("description") ?? ""),
    thumbnail_url: String(formData.get("thumbnail_url") ?? "") || null,
    project_url: String(formData.get("project_url") ?? "") || null,
    category: (formData.get("category") as PortfolioCategory) ?? "Other",
    tech_tags: tagsFromString(formData.get("tech_tags")),
    featured: formData.get("featured") === "on",
    display_order: Number(formData.get("display_order") ?? 0),
  };

  const { error } = id
    ? await supabase.from("portfolio").update(row).eq("id", id)
    : await supabase.from("portfolio").insert(row);
  if (error) return { error: `บันทึกไม่สำเร็จ: ${error.message}` };

  refreshPublic();
  revalidatePath("/admin/portfolio");
  return {};
}

export async function deletePortfolio(formData: FormData) {
  const supabase = await assertAdmin();
  const { error } = await supabase
    .from("portfolio")
    .delete()
    .eq("id", String(formData.get("id")));
  failIf(error, "ลบผลงานไม่สำเร็จ");
  refreshPublic();
  revalidatePath("/admin/portfolio");
}

// ─── Blog ─────────────────────────────────────────────────────────────────
export async function saveBlog(
  formData: FormData
): Promise<{ id: string | null; error?: string }> {
  if (!(await isAdminAuthed())) return { id: null, error: SESSION_EXPIRED };
  const supabase = createAdminClient();
  const id = formData.get("id") as string | null;
  const title = String(formData.get("title"));
  const status = String(formData.get("status")) === "published" ? "published" : "draft";

  const memberBody = String(formData.get("member_body") ?? "") || null;

  // Non-empty, unique slug — Thai-only titles otherwise slugify to "" and collide.
  const baseSlug = slugify(String(formData.get("slug") ?? "")) || slugify(title);
  const slug = await uniqueBlogSlug(supabase, baseSlug, id);

  // Preserve the FIRST-published timestamp: stamp it once (the first time the
  // post becomes published) and keep it stable on later edits — so re-editing a
  // published post doesn't jump it to the top of the blog or change its date.
  let existingPublishedAt: string | null = null;
  if (id) {
    const { data: existing } = await supabase
      .from("blog_posts")
      .select("published_at")
      .eq("id", id)
      .maybeSingle();
    existingPublishedAt =
      (existing as { published_at: string | null } | null)?.published_at ?? null;
  }
  // An explicit publish time from the editor lets the admin SCHEDULE a future
  // post (goes live automatically at that time) or back-date one. The client
  // sends it already normalized to a UTC ISO string.
  const rawPublishAt = String(formData.get("published_at") ?? "").trim();
  const explicitPublishAt =
    rawPublishAt && !Number.isNaN(Date.parse(rawPublishAt))
      ? new Date(rawPublishAt).toISOString()
      : "";

  const publishedAt =
    status !== "published"
      ? existingPublishedAt
      : explicitPublishAt || existingPublishedAt || new Date().toISOString();

  const row = {
    title,
    slug,
    excerpt: String(formData.get("excerpt") ?? "") || null,
    body: String(formData.get("body") ?? "") || null,
    cover_image_url: String(formData.get("cover_image_url") ?? "") || null,
    tags: tagsForSection(
      tagsFromString(formData.get("tags")),
      formData.get("section") === "data" ? "data" : "ai"
    ),
    is_public: formData.get("is_public") === "on",
    status,
    published_at: publishedAt,
  };

  let postId = id;
  if (id) {
    const { error } = await supabase.from("blog_posts").update(row).eq("id", id);
    if (error) return { id: null, error: `บันทึกไม่สำเร็จ: ${error.message}` };
  } else {
    const { data, error } = await supabase
      .from("blog_posts")
      .insert(row)
      .select("id")
      .single();
    if (error) return { id: null, error: `บันทึกไม่สำเร็จ: ${error.message}` };
    postId = (data as { id: string } | null)?.id ?? null;
  }

  // Members-only content lives in its own table + a world-readable flag. Kept
  // separate and error-tolerant so a pre-migration DB still saves the core post.
  if (postId) {
    await supabase
      .from("blog_posts")
      .update({ has_member_content: !!memberBody })
      .eq("id", postId);
    if (memberBody) {
      await supabase
        .from("blog_member_content")
        .upsert({ post_id: postId, member_body: memberBody });
    } else {
      await supabase.from("blog_member_content").delete().eq("post_id", postId);
    }
  }

  refreshPublic();
  revalidatePath("/admin/blog");
  // Announce a live public post to search engines once the response is sent.
  // Scheduled posts (publish date still ahead) wait for their first crawl.
  if (status === "published" && row.is_public && publishedAt && Date.parse(publishedAt) <= Date.now()) {
    after(() => pingIndexNow([postPath(row), SECTION_PATH[sectionOf(row)], "/llms.txt", "/llms-full.txt"]));
  }
  return { id: postId };
}

export async function deleteBlog(formData: FormData) {
  const supabase = await assertAdmin();
  const { error } = await supabase
    .from("blog_posts")
    .delete()
    .eq("id", String(formData.get("id")));
  failIf(error, "ลบโพสต์ไม่สำเร็จ");
  refreshPublic();
  revalidatePath("/admin/blog");
}

// ─── Portfolio collections (Snobby Story, Insightist) ────────────────────────

/**
 * Mirror a grouped collection's events into the per-event `portfolio_events`
 * rows that the public site reads. Upserts every current event first (so the
 * read model never has a gap), then deletes rows for events that were removed.
 * Returns an error message on failure (the blob save already succeeded, so the
 * admin can just retry to reconcile). No-op shape reuse via buildEventRows keeps
 * the slugs identical to the original migration.
 */
async function syncPortfolioEvents(
  supabase: ReturnType<typeof createAdminClient>,
  slug: string,
  groups: NonNullable<PortfolioCollection["data"]["groups"]>
): Promise<string | null> {
  const rows = buildEventRows(slug, groups);
  const keep = new Set(rows.map((r) => r.slug));
  const BATCH = 50;
  for (let i = 0; i < rows.length; i += BATCH) {
    const chunk = rows.slice(i, i + BATCH);
    let { error } = await supabase
      .from("portfolio_events")
      .upsert(chunk, { onConflict: "collection_slug,slug" });
    // `hidden` needs add-visibility-and-portfolio-url.sql. Until that has run,
    // save everything else rather than failing the whole write — visibility just
    // has nowhere to be stored yet.
    if (error && /hidden/i.test(error.message)) {
      const withoutHidden = chunk.map(({ hidden: _hidden, ...r }) => r);
      ({ error } = await supabase
        .from("portfolio_events")
        .upsert(withoutHidden, { onConflict: "collection_slug,slug" }));
    }
    if (error) return error.message;
  }
  const { data: existing, error: exErr } = await supabase
    .from("portfolio_events")
    .select("slug")
    .eq("collection_slug", slug);
  if (exErr) return exErr.message;
  const stale = ((existing as { slug: string }[] | null) ?? [])
    .map((r) => r.slug)
    .filter((s) => !keep.has(s));
  if (stale.length) {
    const { error } = await supabase
      .from("portfolio_events")
      .delete()
      .eq("collection_slug", slug)
      .in("slug", stale);
    if (error) return error.message;
  }
  return null;
}

/**
 * Do two timestamps name the same moment?
 *
 * They must be compared as instants, never as strings. Postgres hands
 * `timestamptz` back as "2026-09-12T02:10:04.071+00:00" while
 * `new Date().toISOString()` produces "…071Z", and Postgres also trims trailing
 * zeros from the fraction (".75", not ".750"). Three ways for two identical
 * moments to render as different text — enough to make a string compare report
 * a conflict on every save after the first.
 */
function sameInstant(a: string, b: string): boolean {
  const ta = Date.parse(a);
  const tb = Date.parse(b);
  return Number.isFinite(ta) && Number.isFinite(tb) && ta === tb;
}

export async function savePortfolioCollection(
  formData: FormData
): Promise<{ error?: string; updatedAt?: string }> {
  if (!(await isAdminAuthed())) return { error: SESSION_EXPIRED };
  const supabase = createAdminClient();
  const slug = String(formData.get("slug") ?? "");
  if (!slug) return { error: "Missing slug" };

  // A brand-new collection must never land on a slug that already exists: the
  // write below is an upsert, so it would replace that collection's whole blob
  // and syncPortfolioEvents would then delete every one of its event rows.
  if (formData.get("is_new") === "1") {
    if (collectionDefault(slug))
      return { error: `slug "${slug}" เป็นชื่อสงวนของระบบ — กรุณาใช้ชื่ออื่น` };
    const { data: taken, error: takenErr } = await supabase
      .from("portfolio_collections")
      .select("slug")
      .eq("slug", slug)
      .maybeSingle();
    if (takenErr) return { error: `ตรวจสอบ slug ไม่สำเร็จ: ${takenErr.message}` };
    if (taken)
      return {
        error: `มี collection ที่ใช้ slug "${slug}" อยู่แล้ว — ยังไม่ได้บันทึกเพื่อไม่ให้ทับของเดิม กรุณาใช้ชื่ออื่น`,
      };
  }

  // Refuse to overwrite work this page never saw. The editor sends the row's
  // updated_at from when it loaded; if the stored row has moved on since (a tab
  // left open, a second device, an import script), saving would write a stale
  // structure — and syncPortfolioEvents would then delete every event missing
  // from it. Blocking the write costs a refresh; not blocking it costs content.
  const baseUpdatedAt = String(formData.get("base_updated_at") ?? "");
  if (baseUpdatedAt) {
    const { data: current } = await supabase
      .from("portfolio_collections")
      .select("updated_at")
      .eq("slug", slug)
      .maybeSingle();
    const stored = (current as { updated_at?: string } | null)?.updated_at ?? "";
    if (stored && !sameInstant(stored, baseUpdatedAt)) {
      return {
        error:
          "ข้อมูลชุดนี้ถูกแก้ไขจากที่อื่นหลังจากคุณเปิดหน้านี้ — ยังไม่ได้บันทึกเพื่อไม่ให้ทับของใหม่\n" +
          "กรุณารีเฟรชหน้า (F5) แล้วแก้ไขอีกครั้ง",
      };
    }
  }

  let p: {
    title?: string;
    tagline?: string | null;
    intro?: string | null;
    category?: string | null;
    tags?: string[];
    data?: Record<string, unknown>;
  };
  try {
    p = JSON.parse(String(formData.get("payload") ?? "{}"));
  } catch {
    return { error: "Invalid payload" };
  }

  // The admin editor strips body HTML from large collections to keep its
  // payload small; those sessions come back empty. Restore each empty body from
  // the stored row so a structure/header edit never wipes imported content.
  // Only sessions the editor marks `_stripped` (body never changed) are
  // restored; a body the author cleared on purpose stays cleared. Each one
  // carries `_src` — "group|event index|session index" in the STORED structure,
  // which the stale-write guard above guarantees is the one the editor loaded —
  // so moving or deleting sessions can't attach a body to the wrong session.
  // Sessions without `_src` (an editor bundle from before this change) fall
  // back to the old url / position match.
  type Sess = { url?: string; body?: string; _stripped?: boolean; _src?: string };
  type Ev = { url?: string; body?: string; _stripped?: boolean; sessions?: Sess[] };
  type Grp = { name?: string; events?: Ev[] };
  const { data: existingRow } = await supabase
    .from("portfolio_collections")
    .select("data")
    .eq("slug", slug)
    .maybeSingle();
  const stored = (existingRow?.data as { groups?: Grp[] } | undefined)?.groups;
  const incoming = (p.data as { groups?: Grp[] } | undefined)?.groups;
  if (incoming) {
    // A stable-ish key for an event: prefer its url, else its position.
    const evKey = (g: Grp, e: Ev, ei: number) =>
      e.url ? "u|" + e.url : "p|" + (g.name ?? "") + "|" + ei;
    const evBody = new Map<string, string>(); // event url → event body
    const sByUrl = new Map<string, string>(); // session url → body
    const sByPos = new Map<string, string>(); // evKey|index → session body
    const sBySrc = new Map<string, string>(); // group|event|session → body
    for (const g of stored ?? [])
      (g.events ?? []).forEach((e, ei) => {
        if (e.body && e.url) evBody.set(e.url, e.body);
        const ek = evKey(g, e, ei);
        (e.sessions ?? []).forEach((s, si) => {
          if (!s.body) return;
          if (s.url) sByUrl.set(s.url, s.body);
          sByPos.set(ek + "|" + si, s.body);
          sBySrc.set(`${g.name ?? ""}|${ei}|${si}`, s.body);
        });
      });
    incoming.forEach((g) =>
      (g.events ?? []).forEach((e, ei) => {
        if (!hasContent(e.body) && e.url && evBody.has(e.url)) e.body = evBody.get(e.url);
        delete e._stripped; // internal marker — never persist
        const ek = evKey(g, e, ei);
        (e.sessions ?? []).forEach((s, si) => {
          if (s._stripped && !hasContent(s.body)) {
            const restored = s._src
              ? sBySrc.get(s._src)
              : (s.url && sByUrl.get(s.url)) || sByPos.get(ek + "|" + si);
            if (restored) s.body = restored;
          }
          delete s._stripped; // internal markers — never persist
          delete s._src;
        });
      })
    );
  }

  // Keep a light copy of group metadata inline (data->groups_meta) so the public
  // listing can read group order + the ★popular flag without ever loading the
  // multi-MB blob. The heavy `data.groups` stays for the admin editor.
  const syncGroups = (p.data as Pick<PortfolioCollection["data"], "groups">)
    ?.groups;
  const dataToStore: Record<string, unknown> = { ...(p.data ?? {}) };
  if (syncGroups) dataToStore.groups_meta = buildGroupMeta(syncGroups);

  // Returned to the editor so a second save from the same page carries the new
  // baseline instead of tripping the stale-write guard above. Read the value
  // back out of the row rather than reusing the string we sent: the guard then
  // compares the database's own rendering against itself.
  const writtenAt = new Date().toISOString();
  const { data: saved, error } = await supabase
    .from("portfolio_collections")
    .upsert({
      slug,
      title: p.title || slug,
      tagline: p.tagline || null,
      intro: p.intro || null,
      category: p.category || null,
      tags: p.tags ?? [],
      data: dataToStore,
      updated_at: writtenAt,
    })
    .select("updated_at")
    .maybeSingle();
  const savedAt = (saved as { updated_at?: string } | null)?.updated_at ?? writtenAt;
  if (error) {
    const missing = /schema cache|does not exist|find the table|relation/i.test(
      error.message
    );
    return {
      error: missing
        ? "ยังไม่ได้สร้างตาราง portfolio_collections — โปรดรัน migration add-portfolio-collections.sql ใน Supabase SQL Editor ก่อน แล้วลองอีกครั้ง"
        : `บันทึกไม่สำเร็จ: ${error.message}`,
    };
  }

  // Mirror events into the per-event rows the public site reads. If this fails
  // the blob is still saved, so surface the error and let the admin retry (a
  // retry reconciles both). Only grouped collections have event rows.
  if (syncGroups) {
    const syncErr = await syncPortfolioEvents(supabase, slug, syncGroups);
    if (syncErr)
      return {
        updatedAt: savedAt,
        error: `บันทึกหลักสำเร็จ แต่ซิงก์รายการงานไม่สำเร็จ (${syncErr}) — กด Save อีกครั้งเพื่อซิงก์ให้ครบ`,
      };
  }

  // Optionally point a Portfolio card's "view" link at this collection.
  const linkId = String(formData.get("link_portfolio_id") ?? "");
  if (linkId) {
    await supabase
      .from("portfolio")
      .update({ project_url: `/portfolio/${slug}` })
      .eq("id", linkId);
  }

  refreshPublic();
  revalidatePath(`/portfolio/${slug}`);
  // Also revalidate the event detail routes so a newly-added event page (or one
  // whose content just changed) doesn't keep serving a cached 404 from a click
  // made before the data was live.
  revalidatePath("/portfolio/insightist/[event]", "page");
  revalidatePath("/portfolio/insightist");
  revalidatePath("/portfolio/insightist/content");
  revalidatePath("/portfolio/insightist/content/[post]", "page");
  revalidatePath("/portfolio/[collection]/[event]", "page");
  revalidatePath("/admin/collections");
  revalidatePath("/admin/portfolio");
  return { updatedAt: savedAt };
}

export async function deletePortfolioCollection(
  formData: FormData
): Promise<{ error?: string }> {
  const supabase = await assertAdmin();
  const slug = String(formData.get("slug") ?? "");
  if (!slug) return { error: "Missing slug" };
  const { error } = await supabase.from("portfolio_collections").delete().eq("slug", slug);
  if (error) return { error: `ลบไม่สำเร็จ: ${error.message}` };
  refreshPublic();
  revalidatePath("/admin/collections");
  return {};
}

/**
 * Session bodies for ONE event, addressed by its position (group + order) in the
 * stored structure.
 *
 * The editor used to hydrate every body at once, which meant shipping the whole
 * collection blob — now several MB — through a single response, right at
 * Vercel's ~4.5 MB ceiling. Fetching one event at a time keeps every response
 * small no matter how large the collection grows.
 *
 * Reads the per-event row (indexed on collection_slug, group_name, event_order),
 * which savePortfolioCollection keeps in lockstep with the blob the editor's
 * structure came from — so `sessions[i]` here is `sessions[i]` there. Falls back
 * to the blob for a pre-sync collection that has no rows yet.
 */
export async function getEventBodies(
  collectionSlug: string,
  groupName: string,
  eventOrder: number
): Promise<{ sessions?: { body?: string }[]; error?: string }> {
  const supabase = await assertAdmin();
  const { data, error } = await supabase
    .from("portfolio_events")
    .select("sessions")
    .eq("collection_slug", collectionSlug)
    .eq("group_name", groupName)
    .eq("event_order", eventOrder)
    .maybeSingle();
  if (error) return { error: error.message };
  if (data) return { sessions: (data.sessions as { body?: string }[]) ?? [] };

  // No row (collection never synced): read just this event out of the blob.
  const { data: coll, error: blobErr } = await supabase
    .from("portfolio_collections")
    .select("data")
    .eq("slug", collectionSlug)
    .maybeSingle();
  if (blobErr) return { error: blobErr.message };
  const groups = (coll?.data as PortfolioCollection["data"] | undefined)?.groups ?? [];
  const event = groups.find((g) => g.name === groupName)?.events?.[eventOrder];
  if (!event) return { error: "ไม่พบงานนี้ในข้อมูลที่บันทึกไว้" };
  const sessions = event.sessions?.length
    ? event.sessions
    : event.body
    ? [{ body: event.body }]
    : [];
  return { sessions: sessions.map((s) => ({ body: s.body })) };
}

// ─── Site profile ───────────────────────────────────────────────────────────
export async function saveProfile(formData: FormData) {
  const supabase = await assertAdmin();
  const { error } = await supabase
    .from("site_profile")
    .update({
      name: String(formData.get("name")),
      headline: String(formData.get("headline") ?? "") || null,
      long_bio: String(formData.get("long_bio") ?? "") || null,
      avatar_url: String(formData.get("avatar_url") ?? "") || null,
      background_reel_url: String(formData.get("background_reel_url") ?? "") || null,
      social_links: {
        github: String(formData.get("github") ?? ""),
        linkedin: String(formData.get("linkedin") ?? ""),
        x: String(formData.get("x") ?? ""),
        tiktok: String(formData.get("tiktok") ?? ""),
        facebook: String(formData.get("facebook") ?? ""),
        email: String(formData.get("email") ?? ""),
      },
      updated_at: new Date().toISOString(),
    })
    .eq("id", 1);
  failIf(error, "บันทึกโปรไฟล์ไม่สำเร็จ");

  // CV columns — separate + tolerant so the core save still works if the
  // add-cv-links.sql migration hasn't been applied yet.
  const { error: cvErr } = await supabase
    .from("site_profile")
    .update({
      cv_th_url: String(formData.get("cv_th_url") ?? "") || null,
      cv_en_url: String(formData.get("cv_en_url") ?? "") || null,
      portfolio_url: String(formData.get("portfolio_url") ?? "") || null,
    })
    .eq("id", 1);
  if (cvErr) console.error("[saveProfile] CV/portfolio columns not migrated?", cvErr.message);

  // Separate again: add-show-resume.sql may not have been run yet, and a
  // missing column must not block the rest of the profile from saving.
  const { error: resumeErr } = await supabase
    .from("site_profile")
    .update({ show_resume: formData.get("show_resume") === "on" })
    .eq("id", 1);
  if (resumeErr) console.error("[saveProfile] show_resume column not migrated?", resumeErr.message);

  refreshPublic();
  revalidatePath("/admin/profile");
}

// ─── Press kit ──────────────────────────────────────────────────────────────
export async function savePressKit(formData: FormData) {
  const supabase = await assertAdmin();

  // logo_files arrive as parallel arrays of labels + urls.
  const labels = formData.getAll("logo_label").map(String);
  const urls = formData.getAll("logo_url").map(String);
  const logo_files = labels
    .map((label, i) => ({ label, file_url: urls[i] ?? "" }))
    .filter((l) => l.label && l.file_url);

  const { error } = await supabase
    .from("press_kit")
    .update({
      short_bio: String(formData.get("short_bio") ?? "") || null,
      long_bio: String(formData.get("long_bio") ?? "") || null,
      headshot_url: String(formData.get("headshot_url") ?? "") || null,
      media_contact_email: String(formData.get("media_contact_email") ?? "") || null,
      downloadable_kit_pdf_url: String(formData.get("downloadable_kit_pdf_url") ?? "") || null,
      awards: tagsFromString(formData.get("awards")),
      logo_files,
      updated_at: new Date().toISOString(),
    })
    .eq("id", 1);
  failIf(error, "บันทึก Press kit ไม่สำเร็จ");
  refreshPublic();
  revalidatePath("/admin/press-kit");
}

// ─── Messages ───────────────────────────────────────────────────────────────
export async function toggleMessageRead(formData: FormData) {
  const supabase = await assertAdmin();
  const { error } = await supabase
    .from("contact_messages")
    .update({ is_read: formData.get("is_read") === "true" })
    .eq("id", String(formData.get("id")));
  failIf(error, "อัปเดตข้อความไม่สำเร็จ");
  revalidatePath("/admin/messages");
  revalidatePath("/admin");
}

export async function deleteMessage(formData: FormData) {
  const supabase = await assertAdmin();
  const { error } = await supabase
    .from("contact_messages")
    .delete()
    .eq("id", String(formData.get("id")));
  failIf(error, "ลบข้อความไม่สำเร็จ");
  revalidatePath("/admin/messages");
  revalidatePath("/admin");
}

// ─── Hire works ("รับงาน" sample clips) ─────────────────────────────────────
const HIRE_MIGRATION_MSG =
  "ยังไม่ได้สร้างตาราง hire_works — เปิด Supabase › SQL Editor แล้วรันไฟล์ supabase/add-hire-works.sql หนึ่งครั้ง";

/** A missing table surfaces as a PostgREST "could not find the table" error. */
function hireDbError(err: { message?: string; code?: string }): string {
  const msg = err.message ?? "";
  if (err.code === "23505") return "คลิปนี้มีอยู่ในรายการแล้ว";
  if (/link_only/i.test(msg)) {
    return "ต้องรันไฟล์ supabase/add-hire-works.sql อีกรอบเพื่อเพิ่มตัวเลือก “ปุ่มดูบน TikTok” (รันซ้ำได้ ข้อมูลไม่หาย)";
  }
  if (/hire_works/i.test(msg) && /(find|exist|relation)/i.test(msg)) return HIRE_MIGRATION_MSG;
  return msg || "บันทึกไม่สำเร็จ";
}

function refreshHire() {
  revalidatePath("/");
  revalidatePath("/work");
  revalidatePath("/admin/hire");
}

/** A YouTube title for a pasted link, via the public oEmbed endpoint. */
async function youtubeTitle(videoId: string): Promise<string | null> {
  try {
    const res = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`,
      { signal: AbortSignal.timeout(5000) }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { title?: string };
    return data.title?.trim() || null;
  } catch {
    return null;
  }
}

export async function saveHireWork(formData: FormData): Promise<{ error?: string }> {
  const supabase = await assertAdmin();
  const id = String(formData.get("id") ?? "") || null;

  const parsed = parseHireUrl(String(formData.get("url") ?? ""));
  if (!parsed) {
    return {
      error:
        "ลิงก์ไม่ถูกต้อง — ใส่ลิงก์เต็มของคลิป YouTube (youtube.com/watch?v=… หรือ youtu.be/…) หรือ TikTok (tiktok.com/@ชื่อ/video/…)",
    };
  }

  let title = String(formData.get("title") ?? "").trim() || null;
  if (!title && parsed.kind === "youtube") title = await youtubeTitle(parsed.videoId);
  const cover = String(formData.get("cover_url") ?? "").trim() || null;

  const row = {
    kind: parsed.kind,
    url: parsed.url,
    video_id: parsed.videoId,
    title,
    cover_url: cover,
    // Only TikTok has a player that can refuse to play; YouTube always embeds.
    link_only: parsed.kind === "tiktok" && formData.get("link_only") === "on",
  };

  if (id) {
    const { error } = await supabase.from("hire_works").update(row).eq("id", id);
    if (error) return { error: hireDbError(error) };
  } else {
    const { data: last, error: readErr } = await supabase
      .from("hire_works")
      .select("display_order")
      .order("display_order", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (readErr) return { error: hireDbError(readErr) };
    const next = ((last as { display_order: number } | null)?.display_order ?? -1) + 1;
    const { error } = await supabase.from("hire_works").insert({ ...row, display_order: next });
    if (error) return { error: hireDbError(error) };
  }

  refreshHire();
  return {};
}

export async function deleteHireWork(formData: FormData): Promise<{ error?: string }> {
  const supabase = await assertAdmin();
  const { error } = await supabase.from("hire_works").delete().eq("id", String(formData.get("id")));
  if (error) return { error: hireDbError(error) };
  refreshHire();
  return {};
}

export async function toggleHireWork(formData: FormData): Promise<{ error?: string }> {
  const supabase = await assertAdmin();
  const { error } = await supabase
    .from("hire_works")
    .update({ hidden: formData.get("hidden") === "true" })
    .eq("id", String(formData.get("id")));
  if (error) return { error: hireDbError(error) };
  refreshHire();
  return {};
}

/** Move one clip up or down; the whole list is renumbered 0..n so the order stays clean. */
export async function moveHireWork(formData: FormData): Promise<{ error?: string }> {
  const supabase = await assertAdmin();
  const id = String(formData.get("id"));
  const dir = String(formData.get("dir")) === "up" ? -1 : 1;

  const { data, error } = await supabase
    .from("hire_works")
    .select("id")
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) return { error: hireDbError(error) };

  const ids = ((data as { id: string }[] | null) ?? []).map((r) => r.id);
  const from = ids.indexOf(id);
  const to = from + dir;
  if (from < 0 || to < 0 || to >= ids.length) return {};
  [ids[from], ids[to]] = [ids[to], ids[from]];

  for (let i = 0; i < ids.length; i++) {
    const { error: upErr } = await supabase.from("hire_works").update({ display_order: i }).eq("id", ids[i]);
    if (upErr) return { error: hireDbError(upErr) };
  }
  refreshHire();
  return {};
}
