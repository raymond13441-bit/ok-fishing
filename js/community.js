import { icon } from "./icons.js";
import { ALL, applyFilters } from "./map.js";

// Community features (Phase 3): sign-in, comments, catch reports, flags,
// certification requests and spot submissions. Runs ONLY when js/config.js has
// a Supabase URL and anon key; otherwise it does nothing and the site is unchanged.
// Access rules are enforced in the database (supabase/schema.sql), not here.

const cfg = window.OKF_CONFIG || {};
const SPECIES = ["largemouth bass", "catfish", "trout", "crappie", "sunfish", "gar",
  "paddlefish", "white bass", "hybrid bass", "striped bass", "other"];

if (cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY) start();

async function start() {
  const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm");
  const sb = createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
  let current = null; // { id, name } of the selected water
  let me = null;      // { id, display_name, role }

  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const today = () => new Date().toISOString().slice(0, 10);

  async function loadMe() {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) { me = null; return; }
    const { data } = await sb.from("profiles").select("id, display_name, role, banned").eq("id", session.user.id).single();
    me = data;
  }

  function accountHtml() {
    if (!me) return `
      <details class="c-box"><summary>Sign in to comment or report a catch</summary>
        ${(cfg.OAUTH_PROVIDERS || []).map(pv => `<p><button class="c-btn c-oauth" data-provider="${esc(pv)}" type="button">Sign in with ${esc(pv[0].toUpperCase() + pv.slice(1))}</button></p>`).join("")}
        <form class="c-signin">
          <label>Email <input type="email" name="email" required autocomplete="email"></label>
          <button class="c-btn" type="submit">Email me a sign-in link</button>
        </form>
        <p class="c-small"><strong>What we store:</strong> your email (used only to sign in, never shown),
        a display name you choose, and what you post. Catch reports are tied to the lake, not to a GPS spot.
        You can delete your own posts at any time.</p>
      </details>`;
    const roleLine = me.banned ? "Your account is suspended." :
      me.role === "certified" ? "Certified angler: you can suggest new spots." :
      me.role === "admin" ? `Admin · <a href="admin.html">Moderation queue</a>` : "";
    return `<p class="c-small">Signed in as <strong>${esc(me.display_name)}</strong>.
      ${roleLine} <button class="c-link c-rename" type="button">Change name</button>
      <button class="c-link c-signout" type="button">Sign out</button></p>`;
  }

  async function render() {
    const slot = document.getElementById("community-slot");
    if (!slot || !current) return;
    const wid = current.id;
    const [{ data: comments }, { data: hot }] = await Promise.all([
      sb.from("comments_public").select("id, body, created_at, display_name, certified").eq("water_id", wid).order("created_at", { ascending: false }).limit(30),
      sb.from("catch_hotspots").select("species, reports, latest").eq("water_id", wid),
    ]);
    if (current.id !== wid) return; // user tapped another water meanwhile

    const hotHtml = hot && hot.length
      ? `<p class="c-hot">${icon("users", { size: 16 })} Community reports, last 21 days (not verified): ${hot.map(h => `${esc(h.species)} ×${h.reports} (latest ${esc(h.latest)})`).join("; ")}</p>`
      : `<p class="c-small">No community catch reports in the last 21 days.</p>`;
    const list = (comments || []).map(c => `
      <li><p>${esc(c.body)}</p><span class="c-small">${esc(c.display_name)}${c.certified ? certBadge : ""} · ${esc(c.created_at.slice(0, 10))}
      ${me ? `<button class="c-link c-flag" data-type="comment" data-id="${c.id}" type="button">Report</button>` : ""}
      ${me && me.role === "admin" ? `<button class="c-link c-hide" data-id="${c.id}" type="button">Hide</button>` : ""}</span></li>`).join("");

    const canPost = me && !me.banned;
    slot.innerHTML = `
      <section class="community" aria-label="Community">
        <h3>Community <span class="badge-community">User posts · not verified</span></h3>
        ${hotHtml}
        ${accountHtml()}
        ${canPost ? `
        <form class="c-comment"><label>Add a comment
          <textarea name="body" maxlength="1000" minlength="2" required rows="3"></textarea></label>
          <p class="c-small">Be kind. No private property spots, phone numbers or personal info.</p>
          <button class="c-btn" type="submit">Post comment</button></form>
        <details class="c-box"><summary>Report a catch</summary>
          <form class="c-catch">
            <label>Species <select name="species">${SPECIES.map(s => `<option>${s}</option>`).join("")}</select></label>
            <label>Date <input type="date" name="caught_on" required max="${today()}"></label>
            <label>Bait (optional) <input name="bait" maxlength="80"></label>
            <label>Note (optional) <input name="note" maxlength="300"></label>
            <button class="c-btn" type="submit">Save report</button>
          </form></details>
        ${me.role === "user" ? `<details class="c-box"><summary>Become a certified angler</summary>
          <form class="c-cert"><label>Why should you be certified? (fishing experience, waters you know)
          <textarea name="reason" minlength="20" maxlength="1000" required rows="3"></textarea></label>
          <button class="c-btn" type="submit">Send request</button></form></details>` : ""}
        ${me.role === "certified" || me.role === "admin" ? spotFormHtml() : ""}` : ""}
        <p class="c-msg" role="status"></p>
        ${list ? `<ul class="c-list">${list}</ul>` : `<p class="c-small">No comments yet.</p>`}
      </section>`;
  }

  // ---------- "Best recent spots": angler ranking + photo/meme/video gallery ----------
  const waterName = id => (typeof ALL !== "undefined" && (ALL.find(w => w.id === id) || {}).name) || id;
  const publicUrl = path => sb.storage.from("media").getPublicUrl(path).data.publicUrl;
  const videoHost = url => { try { return new URL(url).hostname.replace(/^(www|m)\./, ""); } catch { return "video"; } };

  let feedTab = "catches";
  const certBadge = `<span class="cert-badge" title="Certified angler">${icon("check", { size: 13 })} Certified</span>`;
  async function renderBest() {
    const box = document.getElementById("best-community");
    if (!box) return;
    const [{ data: ranks }, { data: media }] = await Promise.all([
      sb.from("best_spots_community").select("water_id, catch_reports, posts, score"),
      sb.from("media_public").select("id, water_id, kind, storage_path, video_url, caption, created_at, display_name, certified").order("created_at", { ascending: false }).limit(48),
    ]);
    const rankHtml = ranks && ranks.length
      ? `<ol class="best-list">${ranks.slice(0, 10).map(r => `<li><strong>${esc(waterName(r.water_id))}</strong>
          <p class="small">${r.catch_reports} catch report${r.catch_reports === 1 ? "" : "s"} · ${r.posts} post${r.posts === 1 ? "" : "s"} in the last 14 days</p></li>`).join("")}</ol>
         <p class="src small">Ranked by angler catch reports and posts in the last 14 days. User posts, not verified.</p>`
      : `<p class="c-small">No angler reports in the last 14 days yet. Be the first.</p>`;
    const shown = (media || []).filter(m => feedTab === "memes" ? m.kind === "meme" : m.kind !== "meme");
    const mediaHtml = shown.map(m => `
      <figure class="media-card">
        ${m.kind === "video_link"
          ? `<a class="media-video" href="${esc(m.video_url)}" target="_blank" rel="noopener nofollow">${icon("play")} Watch on ${esc(videoHost(m.video_url))}</a>`
          : `<img src="${esc(publicUrl(m.storage_path))}" alt="${esc(m.caption || (m.kind === "meme" ? "Fishing meme" : "Catch photo"))}" loading="lazy">`}
        <figcaption class="media-body">
          <p><strong>${esc(waterName(m.water_id))}</strong>${m.kind === "meme" ? " · meme" : ""}</p>
          ${m.caption ? `<p>${esc(m.caption)}</p>` : ""}
          <p class="c-small">${esc(m.display_name)}${m.certified ? certBadge : ""} · ${esc(m.created_at.slice(0, 10))}
          ${me ? `<button class="c-link c-flag" data-type="media" data-id="${m.id}" type="button">Report</button>` : ""}</p>
        </figcaption>
      </figure>`).join("");
    const canPost = me && !me.banned;
    box.innerHTML = `<div class="community">
      ${rankHtml}
      ${accountHtml()}
      ${canPost ? `<details class="c-box"><summary>Share a photo, meme or video</summary>
        <form class="c-media">
          <label>Which water? <input class="c-water-search" type="search" placeholder="Type a lake, pond or river" autocomplete="off" required></label>
          <ul class="c-picks results"></ul>
          <input type="hidden" name="water_id" required>
          <label>Type <select name="kind"><option value="photo">Catch photo</option><option value="meme">Meme</option><option value="video_link">Video link</option></select></label>
          <label class="c-file">Image (JPG, PNG, WebP or GIF, up to 2 MB after shrinking) <input type="file" name="file" accept="image/jpeg,image/png,image/webp,image/gif"></label>
          <label class="c-video" hidden>Video link (YouTube, TikTok, Instagram or Facebook) <input type="url" name="video_url" placeholder="https://youtu.be/..."></label>
          <label>Caption (optional) <input name="caption" maxlength="200"></label>
          <p class="c-small">Photos are shrunk and their hidden location data (GPS) is removed before upload.
          Don't show faces without permission, private property, or anything you didn't make.
          ${me.role === "user" ? "Until you are a certified angler, posts wait for a quick admin check." : ""}</p>
          <button class="c-btn" type="submit">Share</button>
        </form></details>` : ""}
      <p class="c-msg" role="status"></p>
      <div class="feed-tabs" role="tablist" aria-label="Angler posts">
        <button type="button" role="tab" class="c-tab" data-tab="catches" aria-selected="${feedTab === "catches"}">Catches &amp; videos</button>
        <button type="button" role="tab" class="c-tab" data-tab="memes" aria-selected="${feedTab === "memes"}">${icon("smile", { size: 18 })} Off the Hook</button>
      </div>
      ${mediaHtml ? `<div class="media-grid">${mediaHtml}</div>` : `<p class="c-small">${feedTab === "memes" ? "No memes yet. Memes live here so the catch feed stays useful." : "No photos or videos yet."}</p>`}
    </div>`;
  }

  // Re-draw an image through a canvas: shrinks it and drops EXIF (including GPS).
  async function cleanImage(file) {
    if (file.type === "image/gif") return file; // keep animated memes as-is; GIF has no EXIF GPS block
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise(res => c.toBlob(res, "image/jpeg", 0.82));
  }

  async function postMedia(f) {
    const v = Object.fromEntries(new FormData(f));
    if (!v.water_id) return say("Pick a water from the list.");
    const row = { water_id: v.water_id, kind: v.kind, caption: v.caption ? v.caption.trim() : null };
    if (v.kind === "video_link") {
      if (!v.video_url) return say("Paste a video link.");
      row.video_url = v.video_url.trim();
    } else {
      const file = f.file.files[0];
      if (!file) return say("Choose an image.");
      say("Uploading…");
      const blob = await cleanImage(file);
      if (blob.size > 2 * 1024 * 1024) return say("That image is over 2 MB even after shrinking.");
      const ext = blob.type === "image/gif" ? "gif" : "jpg";
      row.storage_path = `${me.id}/${Date.now()}.${ext}`;
      const up = await sb.storage.from("media").upload(row.storage_path, blob, { contentType: blob.type, upsert: false });
      if (up.error) return say(nice(up.error));
    }
    const { error } = await sb.from("media_posts").insert(row);
    if (error) {
      if (row.storage_path) await sb.storage.from("media").remove([row.storage_path]);
      return say(nice(error));
    }
    await renderBest();
    say(me.role === "user" ? "Thanks! It will show after a quick admin check." : "Posted. Thank you!");
  }

  // Water picker and photo/video toggle inside the share form
  document.addEventListener("input", e => {
    const t = e.target;
    if (t.matches(".c-water-search")) {
      const f = t.closest("form"); f.water_id.value = "";
      const q = t.value.trim().toLowerCase();
      const hits = q.length < 2 || typeof ALL === "undefined" ? [] : ALL.filter(w => w.name.toLowerCase().includes(q)).slice(0, 8);
      f.querySelector(".c-picks").innerHTML = hits.map(w => `<li><button type="button" class="c-pick" data-id="${esc(w.id)}" data-name="${esc(w.name)}">${esc(w.name)} <small>${esc(w.county)}</small></button></li>`).join("");
    }
  });
  document.addEventListener("change", e => {
    if (!e.target.matches(".c-media select[name=kind]")) return;
    const f = e.target.closest("form"), video = e.target.value === "video_link";
    f.querySelector(".c-video").hidden = !video; f.querySelector(".c-file").hidden = video;
  });

  function spotFormHtml() {
    return `<details class="c-box"><summary>Suggest a new public spot</summary>
      <form class="c-spot">
        <label>Name <input name="name" required maxlength="100"></label>
        <label>County <input name="county" required maxlength="40"></label>
        <label>Latitude <input name="lat" type="number" step="any" min="33.6" max="37.1" required></label>
        <label>Longitude <input name="lng" type="number" step="any" min="-103.1" max="-94.4" required></label>
        <label>Access <select name="access_type"><option value="public">Free public</option><option value="fee">Public, fee</option><option value="permit">Public, permit</option></select></label>
        <label>Source link that shows public access (https) <input name="source_url" type="url" pattern="https://.*" required></label>
        <label>Description <textarea name="description" maxlength="1000" rows="3"></textarea></label>
        <label class="c-check"><input type="checkbox" name="public_attested" required> This is public or legal-access water. It is not private land.</label>
        <button class="c-btn" type="submit">Submit for review</button>
        <p class="c-small">An admin checks the source before it appears on the map.</p>
      </form></details>`;
  }

  let sayHost = "community-slot"; // which box (map panel or Best section) the last action came from
  function say(msg) {
    // look the box up by id: the form may have been re-drawn since the action started
    const box = document.querySelector(`#${sayHost} .community`);
    const el = box && box.querySelector(".c-msg"); if (el) el.textContent = msg;
  }
  const rerender = () => Promise.all([render(), renderBest()]);
  const nice = e => (e && e.message && e.message.includes("Slow down")) ? e.message :
    e ? "Sorry, that did not save. " + (e.message || "") : "";

  document.addEventListener("water-selected", e => { current = e.detail; render(); });

  document.addEventListener("submit", async e => {
    const f = e.target;
    if (!f.closest(".community")) return;
    e.preventDefault();
    sayHost = f.closest("#best-community") ? "best-community" : "community-slot";
    if (f.matches(".c-media")) return postMedia(f);
    const v = Object.fromEntries(new FormData(f));
    let res;
    if (f.matches(".c-signin")) {
      res = await sb.auth.signInWithOtp({ email: v.email, options: { emailRedirectTo: location.origin + location.pathname } });
      return say(res.error ? nice(res.error) : "Check your email for the sign-in link.");
    }
    if (!current && !f.matches(".c-cert")) return say("Pick a water on the map first.");
    if (f.matches(".c-comment")) res = await sb.from("comments").insert({ water_id: current.id, body: v.body.trim() });
    if (f.matches(".c-catch")) res = await sb.from("catch_reports").insert({ water_id: current.id, species: v.species, caught_on: v.caught_on, bait: v.bait || null, note: v.note || null });
    if (f.matches(".c-cert")) res = await sb.from("certification_requests").insert({ reason: v.reason.trim() });
    if (f.matches(".c-spot")) res = await sb.from("spot_submissions").insert({
      name: v.name, county: v.county, lat: Number(v.lat), lng: Number(v.lng), access_type: v.access_type,
      source_url: v.source_url, description: v.description || null, public_attested: v.public_attested === "on" });
    if (!res) return;
    if (res.error) return say(nice(res.error));
    await rerender();
    say("Saved. Thank you!");
  });

  document.addEventListener("click", async e => {
    const b = e.target.closest(".community button");
    if (!b) return;
    sayHost = b.closest("#best-community") ? "best-community" : "community-slot";
    if (b.matches(".c-pick")) {
      const f = b.closest("form"); f.water_id.value = b.dataset.id;
      f.querySelector(".c-water-search").value = b.dataset.name; f.querySelector(".c-picks").innerHTML = ""; return;
    }
    if (b.matches(".c-oauth")) return sb.auth.signInWithOAuth({ provider: b.dataset.provider, options: { redirectTo: location.origin + location.pathname } });
    if (b.matches(".c-tab")) { feedTab = b.dataset.tab; return renderBest(); }
    if (b.matches(".c-signout")) { await sb.auth.signOut(); me = null; return rerender(); }
    if (b.matches(".c-rename")) {
      const name = prompt("Display name (2–40 characters)", me.display_name);
      if (!name) return;
      const { error } = await sb.from("profiles").update({ display_name: name.trim() }).eq("id", me.id);
      if (error) return say(nice(error));
      await loadMe(); return rerender();
    }
    if (b.matches(".c-flag")) {
      const reason = prompt("Why? Type one: spam, rude, unsafe, private property, wrong info, other", "spam");
      if (!reason) return;
      const { error } = await sb.from("flags").insert({ target_type: b.dataset.type, target_id: Number(b.dataset.id), reason: reason.trim().toLowerCase() });
      return say(error ? (error.code === "23505" ? "You already reported this." : nice(error)) : "Thanks, a moderator will look at it.");
    }
    if (b.matches(".c-hide")) {
      const { error } = await sb.from("comments").update({ status: "hidden" }).eq("id", Number(b.dataset.id));
      if (error) return say(nice(error));
      return render();
    }
  });

  // Approved community spots join the map with a purple ring (ALL / applyFilters imported from map.js).
  async function loadApprovedSpots() {
    const { data, error } = await sb.from("spot_submissions")
      .select("id, name, county, lat, lng, access_type, source_url, description").eq("status", "approved");
    if (error || !data || typeof ALL === "undefined") return;
    const add = data.map(s => ({
      id: "community-" + s.id, name: s.name, type: "pond", county: s.county, lat: s.lat, lng: s.lng,
      community: true, heat: "sourced", access: s.access_type, url: s.source_url, description: s.description || "",
    }));
    const tryAdd = () => {
      if (!ALL.length) return setTimeout(tryAdd, 500); // wait for waters.geojson
      ALL.push(...add.filter(a => !ALL.some(w => w.id === a.id)));
      applyFilters();
    };
    tryAdd();
  }

  sb.auth.onAuthStateChange(async () => { await loadMe(); rerender(); });
  await loadMe();
  loadApprovedSpots();
  renderBest();
  // A lake card may already be open (e.g. a shared #lake/... link) before this module loaded
  if (typeof currentWater !== "undefined" && currentWater) { current = { id: currentWater.id, name: currentWater.name }; render(); }
}
