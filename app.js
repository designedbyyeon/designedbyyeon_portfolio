// 목록 페이지: 문장형 태그 필터 + WORK / ACTIVITY 목록 + PDF 내보내기
// (공통 조각·로고·연락처는 shared.js, 작업 하나의 페이지는 work.html / work.js)
//
// 소개 문장 속 단어가 곧 태그 버튼이다.
//   WORK     "그래픽 디자이너 김도연입니다. [작업 종류…] 작업으로 [장르…] 등을 만듭니다. [PDF]"
//   ACTIVITY "그래픽 디자이너 김도연입니다. [워크숍, 강의…] 등으로 사람들과 만납니다. [PDF]"
// 태그를 고르면 고른 태그와 이어지는 말만 또렷해져 한 문장으로 읽힌다.
//   예) 한글레터링 + 프로모션 → "한글레터링 작업으로 프로모션을 만듭니다."
//
// 필터 규칙: 같은 그룹(줄) 안에서는 OR, 다른 그룹끼리는 AND.
// 작업 순서: 접속할 때마다 섞임 (같은 방문 안에서는 유지). 활동은 날짜순.
const state = {
  data: { tagGroups: [], activityGroups: [], works: [], activities: [] },
  view: "work",          // "work" | "activity"
  selected: new Set(),   // 고른 순서대로 쌓임 (로고 색은 마지막 것)
  mode: readMode(),      // WORK 보기 방식: "grid" | "list" (이 브라우저에 기억)
  sort: "year",          // 목록 보기 정렬: "year" | "title"
};
function readMode() {
  try { return localStorage.getItem("dby-mode") === "list" ? "list" : "grid"; } catch { return "grid"; }
}

// ---------- 화면별 설정 ----------
const VIEWS = {
  work: { items: () => state.data.works, groups: () => state.data.tagGroups, unit: "작업" },
  activity: { items: () => state.data.activities, groups: () => state.data.activityGroups, unit: "활동" },
};
const view = () => VIEWS[state.view];

// ---------- 태그 ----------
let tagInfo = new Map(); // 태그 → { group, color }  (지금 화면 기준)
let kindTags = [];       // WORK: 첫 번째 그룹 (색 태그, 작업 종류) / ACTIVITY: 활동 태그
let genreTags = [];      // WORK: 나머지 그룹 (회색 태그, 장르)

function indexTags() {
  const groups = view().groups();
  tagInfo = new Map();
  groups.forEach((g, gi) => g.tags.forEach((t) => tagInfo.set(t.name, { group: gi, color: t.color })));
  kindTags = groups[0]?.tags.map((t) => t.name) || [];
  genreTags = state.view === "work" ? groups.slice(1).flatMap((g) => g.tags.map((t) => t.name)) : [];
}

function matches(item, selected = state.selected) {
  const byGroup = new Map();
  for (const t of selected) {
    const g = tagInfo.get(t)?.group ?? -1;
    if (!byGroup.has(g)) byGroup.set(g, []);
    byGroup.get(g).push(t);
  }
  for (const tags of byGroup.values()) {
    if (!tags.some((t) => item.tags.includes(t))) return false;
  }
  return true;
}
const visibleItems = () => view().items().filter((w) => matches(w));

// 이 태그를 켰을 때 남는 개수 (0이면 버튼 비활성)
function countIfOn(tag) {
  const sel = new Set(state.selected).add(tag);
  return view().items().filter((w) => matches(w, sel)).length;
}

function chipHtml(tag, { count = true } = {}) {
  const color = tagColor(tag);
  return `<button type="button" class="chip${color ? " colored" : ""}"${color ? ` style="--c:${esc(color)}"` : ""} data-tag="${esc(tag)}">${esc(tag)}${count ? "<sup></sup>" : ""}</button>`;
}

// 태그 사이 쉼표도 따로 두어, 선택된 태그끼리만 이어지게
// 태그와 뒤따르는 쉼표는 한 덩어리(.tk)로 묶어 쉼표가 줄 맨 앞으로 떨어지지 않게
// 줄바꿈은 덩어리 사이(<wbr>)에서만 일어남
const chipGroup = (tags) => tags.map((t, i) => i < tags.length - 1
  ? `<span class="tk">${chipHtml(t)}<span class="w sep">, </span></span>`
  : chipHtml(t)).join("<wbr>");

function buildSentence() {
  // PDF 버튼이 문장 안에 붙어 있으면 문장을 다시 만들 때 함께 지워지므로 먼저 밖으로 빼 둔다
  $("#actions").before($("#pdf-btn"));
  const lead = '<span class="w lead">그래픽 디자이너 김도연입니다.</span><br>';
  $("#sentence").innerHTML = state.view === "work"
    ? `${lead}
       <span id="kind-line">${chipGroup(kindTags)}<span class="w" id="end1"></span></span><br>
       <span id="genre-line">${chipGroup(genreTags)}<span class="w" id="end2"></span></span>`
    : `${lead}
       <span id="genre-line">${chipGroup(kindTags)}<span class="w" id="end2"></span></span>`;
  $("#sentence").classList.remove("unfold");
  foldGenres();
  // 폰: 고른 태그만 가로로 + 개수 + 문장으로 돌아가는 버튼 (데스크톱은 모든 태그)
  $("#mini").innerHTML = `<div class="mini-tags">${[...kindTags, ...genreTags].map((t) => chipHtml(t, { count: false })).join("")}</div>`
    + `<p class="count" id="mini-count"></p>`
    + `<button type="button" class="mini-up" data-to-filter>태그 고르기 ↑</button>`;
  if ($("#sheet").open) $("#sheet").close();
}

// 폰: 위 바의 "태그 고르기" → 아래에서 시트가 올라와 바로 고름 (문장까지 올라가지 않아도 되게)
function sheetHtml() {
  const groups = state.view === "work"
    ? [["작업 종류", kindTags], ["장르", genreTags]]
    : [["활동", kindTags]];
  const n = visibleItems().length;
  return `<div class="grip" aria-hidden="true"></div>
    ${groups.map(([label, tags]) => `<h3>${label}</h3><div class="sheet-chips">${tags.map((t) => chipHtml(t)).join("")}</div>`).join("")}
    <div class="sheet-done">
      <button type="button" data-clear>모두 지우기</button>
      <button type="button" class="go" data-sheet-close>${view().unit} ${n}개 보기</button>
    </div>`;
}
function openSheet() {
  $("#sheet").innerHTML = sheetHtml();
  document.documentElement.classList.add("modal-open");
  $("#sheet").showModal();
  updateSentence(); // 시트 안 태그의 개수·선택 상태
}

// 폰: 장르가 많아 문장이 화면을 다 덮으므로 앞의 몇 개만 두고 "외 N개 +"로 접는다
// (고른 태그는 접혀 있어도 보임. 접히는 건 CSS의 max-width: 700px 안에서만)
const FOLD_AT = 3;
function foldGenres() {
  document.querySelectorAll(".more-tags").forEach((b) => b.remove());
  const chips = [...document.querySelectorAll("#genre-line .chip")];
  if (state.view !== "work" || chips.length <= FOLD_AT + 1) return;
  chips.slice(FOLD_AT).forEach((c) => c.classList.add("fold"));
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "more-tags";
  btn.dataset.unfold = "";
  chips[chips.length - 1].before(btn); // 끝말("등을 만듭니다.") 바로 앞
}
function updateFold() {
  const btn = $(".more-tags");
  if (!btn) return;
  const hidden = [...document.querySelectorAll("#genre-line .chip.fold:not(.on)")].length;
  btn.textContent = `외 ${hidden}개 +`;
  // 장르를 골랐으면 "웹툰을 만듭니다." 사이에 끼지 않게 문장 끝(PDF 뒤)으로, 아니면 끝말 바로 앞
  const end = $("#end2").closest(".bind") || $("#end2");
  if (genreTags.some((t) => state.selected.has(t))) $("#pdf-btn").after(btn);
  else end.before(btn);
  btn.hidden = !hidden || $("#sentence").classList.contains("unfold");
}

// 한 줄 조립: 태그 순서는 그대로, 끝말("작업으로" / "을 만듭니다.")은 항상 줄 맨 끝
function composeLine(line, endEl, text, attach = false) {
  // 지난번에 묶어둔 [마지막 태그 + 끝말]을 풀고 다시 조립
  line.querySelectorAll(".bind").forEach((b) => b.replaceWith(...b.childNodes));
  [...line.childNodes].forEach((n) => { if (n.nodeType === 3 && !n.textContent.trim()) n.remove(); });
  line.append(endEl);
  const chips = [...line.querySelectorAll(".chip")];
  if (!chips.length) return;
  const picked = chips.filter((c) => state.selected.has(c.dataset.tag));
  // 쉼표는 선택된 태그 뒤이면서 뒤에 선택된 태그가 더 있을 때만 문장에 포함
  chips.forEach((c) => {
    const sep = c.nextElementSibling?.classList.contains("sep") ? c.nextElementSibling : null;
    const i = picked.indexOf(c);
    sep?.classList.toggle("live", i >= 0 && i < picked.length - 1);
  });
  endEl.textContent = text;
  endEl.classList.toggle("live", picked.length > 0);
  // 줄의 마지막 태그와 끝말을 한 덩어리로 묶어 줄바꿈 때 갈라지지 않게
  const last = chips[chips.length - 1];
  const bind = document.createElement("span");
  bind.className = "bind";
  last.before(bind);
  // 조사는 바로 붙이고, 그 외("작업으로", "등을 만듭니다.")는 한 칸 띄움
  bind.append(last, attach && picked.length ? "" : " ", endEl);
}

function updateSentence() {
  const on = state.selected.size > 0;
  const sentence = $("#sentence");
  sentence.classList.toggle("has-sel", on);
  $("#mini").classList.toggle("has-sel", on);

  document.querySelectorAll(".chip[data-tag]").forEach((b) => {
    const tag = b.dataset.tag;
    const sel = state.selected.has(tag);
    const n = sel ? null : countIfOn(tag);
    b.classList.toggle("on", sel);
    b.setAttribute("aria-pressed", sel);
    b.disabled = n === 0;
    b.title = sel ? "선택 해제" : `${n}개 ${view().unit}`;
    const sup = b.querySelector("sup");
    if (sup) sup.textContent = sel ? "✕" : n;
  });

  const end2 = $("#end2");
  if (state.view === "work") {
    const k = kindTags.filter((t) => state.selected.has(t));
    const g = genreTags.filter((t) => state.selected.has(t));
    composeLine($("#kind-line"), $("#end1"), k.length && !g.length ? "작업을 합니다." : "작업으로");
    composeLine($("#genre-line"), end2, g.length ? `${objectJosa(g[g.length - 1])} 만듭니다.` : "등을 만듭니다.", true);
  } else {
    const a = kindTags.filter((t) => state.selected.has(t));
    composeLine($("#genre-line"), end2, a.length ? `${towardJosa(a[a.length - 1])} 사람들과 만납니다.` : "등으로 사람들과 만납니다.", true);
  }
  sentence.querySelector(".lead").classList.toggle("live", on);

  // PDF 버튼은 선택과 상관없이 항상 문장 맨 끝
  (end2.closest(".bind") || end2).after($("#pdf-btn"));
  updateFold(); // PDF 버튼 위치가 정해진 뒤에 ("외 N개 +"가 그 뒤에 붙을 수 있으므로)
}

function updateCount(n, { tick = true } = {}) {
  const total = view().items().length;
  const clear = state.selected.size ? '<button type="button" data-clear>모두 보기</button>' : "";
  const prev = $("#count-n") ? +$("#count-n").textContent : n;
  $("#count").innerHTML = `<b id="count-n">${prev}</b> / ${total}개 ${view().unit}${clear}`;
  tickNumber($("#count-n"), n, { from: tick ? prev : n }); // 바뀐 개수를 짧게 세어 보여줌
  $("#mini-count").innerHTML = `${n} / ${total}${clear}`;
  const go = $("#sheet [data-sheet-close]");
  if (go) go.textContent = `${view().unit} ${n}개 보기`;
}

// 새로 들어오는 항목만 짧게 나타나게 (여러 개면 순서대로 조금씩 늦게)
function enter(el, i = 0) {
  el.classList.remove("enter");
  el.style.setProperty("--d", `${Math.min(i, 15) * 35}ms`);
  void el.offsetWidth;
  el.classList.add("enter");
}

// ---------- WORK: 작업 타일 (5열 4:5) → 누르면 작업 페이지 ----------
const tileEls = new Map(); // 작업 id → 타일 요소 (필터가 바뀌어도 다시 만들지 않고 재사용)

// 작업 종류 색들 → 타일 아래 색 띠 (여러 개면 나눠서)
function kindBand(w) {
  const colors = w.tags.map(tagColor).filter(Boolean);
  if (colors.length < 2) return colors[0] || "transparent";
  const step = 100 / colors.length;
  return `linear-gradient(90deg, ${colors.map((c, i) => `${c} ${i * step}% ${(i + 1) * step}%`).join(", ")})`;
}

function createTile(w) {
  const el = document.createElement("article");
  el.className = "tile";
  el.dataset.id = w.id;
  // 이미지가 받아지기 전에는 그 작업의 대표색(build.py가 계산)을 바탕으로
  const style = `--band:${kindBand(w)};${w.color ? `--bgc:${w.color}` : ""}`;
  el.innerHTML = `
    <a class="tile-link" href="${pageUrl(w)}" data-go>
      <span class="tile-btn" style="${esc(style)}">
        ${coverHtml(w)}
        ${w.clips?.length ? `<video class="tile-clip" src="${fileUrl(w.clips[0].src)}" muted loop playsinline preload="metadata"></video>` : ""}
        ${w.videos?.length || w.clips?.length ? `<span class="video-badge" title="영상 포함">▶</span>` : ""}
      </span>
      <span class="tile-head">
        <span class="tile-title">${esc(w.title)}${w.client ? `<span class="tile-client">${esc(w.client)}</span>` : ""}</span>
        ${w.year ? `<span class="tile-year">${esc(w.year)}</span>` : ""}
      </span>
    </a>
    <div class="tile-tags">${w.tags.map((t) => tagColor(t)
      ? `<i title="${esc(t)}" style="--c:${esc(tagColor(t))}"></i>`
      : `<span data-tag-label="${esc(t)}">${esc(t)}</span>`).join("")}</div>`;
  fadeInImages(el);
  hoverPlay(el);
  return el;
}

// 직접 넣은 영상: 마우스를 올리면 소리 없이 반복 재생, 떼면 멈춤
// (폰은 마우스가 없고 데이터도 아끼기 위해 자동 재생하지 않음 → 작업 페이지에서 재생)
const canHover = matchMedia("(hover: hover)").matches;
function hoverPlay(el) {
  const video = el.querySelector(".tile-clip");
  if (!video || !canHover) return;
  const box = el.querySelector(".tile-btn");
  el.addEventListener("mouseenter", () => {
    video.play().then(() => box.classList.add("playing")).catch(() => {});
  });
  el.addEventListener("mouseleave", () => {
    video.pause();
    video.currentTime = 0;
    box.classList.remove("playing");
  });
}

function renderGrid(visible, { animated = true } = {}) {
  const grid = $("#work");
  const ids = new Set(visible.map((w) => w.id));
  grid.querySelectorAll(".tile").forEach((el) => { if (!ids.has(el.dataset.id)) el.remove(); });
  let fresh = 0;
  for (const w of visible) {
    if (!tileEls.has(w.id)) tileEls.set(w.id, createTile(w));
    const el = tileEls.get(w.id);
    if (animated && !el.isConnected) enter(el, fresh++);
    grid.appendChild(el); // 순서 맞추기 (이미 있으면 이동)
    // 선택한 장르는 작업 아래 태그에서도 진하게
    el.querySelectorAll("[data-tag-label]").forEach((s) => s.classList.toggle("hit", state.selected.has(s.dataset.tagLabel)));
  }
  grid.querySelector(".empty")?.remove();
  if (!visible.length) grid.insertAdjacentHTML("beforeend", `<p class="empty">조건에 맞는 작업이 없습니다.</p>`);
}

// ---------- WORK 목록 보기: 한 작업 = 한 줄 (번호 · 제목 · 클라이언트 · 작업 종류·장르 · 연도) ----------
// 101개를 한눈에 훑는 용도. 마우스를 올리면 대표 이미지가 커서를 따라 뜸
function sortedForList(items) {
  return [...items].sort(state.sort === "title"
    ? (a, b) => a.title.localeCompare(b.title, "ko")
    : (a, b) => String(b.year).localeCompare(String(a.year)) || a.title.localeCompare(b.title, "ko"));
}

function renderList(visible, { animated = true } = {}) {
  const rows = sortedForList(visible);
  const sortBtn = (key, label, cls = "") => `<button type="button" class="${cls}${state.sort === key ? " on" : ""}" data-sort="${key}">${label}</button>`;
  $("#list").innerHTML = `
    <div class="list-head">
      <span class="no">NO.</span>${sortBtn("title", "제목")}<span class="cl">클라이언트</span><span class="tg">작업 종류 · 장르</span>${sortBtn("year", "연도", "yr")}
    </div>` + rows.map((w, i) => {
      const cover = w.cover ? fileUrl(w.cover) : w.videos?.[0] ? `https://i.ytimg.com/vi/${w.videos[0].id}/hqdefault.jpg` : "";
      const genres = w.tags.filter((t) => !tagColor(t));
      return `<a class="row${animated ? " enter" : ""}" style="--d:${Math.min(i, 15) * 20}ms;${w.color ? `--bgc:${w.color}` : ""}" href="${pageUrl(w)}" data-go data-id="${esc(w.id)}" data-cover="${esc(cover)}">
        <span class="no">${cover ? `<img src="${esc(cover)}" alt="" loading="lazy">` : ""}<em>${String(i + 1).padStart(3, "0")}</em></span>
        <span class="ttl">${esc(w.title)}${w.videos?.length || w.clips?.length ? "<small>▶</small>" : ""}</span>
        <span class="cl">${esc(w.client)}</span>
        <span class="tg">${w.tags.filter(tagColor).map((t) => `<i title="${esc(t)}" style="--c:${esc(tagColor(t))}"></i>`).join("")}${genres.map((t) => `<span class="${state.selected.has(t) ? "hit" : ""}">${esc(t)}</span>`).join(", ")}</span>
        <span class="yr">${esc(w.year)}</span>
      </a>`;
    }).join("") + (rows.length ? "" : `<p class="empty">조건에 맞는 작업이 없습니다.</p>`);
}

// 작업 페이지의 이전/다음은 지금 화면에 보이는 순서대로
function displayedItems() {
  const v = visibleItems();
  return state.view === "work" && state.mode === "list" ? sortedForList(v) : v;
}

// ---------- 마우스: 그리드 = 커서가 작업 종류 색 알약으로 / 목록 = 대표 이미지가 커서를 따라옴 ----------
const pointerEl = $("#pointer");
const floatEl = $("#float");
const isDark = (hex) => {
  const n = parseInt(String(hex).slice(1), 16);
  return Number.isNaN(n) || ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) < 110;
};
function hideCursorBits() {
  pointerEl.classList.remove("show");
  floatEl.classList.remove("show");
}
if (canHover) {
  document.addEventListener("mousemove", (e) => {
    const tile = e.target.closest?.("#work .tile");
    const row = e.target.closest?.("#list .row");
    if (!tile && !row) return hideCursorBits();
    if (tile) {
      floatEl.classList.remove("show");
      const w = state.data.works.find((x) => x.id === tile.dataset.id);
      if (!w) return;
      if (pointerEl.dataset.id !== w.id) {
        const color = w.tags.map(tagColor).find(Boolean) || "#111";
        pointerEl.dataset.id = w.id;
        pointerEl.innerHTML = `${esc(w.title)}${w.client ? `<small>${esc(w.client)}</small>` : ""}`;
        pointerEl.style.setProperty("--c", color);
        pointerEl.classList.toggle("dark", isDark(color));
        pointerEl.classList.toggle("two", !!w.client);
      }
      const x = Math.min(e.clientX + 14, innerWidth - pointerEl.offsetWidth - 8);
      pointerEl.style.transform = `translate(${x}px, ${e.clientY + 16}px)`;
      pointerEl.classList.add("show");
    } else {
      pointerEl.classList.remove("show");
      if (!row.dataset.cover) return floatEl.classList.remove("show");
      if (floatEl.dataset.src !== row.dataset.cover) {
        floatEl.dataset.src = row.dataset.cover;
        floatEl.style.setProperty("--bgc", row.style.getPropertyValue("--bgc") || "");
        floatEl.innerHTML = `<img src="${esc(row.dataset.cover)}" alt="">`;
      }
      const w = floatEl.offsetWidth, h = floatEl.offsetHeight;
      const x = e.clientX + 28 + w > innerWidth - 16 ? e.clientX - w - 28 : e.clientX + 28;
      const y = Math.min(Math.max(e.clientY - h / 2, 16), innerHeight - h - 16);
      floatEl.style.transform = `translate(${x}px, ${y}px)`;
      floatEl.classList.add("show");
    }
  });
  addEventListener("scroll", hideCursorBits, { passive: true });
  document.addEventListener("mouseleave", hideCursorBits);
}

// ---------- ACTIVITY: 한 활동 = 한 줄 ----------
// 사진과 글이 많으므로 썸네일 하나 대신:
//   왼쪽 = 날짜·태그 / 오른쪽 = 제목·주최·글(앞부분, "더 보기"로 펼침) + 사진 여러 장을 가로로
const actEls = new Map();
const MOBILE_PHOTOS = 4; // 폰에서 접힌 상태로 보여줄 사진 수
const isMobile = () => matchMedia("(max-width: 700px)").matches;

function createActivity(a) {
  const el = document.createElement("article");
  el.className = "act";
  el.dataset.id = a.id;
  const url = pageUrl(a, "activity");
  // 사진·영상을 누르면 활동 페이지의 그 위치로
  const photos = [
    ...(a.clips || []).map((c) => `<a class="act-photo is-video" href="${url}" data-go aria-label="영상 보기">${c.poster ? `<img src="${fileUrl(c.poster)}" alt="" loading="lazy">` : ""}<span class="video-badge">▶</span></a>`),
    ...a.videos.map((v) => `<a class="act-photo is-video" href="${url}" data-go aria-label="영상 보기">${ytThumbHtml(v)}<span class="video-badge">▶</span></a>`),
    ...a.images.map((src, i) => `<a class="act-photo" href="${url}#img-${i + 1}" data-go aria-label="${esc(a.title)} 사진 ${i + 1}"><img src="${fileUrl(src)}" alt="" loading="lazy"></a>`),
  ];
  // 폰에서는 사진을 4장까지만 격자로 보여주고, 4번째 사진에 나머지 장수(+N)를 표시
  if (photos.length > MOBILE_PHOTOS) {
    photos[MOBILE_PHOTOS - 1] = photos[MOBILE_PHOTOS - 1].replace('class="act-photo', `data-rest="+${photos.length - MOBILE_PHOTOS}" class="act-photo`);
  }
  el.innerHTML = `
    <div class="act-meta">
      <span class="act-date">${esc(a.year)}</span>
      <div class="act-tags">${a.tags.map(chipSpan).join("")}</div>
    </div>
    <div class="act-body">
      <h3 class="act-title"><a href="${url}" data-go>${esc(a.title)}</a></h3>
      ${a.client ? `<p class="act-client">${esc(a.client)}</p>` : ""}
      ${a.description ? `<div class="act-desc">${esc(a.description)}</div>` : ""}
      ${a.description || photos.length > MOBILE_PHOTOS ? `<button type="button" class="act-more" data-more hidden>더 보기 +</button>` : ""}
      ${photos.length ? `<div class="act-photos">${photos.join("")}</div>` : ""}
    </div>`;
  fadeInImages(el);
  return el;
}

// "더 보기"는 글이 3줄을 넘거나, 폰에서 사진이 4장보다 많을 때만 표시
function checkOverflow(el) {
  const desc = el.querySelector(".act-desc");
  const more = el.querySelector("[data-more]");
  if (!more || el.classList.contains("open")) return;
  const longText = !!desc && desc.scrollHeight > desc.clientHeight + 2;
  const hiddenPhotos = isMobile() && el.querySelectorAll(".act-photo").length > MOBILE_PHOTOS;
  more.hidden = !(longText || hiddenPhotos);
}

function renderActivities(visible, { animated = true } = {}) {
  const list = $("#activity");
  const ids = new Set(visible.map((a) => a.id));
  list.querySelectorAll(".act").forEach((el) => { if (!ids.has(el.dataset.id)) el.remove(); });
  for (const a of visible) {
    if (!actEls.has(a.id)) actEls.set(a.id, createActivity(a));
    const el = actEls.get(a.id);
    if (animated && !el.isConnected) enter(el);
    list.appendChild(el);
    checkOverflow(el);
  }
  list.querySelector(".empty")?.remove();
  if (!visible.length) list.insertAdjacentHTML("beforeend", `<p class="empty">${view().items().length ? "조건에 맞는 활동이 없습니다." : "준비 중입니다."}</p>`);
}
addEventListener("resize", () => document.querySelectorAll(".act").forEach(checkOverflow));

// 태그에 마우스를 올리면: 해당 없는 항목을 흐리게 (누르기 전 미리보기)
function peek(tag) {
  const box = state.view === "activity" ? $("#activity") : state.mode === "list" ? $("#list") : $("#work");
  box.classList.toggle("peeking", !!tag);
  box.querySelectorAll("[data-id]").forEach((el) => {
    const it = view().items().find((x) => x.id === el.dataset.id);
    el.classList.toggle("peek", !!tag && !!it?.tags.includes(tag));
  });
}

// ---------- 렌더링 ----------
function writeHash() {
  const p = new URLSearchParams();
  if (state.view !== "work") p.set("view", state.view);
  if (state.selected.size) p.set("tags", [...state.selected].join(","));
  const h = p.toString();
  history.replaceState(history.state, "", h ? "#" + h : location.pathname + location.search);
}
function readHash() {
  const p = new URLSearchParams(location.hash.slice(1));
  state.view = p.get("view") === "activity" ? "activity" : "work";
  state.selected = new Set((p.get("tags") || "").split(",").filter(Boolean));
}

function updateLogo() {
  // 선택 목록은 고른 순서대로 쌓이므로, 뒤에서부터 찾은 첫 색 태그 = 가장 마지막에 고른 것
  const last = [...state.selected].reverse().find((t) => kindTags.includes(t) && tagColor(t));
  setLogoColor(last && tagColor(last));
}

function render(opts = {}) {
  for (const t of state.selected) if (!tagInfo.has(t)) state.selected.delete(t);
  writeHash();
  const visible = visibleItems();
  if ($("#sheet").open) $("#sheet").innerHTML = sheetHtml();
  updateSentence();
  updateLogo();
  updateCount(visible.length, { tick: opts.animated !== false });
  showBoxes();
  if (state.view === "activity") renderActivities(visible, opts);
  else if (state.mode === "list") renderList(visible, opts);
  else renderGrid(visible, opts);
  $("#pdf-btn").disabled = !visible.length;
}

// 지금 화면(WORK 그리드 / WORK 목록 / ACTIVITY)에 맞는 칸만 보이게
function showBoxes() {
  const v = state.view;
  $("#work").hidden = !(v === "work" && state.mode === "grid");
  $("#list").hidden = !(v === "work" && state.mode === "list");
  $("#activity").hidden = v !== "activity";
  $("#views").hidden = v !== "work";
  document.querySelectorAll("[data-mode]").forEach((b) => {
    b.classList.toggle("on", b.dataset.mode === state.mode);
    b.setAttribute("aria-pressed", b.dataset.mode === state.mode);
  });
}

function setMode(m) {
  state.mode = m;
  try { localStorage.setItem("dby-mode", m); } catch {}
  hideCursorBits();
  render();
}

// WORK ↔ ACTIVITY 전환 (선택한 태그는 화면마다 따로이므로 비움)
function setView(v, { keepTags = false } = {}) {
  const changed = state.view !== v;
  state.view = v;
  if (changed && !keepTags) state.selected.clear();
  document.body.dataset.page = v;
  document.querySelectorAll("button[data-view]").forEach((b) => b.classList.toggle("on", b.dataset.view === v));
  indexTags();
  buildSentence();
  render({ animated: false });
}

// 목록을 한참 내려본 상태에서 필터를 바꾸면 목록 맨 위로
function scrollToListIfNeeded() {
  const list = state.view === "activity" ? $("#activity") : state.mode === "list" ? $("#list") : $("#work");
  const top = list.getBoundingClientRect().top + scrollY - 70;
  if (scrollY > top) scrollTo({ top });
}

function toggleTag(tag) {
  state.selected.has(tag) ? state.selected.delete(tag) : state.selected.add(tag);
  peek(null);
  render();
  if (!$("#sheet").open) scrollToListIfNeeded();
}

// 작업 페이지로 갈 때: 지금 보이는 순서(이전/다음용), 돌아올 주소, 스크롤 위치를 기억
function rememberNav() {
  saveNav({
    type: state.view,
    ids: displayedItems().map((x) => x.id),
    back: location.pathname + location.search + location.hash,
    label: state.selected.size ? [...state.selected].join(" · ") : "",
  });
  try { sessionStorage.setItem("dby-scroll", String(scrollY)); } catch {}
}

// ---------- 이벤트 ----------
document.addEventListener("click", (e) => {
  const tag = e.target.closest("button[data-tag]");
  if (tag) return toggleTag(tag.dataset.tag);
  const v = e.target.closest("button[data-view]");
  if (v) {
    e.preventDefault();
    setView(v.dataset.view);
    return scrollToListIfNeeded();
  }
  if (e.target.closest("[data-unfold]")) {
    $("#sentence").classList.add("unfold");
    return updateFold();
  }
  if (e.target.closest("[data-to-filter]")) {
    if (isMobile()) return openSheet(); // 폰: 아래에서 태그 시트
    return scrollTo({ top: $("#sentence").getBoundingClientRect().top + scrollY - 16, behavior: "smooth" });
  }
  if (e.target.closest("[data-sheet-close]")) {
    $("#sheet").close();
    return scrollToListIfNeeded();
  }
  const mode = e.target.closest("[data-mode]");
  if (mode) return setMode(mode.dataset.mode);
  const sort = e.target.closest("[data-sort]");
  if (sort) { state.sort = sort.dataset.sort; return render({ animated: false }); }
  if (e.target.closest("[data-clear]")) {
    state.selected.clear();
    render();
    return scrollToListIfNeeded();
  }
  const more = e.target.closest("[data-more]");
  if (more) {
    const act = more.closest(".act");
    const open = act.classList.toggle("open");
    more.textContent = open ? "접기 −" : "더 보기 +";
    return;
  }
  if (e.target.closest("[data-go]")) rememberNav(); // 링크 이동은 브라우저가 처리
});
// 새 탭으로 열기(가운데 클릭)도 이전/다음이 동작하도록
document.addEventListener("auxclick", (e) => { if (e.target.closest("[data-go]")) rememberNav(); });
document.addEventListener("mouseover", (e) => {
  const b = e.target.closest("button[data-tag]");
  peek(b && !b.disabled ? b.dataset.tag : null);
});
window.addEventListener("hashchange", () => {
  const before = state.view;
  readHash();
  before === state.view ? render() : setView(state.view, { keepTags: true });
});

// 문장이 화면에서 벗어나면 위에 작은 태그 줄 표시
new IntersectionObserver(([e]) => $("#mini").classList.toggle("show", !e.isIntersecting && e.boundingClientRect.top < 0))
  .observe($("#actions"));

$("#pdf-btn").addEventListener("click", async () => {
  const btn = $("#pdf-btn");
  const label = btn.querySelector(".btn-label");
  const text = label.textContent;
  btn.disabled = true;
  btn.classList.add("busy");
  try {
    await exportPortfolioPdf(visibleItems(), {
      selectedTags: [...state.selected],
      tagColor,
      onProgress: (i, n) => {
        label.textContent = `만드는 중 ${i}/${n}`;
        btn.style.setProperty("--p", `${(i / n) * 100}%`);
      },
    });
  } catch (err) {
    console.error(err);
    alert("PDF 생성 중 오류가 발생했습니다.\n" + err.message);
  } finally {
    label.textContent = text;
    btn.classList.remove("busy");
    btn.style.removeProperty("--p");
    btn.disabled = !visibleItems().length;
  }
});

// ---------- 데이터 ----------
function setData(data) {
  // 작업은 방문마다 순서를 섞음 (같은 방문 안에서는 같은 순서)
  data.works = shuffled(data.works, sessionSeed());
  state.data = data;
  contactData = data;
  searchData = data;
  renderFooter(data);
  // 데이터가 바뀌면 타일을 새로 만든다 (내용이 바뀌었을 수 있으므로)
  tileEls.clear();
  actEls.clear();
  $("#work").innerHTML = "";
  $("#activity").innerHTML = "";
  setView(state.view, { keepTags: true });
}

(async () => {
  readHash();
  const logoReady = inlineLogo();
  try {
    setData(await loadData());
  } catch {
    $("#work").innerHTML = `<p class="empty">works.json을 불러올 수 없습니다. <code>python serve.py</code>로 실행해 주세요.</p>`;
    return;
  }
  await logoReady;
  // 처음 들어왔고 아무 태그도 안 골랐으면: 로고 [바이]가 작업 종류 색을 한 번 훑음
  if (!state.selected.size) await logoIntro(state.data.tagGroups[0]?.tags.map((t) => t.color).filter(Boolean) || []);
  updateLogo();

  // 작업 페이지에서 뒤로 돌아왔으면 보던 위치로
  const nav = performance.getEntriesByType("navigation")[0];
  if (nav?.type === "back_forward") {
    try {
      const y = +sessionStorage.getItem("dby-scroll");
      if (y) requestAnimationFrame(() => scrollTo({ top: y }));
    } catch {}
  }

  // 로컬 미리보기에서는 works·activities 폴더가 바뀌면 자동으로 새 데이터 반영
  if (["localhost", "127.0.0.1"].includes(location.hostname)) {
    setInterval(async () => {
      try {
        const next = await loadData();
        if (next.generatedAt !== state.data.generatedAt) setData(next);
      } catch {}
    }, 2000);
  }
})();
