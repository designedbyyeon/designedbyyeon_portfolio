// 작업(또는 활동) 하나의 페이지: work.html?w=작업폴더이름 / work.html?a=활동폴더이름
// - 주소가 있으니 링크로 공유할 수 있고, 폰의 뒤로가기도 자연스럽게 목록으로 돌아감
// - 목록에서 들어왔으면 그때 보이던 순서대로 이전/다음 (← → 키도)
// - 로고 [바이]와 맨 위 진행 줄은 이 작업의 작업 종류 색으로
// - 2단: 왼쪽 = 이미지·영상 / 오른쪽 = 제목·정보·설명 (스크롤을 따라옴). 폰에서는 정보 → 이미지 순서로 한 줄
// - 돋보기: 이미지 위에서 레터링 디테일을 크게 (마우스가 있는 화면만)

const params = new URLSearchParams(location.search);
const type = params.has("a") ? "activity" : "work";
const id = params.get(type === "activity" ? "a" : "w");

const tagLink = (t) => {
  const c = tagColor(t);
  return `<a class="chip${c ? " colored" : ""}"${c ? ` style="--c:${esc(c)}"` : ""} href="./#${type === "activity" ? "view=activity&" : ""}tags=${encodeURIComponent(t)}" title="'${esc(t)}' ${type === "activity" ? "활동" : "작업"} 모두 보기">${esc(t)}</a>`;
};

function render(data) {
  const list = type === "activity" ? data.activities : data.works;
  const item = list.find((x) => x.id === id);
  const page = $("#page");
  document.querySelector(`[data-nav="${type}"]`)?.classList.add("on");

  if (!item) {
    page.innerHTML = `<p class="empty">작업을 찾을 수 없습니다. <a href="./">목록으로</a></p>`;
    return;
  }
  document.title = `${item.title} — 디자인드바이연`;
  const color = item.tags.map(tagColor).find(Boolean);
  setLogoColor(color);
  $("#progress").style.setProperty("--c", color || "#000");

  // 이전/다음: 목록에서 들어왔고 같은 종류면 그 순서, 아니면 전체 순서
  const nav = readNav();
  const fromList = nav && nav.type === type && nav.ids?.includes(id);
  const ids = fromList ? nav.ids : list.map((x) => x.id);
  const i = ids.indexOf(id);
  const byId = (x) => list.find((w) => w.id === x);
  const prev = i > 0 ? byId(ids[i - 1]) : null;
  const next = i < ids.length - 1 ? byId(ids[i + 1]) : null;
  const back = fromList ? nav.back : (type === "activity" ? "./#view=activity" : "./");

  // 정보 표: 설명이 없는 작업도 이 표로 자리가 채워짐
  const kinds = item.tags.filter(tagColor);
  const genres = item.tags.filter((t) => !tagColor(t));
  const facts = [
    [type === "activity" ? "주최" : "클라이언트", esc(item.client)],
    ["연도", esc(item.year)],
    [type === "activity" ? "활동" : "작업 종류", kinds.map(tagLink).join("")],
    ["장르", genres.map(tagLink).join("")],
    ...Object.entries(item.extra || {}).map(([k, v]) => [esc(k), esc(v)]),
  ].filter(([, v]) => v);

  const sibling = (w, dir) => w
    ? `<a class="sib sib-${dir}" href="${pageUrl(w, type)}"><small>${dir === "prev" ? "← 이전" : "다음 →"}</small><b>${esc(w.title)}</b></a>`
    : `<span class="sib sib-empty"></span>`;
  const images = item.images;

  page.innerHTML = `
    <div class="work-media">
      ${(item.clips || []).map(clipHtml).join("")}
      ${item.videos.map(videoHtml).join("")}
      ${images.map((src, n) => `<img id="img-${n + 1}" src="${fileUrl(src)}" alt="${esc(item.title)} 이미지 ${n + 1}" loading="${n < 2 ? "eager" : "lazy"}"${n === 0 && item.color ? ` style="--bgc:${esc(item.color)}"` : ""}>`).join("")}
    </div>

    <aside class="work-info">
      <div class="work-top">
        <a class="back-link" href="${esc(back)}">← 목록으로${fromList && nav.label ? ` <span>${esc(nav.label)}</span>` : ""}</a>
        <span class="work-pos">${i + 1} / ${ids.length}</span>
      </div>
      <h1 class="work-title">${esc(item.title)}</h1>
      ${facts.length ? `<dl class="work-facts">${facts.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>` : ""}
      ${item.description ? `<p class="work-desc">${esc(item.description)}</p>` : ""}
      ${images.length ? `<button type="button" class="lens-btn" data-lens aria-pressed="false">돋보기 켜기 — 레터링 확대</button>` : ""}
      ${images.length > 1 ? `<div class="work-thumbs">${images.map((src, n) => `<a href="#img-${n + 1}" aria-label="이미지 ${n + 1}로"><img src="${fileUrl(src)}" alt="" loading="lazy"></a>`).join("")}</div>` : ""}
      <nav class="work-siblings" aria-label="이전·다음 ${type === "activity" ? "활동" : "작업"}">
        ${sibling(prev, "prev")}
        ${sibling(next, "next")}
      </nav>
    </aside>`;
  fadeInImages(page);

  // 같은 작업 종류의 다른 작업 5개 (작업만)
  const kind = kinds[0];
  const same = type === "work" && kind ? list.filter((x) => x.id !== item.id && x.tags.includes(kind)).slice(0, 5) : [];
  $("#more").innerHTML = same.length ? `
    <h2>${tagLink(kind)} 다른 작업</h2>
    <div class="grid">${same.map((x) => `
      <article class="tile"><a class="tile-link" href="${pageUrl(x)}">
        <span class="tile-btn"${x.color ? ` style="--bgc:${esc(x.color)}"` : ""}>${coverHtml(x)}</span>
        <span class="tile-head"><span class="tile-title">${esc(x.title)}${x.client ? `<span class="tile-client">${esc(x.client)}</span>` : ""}</span><span class="tile-year">${esc(x.year)}</span></span>
      </a></article>`).join("")}</div>` : "";
  fadeInImages($("#more"));

  // 활동 목록에서 특정 사진을 눌러 들어왔으면 그 사진 위치로
  // (위쪽 이미지들이 아직 안 받아졌으면 높이를 몰라 엉뚱한 곳으로 가므로, 먼저 받아진 뒤 이동)
  if (location.hash.startsWith("#img-")) {
    const target = document.getElementById(location.hash.slice(1));
    if (target) {
      const imgs = [...page.querySelectorAll(".work-media img")];
      const above = imgs.slice(0, imgs.indexOf(target) + 1);
      above.forEach((im) => (im.loading = "eager"));
      Promise.all(above.map((im) => im.complete ? null : new Promise((r) => { im.onload = im.onerror = r; })))
        .then(() => target.scrollIntoView({ block: "start" }));
    }
  }

  // ← → 키로 이전/다음, Esc로 목록
  document.addEventListener("keydown", (e) => {
    const t = e.target instanceof Element ? e.target : null;
    if (t?.closest("input, textarea, [contenteditable]") || $("dialog[open]") || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "ArrowLeft" && prev) location.href = pageUrl(prev, type);
    if (e.key === "ArrowRight" && next) location.href = pageUrl(next, type);
    if (e.key === "Escape") location.href = back;
  });
}

// ---------- 스크롤: 맨 위 진행 줄 + 오른쪽 썸네일에 지금 보는 이미지 표시 ----------
addEventListener("scroll", () => {
  const max = document.documentElement.scrollHeight - innerHeight;
  $("#progress").style.setProperty("--p", max > 0 ? Math.min(1, scrollY / max) : 0);
  const imgs = [...document.querySelectorAll(".work-media img")];
  const cur = Math.max(0, imgs.findLastIndex((im) => im.getBoundingClientRect().top < innerHeight * 0.4));
  document.querySelectorAll(".work-thumbs a").forEach((a, n) => a.classList.toggle("on", n === cur));
  $("#lens").classList.remove("show");
}, { passive: true });

// ---------- 돋보기 ----------
const LENS_ZOOM = 2.5;
let lensOn = false;
const lens = $("#lens");
document.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-lens]");
  if (!btn) return;
  lensOn = !lensOn;
  document.body.classList.toggle("lens-on", lensOn);
  btn.setAttribute("aria-pressed", lensOn);
  btn.textContent = `돋보기 ${lensOn ? "끄기" : "켜기"} — 레터링 확대`;
  if (!lensOn) lens.classList.remove("show");
});
document.addEventListener("mousemove", (e) => {
  const img = lensOn && e.target.closest?.(".work-media img");
  if (!img) return lens.classList.remove("show");
  const r = img.getBoundingClientRect();
  const half = lens.offsetWidth / 2;
  const bw = r.width * LENS_ZOOM, bh = r.height * LENS_ZOOM;
  const fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
  lens.style.backgroundImage = `url("${img.currentSrc || img.src}")`;
  lens.style.backgroundSize = `${bw}px ${bh}px`;
  lens.style.backgroundPosition = `${half - fx * bw}px ${half - fy * bh}px`;
  lens.style.transform = `translate(${e.clientX - half}px, ${e.clientY - half}px)`;
  lens.classList.add("show");
});

(async () => {
  inlineLogo(); // 색은 로고를 감싼 요소에 지정되므로 SVG로 바뀌어도 유지됨
  try {
    const data = await loadData();
    contactData = data;
    searchData = data;
    render(data);
    renderFooter(data);
  } catch (err) {
    console.error(err);
    $("#page").innerHTML = `<p class="empty">works.json을 불러올 수 없습니다. <code>python serve.py</code>로 실행해 주세요.</p>`;
  }
})();
