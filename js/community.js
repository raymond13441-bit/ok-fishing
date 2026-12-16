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
      sb.from("comments_public").select("id, body, created_at, display_name").eq("water_id", wid).order("created_at", { ascending: false }).limit(30),
      sb.from("catch_hotspots").select("species, reports, latest").eq("water_id", wid),
    ]);
    if (current.id !== wid) return; // user tapped another water meanwhile

    const hotHtml = hot && hot.length
      ? `<p class="c-hot">🎣 Community reports, last 21 days (not verified): ${hot.map(h => `${esc(h.species)} ×${h.reports} (latest ${esc(h.latest)})`).join("; ")}</p>`
      : `<p class="c-small">No community catch reports in the last 21 days.</p>`;
    const list = (comments || []).map(c => `
      <li><p>${esc(c.body)}</p><span class="c-small">${esc(c.display_name)} · ${esc(c.created_at.slice(0, 10))}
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

  function say(msg) { const el = document.querySelector("#community-slot .c-msg"); if (el) el.textContent = msg; }
  const nice = e => (e && e.message && e.message.includes("Slow down")) ? e.message :
    e ? "Sorry, that did not save. " + (e.message || "") : "";

  document.addEventListener("water-selected", e => { current = e.detail; render(); });

  document.addEventListener("submit", async e => {
    const f = e.target;
    if (!f.closest("#community-slot")) return;
    e.preventDefault();
    const v = Object.fromEntries(new FormData(f));
    let res;
    if (f.matches(".c-signin")) {
      res = await sb.auth.signInWithOtp({ email: v.email, options: { emailRedirectTo: location.origin + location.pathname } });
      return say(res.error ? nice(res.error) : "Check your email for the sign-in link.");
    }
    if (f.matches(".c-comment")) res = await sb.from("comments").insert({ water_id: current.id, body: v.body.trim() });
    if (f.matches(".c-catch")) res = await sb.from("catch_reports").insert({ water_id: current.id, species: v.species, caught_on: v.caught_on, bait: v.bait || null, note: v.note || null });
    if (f.matches(".c-cert")) res = await sb.from("certification_requests").insert({ reason: v.reason.trim() });
    if (f.matches(".c-spot")) res = await sb.from("spot_submissions").insert({
      name: v.name, county: v.county, lat: Number(v.lat), lng: Number(v.lng), access_type: v.access_type,
      source_url: v.source_url, description: v.description || null, public_attested: v.public_attested === "on" });
    if (!res) return;
    if (res.error) return say(nice(res.error));
    await render();
    say("Saved. Thank you!");
  });

  document.addEventListener("click", async e => {
    const b = e.target.closest("#community-slot button");
    if (!b) return;
    if (b.matches(".c-oauth")) return sb.auth.signInWithOAuth({ provider: b.dataset.provider, options: { redirectTo: location.origin + location.pathname } });
    if (b.matches(".c-signout")) { await sb.auth.signOut(); me = null; return render(); }
    if (b.matches(".c-rename")) {
      const name = prompt("Display name (2–40 characters)", me.display_name);
      if (!name) return;
      const { error } = await sb.from("profiles").update({ display_name: name.trim() }).eq("id", me.id);
      if (error) return say(nice(error));
      await loadMe(); return render();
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

  // Approved community spots join the map with a purple ring (map.js globals ALL / applyFilters).
  async function loadApprovedSpots() {
    const { data, error } = await sb.from("spot_submissions")
      .select("id, name, county, lat, lng, access_type, source_url, description").eq("status", "approved");
    if (error || !data || typeof ALL === "undefined") return;
    const add = data.map(s => ({
      id: "community-" + s.id, name: s.name, type: "pond", county: s.county, lat: s.lat, lng: s.lng,
      community: true, access: s.access_type, url: s.source_url, description: s.description || "",
    }));
    const tryAdd = () => {
      if (!ALL.length) return setTimeout(tryAdd, 500); // wait for waters.geojson
      ALL.push(...add.filter(a => !ALL.some(w => w.id === a.id)));
      applyFilters();
    };
    tryAdd();
  }

  sb.auth.onAuthStateChange(async () => { await loadMe(); render(); });
  await loadMe();
  loadApprovedSpots();
}
