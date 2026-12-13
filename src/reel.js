import { gameLink, roundSummary, xIntent } from "./share.js";
import { clipAudio, init } from "./audio.js";
import { createElement, Download, Share2, Copy } from "lucide";

const $ = (id) => document.getElementById(id);
const icon = (i) => createElement(i).outerHTML;
const label = (el, v) => {
  if (el) el.textContent = v;
};
const safe = (v) =>
  String(v).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const seconds = 12000;
const xLink = (text, link) =>
  '<a class="postX" href="' +
  safe(xIntent(text, link)) +
  '" target="_blank" rel="noopener noreferrer">Post on X ↗</a>';
const clipType = () => {
  if (
    !window.MediaRecorder?.isTypeSupported ||
    !HTMLCanvasElement.prototype.captureStream
  )
    return "";
  return [
    "video/mp4;codecs=avc1.42E01F,mp4a.40.2",
    "video/mp4;codecs=avc1.42E01F",
    "video/mp4",
    "video/webm;codecs=vp8,opus",
    "video/webm",
  ].find((type) => MediaRecorder.isTypeSupported(type));
};
function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c.getContext("2d", { alpha: false });
}
function backdrop(ctx, src) {
  const { width: w, height: h } = ctx.canvas;
  const s = Math.max(w / src.width, h / src.height);
  ctx.drawImage(
    src,
    (w - src.width * s) / 2,
    (h - src.height * s) / 2,
    src.width * s,
    src.height * s,
  );
}
function card(ctx, src, data) {
  const { width: w, height: h } = ctx.canvas;
  backdrop(ctx, src);
  const fade = ctx.createLinearGradient(0, 0, w, 0);
  fade.addColorStop(0, "#030c19ed");
  fade.addColorStop(0.52, "#06152b88");
  fade.addColorStop(1, "#01082618");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#ff713d";
  ctx.fillRect(58, 55, 11, 30);
  ctx.fillStyle = "white";
  ctx.font = "700 23px Wide, sans-serif";
  ctx.fillText("A P O G E E", 86, 79);
  ctx.font = "500 23px Mono, monospace";
  ctx.fillStyle = "#c8e3f7";
  ctx.fillText(
    data.mode.toUpperCase() + "   /   " + data.title.toUpperCase(),
    60,
    265,
    940,
  );
  ctx.font = "650 91px Wide, sans-serif";
  ctx.fillStyle = "white";
  ctx.fillText(data.result, 55, 378, 1050);
  ctx.font = "650 40px Body, sans-serif";
  ctx.fillText(data.line, 60, 452, 1040);
  ctx.font = "500 23px Mono, monospace";
  ctx.fillStyle = "#ffd2b8";
  ctx.fillText("apogee-sim.vercel.app", 60, h - 50);
}
function canSend(file) {
  try {
    return !!(navigator.share && navigator.canShare?.({ files: [file] }));
  } catch {
    return false;
  }
}
function save(file) {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
export function inviteActions({ link, text, privateRoom = false }) {
  return (
    '<div class="inviteActions"><label>Tag a friend on X <small>(optional)</small><input type="text" id="friendTag" autocorrect="off" autocomplete="off" autocapitalize="off" maxlength="16" placeholder="@username"></label><a id="inviteX" class="postX" href="' +
    safe(xIntent(text, link)) +
    '" target="_blank" rel="noopener noreferrer">Invite on X ↗</a>' +
    (privateRoom
      ? "<small>Anyone who sees the room link can join. Send it by DM to keep it private.</small>"
      : "") +
    "</div>"
  );
}
export function wireInvite(text, link) {
  const input = $("friendTag"),
    linkEl = $("inviteX");
  input.oninput = () => {
    const ok =
      !input.value.trim() || /^@?[a-z0-9_]{1,15}$/i.test(input.value.trim());
    input.setAttribute("aria-invalid", String(!ok));
    if (ok) linkEl.href = xIntent(text, link, input.value);
    else linkEl.removeAttribute("href");
    linkEl.textContent = ok ? "Invite on X ↗" : "Check the username";
  };
}
export function createReel({ modal, close, toast }) {
  let items = [],
    lastCard,
    current,
    waiting = 0,
    refresh = null;
  const available = !!clipType();
  function notify() {
    const b = $("recaps");
    if (b) b.hidden = !(items.length || lastCard || waiting);
    if (refresh?.root.isConnected) refresh.update();
    else refresh = null;
  }
  function finish(data, src) {
    const c = makeCanvas(1200, 675);
    card(c, src, data);
    const snap = {
      data,
      src: c.canvas.toDataURL("image/jpeg", 0.92),
      name: "Result",
    };
    lastCard = snap;
    c.canvas.toBlob(
      (blob) => {
        if (!blob || lastCard !== snap) return;
        snap.file = new File([blob], "Apogee-result.jpg", {
          type: "image/jpeg",
        });
        notify();
      },
      "image/jpeg",
      0.94,
    );
    notify();
  }
  function library(preferResult = false) {
    modal("Flight highlights", '<div id="reel"></div>');
    const root = $("reel");
    let active = preferResult ? lastCard : items[0] || lastCard;
    let nextClip = !preferResult && waiting > 0;
    let shown = null;
    const update = () => {
      if (!root.isConnected) return;
      const all = [lastCard, ...items].filter(Boolean);
      if (!all.length) {
        root.innerHTML = waiting
          ? "<p>Finishing your clip…</p>"
          : "<p>No clips saved. Press T or tap the video camera during a flight.</p>";
        return;
      }
      if (nextClip && !waiting) {
        active = items[0] || lastCard;
        nextClip = false;
      }
      if (!all.includes(active)) active = all[0];
      if (shown !== active) {
        const { data } = active;
        root.innerHTML =
          '<div class="reelTabs"></div><div class="reelFrame"></div><div class="reelRow"><strong>' +
          safe(data.title) +
          "</strong><span>" +
          safe(data.mode) +
          '</span></div><p class="postText">' +
          safe(data.post) +
          '</p><div class="reelActions">' +
          xLink(data.post, data.link) +
          '<button id="saveShot">' +
          icon(Download) +
          ' Save</button><button id="sendShot" hidden>' +
          icon(Share2) +
          ' Share</button></div><button id="copyCaption">' +
          icon(Copy) +
          ' Copy caption and link</button><small id="reelHint">To attach the file on X, save it and add it in the post editor. Highlights stay in this tab until reload.</small>';
        const frame = root.querySelector(".reelFrame");
        const media = document.createElement(
          active === lastCard ? "img" : "video",
        );
        if (active === lastCard) media.alt = data.result + " · " + data.line;
        else {
          media.controls = true;
          media.playsInline = true;
          media.preload = "metadata";
          media.onloadedmetadata = () => {
            if (media.duration > 0.4) media.currentTime = 0.1;
          };
        }
        media.src = active.src;
        frame.appendChild(media);
        $("saveShot").onclick = () => save(active.file);
        $("sendShot").onclick = async () => {
          try {
            await navigator.share({
              files: [active.file],
              text: data.post + " " + data.link,
            });
          } catch (e) {
            if (e.name !== "AbortError")
              label(
                $("reelHint"),
                "Sharing unavailable. Save the file to attach it manually.",
              );
          }
        };
        $("copyCaption").onclick = async () => {
          try {
            await navigator.clipboard.writeText(data.post + " " + data.link);
            label($("copyCaption"), "Copied");
          } catch {
            const box = document.createElement("textarea");
            box.readOnly = true;
            box.value = data.post + " " + data.link;
            $("copyCaption")?.replaceWith(box);
            box.select();
          }
        };
        shown = active;
      }
      $("saveShot").disabled = !active.file;
      $("sendShot").hidden = !active.file || !canSend(active.file);
      const tabs = root.querySelector(".reelTabs");
      tabs.replaceChildren();
      for (const row of all) {
        const t = document.createElement("button");
        t.setAttribute("aria-pressed", String(row === active));
        t.textContent =
          row === lastCard
            ? "Result"
            : row.name +
              " · " +
              Math.max(1, Math.round(row.duration / 1000)) +
              "s";
        t.onclick = () => {
          active = row;
          update();
        };
        tabs.append(t);
      }
    };
    refresh = { root, update };
    update();
  }
  function store(file, data, duration, score) {
    const entry = {
      file,
      data,
      duration,
      src: URL.createObjectURL(file),
      score,
    };
    items.unshift(entry);
    // Keep two recent segments plus the strongest action sequence.
    const extra = items.splice(2).sort((a, b) => b.score - a.score);
    if (extra.length) items.push(extra.shift());
    for (const obsolete of extra) URL.revokeObjectURL(obsolete.src);
    items.forEach(
      (v, i) =>
        (v.name = ["Latest", "Previous", v.score ? "Action" : "Earlier"][i]),
    );
  }
  // Recording is opt-in. A single encoder produces independent, playable
  // segments so a long match never accumulates a full match worth of video.
  function flight({ src, title, planet, first, practice, announce }) {
    let active = null,
      ended = false,
      poster = null;
    const button = $("recordClip");
    const link = gameLink({
      world: planet,
      sector: first?.sector,
      live: !!first?.live,
    });
    const mode = planet
      ? "Free flight"
      : practice
        ? "Bot practice"
        : first?.live
          ? "Live arena"
          : first?.private
            ? "Private match"
            : "Open arena";
    const flightData = {
      title,
      mode,
      link,
      post: "Flying through " + title + " in APOGEE. Who’s joining me?",
    };
    function paint(on) {
      button.classList.toggle("armed", on);
      button.setAttribute("aria-pressed", String(on));
      button.setAttribute(
        "aria-label",
        (button.title = on
          ? "Stop and view highlights (T)"
          : "Record highlights (T)"),
      );
    }
    function segment(a) {
      const chunks = [];
      const recorder = (a.recorder = new MediaRecorder(a.stream, {
        mimeType: clipType(),
        videoBitsPerSecond: 4100000,
      }));
      const cut = (a.cut = {
        start: performance.now(),
        score: 0,
        data: flightData,
        duration: 0,
      });
      recorder.ondataavailable = (ev) => {
        if (ev.data.size) chunks.push(ev.data);
      };
      recorder.onstop = () => {
        if (cut.pending) waiting--;
        if (chunks.length && cut.duration > 300) {
          const mime = recorder.mimeType.startsWith("video/mp4")
            ? "video/mp4"
            : "video/webm";
          const file = new File(
            chunks,
            "Apogee-" + Date.now() + (mime === "video/mp4" ? ".mp4" : ".webm"),
            { type: mime },
          );
          store(file, cut.data, cut.duration, cut.score);
        }
        notify();
      };
      recorder.onerror = () => {
        if (active === a) fail();
      };
      recorder.start();
    }
    function cut(a) {
      if (a.recorder?.state === "recording") {
        waiting++;
        a.cut.pending = true;
        a.cut.duration = performance.now() - a.cut.start;
        a.recorder.stop();
      }
    }
    function stop(view = false) {
      if (active) {
        const a = active;
        active = null;
        cut(a);
        a.stream?.getVideoTracks().forEach((t) => t.stop());
        a.audio?.close();
        paint(false);
      }
      if (view) library();
      notify();
    }
    function fail() {
      stop();
      toast("Recording unavailable here. You can still share your result.");
    }
    function toggle() {
      if (active) return stop(true);
      if (!available || ended) return;
      try {
        init();
        const scale = Math.min(1, 1280 / Math.max(src.width, src.height));
        const even = (n) => Math.max(2, Math.floor((n * scale) / 2) * 2);
        const ctx = makeCanvas(even(src.width), even(src.height));
        const a = (active = {
          ctx,
          stream: ctx.canvas.captureStream(24),
          last: 0,
        });
        a.audio = clipAudio();
        if (a.audio?.track) a.stream.addTrack(a.audio.track);
        segment(a);
        paint(true);
        announce("Recording locally · Tap again to review", 2.4);
      } catch {
        fail();
      }
    }
    button.hidden = !available;
    paint(false);
    button.onclick = toggle;
    function frame() {
      if (poster) {
        try {
          finish(poster, src);
        } catch {
          toast("Result image unavailable");
        }
        poster = null;
      }
      if (!active) return;
      try {
        const a = active,
          now = performance.now();
        if (now - a.last < 38) return;
        a.last = now;
        if (now - a.cut.start >= seconds) {
          cut(a);
          segment(a);
        }
        a.audio?.sync();
        const ctx = a.ctx,
          { width: w, height: h } = ctx.canvas;
        backdrop(ctx, src);
        ctx.save();
        ctx.scale(w / 1000, w / 1000);
        ctx.shadowColor = "#000";
        ctx.shadowBlur = 6;
        ctx.fillStyle = "#fcffff";
        ctx.font = "650 14px Wide, sans-serif";
        ctx.fillText("A P O G E E", 24, 36);
        ctx.textAlign = "right";
        ctx.font = "500 14px Mono, monospace";
        ctx.fillText(title.toUpperCase(), 976, 36);
        ctx.restore();
      } catch {
        fail();
      }
    }
    function result(data) {
      if (!data) return;
      poster = data;
      if (active) {
        active.cut.data = data;
        stop();
      }
    }
    const hide = () => {
      if (document.hidden) stop();
    };
    document.addEventListener("visibilitychange", hide);
    return {
      frame,
      toggle,
      available,
      library,
      stop,
      has: () => !!(lastCard || waiting || items.length),
      recording: () => !!active,
      mark(points) {
        if (active) active.cut.score += points;
      },
      round(snap) {
        result(roundSummary(snap, title, practice));
      },
      lap(time, assisted) {
        result({
          ...flightData,
          result: time,
          line: assisted ? "Guided lap" : "Manual lap",
          mode: "Time trial",
          post:
            "My " +
            (assisted ? "guided" : "manual") +
            " lap in " +
            title +
            " took " +
            time +
            " in APOGEE. Can you beat it?",
        });
      },
      close() {
        ended = true;
        document.removeEventListener("visibilitychange", hide);
        stop();
      },
    };
  }
  return { library, flight, notify };
}
