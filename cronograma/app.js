/* Cronograma do Lastro. Uma página só: o que existe nas pastas do OneDrive (lista mandada pelo computador
   do Matheus), os dias em que cada peça vai sair e os compromissos do clube (guardados no Firebase, vistos por
   todas ao mesmo tempo). No computador (localhost ou arquivo) roda em modo de teste: nada vai para o banco. */
(() => {
"use strict";

// Plano padrão de cada dia da semana (0 = domingo). Cada dia pode ser mudado no site (fica em planoItens/_modelo).
const PADRAO = [
  { cor: "#2F5D50", tema: "Conteúdos quentes", sug: ["Reel com chance de viralizar: casal, humor, trend", "Stories: bastidores da semana"] },
  { cor: "#6E1E2B", tema: "Prática clínica", sug: ["Reel animado: “O que você faria?”", "Stories: intervisão (foto, reflexões e link)"] },
  { cor: "#1E3F4F", tema: "Ciência e PBE", sug: ["Reel animado: “Parabéns, você descobriu o X”", "Feed: carrossel do básico da PBE", "Stories: grupo de estudo"] },
  { cor: "#A9502E", tema: "Literatura, cinema e artes", sug: ["Reel animado: “Cena de livro/filme”", "Feed: recomendação do Clube do Livro", "Conhecimentos gerais", "Stories: Revista Crivo"] },
  { cor: "#6E1E2B", tema: "Prática clínica", sug: ["Reel animado: “Série Pensamento Automático”", "Stories: caixinha de perguntas"] },
  { cor: "#8A6416", tema: "Saúde mental para todos", sug: ["Reel para o público geral, para chamar atenção", "Stories: agenda da próxima semana"] },
  { cor: "#2F5D50", tema: "Conteúdos quentes", sug: ["Reel com chance de viralizar: casal, humor, esquete", "Stories: enquete ou quiz"] }
];
const PALETA = [["#6E1E2B", "vinho"], ["#1E3F4F", "petróleo"], ["#A9502E", "terracota"], ["#4B2A4F", "ameixa"], ["#8A6416", "ouro"], ["#2F5D50", "verde"]];
const DSEM = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const TODO = ["todo domingo", "toda segunda", "toda terça", "toda quarta", "toda quinta", "toda sexta", "todo sábado"];
const DCUR = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const SITS = [
  { k: "Aprovados para Postar", rot: "Prontos", curto: "Pronto", cls: "s-pronto" },
  { k: "Em Construção", rot: "Em construção", curto: "Em construção", cls: "s-obra" },
  { k: "Ideias", rot: "Só roteiro", curto: "Só roteiro", cls: "s-ideia" },
  { k: "Postados", rot: "Postados", curto: "Postado", cls: "s-postado" }
];
const TIPO1 = { Reels: "Reel", "Carrosséis": "Carrossel", Posts: "Post", Stories: "Stories" };   // Posts: feed com 1 ou 2 slides
const TIPOS_LIVRES = ["Reel", "Carrossel", "Post", "Stories", "Outro"];

const TESTE = location.protocol === "file:" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname) || /[?&]teste\b/.test(location.search);
const app = document.getElementById("app"), dlg = document.getElementById("dlg");
const S = { pecas: [], itens: [], modelo: {}, lidoEm: 0, pronto: false, vista: "semana", ref: hojeIso(), sit: SITS[0].k, tipo: "", busca: "",
  aba: "crono", filtro: "tudo", plano: true, user: null, novo: "" };
try { Object.assign(S, JSON.parse(localStorage.getItem("lastro-crono-ui") || "{}")); } catch (e) {}
const guardarUi = () => localStorage.setItem("lastro-crono-ui", JSON.stringify({ vista: S.vista, filtro: S.filtro, plano: S.plano }));

/* ---------- datas e texto ---------- */
function iso(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
function deIso(s) { const [a, m, d] = s.split("-").map(Number); return new Date(a, m - 1, d); }
function hojeIso() { return iso(new Date()); }
function soma(s, n) { const d = deIso(s); d.setDate(d.getDate() + n); return iso(d); }
function domingoDe(s) { return soma(s, -deIso(s).getDay()); }
function diaMes(s) { const d = deIso(s); return String(d.getDate()).padStart(2, "0") + "/" + String(d.getMonth() + 1).padStart(2, "0"); }
function porExtenso(s) { return DCUR[deIso(s).getDay()] + " " + diaMes(s); }
function horaCurta(h) { if (!h) return ""; const [a, b] = h.split(":"); return Number(a) + "h" + (b && b !== "00" ? b : ""); }
function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function novoId() { return "i" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

/* ---------- leitura do estado ---------- */
const rots = () => S.itens.filter(i => i.cat === "roteiro").map(i => ({ id: "rot-" + i.id, rid: i.id, nome: i.titulo, tipo: TIPO1[i.tipo] ? i.tipo : "Reels",
  sit: "Ideias", data: "", roteiro: true, doSite: true }));
const peca = id => S.pecas.find(p => p.id === id) || rots().find(p => p.id === id);
const itemDaPeca = id => S.itens.find(i => i.peca === id);
function temaDe(k) {
  const m = S.modelo && S.modelo["d" + k], p = PADRAO[k];
  return m ? { cor: m.cor || p.cor, tema: m.tema || p.tema, sug: String(m.sug || "").split("\n").map(s => s.trim()).filter(Boolean), mudou: true } : p;
}
function sitDe(p) {
  if (!p) return { curto: "Pasta não encontrada", cls: "s-ideia" };
  return SITS.find(s => s.k === p.sit) || SITS[2];
}
function falta(p) {
  if (!p) return "";
  if (p.doSite) return "Roteiro escrito aqui no site.";
  if (p.sit === "Postados") return p.data ? "Saiu em " + diaMes(p.data) + "." : "";
  const f = [];
  if (p.tipo === "Reels") { if (!p.video) f.push("vídeo"); if (!p.capa) f.push("capa"); }
  else if (!p.artes) f.push("arte");
  if (p.tipo !== "Stories" && !p.legenda) f.push("legenda");
  return f.length ? "Falta " + f.join(", ").replace(/, ([^,]*)$/, " e $1") + "." : "Tem tudo na pasta.";
}
const ocorre = (it, d) => it.data === d || (it.repete && d > it.data && deIso(d).getDay() === deIso(it.data).getDay());
/* O que aparece num dia: compromissos, o que já foi postado naquele dia e as peças marcadas. */
function doDia(d) {
  const out = [];
  if (S.filtro !== "posts") out.push(...S.itens.filter(i => i.cat === "comp" && ocorre(i, d)).sort((a, b) => (a.hora || "99").localeCompare(b.hora || "99")));
  if (S.filtro !== "comp") {
    out.push(...S.pecas.filter(p => p.sit === "Postados" && p.data === d && !itemDaPeca(p.id)).map(p => ({ id: "", peca: p.id, data: d, fixo: true })));
    out.push(...S.itens.filter(i => i.cat !== "comp" && i.cat !== "roteiro" && ocorre(i, d)).sort((a, b) => (a.em || 0) - (b.em || 0)));
  }
  return out;
}

/* ---------- gravação (teste no navegador, ou Firebase) ---------- */
let B;
function b64Blob(partes, mime) {
  const bytes = partes.map(s => { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; });
  return URL.createObjectURL(new Blob(bytes, { type: mime }));
}
function montarPrevia(p, docs) {
  if (p.pvT === "video") return { video: b64Blob(docs.map(d => d.dados), "video/mp4") };
  return { imgs: docs.flatMap(d => d.imgs || []) };
}
function local() {
  const K = "lastro-crono-itens", KM = "lastro-crono-modelo";
  const guardar = () => localStorage.setItem(K, JSON.stringify(S.itens));
  return {
    async iniciar() {
      try { S.itens = JSON.parse(localStorage.getItem(K) || "[]"); S.modelo = JSON.parse(localStorage.getItem(KM) || "{}"); } catch (e) { S.itens = []; }
      await new Promise(ok => { const s = document.createElement("script"); s.src = "pastas-teste.js"; s.onload = s.onerror = ok; document.head.appendChild(s); });
      const t = window.PASTAS_TESTE || { pecas: [], em: 0 };
      S.pecas = t.pecas; S.lidoEm = t.em; S.pronto = true; S.user = { nome: "Teste" }; desenhar();
    },
    salvar(it) { const k = S.itens.findIndex(i => i.id === it.id); if (k < 0) S.itens.push(it); else S.itens[k] = it; guardar(); desenhar(); },
    apagar(id) { S.itens = S.itens.filter(i => i.id !== id); guardar(); desenhar(); },
    salvarModelo(m) { S.modelo = m; localStorage.setItem(KM, JSON.stringify(m)); desenhar(); },
    async previa(p) { const docs = []; for (let k = 0; k < p.pvN; k++) docs.push(await (await fetch(`previas-teste/p-${p.id}-${k}.json`)).json()); return montarPrevia(p, docs); }
  };
}
function nuvem() {
  let db, auth;
  const carregar = src => new Promise((ok, erro) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = erro; document.head.appendChild(s); });
  function porta(html) { app.innerHTML = `<div class="porta"><img src="lastro-icone.svg" alt=""><h1>Cronograma do Lastro</h1>${html}</div>`; }
  function telaLogin(msg) {
    porta(`<p>Entre com a sua conta Google para ver e mexer no cronograma.</p>${msg ? `<p class="erro">${esc(msg)}</p>` : ""}<button class="botao forte" data-a="entrar">Entrar com Google</button>`);
  }
  function telaCodigo(msg) {
    porta(`<p>Primeira vez aqui: digite o código da equipe, que o Matheus mandou no grupo.</p>${msg ? `<p class="erro">${esc(msg)}</p>` : ""}
      <form data-f="codigo" style="display:grid;gap:10px"><input name="codigo" autocomplete="off" aria-label="Código da equipe" required><button class="botao forte">Entrar no cronograma</button></form>
      <button class="botao" data-a="sair">Usar outra conta</button>`);
  }
  function assinar() {
    db.collection("planoPastas").doc("atual").onSnapshot(s => { const d = s.exists ? s.data() : null; S.pecas = d ? d.pecas || [] : []; S.lidoEm = d ? d.em || 0 : 0; S.pronto = true; desenhar(); },
      () => { S.pronto = true; desenhar(); });
    db.collection("planoItens").onSnapshot(s => {
      const todos = s.docs.map(d => d.data());
      S.modelo = todos.find(d => d.id === "_modelo") || {}; S.itens = todos.filter(d => d.id !== "_modelo"); desenhar();
    }, () => telaCodigo("Sem acesso ao banco. Confira o código."));
  }
  const falhou = () => alert("Não consegui salvar. Confira a internet e tente de novo.");
  return {
    async iniciar() {
      try { for (const f of ["app", "auth", "firestore"]) await carregar(`https://www.gstatic.com/firebasejs/10.12.2/firebase-${f}-compat.js`); }
      catch (e) { return porta(`<p class="erro">Não consegui carregar. Confira a internet e recarregue a página.</p>`); }
      firebase.initializeApp(window.FIREBASE_CONFIG); db = firebase.firestore(); auth = firebase.auth();
      auth.onAuthStateChanged(async u => {
        if (!u) return telaLogin();
        S.user = { nome: (u.displayName || u.email || "").split(" ")[0], uid: u.uid, email: u.email };
        try { const a = await db.collection("planoAcessos").doc(u.uid).get(); if (!a.exists) return telaCodigo(); } catch (e) { return telaCodigo(); }
        assinar();
      });
    },
    entrar() {
      auth.signInWithPopup(new firebase.auth.GoogleAuthProvider()).catch(e => telaLogin(e.code === "auth/popup-blocked"
        ? "O navegador bloqueou a janela de login. Libere as janelas pop-up deste site e tente de novo." : "O login não terminou. Tente de novo."));
    },
    sair() { auth.signOut().then(() => location.reload()); },
    codigo(c) {
      db.collection("planoAcessos").doc(S.user.uid).set({ codigo: c, email: S.user.email || "", nome: S.user.nome, em: Date.now() })
        .then(assinar).catch(() => telaCodigo("Código errado. Confira com o Matheus."));
    },
    salvar(it) { db.collection("planoItens").doc(it.id).set(it).catch(falhou); },
    apagar(id) { db.collection("planoItens").doc(id).delete().catch(falhou); },
    salvarModelo(m) { db.collection("planoItens").doc("_modelo").set({ ...m, id: "_modelo" }).catch(falhou); },
    async previa(p) {
      const docs = await Promise.all(Array.from({ length: p.pvN }, (_, k) => db.collection("planoPastas").doc(`p-${p.id}-${k}`).get()));
      if (docs.some(d => !d.exists)) throw new Error("falta parte");
      return montarPrevia(p, docs.map(d => d.data()));
    }
  };
}

/* ---------- ações ---------- */
function gravar(it) { S.novo = it.id; if (it.cat !== "comp" && S.filtro === "comp") S.filtro = "tudo"; if (it.cat === "comp" && S.filtro === "posts") S.filtro = "tudo"; B.salvar(it); }
function marcarPeca(id, dia, nota, apr) {
  const velho = itemDaPeca(id), p = peca(id);
  gravar({ id: velho ? velho.id : novoId(), cat: "post", peca: id, titulo: p ? p.nome : (velho ? velho.titulo : ""), tipo: p ? TIPO1[p.tipo] : (velho ? velho.tipo : ""),
    data: dia, nota: nota != null ? nota : (velho ? velho.nota || "" : ""), aprovado: apr != null ? apr : !!(velho && velho.aprovado), em: velho ? velho.em : Date.now(), por: S.user.nome });
}
function soltar(carga, dia) {
  const [tipo, id] = carga.split(":");
  if (!dia) { if (tipo === "item") B.apagar(id); return; }
  if (tipo === "peca") return marcarPeca(id, dia);
  const it = S.itens.find(i => i.id === id); if (it && it.data !== dia) gravar({ ...it, data: dia, por: S.user.nome });
}

/* ---------- desenho ---------- */
function cartao(it) {
  const novo = it.id && it.id === S.novo ? " novo" : "";
  if (it.cat === "comp") {
    return `<div class="item comp${novo}" draggable="true" data-arr="item:${esc(it.id)}"><button class="abre" data-a="item" data-id="${esc(it.id)}">
      <b>${it.hora ? `<span class="hora">${horaCurta(it.hora)}</span> ` : ""}${esc(it.titulo)}</b><small>Compromisso${it.repete ? ", toda semana" : ""}</small>${it.nota ? `<em>${esc(it.nota)}</em>` : ""}</button></div>`;
  }
  const p = it.peca ? peca(it.peca) : null, st = it.peca ? sitDe(p) : { curto: "anotação", cls: "s-nota" };
  const nome = p ? p.nome : it.titulo, tipo = p ? TIPO1[p.tipo] : it.tipo, postado = p && p.sit === "Postados";
  const arr = it.fixo ? "" : ` draggable="true" data-arr="item:${esc(it.id)}"`;
  const abre = it.fixo ? `data-a="peca" data-id="${esc(it.peca)}"` : `data-a="item" data-id="${esc(it.id)}"`;
  // Só o que ainda vai sair tem a caixinha de "aprovado para postar"; o postado fica em verde.
  const caixa = it.fixo || postado || it.repete ? "" : `<label class="apr" title="Aprovado para postar"><input type="checkbox" data-apr="${esc(it.id)}"${it.aprovado ? " checked" : ""}><span class="so-leitor">Aprovado para postar: ${esc(nome)}</span></label>`;
  return `<div class="item ${st.cls}${novo}"${arr}><button class="abre" ${abre}><b>${postado ? `<span class="ok" title="Postado">✓</span> ` : ""}${esc(nome)}</b>
    <small><i class="pt"></i>${esc((tipo ? tipo + ", " : "") + st.curto.toLowerCase() + (it.repete ? ", toda semana" : ""))}</small>${it.nota ? `<em>${esc(it.nota)}</em>` : ""}</button>${caixa}</div>`;
}
function semana() {
  const ini = domingoDe(S.ref), hoje = hojeIso();
  let h = `<div class="semana">`;
  for (let k = 0; k < 7; k++) {
    const d = soma(ini, k), t = temaDe(k), itens = doDia(d);
    h += `<section class="dia${d === hoje ? " hoje" : ""}" style="--k:${t.cor}" data-dia="${d}">
      <header class="cab"><span class="nome">${DSEM[k]}</span><span class="num">${diaMes(d)}${d === hoje ? ", hoje" : ""}</span>
        <button class="add" data-a="anotar" data-dia="${d}" aria-label="Anotar algo em ${porExtenso(d)}" title="Anotar post ou compromisso">+</button></header>
      ${S.plano ? `<button class="plano" data-a="modelo" data-k="${k}" title="Mudar o plano de ${TODO[k]}"><b>${esc(t.tema)}</b>${t.sug.map(s => `<span>${esc(s)}</span>`).join("")}</button>` : ""}
      <div class="lista">${itens.map(cartao).join("") || `<p class="oco">Arraste uma peça para cá</p>`}</div>
    </section>`;
  }
  return h + `</div>`;
}
function mes() {
  const r = deIso(S.ref), m = r.getMonth(), ini = domingoDe(iso(new Date(r.getFullYear(), m, 1))), hoje = hojeIso();
  const fim = new Date(r.getFullYear(), m + 1, 0), linhas = Math.ceil((new Date(r.getFullYear(), m, 1).getDay() + fim.getDate()) / 7);
  let h = `<div class="mes">` + DSEM.map((n, k) => { const t = temaDe(k); return `<button class="dsem" style="--k:${t.cor}" data-a="modelo" data-k="${k}" title="Mudar o tema, a cor e o plano de ${TODO[k]}"><b>${n}</b><span>${esc(t.tema)}</span></button>`; }).join("");
  for (let k = 0; k < linhas * 7; k++) {
    const d = soma(ini, k), dt = deIso(d), fora = dt.getMonth() !== m;
    h += `<div class="cel${fora ? " fora" : ""}${d === hoje ? " hoje" : ""}" style="--k:${temaDe(dt.getDay()).cor}" data-dia="${d}">
      <button class="n" data-a="irsemana" data-dia="${d}" aria-label="Abrir a semana de ${porExtenso(d)}"><span>${dt.getDate()}</span></button>
      <div class="lista">${doDia(d).map(cartao).join("")}</div></div>`;
  }
  const vistos = new Set(), leg = [];
  for (const k of [1, 2, 3, 4, 5, 6, 0]) { const t = temaDe(k), ch = t.cor + t.tema; if (!vistos.has(ch)) { vistos.add(ch); leg.push(t); } }
  return h + `</div><div class="legenda">` + leg.map(t => `<span style="--k:${t.cor}"><i></i>${esc(t.tema)}</span>`).join("") + `</div>`;
}
function acervo() {
  const q = S.busca.trim().toLowerCase();
  const todas = S.pecas.concat(rots());
  const conta = k => todas.filter(p => p.sit === k).length;
  let lista = todas.filter(p => p.sit === S.sit && (!S.tipo || p.tipo === S.tipo) && (!q || p.nome.toLowerCase().includes(q)));
  if (S.sit === "Postados") lista.sort((a, b) => (b.data || "").localeCompare(a.data || ""));
  else lista.sort((a, b) => (itemDaPeca(a.id) ? 1 : 0) - (itemDaPeca(b.id) ? 1 : 0) || a.nome.localeCompare(b.nome, "pt"));
  const linhas = lista.map(p => {
    const it = itemDaPeca(p.id), post = p.sit === "Postados";
    return `<button class="peca${it ? " marcada" : ""}"${post ? "" : ` draggable="true" data-arr="peca:${esc(p.id)}"`} data-a="peca" data-id="${esc(p.id)}">
      ${p.mini ? `<img class="mini" src="${p.mini}" alt="">` : `<span class="mini">${esc(TIPO1[p.tipo].slice(0, 1))}</span>`}
      <span><b>${post ? `<span class="ok">✓</span> ` : ""}${esc(p.nome)}</b><small>${it && !post ? "Marcado para " + porExtenso(it.data) : esc(TIPO1[p.tipo]) + ". " + esc(falta(p))}</small></span></button>`;
  }).join("");
  return `<aside class="acervo" data-solta="acervo">
    <div class="cabac"><h2>O que temos</h2><button class="botao peq" data-a="roteiro" title="Escrever um roteiro novo aqui no site">Escrever roteiro</button></div>
    <label class="procura"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5 14 14"/></svg>
      <input class="busca" type="search" placeholder="Procurar pelo nome…" value="${esc(S.busca)}" aria-label="Procurar peça pelo nome"></label>
    <div class="grupo"><span class="rot">Situação</span>
      <div class="filtros">${SITS.map(s => `<button data-a="sit" data-v="${esc(s.k)}" aria-pressed="${S.sit === s.k}">${s.rot} <span>${conta(s.k)}</span></button>`).join("")}</div></div>
    <div class="grupo"><span class="rot">Tipo de post</span>
      <div class="filtros tipos">${["", "Reels", "Carrosséis", "Posts", "Stories"].map(t => `<button data-a="tipo" data-v="${esc(t)}" aria-pressed="${S.tipo === t}">${t || "Tudo"}</button>`).join("")}</div></div>
    <div id="pecas">${linhas || `<p class="vazio">${S.pecas.length ? "Nenhuma peça aqui com esse filtro." : "A lista das pastas ainda não chegou. Ela vem do computador do Matheus."}</p>`}</div>
  </aside>`;
}
function avisoPastas() {
  if (!S.lidoEm) return `<span class="aviso ruim">A lista das pastas ainda não foi enviada pelo computador do Matheus.</span>`;
  const d = new Date(S.lidoEm), velho = Date.now() - S.lidoEm > 26 * 3600e3;
  const quando = (iso(d) === hojeIso() ? "hoje" : "em " + diaMes(iso(d))) + " às " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  return `<span class="aviso${velho ? " ruim" : ""}">Pastas conferidas ${quando}${velho ? ". O computador do Matheus está desligado ou sem internet." : "."}${TESTE ? " Modo de teste." : ""}</span>`;
}
function periodo() {
  const r = deIso(S.ref);
  if (S.vista === "mes") return MESES[r.getMonth()] + " de " + r.getFullYear();
  const a = deIso(domingoDe(S.ref)), b = deIso(soma(domingoDe(S.ref), 6));
  return a.getDate() + (a.getMonth() !== b.getMonth() ? " de " + MESES[a.getMonth()] : "") + " a " + b.getDate() + " de " + MESES[b.getMonth()];
}
const seg = (a, atual, ops) => ops.map(([v, r]) => `<button data-a="${a}" data-v="${v}" aria-pressed="${atual === v}">${r}</button>`).join("");
function desenhar() {
  if (!S.pronto) return;
  const rolo = (document.querySelector(".acervo") || {}).scrollTop || 0, foco = document.activeElement && document.activeElement.classList.contains("busca");
  document.body.dataset.aba = S.aba;
  app.innerHTML = `<header class="topo">
      <div class="marca"><img src="lastro-icone.svg" alt=""><h1 translate="no">Cronograma do Lastro</h1></div>
      <div class="abas">${seg("aba", S.aba, [["crono", "Cronograma"], ["acervo", "O que temos"]])}</div>
      <div class="troca" role="group" aria-label="O que mostrar">${seg("filtro", S.filtro, [["tudo", "Posts e compromissos"], ["posts", "Só posts"], ["comp", "Só compromissos"]])}</div>
      <div class="direita">
        <div class="troca">${seg("vista", S.vista, [["semana", "Semana"], ["mes", "Mês"]])}</div>
        <div class="nav"><button data-a="volta" aria-label="Anterior">‹</button><button class="hoje" data-a="hoje">Hoje</button><button data-a="vai" aria-label="Próximo">›</button></div>
        <span class="periodo">${periodo()}</span>
      </div>
      <div class="linha2">${avisoPastas()}${S.vista === "semana" ? `<button class="liga" data-a="plano" aria-pressed="${S.plano}">${S.plano ? "Esconder" : "Mostrar"} o plano de cada dia</button>` : ""}</div>
    </header>
    <div class="corpo">${acervo()}<main class="quadro">${S.vista === "mes" ? mes() : semana()}</main></div>`;
  const ac = document.querySelector(".acervo"); if (ac) ac.scrollTop = rolo;
  if (foco) { const b = document.querySelector(".busca"); b.focus(); b.setSelectionRange(b.value.length, b.value.length); }
  S.novo = "";
}

/* ---------- janelas ---------- */
let blobAberto = "";
function mostrar(html) { soltarBlob(); if (dlg.open) dlg.close(); dlg.innerHTML = html; dlg.showModal(); }
const campoApr = it => `<label class="marca-linha so-post"><input type="checkbox" name="aprovado"${it && it.aprovado ? " checked" : ""}> Aprovado para postar</label>`;
const campoDia = (dia, nota) => `<label>Dia<input type="date" name="data" required value="${dia}"></label>
  <label>Anotação (opcional)<input name="nota" maxlength="140" value="${esc(nota || "")}" placeholder="Ex.: postar às 18h"></label>`;
function abrir(o) {   // o = { peca } | { item } | { dia } (anotação nova)
  const it = o.item ? S.itens.find(i => i.id === o.item) : (o.peca ? itemDaPeca(o.peca) : null);
  const p = o.peca ? peca(o.peca) : (it && it.peca ? peca(it.peca) : null);
  if (p && p.doSite) return abrirRoteiro(p.rid);
  const livre = !p && !(it && it.peca);
  const dia = it ? it.data : (o.dia || (S.vista === "semana" ? domingoDe(S.ref) : hojeIso()));
  const acoes = (salvar) => `<div class="acoes">${salvar ? `<button class="botao forte" value="salvar">${salvar}</button>` : ""}
      ${it ? `<button class="botao" value="tirar" formnovalidate>Tirar do cronograma</button>` : ""}<button class="botao" value="fechar" formnovalidate>Fechar</button></div>`;
  if (livre) {
    const comp = it ? it.cat === "comp" : false;
    return mostrar(`<form class="jan" method="dialog" data-f="livre" data-item="${esc(it ? it.id : "")}" data-kind="${comp ? "comp" : "post"}">
      <h2>${it ? (comp ? "Compromisso" : "Anotação de post") : "Anotar em " + porExtenso(dia)}</h2>
      <label>O que é<select name="kind"><option value="post"${comp ? "" : " selected"}>Anotação de post</option><option value="comp"${comp ? " selected" : ""}>Compromisso do clube</option></select></label>
      <label>Nome<input name="titulo" required maxlength="120" value="${esc(it ? it.titulo : "")}" placeholder="Ex.: caixinha de perguntas, intervisão"></label>
      <label class="so-post">Tipo<select name="tipo">${TIPOS_LIVRES.map(t => `<option${it && it.tipo === t ? " selected" : ""}>${t}</option>`).join("")}</select></label>
      <label class="so-comp">Horário (opcional)<input type="time" name="hora" value="${esc(it ? it.hora || "" : "")}"></label>
      <label class="marca-linha"><input type="checkbox" name="repete"${it && it.repete ? " checked" : ""}> Repete toda semana, a partir deste dia</label>
      ${campoDia(dia, it && it.nota)}${campoApr(it)}${acoes(it ? "Salvar" : "Pôr no cronograma")}</form>`);
  }
  const st = sitDe(p), postado = p && p.sit === "Postados";
  const ver = p && p.pvN ? `<div class="previa"><button type="button" class="botao" data-p="${esc(p.id)}">${p.pvT === "video" ? "Ver o vídeo aqui" : "Ver as artes aqui"}</button></div>` : "";
  mostrar(`<form class="jan ${st.cls}" method="dialog" data-f="peca" data-item="${esc(it ? it.id : "")}" data-peca="${esc(p ? p.id : it.peca)}">
    <div class="cabj">${p && p.mini ? `<img class="capa-g" src="${p.mini}" alt="">` : ""}<div><h2>${esc(p ? p.nome : it.titulo)}</h2>
      <p class="sit"><i class="pt"></i>${esc(p ? TIPO1[p.tipo] + ", " + st.curto.toLowerCase() : "A pasta desta peça não foi encontrada")}</p>
      <p>${esc(p ? falta(p) : "Ela pode ter mudado de nome no OneDrive.")}</p></div></div>
    ${ver}
    ${p ? `<p class="onde">Pasta: 2 - Posts › Instagram › ${esc(p.sit)} › ${esc(p.tipo)} › ${esc((p.data ? p.data + " " : "") + p.nome)}</p>` : ""}
    ${postado ? "" : campoDia(dia, it && it.nota) + campoApr(it)}${acoes(postado ? "" : (it ? "Salvar" : "Pôr no cronograma"))}</form>`);
}
function abrirRoteiro(rid) {
  const r = rid ? S.itens.find(i => i.id === rid) : null, ag = r ? itemDaPeca("rot-" + r.id) : null;
  mostrar(`<form class="jan larga" method="dialog" data-f="roteiro" data-item="${esc(r ? r.id : "")}">
    <h2>${r ? "Roteiro" : "Escrever roteiro"}</h2>
    <label>Nome do post<input name="titulo" required maxlength="120" value="${esc(r ? r.titulo : "")}" placeholder="Ex.: O que você faria - Fila do banco"></label>
    <label>Tipo<select name="tipo">${Object.keys(TIPO1).map(t => `<option value="${t}"${r && r.tipo === t ? " selected" : ""}>${TIPO1[t]}</option>`).join("")}</select></label>
    <label>Roteiro<textarea name="texto" rows="12" maxlength="20000" placeholder="As falas, as cenas ou o texto de cada slide.">${esc(r ? r.texto : "")}</textarea></label>
    <label>Dia para sair (opcional)<input type="date" name="data" value="${ag ? ag.data : ""}"></label>
    <p class="onde">${r && r.por ? "Escrito por " + esc(r.por) + ". " : ""}O roteiro fica guardado no site, em Só roteiro. Ele ainda não vira pasta no OneDrive.</p>
    <div class="acoes"><button class="botao forte" value="salvar">Salvar roteiro</button>${r ? `<button class="botao" value="apagar" formnovalidate>Apagar roteiro</button>` : ""}<button class="botao" value="fechar" formnovalidate>Fechar</button></div></form>`);
}
function abrirModelo(k) {
  const t = temaDe(k);
  mostrar(`<form class="jan" method="dialog" data-f="modelo" data-k="${k}">
    <h2>Plano de ${TODO[k]}</h2>
    <label>Tema do dia<input name="tema" required maxlength="60" value="${esc(t.tema)}"></label>
    <fieldset class="cores"><legend>Cor do dia</legend>${PALETA.map(([c, n]) => `<label title="${n}"><input type="radio" name="cor" value="${c}"${c === t.cor ? " checked" : ""}><i style="background:${c}"></i><span class="so-leitor">${n}</span></label>`).join("")}</fieldset>
    <label>O que postar neste dia (uma linha para cada coisa)<textarea name="sug" rows="4" maxlength="400">${esc(t.sug.join("\n"))}</textarea></label>
    <div class="acoes"><button class="botao forte" value="salvar">Salvar</button>${t.mudou ? `<button class="botao" value="padrao" formnovalidate>Voltar ao plano original</button>` : ""}<button class="botao" value="fechar" formnovalidate>Fechar</button></div></form>`);
}
function soltarBlob() { if (blobAberto) { URL.revokeObjectURL(blobAberto); blobAberto = ""; } }
function fechar() { const v = dlg.querySelector("video"); if (v) v.pause(); if (dlg.open) dlg.close(); soltarBlob(); }
dlg.addEventListener("cancel", soltarBlob);
// O botão apertado decide o que fazer; não depende do aviso de "fechou" do navegador, que pode atrasar.
dlg.addEventListener("submit", e => {
  e.preventDefault();
  const f = e.target, v = e.submitter ? e.submitter.value : "salvar";
  const fd = new FormData(f), tipo = f.dataset.f, id = f.dataset.item;
  fechar();
  if (v === "fechar") return;
  if (tipo === "modelo") {
    const m = { ...S.modelo }; delete m.id;
    if (v === "padrao") delete m["d" + f.dataset.k]; else m["d" + f.dataset.k] = { tema: (fd.get("tema") || "").trim(), cor: fd.get("cor") || "", sug: (fd.get("sug") || "").trim() };
    return B.salvarModelo(m);
  }
  if (tipo === "roteiro") {
    const ag = id ? itemDaPeca("rot-" + id) : null;
    if (v === "apagar") { if (!confirm("Apagar este roteiro? Não dá para desfazer.")) return; if (ag) B.apagar(ag.id); return B.apagar(id); }
    const velho = S.itens.find(i => i.id === id), rid = id || novoId(), dia = fd.get("data"), titulo = (fd.get("titulo") || "").trim(), tp = fd.get("tipo");
    B.salvar({ id: rid, cat: "roteiro", titulo, tipo: tp, texto: fd.get("texto") || "", em: velho ? velho.em : Date.now(), por: velho ? velho.por : S.user.nome, mudou: Date.now() });
    if (dia) gravar({ id: ag ? ag.id : novoId(), cat: "post", peca: "rot-" + rid, titulo, tipo: TIPO1[tp], data: dia, nota: ag ? ag.nota || "" : "", aprovado: !!(ag && ag.aprovado), em: ag ? ag.em : Date.now(), por: S.user.nome });
    else if (ag) B.apagar(ag.id);
    S.sit = "Ideias"; S.tipo = ""; return desenhar();
  }
  if (v === "tirar") return id && B.apagar(id);
  const data = fd.get("data"); if (!data) return;
  const nota = (fd.get("nota") || "").trim();
  if (tipo === "peca") return marcarPeca(f.dataset.peca, data, nota, !!fd.get("aprovado"));
  const velho = S.itens.find(i => i.id === id), base = { id: id || novoId(), peca: "", titulo: (fd.get("titulo") || "").trim(), data, nota, em: velho ? velho.em : Date.now(), por: S.user.nome };
  if (fd.get("kind") === "comp") gravar({ ...base, cat: "comp", tipo: "", hora: fd.get("hora") || "", repete: !!fd.get("repete") });
  else gravar({ ...base, cat: "post", tipo: fd.get("tipo") || "Outro", aprovado: !!fd.get("aprovado"), repete: !!fd.get("repete") });
});
dlg.addEventListener("change", e => { if (e.target.name === "kind") e.target.form.dataset.kind = e.target.value; });
dlg.addEventListener("click", e => {
  if (e.target === dlg) return fechar();
  const b = e.target.closest("[data-p]"); if (!b) return;
  const p = peca(b.dataset.p), caixa = b.parentElement; caixa.innerHTML = `<p class="onde">Carregando…</p>`;
  B.previa(p).then(r => {
    if (r.video) { blobAberto = r.video; caixa.innerHTML = `<video src="${r.video}" controls playsinline autoplay></video><p class="onde">Prévia leve, com imagem reduzida. O arquivo original está na pasta.</p>`; }
    else caixa.innerHTML = `<div class="tira">${r.imgs.map((s, i) => `<img src="${s}" alt="Arte ${i + 1}">`).join("")}</div>`;
  }).catch(() => { caixa.innerHTML = `<p class="onde">Não consegui carregar a prévia agora.</p>`; });
});

/* ---------- cliques, busca e arrastar ---------- */
document.addEventListener("click", e => {
  const b = e.target.closest("[data-a]"); if (!b || dlg.contains(b)) return;
  const a = b.dataset.a, v = b.dataset.v;
  if (a === "entrar") return B.entrar();
  if (a === "sair") return B.sair();
  if (a === "peca") return abrir({ peca: b.dataset.id });
  if (a === "item") return abrir({ item: b.dataset.id });
  if (a === "anotar") return abrir({ dia: b.dataset.dia });
  if (a === "modelo") return abrirModelo(Number(b.dataset.k));
  if (a === "roteiro") return abrirRoteiro("");
  if (a === "vista") S.vista = v;
  else if (a === "filtro") S.filtro = v;
  else if (a === "plano") S.plano = !S.plano;
  else if (a === "aba") S.aba = v;
  else if (a === "sit") S.sit = v;
  else if (a === "tipo") S.tipo = v;
  else if (a === "hoje") S.ref = hojeIso();
  else if (a === "irsemana") { S.ref = b.dataset.dia; S.vista = "semana"; }
  else if (a === "volta" || a === "vai") {
    const s = a === "vai" ? 1 : -1;
    if (S.vista === "semana") S.ref = soma(S.ref, 7 * s); else { const d = deIso(S.ref); S.ref = iso(new Date(d.getFullYear(), d.getMonth() + s, 1)); }
  } else return;
  guardarUi(); desenhar();
});
// A caixinha do cartão marca ou desmarca "aprovado para postar" na hora, sem abrir a janela.
document.addEventListener("change", e => {
  const id = e.target.dataset && e.target.dataset.apr; if (!id) return;
  const it = S.itens.find(i => i.id === id); if (it) B.salvar({ ...it, aprovado: e.target.checked, por: S.user.nome });
});
document.addEventListener("submit", e => { const f = e.target; if (f.dataset.f === "codigo") { e.preventDefault(); B.codigo(new FormData(f).get("codigo").trim()); } });
document.addEventListener("input", e => { if (e.target.classList.contains("busca")) { S.busca = e.target.value; desenhar(); } });

let carga = "";
const alvoDe = el => el.closest && el.closest("[data-dia], [data-solta]");
const limpar = () => document.querySelectorAll(".alvo").forEach(x => x.classList.remove("alvo"));
document.addEventListener("dragstart", e => {
  const c = e.target.closest && e.target.closest("[data-arr]"); if (!c) return;
  carga = c.dataset.arr; e.dataTransfer.setData("text/plain", carga); e.dataTransfer.effectAllowed = "move";
  document.body.classList.add("arrastando"); c.classList.add("indo");
});
document.addEventListener("dragover", e => { const al = carga && alvoDe(e.target); if (!al) return; if (al.dataset.solta && !carga.startsWith("item:")) return; e.preventDefault(); if (!al.classList.contains("alvo")) { limpar(); al.classList.add("alvo"); } });
document.addEventListener("drop", e => { const al = carga && alvoDe(e.target); limpar(); document.body.classList.remove("arrastando"); if (!al) return; e.preventDefault(); const c = carga; carga = ""; soltar(c, al.dataset.dia || ""); });
document.addEventListener("dragend", () => { carga = ""; limpar(); document.body.classList.remove("arrastando"); document.querySelectorAll(".indo").forEach(x => x.classList.remove("indo")); });

window.__crono = { S, soltar, desenhar, fechar };   // usado só nos testes
B = TESTE ? local() : nuvem();
B.iniciar();
})();
