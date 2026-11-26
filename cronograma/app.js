/* Cronograma do Lastro. Uma página só: o que existe nas pastas do OneDrive (lista mandada pelo computador
   do Matheus) e os dias em que cada peça vai sair (guardados no Firebase, vistos por todas ao mesmo tempo).
   No computador (localhost ou arquivo) roda em modo de teste: nada vai para o banco, os dias ficam só no navegador. */
(() => {
"use strict";

// Tema e sugestão de cada dia da semana (0 = domingo). Fonte: a tabela "Cronograma do Instagram".
const TEMAS = [
  { cor: "#2F5D50", tema: "Humor para o público geral", sug: ["Reel gravado: “Trend da terapia”", "Stories: bastidores da semana"] },
  { cor: "#6E1E2B", tema: "Prática clínica", sug: ["Reel animado: “O que você faria?”", "Stories: intervisão (foto, reflexões e link)"] },
  { cor: "#1E3F4F", tema: "Ciência e PBE", sug: ["Reel animado: “Parabéns, você descobriu o X”", "Feed: carrossel do básico da PBE", "Stories: grupo de estudo"] },
  { cor: "#A9502E", tema: "Literatura e cinema", sug: ["Reel animado: “Cena de livro/filme”", "Feed: recomendação do Clube do Livro", "Stories: Revista Crivo"] },
  { cor: "#4B2A4F", tema: "Técnicas da TCC", sug: ["Reel animado: “Série Pensamento Automático”", "Stories: caixinha de perguntas"] },
  { cor: "#8A6416", tema: "Saúde mental para todos", sug: ["Reel animado: “Parabéns, você descobriu o X”", "Stories: agenda da próxima semana"] },
  { cor: "#2F5D50", tema: "Humor para o público geral", sug: ["Reel gravado: “Esquete de comédia”", "Stories: enquete ou quiz"] }
];
const DSEM = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const DCUR = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const SITS = [
  { k: "Aprovados para Postar", rot: "Prontos", curto: "Pronto para postar", cls: "s-pronto" },
  { k: "Em Construção", rot: "Em construção", curto: "Em construção", cls: "s-obra" },
  { k: "Ideias", rot: "Só roteiro", curto: "Só roteiro", cls: "s-ideia" }
];
const TIPO1 = { Reels: "Reel", "Carrosséis": "Carrossel", Stories: "Stories" };
const TIPOS_LIVRES = ["Reel", "Carrossel", "Post", "Stories", "Outro"];

const TESTE = location.protocol === "file:" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname) || /[?&]teste\b/.test(location.search);
const app = document.getElementById("app"), dlg = document.getElementById("dlg");
const S = { pecas: [], itens: [], lidoEm: 0, pronto: false, vista: "semana", ref: hojeIso(), sit: SITS[0].k, tipo: "", busca: "", aba: "crono", user: null };

/* ---------- datas ---------- */
function iso(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
function deIso(s) { const [a, m, d] = s.split("-").map(Number); return new Date(a, m - 1, d); }
function hojeIso() { return iso(new Date()); }
function soma(s, n) { const d = deIso(s); d.setDate(d.getDate() + n); return iso(d); }
function domingoDe(s) { return soma(s, -deIso(s).getDay()); }
function diaMes(s) { const d = deIso(s); return String(d.getDate()).padStart(2, "0") + "/" + String(d.getMonth() + 1).padStart(2, "0"); }
function porExtenso(s) { const d = deIso(s); return DCUR[d.getDay()] + " " + diaMes(s); }
function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function novoId() { return "i" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

/* ---------- leitura do estado ---------- */
const peca = id => S.pecas.find(p => p.id === id);
const itemDaPeca = id => S.itens.find(i => i.peca === id);
function sitDe(p) {
  if (!p) return { curto: "Pasta não encontrada", cls: "s-ideia" };
  if (p.sit === "Postados") return { curto: "Postado" + (p.data ? " em " + diaMes(p.data) : ""), cls: "s-postado" };
  return SITS.find(s => s.k === p.sit) || SITS[2];
}
function falta(p) {
  if (!p || p.sit === "Postados") return "";
  const f = [];
  if (p.tipo === "Reels") { if (!p.video) f.push("vídeo"); if (!p.capa) f.push("capa"); }
  else if (!p.artes) f.push("arte");
  if (p.tipo !== "Stories" && !p.legenda) f.push("legenda");
  return f.length ? "Falta " + f.join(", ").replace(/, ([^,]*)$/, " e $1") + "." : "Tem tudo na pasta.";
}
/* O que aparece em cada dia: os itens marcados e, sem repetir, o que já foi postado naquele dia. */
function doDia(d) {
  const marc = S.itens.filter(i => i.data === d).sort((a, b) => (a.em || 0) - (b.em || 0));
  const post = S.pecas.filter(p => p.sit === "Postados" && p.data === d && !itemDaPeca(p.id)).map(p => ({ id: "", peca: p.id, data: d, fixo: true }));
  return post.concat(marc);
}

/* ---------- gravação (teste no navegador, ou Firebase) ---------- */
let B;
function local() {
  const K = "lastro-crono-itens";
  const guardar = () => localStorage.setItem(K, JSON.stringify(S.itens));
  return {
    async iniciar() {
      try { S.itens = JSON.parse(localStorage.getItem(K) || "[]"); } catch (e) { S.itens = []; }
      await new Promise(ok => { const s = document.createElement("script"); s.src = "pastas-teste.js"; s.onload = s.onerror = ok; document.head.appendChild(s); });
      const t = window.PASTAS_TESTE || { pecas: [], em: 0 };
      S.pecas = t.pecas; S.lidoEm = t.em; S.pronto = true; S.user = { nome: "Teste" }; desenhar();
    },
    salvar(it) { const k = S.itens.findIndex(i => i.id === it.id); if (k < 0) S.itens.push(it); else S.itens[k] = it; guardar(); desenhar(); },
    apagar(id) { S.itens = S.itens.filter(i => i.id !== id); guardar(); desenhar(); }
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
    db.collection("planoItens").onSnapshot(s => { S.itens = s.docs.map(d => d.data()); desenhar(); }, () => telaCodigo("Sem acesso ao banco. Confira o código."));
  }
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
    salvar(it) { db.collection("planoItens").doc(it.id).set(it).catch(() => alert("Não consegui salvar. Confira a internet.")); },
    apagar(id) { db.collection("planoItens").doc(id).delete().catch(() => alert("Não consegui tirar. Confira a internet.")); }
  };
}

/* ---------- ações ---------- */
function marcarPeca(id, dia, nota) {
  const velho = itemDaPeca(id), p = peca(id);
  B.salvar({ id: velho ? velho.id : novoId(), peca: id, titulo: p ? p.nome : (velho ? velho.titulo : ""), tipo: p ? TIPO1[p.tipo] : (velho ? velho.tipo : ""),
    data: dia, nota: nota != null ? nota : (velho ? velho.nota || "" : ""), em: velho ? velho.em : Date.now(), por: S.user.nome });
}
function moverItem(id, dia) { const it = S.itens.find(i => i.id === id); if (it && it.data !== dia) B.salvar({ ...it, data: dia, por: S.user.nome }); }
function soltar(carga, dia) {
  const [tipo, id] = carga.split(":");
  if (!dia) { if (tipo === "item") B.apagar(id); return; }
  if (tipo === "peca") marcarPeca(id, dia); else if (tipo === "item") moverItem(id, dia);
}

/* ---------- desenho ---------- */
function cartao(it) {
  const p = it.peca ? peca(it.peca) : null, st = it.peca ? sitDe(p) : { curto: it.tipo || "Anotação", cls: "s-ideia" };
  const nome = p ? p.nome : it.titulo, tipo = p ? TIPO1[p.tipo] : it.tipo;
  const arr = it.fixo ? "" : ` draggable="true" data-arr="item:${esc(it.id)}"`;
  const abre = it.fixo ? `data-a="peca" data-id="${esc(it.peca)}"` : `data-a="item" data-id="${esc(it.id)}"`;
  return `<button class="item ${st.cls}" ${abre}${arr}><b>${esc(nome)}</b><small>${esc(it.peca ? tipo + ", " + st.curto.toLowerCase() : st.curto)}</small>${it.nota ? `<em>${esc(it.nota)}</em>` : ""}</button>`;
}
function semana() {
  const ini = domingoDe(S.ref), hoje = hojeIso();
  let h = `<div class="semana">`;
  for (let k = 0; k < 7; k++) {
    const d = soma(ini, k), t = TEMAS[k];
    h += `<section class="dia${d === hoje ? " hoje" : ""}" style="--k:${t.cor}" data-dia="${d}">
      <div class="cab">${DSEM[k]} <span>${diaMes(d)}${d === hoje ? ", hoje" : ""}</span></div>
      <p class="tema">${esc(t.tema)}</p>
      <div class="sug">${t.sug.map(s => `<p>${esc(s)}</p>`).join("")}</div>
      <div class="lista">${doDia(d).map(cartao).join("")}<button class="mais" data-a="anotar" data-dia="${d}">Anotar algo neste dia</button></div>
    </section>`;
  }
  return h + `</div>`;
}
function mes() {
  const r = deIso(S.ref), m = r.getMonth(), ini = domingoDe(iso(new Date(r.getFullYear(), m, 1))), hoje = hojeIso();
  const fim = new Date(r.getFullYear(), m + 1, 0), linhas = Math.ceil((new Date(r.getFullYear(), m, 1).getDay() + fim.getDate()) / 7);
  let h = `<div class="mes">` + DSEM.map(n => `<div class="dsem">${n.slice(0, 3)}</div>`).join("");
  for (let k = 0; k < linhas * 7; k++) {
    const d = soma(ini, k), dt = deIso(d), fora = dt.getMonth() !== m;
    h += `<div class="cel${fora ? " fora" : ""}${d === hoje ? " hoje" : ""}" style="--k:${TEMAS[dt.getDay()].cor}" data-dia="${d}">
      <button class="n" data-a="irsemana" data-dia="${d}" aria-label="Abrir a semana de ${porExtenso(d)}">${dt.getDate()}</button>
      <div class="lista">${doDia(d).map(cartao).join("")}</div></div>`;
  }
  h += `</div><div class="legenda">` + [1, 2, 3, 4, 5, 6].map(k => `<span style="--k:${TEMAS[k].cor}"><i></i>${esc(TEMAS[k].tema)}${k === 6 ? " (sábado e domingo)" : ""}</span>`).join("") + `</div>`;
  return h;
}
function acervo() {
  const q = S.busca.trim().toLowerCase();
  const conta = k => S.pecas.filter(p => p.sit === k).length;
  let lista = S.pecas.filter(p => p.sit === S.sit && (!S.tipo || p.tipo === S.tipo) && (!q || p.nome.toLowerCase().includes(q)));
  lista.sort((a, b) => (itemDaPeca(a.id) ? 1 : 0) - (itemDaPeca(b.id) ? 1 : 0) || a.nome.localeCompare(b.nome, "pt"));
  const linhas = lista.map(p => {
    const it = itemDaPeca(p.id);
    return `<button class="peca${it ? " marcada" : ""}" draggable="true" data-arr="peca:${esc(p.id)}" data-a="peca" data-id="${esc(p.id)}">
      ${p.mini ? `<img class="mini" src="${p.mini}" alt="">` : `<span class="mini">${esc(TIPO1[p.tipo].slice(0, 1))}</span>`}
      <span><b>${esc(p.nome)}</b><small>${it ? "Marcado para " + porExtenso(it.data) : esc(TIPO1[p.tipo]) + ". " + esc(falta(p))}</small></span></button>`;
  }).join("");
  return `<aside class="acervo" data-solta="acervo">
    <h2>O que temos</h2>
    <div class="filtros">${SITS.map(s => `<button data-a="sit" data-v="${esc(s.k)}" aria-pressed="${S.sit === s.k}">${s.rot} (${conta(s.k)})</button>`).join("")}</div>
    <div class="filtros">${["", "Reels", "Carrosséis", "Stories"].map(t => `<button data-a="tipo" data-v="${esc(t)}" aria-pressed="${S.tipo === t}">${t || "Tudo"}</button>`).join("")}</div>
    <input class="busca" type="search" placeholder="Procurar pelo nome…" value="${esc(S.busca)}" aria-label="Procurar peça pelo nome">
    <div id="pecas">${linhas || `<p class="vazio">${S.pecas.length ? "Nenhuma peça aqui com esse filtro." : "A lista das pastas ainda não chegou. Ela vem do computador do Matheus."}</p>`}</div>
  </aside>`;
}
function avisoPastas() {
  if (!S.lidoEm) return `<p class="aviso ruim">A lista das pastas ainda não foi enviada pelo computador do Matheus.</p>`;
  const d = new Date(S.lidoEm), velho = Date.now() - S.lidoEm > 26 * 3600e3;
  const quando = (iso(d) === hojeIso() ? "hoje" : "em " + diaMes(iso(d))) + " às " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  return `<p class="aviso${velho ? " ruim" : ""}">Pastas do OneDrive lidas ${quando}${velho ? ". O computador do Matheus está desligado ou sem internet." : "."}${TESTE ? " Modo de teste: o que você marcar fica só neste navegador." : ""}</p>`;
}
function periodo() {
  const r = deIso(S.ref);
  if (S.vista === "mes") return MESES[r.getMonth()] + " de " + r.getFullYear();
  const a = deIso(domingoDe(S.ref)), b = deIso(soma(domingoDe(S.ref), 6));
  return a.getDate() + (a.getMonth() !== b.getMonth() ? " de " + MESES[a.getMonth()] : "") + " a " + b.getDate() + " de " + MESES[b.getMonth()];
}
function desenhar() {
  if (!S.pronto) return;
  const rolo = (document.querySelector(".acervo") || {}).scrollTop || 0, foco = document.activeElement && document.activeElement.classList.contains("busca");
  document.body.dataset.aba = S.aba;
  app.innerHTML = `<header class="topo">
      <img src="lastro-icone.svg" alt=""><h1 translate="no">Cronograma do Lastro</h1>
      <div class="abas"><button data-a="aba" data-v="crono" aria-pressed="${S.aba === "crono"}">Cronograma</button><button data-a="aba" data-v="acervo" aria-pressed="${S.aba === "acervo"}">O que temos</button></div>
      <div class="troca"><button data-a="vista" data-v="semana" aria-pressed="${S.vista === "semana"}">Semana</button><button data-a="vista" data-v="mes" aria-pressed="${S.vista === "mes"}">Mês</button></div>
      <div class="nav"><button data-a="volta" aria-label="Anterior">‹</button><button class="hoje" data-a="hoje">Hoje</button><button data-a="vai" aria-label="Próximo">›</button></div>
      <span class="periodo">${periodo()}</span>
      ${avisoPastas()}
    </header>
    <div class="corpo">${acervo()}<main class="quadro">${S.vista === "mes" ? mes() : semana()}</main></div>`;
  const ac = document.querySelector(".acervo"); if (ac) ac.scrollTop = rolo;
  if (foco) { const b = document.querySelector(".busca"); b.focus(); b.setSelectionRange(b.value.length, b.value.length); }
}

/* ---------- janela de uma peça, de um item ou de uma anotação ---------- */
function abrir(o) {   // o = { peca } | { item } | { dia } (anotação nova)
  const it = o.item ? S.itens.find(i => i.id === o.item) : (o.peca ? itemDaPeca(o.peca) : null);
  const p = o.peca ? peca(o.peca) : (it && it.peca ? peca(it.peca) : null);
  const livre = !p && !(it && it.peca);
  const st = p ? sitDe(p) : null, postado = p && p.sit === "Postados";
  const dia = it ? it.data : (o.dia || (S.vista === "semana" ? domingoDe(S.ref) : hojeIso()));
  let h = `<form class="jan ${st ? st.cls : ""}" method="dialog" data-f="janela" data-item="${esc(it ? it.id : "")}" data-peca="${esc(p ? p.id : (it ? it.peca || "" : ""))}">`;
  if (livre) {
    h += `<h2>${it ? "Anotação" : "Anotar algo neste dia"}</h2>
      <label>O que é<input name="titulo" required maxlength="120" value="${esc(it ? it.titulo : "")}" placeholder="Ex.: caixinha de perguntas"></label>
      <label>Tipo<select name="tipo">${TIPOS_LIVRES.map(t => `<option${it && it.tipo === t ? " selected" : ""}>${t}</option>`).join("")}</select></label>`;
  } else {
    h += `<div>${p && p.mini ? `<img class="capa-g" src="${p.mini}" alt="">` : ""}<h2>${esc(p ? p.nome : it.titulo)}</h2>
      <p class="sit">${esc(p ? TIPO1[p.tipo] + ", " + st.curto.toLowerCase() : "A pasta desta peça não foi encontrada")}</p>
      <p>${esc(p ? falta(p) : "Ela pode ter mudado de nome no OneDrive.")}</p>
      ${p ? `<p class="onde">Pasta: 2 - Posts › Instagram › ${esc(p.sit)} › ${esc(p.tipo)} › ${esc((p.data ? p.data + " " : "") + p.nome)}</p>` : ""}</div>`;
  }
  if (!postado) h += `<label>Dia de postar<input type="date" name="data" required value="${dia}"></label>
      <label>Anotação (opcional)<input name="nota" maxlength="140" value="${esc(it ? it.nota || "" : "")}" placeholder="Ex.: postar às 18h"></label>`;
  h += `<div class="acoes">${postado ? "" : `<button class="botao forte" value="salvar">${it ? "Salvar" : "Pôr no cronograma"}</button>`}
      ${it ? `<button class="botao" value="tirar" formnovalidate>Tirar do cronograma</button>` : ""}
      <button class="botao" value="fechar" formnovalidate>Fechar</button></div></form>`;
  dlg.innerHTML = h; dlg.showModal();
}
dlg.addEventListener("close", () => {
  const f = dlg.querySelector("form"), v = dlg.returnValue; if (!f || !v || v === "fechar") return;
  const id = f.dataset.item, pid = f.dataset.peca, fd = new FormData(f);
  if (v === "tirar") return id && B.apagar(id);
  const data = fd.get("data"); if (!data) return;
  if (pid) return marcarPeca(pid, data, (fd.get("nota") || "").trim());
  const velho = S.itens.find(i => i.id === id);
  B.salvar({ id: id || novoId(), peca: "", titulo: (fd.get("titulo") || "").trim(), tipo: fd.get("tipo") || "Outro", data, nota: (fd.get("nota") || "").trim(), em: velho ? velho.em : Date.now(), por: S.user.nome });
});
dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close("fechar"); });

/* ---------- cliques, busca e arrastar ---------- */
document.addEventListener("click", e => {
  const b = e.target.closest("[data-a]"); if (!b || dlg.contains(b)) return;
  const a = b.dataset.a, v = b.dataset.v;
  if (a === "entrar") return B.entrar();
  if (a === "sair") return B.sair();
  if (a === "peca") return abrir({ peca: b.dataset.id });
  if (a === "item") return abrir({ item: b.dataset.id });
  if (a === "anotar") return abrir({ dia: b.dataset.dia });
  if (a === "vista") S.vista = v;
  else if (a === "aba") S.aba = v;
  else if (a === "sit") S.sit = v;
  else if (a === "tipo") S.tipo = v;
  else if (a === "hoje") S.ref = hojeIso();
  else if (a === "irsemana") { S.ref = b.dataset.dia; S.vista = "semana"; }
  else if (a === "volta" || a === "vai") {
    const s = a === "vai" ? 1 : -1;
    if (S.vista === "semana") S.ref = soma(S.ref, 7 * s); else { const d = deIso(S.ref); S.ref = iso(new Date(d.getFullYear(), d.getMonth() + s, 1)); }
  } else return;
  desenhar();
});
document.addEventListener("submit", e => { const f = e.target; if (f.dataset.f === "codigo") { e.preventDefault(); B.codigo(new FormData(f).get("codigo").trim()); } });
document.addEventListener("input", e => { if (e.target.classList.contains("busca")) { S.busca = e.target.value; desenhar(); } });

let carga = "";
const alvoDe = el => el.closest && el.closest("[data-dia], [data-solta]");
const limpar = () => document.querySelectorAll(".alvo").forEach(x => x.classList.remove("alvo"));
document.addEventListener("dragstart", e => { const c = e.target.closest && e.target.closest("[data-arr]"); if (!c) return; carga = c.dataset.arr; e.dataTransfer.setData("text/plain", carga); e.dataTransfer.effectAllowed = "move"; });
document.addEventListener("dragover", e => { const al = carga && alvoDe(e.target); if (!al) return; if (al.dataset.solta && !carga.startsWith("item:")) return; e.preventDefault(); if (!al.classList.contains("alvo")) { limpar(); al.classList.add("alvo"); } });
document.addEventListener("drop", e => { const al = carga && alvoDe(e.target); limpar(); if (!al) return; e.preventDefault(); const c = carga; carga = ""; soltar(c, al.dataset.dia || ""); });
document.addEventListener("dragend", () => { carga = ""; limpar(); });

window.__crono = { S, soltar };   // usado só nos testes
B = TESTE ? local() : nuvem();
B.iniciar();
})();
