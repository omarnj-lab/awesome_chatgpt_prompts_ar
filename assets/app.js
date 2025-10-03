// Config
const CSV_URL = "data/prompts.csv";
const PAGE_SIZE = 12;

const state = {
  rows: [],
  filtered: [],
  page: 1,
  q: "",
  lang: "auto",
  dir: document.documentElement.dir || "rtl",
};

const $ = (sel) => document.querySelector(sel);

window.addEventListener("DOMContentLoaded", () => {
  $("#year").textContent = new Date().getFullYear();
  bindUI();
  loadCSV();
});

function bindUI(){
  $("#q").addEventListener("input", (e)=>{
    state.q = e.target.value.trim();
    applyFilters();
  });

  $("#lang").addEventListener("change", (e)=>{
    state.lang = e.target.value;
    applyFilters();
  });

  $("#toggleDir").addEventListener("click", ()=>{
    state.dir = (state.dir === "rtl") ? "ltr" : "rtl";
    document.documentElement.dir = state.dir;
  });

  $("#prev").addEventListener("click", ()=>{ if(state.page>1){ state.page--; render(); } });
  $("#next").addEventListener("click", ()=>{
    const totalPages = Math.ceil(state.filtered.length / PAGE_SIZE) || 1;
    if(state.page < totalPages){ state.page++; render(); }
  });
}

function loadCSV(){
  Papa.parse(CSV_URL, {
    download: true,
    header: true,
    skipEmptyLines: true,
    complete: (res)=>{
      // Normalize expected columns (act, prompt, act_en, prompt_en… if present)
      state.rows = res.data.map((r, i)=>({
        id: i + 1,
        act: (r.act || r.title || r.role || "").trim(),
        prompt: (r.prompt || r.text || "").trim(),
        act_ar: (r.act_ar || "").trim(),
        prompt_ar: (r.prompt_ar || "").trim(),
        tags: (r.tags || "").trim()
      }));
      applyFilters(true);
    },
    error: (err)=> {
      $("#stats").textContent = "⚠️ Failed to load CSV: " + err.message;
    }
  });
}

function applyFilters(resetPage=false){
  const q = state.q.toLowerCase();
  const lang = state.lang;

  state.filtered = state.rows.filter(row=>{
    // language selection
    const hasAr = !!row.prompt_ar || /[\u0600-\u06FF]/.test(row.prompt);
    const hasEn = /[A-Za-z]/.test(row.prompt);

    const langOk =
      lang === "auto" ? true :
      lang === "ar"   ? hasAr :
      lang === "en"   ? hasEn :
      lang === "both" ? (hasAr && hasEn) : true;

    if(!langOk) return false;

    // text search in act/prompt/all
    if(!q) return true;
    const hay = [
      row.act, row.prompt, row.act_ar, row.prompt_ar, row.tags
    ].join(" ").toLowerCase();

    return hay.includes(q);
  });

  if(resetPage) state.page = 1;
  render();
}

function render(){
  const cardsEl = $("#cards");
  cardsEl.innerHTML = "";

  const total = state.filtered.length;
  const totalPages = Math.ceil(total / PAGE_SIZE) || 1;
  state.page = Math.min(state.page, totalPages);

  const start = (state.page - 1) * PAGE_SIZE;
  const pageRows = state.filtered.slice(start, start + PAGE_SIZE);

  $("#stats").textContent = `Showing ${pageRows.length} of ${total} prompts`;
  $("#prev").disabled = state.page <= 1;
  $("#next").disabled = state.page >= totalPages;
  $("#pageInfo").textContent = `Page ${state.page} / ${totalPages}`;

  const tpl = $("#card-tpl");
  pageRows.forEach(row=>{
    const node = tpl.content.cloneNode(true);

    node.querySelector("[data-badge]").textContent = row.act || "Prompt";
    node.querySelector("[data-title]").textContent = row.act_ar || row.act || "—";
    node.querySelector("[data-meta]").textContent = row.tags ? `#${row.tags}` : "";

    // Prefer Arabic prompt if available
    const promptText = row.prompt_ar || row.prompt || "";
    node.querySelector("[data-prompt]").textContent = promptText;

    node.querySelector("[data-copy]").addEventListener("click", async ()=>{
      try{
        await navigator.clipboard.writeText(promptText);
        toast("تم نسخ البرومبت ✅");
      }catch{
        toast("تعذّر النسخ. جرّب يدويًا.", true);
      }
    });

    cardsEl.appendChild(node);
  });
}

let toastTimer;
function toast(msg, isErr=false){
  clearTimeout(toastTimer);
  let t = document.getElementById("toast");
  if(!t){
    t = document.createElement("div");
    t.id = "toast";
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.style.cssText = `
    position:fixed; inset-inline:0; bottom:22px; margin:auto; width:max-content;
    background:${isErr? "#b22" : "linear-gradient(90deg,var(--ring),#7b93ff)"};
    color:#0f1320; padding:10px 14px; border-radius:999px; font-weight:800; z-index:9999;
    box-shadow:0 10px 30px rgba(0,0,0,.35);
  `;
  toastTimer = setTimeout(()=> t.remove(), 1600);
}
