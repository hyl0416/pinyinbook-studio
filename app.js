// PinyinBook Studio — 100% Client-Side Chinese Ruby EPUB3 & A4 Worksheet Engine
// Manifest V3 CSP-Compliant (zero inline scripts, zero remote code)

const GUMROAD_PRODUCT_ID = "VIhLxMnc7kSvcyh8eqPI1A==";
const GUMROAD_PERMALINK = "pinyin-epub-worksheet-pro";
const FREE_CHAR_LIMIT = 500;

let chapters = []; // Array of { title: string, paragraphs: string[] }
let isPro = localStorage.getItem("pinyinbook_pro_unlocked") === "true";

function escapeXml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function updateProUI() {
  const badge = document.getElementById("proBadge");
  const topBtn = document.getElementById("topUnlockBtn");
  const proEpubBtn = document.getElementById("proEpubBtn");
  const proPdfBtn = document.getElementById("proPdfBtn");
  const freePdfBtn = document.getElementById("freePdfBtn");
  const freeEpubBtn = document.getElementById("freeEpubBtn");

  if (isPro) {
    badge.style.display = "inline-block";
    topBtn.style.display = "none";
    freePdfBtn.style.display = "none";
    freeEpubBtn.style.display = "none";
    proEpubBtn.textContent = "📥 Export Full Whole-Book .EPUB (Pro Active)";
    proEpubBtn.className = "btn btn-primary";
    proPdfBtn.textContent = "🖨️ Print Full Multi-Page Worksheet PDF";
    proPdfBtn.className = "btn btn-outline";
  } else {
    badge.style.display = "none";
    topBtn.style.display = "inline-flex";
    freePdfBtn.style.display = "inline-flex";
    freeEpubBtn.style.display = "inline-flex";
    proEpubBtn.textContent = "🔓 Export Full Whole-Book .EPUB ($11.99)";
    proEpubBtn.className = "btn btn-gold";
    proPdfBtn.textContent = "🔓 Print Full Multi-Page PDF ($11.99)";
    proPdfBtn.className = "btn btn-gold";
  }
}

function openUnlockModal() {
  document.getElementById("unlockModal").classList.add("open");
}

function closeUnlockModal() {
  document.getElementById("unlockModal").classList.remove("open");
}

async function verifyGumroadKey() {
  const rawKey = (document.getElementById("licenseKeyInput").value || "").trim();
  const msgEl = document.getElementById("licenseStatusMsg");
  if (rawKey.length < 12) {
    msgEl.style.color = "#dc2626";
    msgEl.textContent = "Please paste the full license key from your Gumroad receipt.";
    return;
  }
  const btn = document.getElementById("verifyKeyBtn");
  btn.disabled = true;
  btn.textContent = "Checking...";
  msgEl.style.color = "#57534e";
  msgEl.textContent = "Verifying license key with Gumroad...";

  try {
    let ok = false;
    const payloads = [];
    if (GUMROAD_PRODUCT_ID && !GUMROAD_PRODUCT_ID.startsWith("__")) {
      payloads.push(new URLSearchParams({ product_id: GUMROAD_PRODUCT_ID, license_key: rawKey, increment_uses_count: "true" }));
    }
    payloads.push(new URLSearchParams({ product_permalink: GUMROAD_PERMALINK, license_key: rawKey, increment_uses_count: "true" }));

    for (const pl of payloads) {
      const resp = await fetch("https://api.gumroad.com/v2/licenses/verify", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: pl.toString()
      });
      const data = await resp.json();
      if (data && data.success && !(data.purchase && data.purchase.refunded)) {
        ok = true;
        break;
      }
    }
    if (ok) {
      isPro = true;
      localStorage.setItem("pinyinbook_pro_unlocked", "true");
      localStorage.setItem("pinyinbook_license_key", rawKey);
      updateProUI();
      renderDocument(false);
      msgEl.style.color = "#059669";
      msgEl.textContent = "✅ License verified! Full unlimited EPUB, PDF & CSV unlocked.";
      setTimeout(closeUnlockModal, 1100);
    } else {
      msgEl.style.color = "#dc2626";
      msgEl.textContent = "❌ Invalid or refunded license key. Please check your Gumroad email receipt.";
    }
  } catch (e) {
    msgEl.style.color = "#dc2626";
    msgEl.textContent = "Network error checking key. Please verify internet connection and retry.";
  } finally {
    btn.disabled = false;
    btn.textContent = "Activate";
  }
}

function tokenizeParagraph(text, toneType) {
  if (!window.pinyinPro) return [];
  return window.pinyinPro.pinyin(text, {
    type: "all",
    toneType: toneType === "num-mono" ? "num" : "symbol"
  });
}

function countTotalHanzi(chaps) {
  let n = 0;
  for (const c of chaps) {
    for (const p of c.paragraphs) {
      const m = p.match(/[\u4e00-\u9fff]/g);
      if (m) n += m.length;
    }
  }
  return n;
}

function sliceChaptersForLimit(chaps, maxHanzi) {
  if (!maxHanzi || maxHanzi <= 0) return { sliced: chaps, truncated: false };
  let used = 0;
  const out = [];
  let truncated = false;

  for (const c of chaps) {
    const newParas = [];
    for (const p of c.paragraphs) {
      let buf = "";
      for (const ch of p) {
        const isHz = /[\u4e00-\u9fff]/.test(ch);
        if (isHz && used >= maxHanzi) {
          truncated = true;
          break;
        }
        buf += ch;
        if (isHz) used++;
      }
      if (buf.trim()) newParas.push(buf);
      if (truncated) break;
    }
    if (newParas.length > 0) {
      out.push({ title: c.title, paragraphs: newParas });
    }
    if (truncated) break;
  }
  return { sliced: out, truncated };
}

function renderDocument(forceFreeCap = false) {
  const title = document.getElementById("docTitleInput").value.trim() || "Chinese Pinyin Reader";
  const layoutMode = document.getElementById("layoutModeSelect").value;
  const toneStyle = document.getElementById("toneStyleSelect").value;
  const fontSize = document.getElementById("fontSizeSelect").value;

  document.getElementById("sheetTitleDisplay").textContent = title;
  document.getElementById("worksheetBlanks").classList.toggle("show", layoutMode === "grid");
  document.getElementById("toneLegend").style.display = toneStyle === "marks-color" ? "flex" : "none";

  const body = document.getElementById("readerBody");
  body.className = "reader-body" +
    (layoutMode === "grid" ? " grid-mode" : "") +
    (toneStyle === "marks-color" ? " tone-color" : "");
  body.style.fontSize = fontSize;
  body.innerHTML = "";

  const totalHz = countTotalHanzi(chapters);
  const applyCap = !isPro || forceFreeCap;
  const { sliced, truncated } = applyCap ? sliceChaptersForLimit(chapters, FREE_CHAR_LIMIT) : { sliced: chapters, truncated: false };
  const shownHz = countTotalHanzi(sliced);

  document.getElementById("statsText").textContent = isPro
    ? `Pro Active: Annotating all ${totalHz.toLocaleString()} Chinese characters across ${chapters.length} chapter(s).`
    : `Free Preview: Showing ${shownHz.toLocaleString()} of ${totalHz.toLocaleString()} Chinese characters (${chapters.length} chapter${chapters.length > 1 ? "s" : ""}).`;

  for (const chap of sliced) {
    if (chap.title && (sliced.length > 1 || chap.title !== title)) {
      const h = document.createElement("h3");
      h.className = "chapter-heading";
      h.textContent = chap.title;
      body.appendChild(h);
    }

    for (const para of chap.paragraphs) {
      const pEl = document.createElement("div");
      pEl.className = "ruby-para";
      const tokens = tokenizeParagraph(para, toneStyle);

      if (layoutMode === "grid") {
        for (const tk of tokens) {
          if (!tk.origin.trim()) continue;
          const box = document.createElement("div");
          box.className = "char-box";
          const pyCell = document.createElement("div");
          pyCell.className = "py-cell t" + (tk.isZh ? (tk.num || 0) : 0);
          pyCell.textContent = tk.isZh ? tk.pinyin : "";
          const hzCell = document.createElement("div");
          hzCell.className = "hz-cell t" + (tk.isZh ? (tk.num || 0) : 0);
          hzCell.textContent = tk.origin;
          box.appendChild(pyCell);
          box.appendChild(hzCell);
          pEl.appendChild(box);
        }
      } else {
        for (const tk of tokens) {
          if (tk.isZh) {
            const rb = document.createElement("ruby");
            rb.className = "zh-ruby t" + (tk.num || 0);
            rb.appendChild(document.createTextNode(tk.origin));
            const rt = document.createElement("rt");
            rt.textContent = tk.pinyin;
            rb.appendChild(rt);
            pEl.appendChild(rb);
          } else {
            const sp = document.createElement("span");
            sp.textContent = tk.origin;
            pEl.appendChild(sp);
          }
        }
      }
      body.appendChild(pEl);
    }
  }

  const banner = document.getElementById("paywallBanner");
  if (!isPro && truncated) {
    banner.style.display = "block";
    document.getElementById("paywallTitle").textContent =
      `Free Preview Cap Reached — ${(totalHz - shownHz).toLocaleString()} More Chinese Characters Ready to Annotate`;
  } else {
    banner.style.display = "none";
  }
}

function parsePlainTextIntoChapters(rawText, defaultTitle) {
  const lines = rawText.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
  const result = [];
  let current = { title: defaultTitle, paragraphs: [] };
  const chapRe = /^\s*(第[零一二三四五六七八九十百千万0-9]+[章节回篇卷].{0,40}|Chapter\s+\d+.{0,50})\s*$/i;

  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    if (chapRe.test(trimmed) && (current.paragraphs.length > 0 || result.length > 0)) {
      if (current.paragraphs.length > 0) result.push(current);
      current = { title: trimmed, paragraphs: [] };
    } else {
      current.paragraphs.push(trimmed);
    }
  }
  if (current.paragraphs.length > 0) result.push(current);
  return result.length > 0 ? result : [{ title: defaultTitle, paragraphs: [rawText.trim() || "你好世界"] }];
}

async function parseEpubArchive(arrayBuffer, fallbackName) {
  const zip = await JSZip.loadAsync(arrayBuffer);
  let opfPath = "";

  if (zip.files["META-INF/container.xml"]) {
    const containerXml = await zip.files["META-INF/container.xml"].async("string");
    const m = containerXml.match(/full-path=["']([^"']+\.opf)["']/i);
    if (m) opfPath = m[1];
  }
  if (!opfPath) {
    opfPath = Object.keys(zip.files).find(k => k.toLowerCase().endsWith(".opf")) || "";
  }

  let bookTitle = fallbackName.replace(/\.epub$/i, "");
  const htmlFiles = [];

  if (opfPath && zip.files[opfPath]) {
    const opfDir = opfPath.includes("/") ? opfPath.slice(0, opfPath.lastIndexOf("/") + 1) : "";
    const opfXml = await zip.files[opfPath].async("string");
    const parser = new DOMParser();
    const doc = parser.parseFromString(opfXml, "application/xml");

    const titleNode = doc.getElementsByTagName("dc:title")[0] || doc.getElementsByTagName("title")[0];
    if (titleNode && titleNode.textContent.trim()) {
      bookTitle = titleNode.textContent.trim();
    }

    const manifestMap = {};
    const items = Array.from(doc.getElementsByTagName("item"));
    for (const it of items) {
      const id = it.getAttribute("id");
      const href = it.getAttribute("href");
      const mt = (it.getAttribute("media-type") || "").toLowerCase();
      if (id && href && (mt.includes("html") || /\.(x?html|htm)$/i.test(href))) {
        manifestMap[id] = opfDir + decodeURIComponent(href.split("#")[0]);
      }
    }
    const itemrefs = Array.from(doc.getElementsByTagName("itemref"));
    for (const ir of itemrefs) {
      const idref = ir.getAttribute("idref");
      if (idref && manifestMap[idref] && zip.files[manifestMap[idref]]) {
        htmlFiles.push(manifestMap[idref]);
      }
    }
  }

  if (htmlFiles.length === 0) {
    Object.keys(zip.files)
      .filter(k => /\.(x?html|htm)$/i.test(k) && !/nav|toc/i.test(k))
      .sort()
      .forEach(k => htmlFiles.push(k));
  }

  const extractedChapters = [];
  const domParser = new DOMParser();

  for (let i = 0; i < htmlFiles.length; i++) {
    const rawHtml = await zip.files[htmlFiles[i]].async("string");
    const hdoc = domParser.parseFromString(rawHtml, "text/html");
    // Strip existing <rt> / <script> / <style> tags so we don't duplicate ruby
    hdoc.querySelectorAll("rt, rp, script, style").forEach(n => n.remove());

    const hEl = hdoc.querySelector("h1, h2, h3, title");
    const chapTitle = (hEl && hEl.textContent.trim()) ? hEl.textContent.trim() : `Chapter ${i + 1}`;

    const paras = [];
    const pNodes = hdoc.querySelectorAll("p, li, blockquote");
    if (pNodes.length > 0) {
      pNodes.forEach(pn => {
        const t = pn.textContent.replace(/\s+/g, " ").trim();
        if (t && t !== chapTitle) paras.push(t);
      });
    } else if (hdoc.body) {
      hdoc.body.textContent.split(/\n+/).forEach(ln => {
        const t = ln.trim();
        if (t) paras.push(t);
      });
    }

    if (paras.some(p => /[\u4e00-\u9fff]/.test(p))) {
      extractedChapters.push({ title: chapTitle, paragraphs: paras });
    }
  }

  if (extractedChapters.length === 0) {
    alert("No Chinese text chapters were found in this EPUB file.");
    return;
  }

  document.getElementById("docTitleInput").value = bookTitle + " (Pinyin Ruby Edition)";
  chapters = extractedChapters;
  renderDocument(false);
}

async function handleFileUpload(file) {
  const buf = await file.arrayBuffer();
  if (file.name.toLowerCase().endsWith(".epub")) {
    await parseEpubArchive(buf, file.name);
  } else {
    const txt = new TextDecoder("utf-8").decode(buf);
    const title = file.name.replace(/\.[^.]+$/, "");
    document.getElementById("docTitleInput").value = title;
    chapters = parsePlainTextIntoChapters(txt, title);
    renderDocument(false);
  }
}

async function buildAndDownloadEpub(sampleOnly) {
  if (!sampleOnly && !isPro) {
    openUnlockModal();
    return;
  }
  const bookTitle = document.getElementById("docTitleInput").value.trim() || "Pinyin Ruby Book";
  const toneStyle = document.getElementById("toneStyleSelect").value;
  const useColor = toneStyle === "marks-color";

  const targetChapters = sampleOnly
    ? sliceChaptersForLimit(chapters, FREE_CHAR_LIMIT).sliced
    : chapters;

  const zip = new JSZip();
  // OCF Spec: mimetype MUST be first entry and uncompressed (STORE)
  zip.file("mimetype", "application/epub+zip", { compression: "STORE" });

  zip.file(
    "META-INF/container.xml",
    `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`
  );

  const css = `body { font-family: "Songti SC", "Noto Serif CJK SC", "PingFang SC", serif; line-height: 2.4; margin: 5%; color: #1c1917; }
h1, h2 { color: #881337; line-height: 1.4; border-bottom: 1px solid #e5e0d8; padding-bottom: 0.3em; }
p { margin: 0 0 1.1em 0; text-align: justify; }
ruby { ruby-align: center; }
rt { font-family: sans-serif; font-size: 0.55em; color: #57534e; }
${useColor ? ".t1, .t1 rt { color: #dc2626; } .t2, .t2 rt { color: #d97706; } .t3, .t3 rt { color: #059669; } .t4, .t4 rt { color: #2563eb; } .t0, .t0 rt { color: #64748b; }" : ""}
`;
  zip.file("OEBPS/styles.css", css);

  const manifestItems = [
    `<item id="css" href="styles.css" media-type="text/css"/>`,
    `<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>`
  ];
  const spineRefs = [];
  const navLinks = [];

  targetChapters.forEach((chap, idx) => {
    const cid = `chap_${String(idx + 1).padStart(3, "0")}`;
    const fname = `${cid}.xhtml`;
    manifestItems.push(`<item id="${cid}" href="${fname}" media-type="application/xhtml+xml"/>`);
    spineRefs.push(`<itemref idref="${cid}"/>`);
    const safeTitle = escapeXml(chap.title || `Chapter ${idx + 1}`);
    navLinks.push(`<li><a href="${fname}">${safeTitle}</a></li>`);

    const pBlocks = chap.paragraphs.map(p => {
      const tokens = tokenizeParagraph(p, toneStyle);
      const inner = tokens.map(tk => {
        if (tk.isZh) {
          const cls = useColor ? ` class="t${tk.num || 0}"` : "";
          return `<ruby${cls}>${escapeXml(tk.origin)}<rt>${escapeXml(tk.pinyin)}</rt></ruby>`;
        }
        return escapeXml(tk.origin);
      }).join("");
      return `    <p>${inner}</p>`;
    }).join("\n");

    const xhtml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="zh-CN">
<head>
  <meta charset="UTF-8"/>
  <title>${safeTitle}</title>
  <link rel="stylesheet" type="text/css" href="styles.css"/>
</head>
<body>
  <h2>${safeTitle}</h2>
${pBlocks}
</body>
</html>`;
    zip.file(`OEBPS/${fname}`, xhtml);
  });

  const safeBookTitle = escapeXml(bookTitle + (sampleOnly ? " (Sample)" : ""));
  const navXhtml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="zh-CN">
<head><meta charset="UTF-8"/><title>${safeBookTitle}</title></head>
<body>
  <nav epub:type="toc" id="toc">
    <h1>${safeBookTitle}</h1>
    <ol>${navLinks.join("")}</ol>
  </nav>
</body>
</html>`;
  zip.file("OEBPS/nav.xhtml", navXhtml);

  const uid = "urn:uuid:pinyinbook-" + Date.now();
  const modified = new Date().toISOString().replace(/\.\d+Z$/, "Z");
  const opf = `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="pub-id">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="pub-id">${uid}</dc:identifier>
    <dc:title>${safeBookTitle}</dc:title>
    <dc:language>zh-CN</dc:language>
    <dc:creator>PinyinBook Studio</dc:creator>
    <meta property="dcterms:modified">${modified}</meta>
  </metadata>
  <manifest>
    ${manifestItems.join("\n    ")}
  </manifest>
  <spine>
    ${spineRefs.join("\n    ")}
  </spine>
</package>`;
  zip.file("OEBPS/content.opf", opf);

  const blob = await zip.generateAsync({ type: "blob", mimeType: "application/epub+zip" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  const slug = bookTitle.replace(/[\\/:*?"<>|]+/g, "_").slice(0, 45) || "pinyin_book";
  a.download = `${slug}${sampleOnly ? "_Sample" : "_Full_Ruby"}.epub`;
  a.click();
  URL.revokeObjectURL(url);
}

function exportVocabCsv() {
  if (!isPro) {
    openUnlockModal();
    return;
  }
  const seen = new Map();
  for (const c of chapters) {
    for (const p of c.paragraphs) {
      for (const tk of tokenizeParagraph(p, "marks-color")) {
        if (tk.isZh) {
          const key = `${tk.origin}|${tk.pinyin}`;
          seen.set(key, { char: tk.origin, py: tk.pinyin, tone: tk.num || 0, freq: (seen.get(key)?.freq || 0) + 1 });
        }
      }
    }
  }
  const rows = [["Character", "Pinyin", "Tone_Number", "Occurrences_In_Book"]];
  Array.from(seen.values())
    .sort((a, b) => b.freq - a.freq)
    .forEach(it => rows.push([it.char, it.py, String(it.tone), String(it.freq)]));

  const csv = "\uFEFF" + rows.map(r => r.map(x => `"${x.replace(/"/g, '""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "PinyinBook_Anki_Pleco_Vocab.csv";
  a.click();
  URL.revokeObjectURL(url);
}

function loadSampleStory() {
  const sample = `第一章 马棚里的愿望
马棚里住着一匹老马和一匹小马。有一天，老马对小马说：“你已经长大了，能帮妈妈做点事吗？”小马连声说：“怎么不能？我很愿意帮您做事。”老马高兴地说：“那好啊，你把这半口袋麦子驮到磨坊去吧。”

小马驮起口袋，飞快地往磨坊跑去。跑着跑着，一条小河挡住了去路，河水哗哗地流着。小马为难了，心想：我能不能过去呢？如果妈妈在身边，问问她该怎么办，那多好啊！可是他离家已经很远了。

第二章 老牛与小松鼠的建议
小马向四周望望，看见一头老牛在河边吃草。小马嗒嗒嗒跑过去，问道：“牛伯伯，请您告诉我，这条河，我能蹚过去吗？”老牛说：“水很浅，刚没小腿，能蹚过去。”

小马听了老牛的话，立刻跑到河边，准备蹚过去。突然，从树上跳下一只松鼠，拦住他大叫：“小马！别过河，别过河，你会淹死的！”小马吃惊地问：“水很深吗？”松鼠认真地说：“深得很哩！昨天，我的一个伙伴就是掉在这条河里淹死的！”

第三章 自己去试一试
小马连忙收住脚步，不知道怎么办才好。他叹了口气，说：“唉！还是回家问问妈妈吧！”妈妈亲切地对小马说：“孩子，光听别人说，自己不动脑筋，不去试试，是不行的。河水是深是浅，你去试一试就知道了。”

小马跑到河边，刚刚抬起前蹄，松鼠又大叫起来：“怎么？你不要命啦！”小马说：“让我试试吧！”他下了河，小心地蹚到了对岸。原来河水既不像老牛说的那样浅，也不像松鼠说的那样深。银行行长读完这个故事，也觉得音乐和阅读真让人快乐！`;

  document.getElementById("pasteInput").value = sample;
  document.getElementById("docTitleInput").value = "小马过河 · The Little Horse Crosses the River (HSK Reader)";
  chapters = parsePlainTextIntoChapters(sample, "小马过河");
  renderDocument(false);
}

document.addEventListener("DOMContentLoaded", () => {
  updateProUI();

  document.getElementById("topUnlockBtn").addEventListener("click", openUnlockModal);
  document.getElementById("bannerUnlockBtn").addEventListener("click", openUnlockModal);
  document.getElementById("closeModalBtn").addEventListener("click", closeUnlockModal);
  document.getElementById("verifyKeyBtn").addEventListener("click", verifyGumroadKey);

  document.getElementById("convertTextBtn").addEventListener("click", () => {
    const txt = document.getElementById("pasteInput").value.trim();
    if (!txt) {
      loadSampleStory();
      return;
    }
    const title = document.getElementById("docTitleInput").value.trim() || "Chinese Reading Handout";
    chapters = parsePlainTextIntoChapters(txt, title);
    renderDocument(false);
  });

  document.getElementById("loadSampleBtn").addEventListener("click", loadSampleStory);

  const dz = document.getElementById("dropzone");
  const fi = document.getElementById("fileInput");
  dz.addEventListener("click", (e) => {
    if (e.target !== fi) fi.click();
  });
  dz.addEventListener("dragover", (e) => { e.preventDefault(); dz.classList.add("dragover"); });
  dz.addEventListener("dragleave", () => dz.classList.remove("dragover"));
  dz.addEventListener("drop", (e) => {
    e.preventDefault();
    dz.classList.remove("dragover");
    if (e.dataTransfer.files && e.dataTransfer.files[0]) handleFileUpload(e.dataTransfer.files[0]);
  });
  fi.addEventListener("change", (e) => {
    if (e.target.files && e.target.files[0]) handleFileUpload(e.target.files[0]);
  });

  ["docTitleInput", "layoutModeSelect", "toneStyleSelect", "fontSizeSelect"].forEach(id => {
    document.getElementById(id).addEventListener("input", () => renderDocument(false));
    document.getElementById(id).addEventListener("change", () => renderDocument(false));
  });

  document.getElementById("freePdfBtn").addEventListener("click", () => {
    renderDocument(true);
    window.print();
  });
  document.getElementById("proPdfBtn").addEventListener("click", () => {
    if (!isPro) { openUnlockModal(); return; }
    renderDocument(false);
    window.print();
  });
  document.getElementById("freeEpubBtn").addEventListener("click", () => buildAndDownloadEpub(true));
  document.getElementById("proEpubBtn").addEventListener("click", () => buildAndDownloadEpub(false));
  document.getElementById("proCsvBtn").addEventListener("click", exportVocabCsv);

  // Auto-load the folk tale sample on initial open so visitors immediately see live tone-colored Pinyin!
  loadSampleStory();
});
