// 목록(index.html)과 작업 페이지(work.html)가 함께 쓰는 것들:
// 데이터 불러오기, 태그 색, 조사, 이미지·영상 조각, 로고 [바이] 색, 연락처 창

const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// 한글/공백이 들어간 폴더·파일 이름을 URL로 안전하게
const fileUrl = (p) => p.split("/").map(encodeURIComponent).join("/");

// ---------- 데이터 ----------
async function loadData() {
  const res = await fetch("works.json", { cache: "no-store" });
  if (!res.ok) throw new Error(res.status);
  const d = await res.json();
  d.activities = d.activities || [];
  d.activityGroups = d.activityGroups || [];
  setTagColors(d);
  return d;
}

const colorOf = new Map(); // 모든 태그의 색 (작업 종류·활동 태그만 색이 있음)
function setTagColors(data) {
  colorOf.clear();
  [...data.tagGroups, ...data.activityGroups].forEach((g) => g.tags.forEach((t) => colorOf.set(t.name, t.color)));
}
const tagColor = (tag) => colorOf.get(tag) || null;

// 작업 페이지 주소: 작업은 ?w=, 활동은 ?a=
const pageUrl = (item, type = "work") => `work.html?${type === "activity" ? "a" : "w"}=${encodeURIComponent(item.id)}`;

// ---------- 조사 ----------
// 받침 여부로 을/를 (영문·숫자는 읽는 소리 기준: 엘·엠·엔·알 / 영·일·삼·육·칠·팔 → 받침 있음)
function objectJosa(word) {
  const ch = word.trim().slice(-1);
  const code = ch.charCodeAt(0) - 0xac00;
  let batchim = false;
  if (code >= 0 && code <= 11171) batchim = code % 28 !== 0;
  else if (/[a-z]/i.test(ch)) batchim = "lmnr".includes(ch.toLowerCase());
  else if (/\d/.test(ch)) batchim = "013678".includes(ch);
  return batchim ? "을" : "를";
}

// 받침에 따라 '로/으로' (받침 없음·ㄹ받침 → 로). 영문·숫자는 읽는 소리 기준
function towardJosa(word) {
  const ch = String(word).trim().slice(-1);
  const code = ch.charCodeAt(0) - 0xac00;
  let eu = false;
  if (code >= 0 && code <= 11171) { const jong = code % 28; eu = jong !== 0 && jong !== 8; }
  else if (/[a-z]/i.test(ch)) eu = "mn".includes(ch.toLowerCase());   // 엠·엔 → 으로, 엘·알 → 로
  else if (/\d/.test(ch)) eu = "036".includes(ch);                    // 영·삼·육 → 으로
  return eu ? "으로" : "로";
}

// ---------- 이미지·영상 조각 ----------
function ytThumbHtml(v) {
  // 고화질 썸네일이 없으면 유튜브가 120px짜리 회색 이미지를 주므로, 그땐 hqdefault로 교체
  const hq = `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`;
  const fallback = `if(this.src!=='${hq}'&&this.naturalWidth<=120)this.src='${hq}'`;
  return `<img src="https://i.ytimg.com/vi/${v.id}/maxresdefault.jpg" alt="" loading="lazy" onload="${fallback}" onerror="this.onerror=null;this.src='${hq}'">`;
}

// 대표 이미지가 없고 유튜브 영상만 있으면 영상 썸네일을 대신 사용
function coverHtml(w) {
  if (w.cover) return `<img src="${fileUrl(w.cover)}" alt="" loading="lazy">`;
  const v = w.videos?.[0];
  return v ? ytThumbHtml(v) : "";
}

function videoHtml(v) {
  return `<div class="video${v.vertical ? " vertical" : ""}">
    <iframe src="https://www.youtube-nocookie.com/embed/${esc(v.id)}?rel=0" title="YouTube 영상" loading="lazy"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
      referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>
  </div>`;
}

// 직접 넣은 영상: 소리 없이 자동 반복 재생 (소리는 플레이어에서 켜기)
function clipHtml(c) {
  return `<video class="clip" src="${fileUrl(c.src)}"${c.poster ? ` poster="${fileUrl(c.poster)}"` : ""} controls autoplay muted loop playsinline preload="metadata"></video>`;
}

function metaText(w) {
  return [w.year, w.client].filter(Boolean).join(" · ");
}

function chipSpan(t) {
  const c = tagColor(t);
  return `<span class="chip${c ? " colored" : ""}"${c ? ` style="--c:${esc(c)}"` : ""}>${esc(t)}</span>`;
}

// 이미지가 받아지면 나타나게 (받는 중에 반쯤 그려진 이미지가 보이지 않도록)
function fadeInImages(root) {
  root.querySelectorAll("img").forEach((img) => {
    const done = () => img.classList.add("loaded");
    img.complete && img.naturalWidth ? done() : img.addEventListener("load", done, { once: true });
  });
}

// ---------- 로고: [바이] 색 ----------
async function inlineLogo() {
  const holder = $(".logo");
  const img = holder.querySelector("img");
  try {
    const svg = await (await fetch(img.getAttribute("src"))).text();
    holder.innerHTML = svg.replace(/<\?xml[^>]*>/, "");
  } catch {
    return; // 못 불러오면 원래 이미지 로고 그대로
  }
  const el = holder.querySelector("svg");
  el.classList.add("logo-svg");
  el.setAttribute("role", "img");
  el.setAttribute("aria-label", "디자인드바이연");
}

function setLogoColor(color) {
  const logo = $(".logo");
  color ? logo.style.setProperty("--by", color) : logo.style.removeProperty("--by");
}

// ---------- 연락처 창 (contact.txt → 문장) ----------
let contactData = { contact: {}, tagGroups: [] };

function openContact() {
  const dlg = $("#contact");
  dlg.innerHTML = `
    <div class="contact-inner">
      <button type="button" class="close-btn" data-close>닫기 ✕</button>
      <p class="contact-text">${contactLines("안녕하세요 디자이너 김도연입니다.", true).join("<br>")}</p>
    </div>`;
  document.documentElement.classList.add("modal-open");
  dlg.showModal();
}

// 연락처 문장 (연락처 창과 페이지 끝 푸터가 함께 씀)
// 알약은 검정 선: 작업 종류 색(노랑 = 한글레터링…)과 헷갈리지 않게
function contactLines(first, long) {
  const c = contactData.contact || {};
  const pill = (inner, href) => href
    ? `<a class="contact-chip" href="${esc(href)}"${href.startsWith("http") ? ' target="_blank" rel="noopener"' : ""}>${esc(inner)}</a>`
    : `<button type="button" class="contact-chip" data-copy="${esc(inner)}" title="누르면 아이디가 복사돼요">${esc(inner)}</button>`;
  // 알약과 뒤따르는 조사는 한 덩어리로 묶어, 줄이 바뀔 때 조사만 다음 줄로 떨어지지 않게
  const bind = (html, josa) => `<span class="bind">${html}${josa}</span>`;

  const lines = [first];
  if (c.email) lines.push(long
    ? `프로젝트는 ${bind(pill(c.email, `mailto:${c.email}`), towardJosa(c.email))} 내용을 정리해서 보내주시면 빠르게 확인 후 회신드리고 있습니다.`
    : `프로젝트는 ${bind(pill(c.email, `mailto:${c.email}`), towardJosa(c.email))} 보내주세요.`);
  const tel = c.phone && bind(pill(c.phone, `tel:${c.phone.replace(/[^\d+]/g, "")}`), towardJosa(c.phone));
  const kakao = c.kakao && `카카오톡 ${bind(pill(c.kakao), towardJosa(c.kakao))}`;
  if (tel && kakao) lines.push(`급한 일은 ${tel} 전화를 주시거나 ${kakao} 연락 부탁드립니다.`);
  else if (tel) lines.push(`급한 일은 ${tel} 전화 부탁드립니다.`);
  else if (kakao) lines.push(`급한 일은 ${kakao} 연락 부탁드립니다.`);
  if (c.instagram) {
    const id = c.instagram.replace(/^@/, "");
    lines.push(`작업은 인스타그램 ${bind(pill("@" + id, `https://www.instagram.com/${id}/`), "에")} 가장 먼저 올라옵니다.`);
  }
  return lines;
}

// ---------- 페이지 끝: 함께한 곳(흐르는 줄) + 연락처 문장 ----------
function renderFooter(data) {
  const foot = $("#foot");
  if (!foot) return;
  // 클라이언트 이름: "엘리스퀘어, 신한금융그룹"처럼 쉼표로 여럿 쓴 것도 나눠서, 겹치지 않게
  const names = [...new Set(data.works.flatMap((w) => String(w.client || "").split(/\s*,\s*/)).filter(Boolean))];
  const track = (hidden) => `<div class="track"${hidden ? ' aria-hidden="true"' : ""}>${names.map((n) => `<span>${esc(n)}</span>`).join("")}</div>`;
  foot.innerHTML = `
    ${names.length ? `<p class="foot-label">함께한 곳</p>
    <div class="marquee" style="--dur:${Math.max(30, names.length * 2.2)}s">${track(false)}${track(true)}</div>` : ""}
    <div class="foot-contact">
      <p class="contact-text">${contactLines('<span class="soft">여기까지 봐주셔서 감사합니다.</span>', false).join("<br>")}</p>
      <div class="foot-bottom"><span>© ${new Date().getFullYear()} 디자인드바이연</span><button type="button" data-top>맨 위로 ↑</button></div>
    </div>`;
}

// ---------- 검색 (Ctrl+K · ⌘K · /) ----------
// 제목·클라이언트·태그로 찾기. 태그를 고르면 그 태그로 거른 목록으로, 작업을 고르면 작업 페이지로
let searchData = null; // 페이지가 데이터를 불러오면 지정
let hits = [];
let hitIndex = 0;
const normalize = (s) => String(s || "").toLowerCase().replace(/\s+/g, "");

function openSearch() {
  const dlg = $("#cmd");
  if (!dlg || !searchData) return;
  dlg.innerHTML = `
    <input id="cmd-q" type="search" placeholder="작업 제목, 클라이언트, 태그…" autocomplete="off" aria-label="검색어">
    <ul id="cmd-res" role="listbox"></ul>
    <footer><span>↑↓ 이동</span><span>Enter 열기</span><span>Esc 닫기</span></footer>`;
  document.documentElement.classList.add("modal-open");
  dlg.showModal();
  $("#cmd-q").addEventListener("input", runSearch);
  runSearch();
}

function runSearch() {
  const raw = $("#cmd-q").value;
  const q = normalize(raw);
  const works = searchData.works;
  const allTags = searchData.tagGroups.flatMap((g) => g.tags.map((t) => t.name));
  const tags = q ? allTags.filter((t) => normalize(t).includes(q)).slice(0, 4) : [];
  const found = (q ? works.filter((w) => normalize(w.title + w.client + w.tags.join("")).includes(q)) : works).slice(0, 8);
  hits = [...tags.map((tag) => ({ tag })), ...found.map((w) => ({ w }))];
  hitIndex = 0;

  const tagRow = (t, i) => `<li role="option" data-hit="${i}">
      <span class="cmd-tag">${chipSpan(t)}</span>
      <span><b>'${esc(t)}' 작업만 보기</b></span>
      <small>${works.filter((w) => w.tags.includes(t)).length}개</small></li>`;
  const workRow = (w, i) => `<li role="option" data-hit="${i}">
      <span class="cmd-thumb">${coverHtml(w)}</span>
      <span><b>${esc(w.title)}</b><small>${esc(metaText(w))}</small></span>
      <span class="cmd-dots">${w.tags.filter(tagColor).map((t) => `<i style="--c:${esc(tagColor(t))}"></i>`).join("")}</span></li>`;
  let html = "";
  if (tags.length) html += `<li class="cmd-sec">태그로 거르기</li>` + tags.map(tagRow).join("");
  if (found.length) html += `<li class="cmd-sec">작업</li>` + found.map((w, j) => workRow(w, tags.length + j)).join("");
  $("#cmd-res").innerHTML = html || `<li class="cmd-none">'${esc(raw)}'에 맞는 작업이 없어요</li>`;
  markHit();
}

function markHit() {
  document.querySelectorAll("#cmd-res [data-hit]").forEach((li) => li.classList.toggle("on", +li.dataset.hit === hitIndex));
  $("#cmd-res .on")?.scrollIntoView({ block: "nearest" });
}

function pickHit(i) {
  const h = hits[i];
  if (!h) return;
  $("#cmd").close();
  if (h.tag) {
    const target = `./#tags=${encodeURIComponent(h.tag)}`;
    // 목록 페이지면 주소만 바꿔 바로 거르고(app.js가 hashchange로 반영), 작업 페이지면 목록으로 이동
    if (document.body.classList.contains("work-body")) location.href = target;
    else { location.hash = `tags=${encodeURIComponent(h.tag)}`; }
  } else {
    location.href = pageUrl(h.w);
  }
}

document.addEventListener("keydown", (e) => {
  const dlg = $("#cmd");
  if (!dlg) return;
  const typing = e.target instanceof Element && e.target.closest("input, textarea, [contenteditable]");
  if ((e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !typing && !$("dialog[open]"))) {
    e.preventDefault();
    dlg.open ? dlg.close() : openSearch();
    return;
  }
  if (!dlg.open) return;
  if (e.key === "ArrowDown") { hitIndex = Math.min(hitIndex + 1, hits.length - 1); markHit(); e.preventDefault(); }
  if (e.key === "ArrowUp") { hitIndex = Math.max(hitIndex - 1, 0); markHit(); e.preventDefault(); }
  if (e.key === "Enter" && !e.isComposing) { pickHit(hitIndex); e.preventDefault(); }
});

// ---------- 로고 인트로: 처음 들어올 때 [바이]가 작업 종류 색을 한 번 훑고 돌아옴 ----------
// (이 장치가 있다는 걸 알려주는 용도. 방문마다 한 번, 움직임 줄이기 설정이면 건너뜀)
async function logoIntro(colors) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  try {
    if (sessionStorage.getItem("dby-intro")) return;
    sessionStorage.setItem("dby-intro", "1");
  } catch {}
  for (const c of colors) {
    setLogoColor(c);
    await new Promise((r) => setTimeout(r, 260));
  }
}

// ---------- 숫자 굴리기: 바뀐 개수를 짧게 세어 보여줌 ----------
function tickNumber(el, to, { from = +el.textContent || 0, dur = 380 } = {}) {
  el._target = to;
  if (from === to || matchMedia("(prefers-reduced-motion: reduce)").matches) { el.textContent = to; return; }
  const t0 = performance.now();
  const step = (t) => {
    if (el._target !== to) return; // 그사이 다른 숫자로 바뀌었으면 멈춤
    const p = Math.min(1, (t - t0) / dur);
    el.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

async function copyText(btn) {
  const text = btn.dataset.copy;
  try { await navigator.clipboard.writeText(text); } catch { return; }
  btn.textContent = "복사됨 ✓";
  setTimeout(() => (btn.textContent = text), 1400);
}

// 연락처 창 열기·닫기·복사 (두 페이지 공통)
document.addEventListener("click", (e) => {
  if (e.target.closest("[data-contact]")) return openContact();
  if (e.target.closest("[data-cmd]")) return openSearch();
  if (e.target.closest("[data-top]")) return scrollTo({ top: 0, behavior: "smooth" });
  const hit = e.target.closest("#cmd [data-hit]");
  if (hit) return pickHit(+hit.dataset.hit);
  const copy = e.target.closest("[data-copy]");
  if (copy) return copyText(copy);
  const closeBtn = e.target.closest("[data-close]");
  if (closeBtn) return closeBtn.closest("dialog").close();
  if (e.target.tagName === "DIALOG") e.target.close(); // 창 바깥(어두운 부분) 클릭
});
document.addEventListener("close", () => document.documentElement.classList.remove("modal-open"), true);

// ---------- 목록 ↔ 작업 페이지 사이 기억 ----------
// 목록에서 작업을 누를 때 "지금 보이는 순서"와 "돌아갈 주소"를 저장 → 작업 페이지의 이전/다음·목록으로
const NAV_KEY = "dby-nav";
function saveNav(nav) {
  try { sessionStorage.setItem(NAV_KEY, JSON.stringify(nav)); } catch {}
}
function readNav() {
  try { return JSON.parse(sessionStorage.getItem(NAV_KEY)) || null; } catch { return null; }
}

// 접속할 때마다 작업 순서를 섞되, 같은 방문(탭) 안에서는 순서 유지 (작업 페이지 갔다 와도 그대로)
function sessionSeed() {
  try {
    let s = sessionStorage.getItem("dby-seed");
    if (!s) sessionStorage.setItem("dby-seed", (s = String(Math.floor(Math.random() * 2 ** 31))));
    return +s;
  } catch {
    return Math.floor(Math.random() * 2 ** 31);
  }
}
function shuffled(list, seed) {
  // 시드 고정 난수(mulberry32) + 피셔-예이츠 섞기
  let a = seed >>> 0;
  const rand = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
