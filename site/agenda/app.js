/* Minha Agenda — agenda por projeto, com mapa de ligações.
   Tudo fica guardado só neste aparelho (localStorage). Nada vai para o GitHub.
   Para levar para outro aparelho: Ajustes > Baixar cópia / Restaurar cópia. */
(function () {
  "use strict";

  const CHAVE = "minha-agenda-v1";
  const CORES = ["#c0782b", "#3d7a5a", "#3b6ea8", "#9a4f9e", "#c2453b", "#b8932a", "#2f8f8f", "#6b6f3a"];
  const COR_SOLTA = "#8a8f80";
  const STATUS = { ativo: "Ativo", pausado: "Pausado", concluido: "Concluído" };

  // ---------- Dados ----------
  // projetos: [{id, nome, cor, descricao, status, ondeParei, links:[{titulo,url}]}]
  // itens:    [{id, projetoIds:[...], titulo, data, hora, notas, link, feito, criado}]
  // ligacoes: [{a, b}]  (tarefa ↔ tarefa)
  // mapa:     {"p:<id>"|"i:<id>": {x, y}}
  let dados = carregar();

  function novoId() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }

  function inicial() {
    const p = (nome, cor, descricao) => ({ id: novoId(), nome, cor, descricao, status: "ativo", ondeParei: "", links: [] });
    return {
      versao: 2,
      projetos: [
        p("Tamires", CORES[0], "Professora"),
        p("Aya", CORES[1], "Grupo: resolvo as questões"),
        p("Professor de História", CORES[2], ""),
        p("Professor de Literatura", CORES[3], ""),
      ],
      itens: [], ligacoes: [], mapa: {},
    };
  }

  // Aceita dados de versões antigas (tarefa com um projeto só).
  function normalizar(d) {
    d.itens.forEach((i) => {
      if (!Array.isArray(i.projetoIds)) i.projetoIds = i.projetoId ? [i.projetoId] : [];
      delete i.projetoId;
    });
    d.projetos.forEach((p) => { if (!Array.isArray(p.links)) p.links = []; });
    if (!Array.isArray(d.ligacoes)) d.ligacoes = [];
    if (!d.mapa || typeof d.mapa !== "object") d.mapa = {};
    d.versao = 2;
    return d;
  }

  function carregar() {
    try {
      const bruto = localStorage.getItem(CHAVE);
      if (bruto) {
        const d = JSON.parse(bruto);
        if (d && Array.isArray(d.projetos) && Array.isArray(d.itens)) return normalizar(d);
      }
    } catch (e) { /* começa do zero */ }
    const d = inicial();
    localStorage.setItem(CHAVE, JSON.stringify(d));
    return d;
  }
  function salvar() { localStorage.setItem(CHAVE, JSON.stringify(dados)); }

  const projeto = (id) => dados.projetos.find((p) => p.id === id);
  const item = (id) => dados.itens.find((i) => i.id === id);
  const itensDo = (id) => dados.itens.filter((i) => i.projetoIds.includes(id));
  const projetosDe = (i) => i.projetoIds.map(projeto).filter(Boolean);
  const corDe = (i) => (projetosDe(i)[0] || {}).cor || COR_SOLTA;
  const vizinhos = (id) => dados.ligacoes.filter((l) => l.a === id || l.b === id).map((l) => (l.a === id ? l.b : l.a)).filter(item);
  const ligados = (a, b) => dados.ligacoes.some((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a));
  function alternarLigacao(a, b) {
    if (a === b) return false;
    if (ligados(a, b)) { dados.ligacoes = dados.ligacoes.filter((l) => !((l.a === a && l.b === b) || (l.a === b && l.b === a))); return false; }
    dados.ligacoes.push({ a, b }); return true;
  }
  function apagarItem(id) {
    dados.itens = dados.itens.filter((x) => x.id !== id);
    dados.ligacoes = dados.ligacoes.filter((l) => l.a !== id && l.b !== id);
    delete dados.mapa["i:" + id];
  }
  // Tarefa conta como "ativa" se não tem projeto ou se algum projeto dela não está concluído.
  const itemVisivel = (i) => !i.projetoIds.length || projetosDe(i).some((p) => p.status !== "concluido");

  // ---------- Datas ----------
  const pad = (n) => String(n).padStart(2, "0");
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const deIso = (s) => { const [a, m, d] = s.split("-").map(Number); return new Date(a, m - 1, d); };
  const hoje = () => iso(new Date());
  const somaDias = (s, n) => { const d = deIso(s); d.setDate(d.getDate() + n); return iso(d); };
  const SEM = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
  const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const MES_LONGO = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  function diasAte(s) { return Math.round((deIso(s) - deIso(hoje())) / 86400000); }
  function dataCurta(s) { const d = deIso(s); return `${SEM[d.getDay()]}, ${d.getDate()} ${MES[d.getMonth()]}`; }
  function quando(s) {
    const n = diasAte(s);
    if (n === 0) return "hoje";
    if (n === 1) return "amanhã";
    if (n === -1) return "ontem";
    if (n < 0) return `${-n} dias atrás`;
    if (n < 7) return `em ${n} dias`;
    return dataCurta(s);
  }

  // ---------- Utilidades ----------
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const urlSegura = (u) => /^(https?:|mailto:|tel:)/i.test(String(u || "").trim()) ? String(u).trim() : "";
  const semAcento = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
  const $ = (sel, raiz = document) => raiz.querySelector(sel);
  const app = $("#app");

  function aviso(txt) {
    const el = $("#aviso");
    el.textContent = txt; el.hidden = false;
    clearTimeout(aviso.t); aviso.t = setTimeout(() => (el.hidden = true), 2600);
  }

  function ordenarItens(lista) {
    return lista.slice().sort((a, b) => {
      if (!a.data && !b.data) return (a.criado || 0) - (b.criado || 0);
      if (!a.data) return 1;
      if (!b.data) return -1;
      return (a.data + (a.hora || "99")).localeCompare(b.data + (b.hora || "99"));
    });
  }

  // ---------- Pedaços de tela ----------
  // contexto = id do projeto da página atual (não repete o nome dele no cartão)
  function htmlItem(i, contexto) {
    const atrasado = i.data && !i.feito && diasAte(i.data) < 0;
    const meta = [];
    projetosDe(i).filter((p) => p.id !== contexto)
      .forEach((p) => meta.push(`<span class="proj" style="color:${esc(p.cor)}">${contexto ? "também " : ""}${esc(p.nome)}</span>`));
    if (!i.projetoIds.length) meta.push(`<span class="proj">solta</span>`);
    if (i.data) meta.push(`<span class="${atrasado ? "atras" : ""}">${esc(quando(i.data))}${i.hora ? " · " + esc(i.hora) : ""}</span>`);
    const viz = vizinhos(i.id);
    if (viz.length) meta.push(`<span class="lig" title="${esc(viz.map((v) => v.titulo).join(", "))}">↔ ${esc(viz.length === 1 ? viz[0].titulo : viz.length + " ligações")}</span>`);
    const link = urlSegura(i.link);
    const d = i.data ? deIso(i.data) : null;
    return `<div class="item ${i.feito ? "feito" : ""}" style="--cor:${esc(corDe(i))}" data-item="${esc(i.id)}">
      <button class="check" data-acao="marcar" aria-label="${i.feito ? "Desmarcar" : "Marcar como feito"}">${i.feito ? "✓" : ""}</button>
      <div class="item-corpo" data-acao="editar">
        <div class="item-titulo">${esc(i.titulo)}</div>
        ${meta.length ? `<div class="item-meta">${meta.join("")}</div>` : ""}
        ${i.notas ? `<div class="item-notas">${esc(i.notas)}</div>` : ""}
        ${link ? `<a class="item-link" href="${esc(link)}" target="_blank" rel="noopener">Abrir link ↗</a>` : ""}
      </div>
      <div class="item-data">${d ? `<b>${d.getDate()}</b>${MES[d.getMonth()]}` : ""}</div>
    </div>`;
  }

  function htmlLista(lista, contexto) {
    return `<div class="lista">${lista.map((i) => htmlItem(i, contexto)).join("")}</div>`;
  }

  function secao(titulo, lista, classe = "", contexto) {
    if (!lista.length) return "";
    return `<div class="secao ${classe}"><h2>${esc(titulo)}</h2><span class="conta">${lista.length}</span></div>${htmlLista(lista, contexto)}`;
  }

  function resumoProjeto(p) {
    const pend = ordenarItens(itensDo(p.id).filter((i) => !i.feito));
    const atras = pend.filter((i) => i.data && diasAte(i.data) < 0).length;
    const prox = pend[0];
    return `<a class="projeto" href="#/p/${esc(p.id)}" style="--cor:${esc(p.cor)}">
      <div class="projeto-topo"><h3>${esc(p.nome)}</h3><span class="selo ${esc(p.status)}">${esc(STATUS[p.status] || p.status)}</span></div>
      ${p.descricao ? `<div class="desc">${esc(p.descricao)}</div>` : ""}
      ${p.ondeParei ? `<div class="parei">${esc(p.ondeParei)}</div>` : ""}
      <div class="prox">${prox ? `${prox.data && diasAte(prox.data) < 0 ? "Atrasado" : "Próximo"}: ${prox.data ? `<b>${esc(quando(prox.data))}</b> · ` : ""}${esc(prox.titulo)}` : `<span class="dica">Nada pendente.</span>`}</div>
      <div class="rodape"><span>${pend.length} pendente${pend.length === 1 ? "" : "s"}</span>${atras ? `<span class="atras">${atras} atrasado${atras === 1 ? "" : "s"}</span>` : ""}${p.links.length ? `<span>${p.links.length} link${p.links.length === 1 ? "" : "s"}</span>` : ""}</div>
    </a>`;
  }

  // ---------- Telas ----------
  function telaInicio() {
    titulo("Agenda");
    const h = hoje();
    const pend = ordenarItens(dados.itens.filter((i) => !i.feito && itemVisivel(i)));
    const atrasados = pend.filter((i) => i.data && i.data < h);
    const deHoje = pend.filter((i) => i.data === h);
    const semana = pend.filter((i) => i.data && i.data > h && i.data <= somaDias(h, 7));
    const depois = pend.filter((i) => i.data && i.data > somaDias(h, 7));
    const semData = pend.filter((i) => !i.data);
    const ativos = dados.projetos.filter((p) => p.status === "ativo");

    let html = "";
    html += secao("Atrasados", atrasados, "atrasado");
    html += `<div class="secao"><h2>Hoje</h2><span class="conta">${deHoje.length}</span></div>`;
    html += deHoje.length ? htmlLista(deHoje) : `<div class="vazio">Nada marcado para hoje.</div>`;
    html += secao("Próximos 7 dias", semana);
    html += secao("Mais pra frente", depois.slice(0, 15));
    html += `<div class="secao"><h2>Onde estou em cada projeto</h2><a class="conta" href="#/mapa">ver no mapa</a></div>`;
    html += ativos.length ? `<div class="grade">${ativos.map(resumoProjeto).join("")}</div>` : `<div class="vazio">Nenhum projeto ativo.</div>`;
    if (semData.length) html += `<details class="feitos"><summary>Tudo que está sem data (${semData.length})</summary>${htmlLista(semData)}</details>`;
    app.innerHTML = html;
  }

  function telaProjetos() {
    titulo("Projetos");
    const grupo = (st, nome) => {
      const l = dados.projetos.filter((p) => p.status === st);
      return l.length ? `<div class="secao"><h2>${nome}</h2><span class="conta">${l.length}</span></div><div class="grade">${l.map(resumoProjeto).join("")}</div>` : "";
    };
    const soltas = dados.itens.filter((i) => !i.projetoIds.length && !i.feito);
    app.innerHTML = grupo("ativo", "Ativos") + grupo("pausado", "Pausados") + grupo("concluido", "Concluídos") +
      secao("Ideias soltas (sem projeto)", ordenarItens(soltas)) +
      `<div class="botoes"><button class="btn forte" data-acao="novo-projeto">+ Novo projeto</button></div>`;
  }

  function telaProjeto(id) {
    const p = projeto(id);
    if (!p) { location.hash = "#/projetos"; return; }
    titulo(p.nome);
    const todos = ordenarItens(itensDo(id));
    const pend = todos.filter((i) => !i.feito);
    const comData = pend.filter((i) => i.data), semData = pend.filter((i) => !i.data);
    const feitos = todos.filter((i) => i.feito).reverse();
    app.innerHTML = `
      <div class="cab-projeto" style="--cor:${esc(p.cor)}">
        <div class="linha"><h2>${esc(p.nome)}</h2><button class="btn pequeno" data-acao="editar-projeto">Editar</button></div>
        ${p.descricao ? `<div class="desc">${esc(p.descricao)}</div>` : ""}
        <div class="status-escolha">${Object.entries(STATUS).map(([k, v]) => `<button data-status="${k}" class="${p.status === k ? "on" : ""}">${v}</button>`).join("")}</div>
      </div>

      <div class="secao"><h2>Onde parei</h2></div>
      <div class="bloco">
        <textarea id="onde-parei" placeholder="Ex.: roteiro da aula 3 pronto, falta revisar os slides e mandar pra ela.">${esc(p.ondeParei)}</textarea>
        <div class="salvo" id="salvo"></div>
      </div>

      ${secao("Com data", comData, "", id)}
      ${secao(comData.length ? "Sem data" : "Tarefas", semData, "", id)}
      ${pend.length ? "" : `<div class="secao"><h2>Tarefas</h2></div><div class="vazio">Nada pendente aqui.</div>`}
      <div class="botoes"><button class="btn forte" data-acao="novo-item">+ Adicionar tarefa</button><a class="btn" href="#/mapa">Ver no mapa</a></div>

      <div class="secao"><h2>Links e conversas</h2><span class="conta">${p.links.length}</span></div>
      <div class="bloco">
        ${p.links.length ? `<ul class="links">${p.links.map((l, n) => {
          const u = urlSegura(l.url);
          return `<li>${u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(l.titulo || u)}</a>` : `<span>${esc(l.titulo)}</span>`}<button class="x" data-tirar-link="${n}" aria-label="Remover">×</button></li>`;
        }).join("")}</ul>` : `<div class="vazio">Guarde aqui os links das conversas com o Claude, documentos, pastas do Drive…</div>`}
        <div class="botoes"><button class="btn pequeno" data-acao="novo-link">+ Link</button></div>
      </div>

      ${feitos.length ? `<details class="feitos"><summary>Feitos (${feitos.length})</summary>${htmlLista(feitos, id)}</details>` : ""}
    `;

    const ta = $("#onde-parei");
    let t;
    ta.addEventListener("input", () => {
      clearTimeout(t);
      $("#salvo").textContent = "…";
      t = setTimeout(() => { p.ondeParei = ta.value.trim(); p.atualizado = Date.now(); salvar(); $("#salvo").textContent = "Salvo"; }, 500);
    });
    app.querySelectorAll("[data-status]").forEach((b) => b.addEventListener("click", () => { p.status = b.dataset.status; salvar(); render(); }));
    app.querySelectorAll("[data-tirar-link]").forEach((b) => b.addEventListener("click", () => {
      if (!confirm("Remover este link?")) return;
      p.links.splice(Number(b.dataset.tirarLink), 1); salvar(); render();
    }));
    app.querySelector('[data-acao="editar-projeto"]').addEventListener("click", () => dialogoProjeto(p));
    app.querySelector('[data-acao="novo-item"]').addEventListener("click", () => dialogoItem({ projetoIds: [p.id] }));
    app.querySelector('[data-acao="novo-link"]').addEventListener("click", () => dialogoLink(p));
  }

  let mesVisto = null, diaSel = null;
  function telaMes() {
    titulo("Mês");
    const h = hoje();
    if (!mesVisto) mesVisto = h.slice(0, 7);
    if (!diaSel) diaSel = h;
    const [a, m] = mesVisto.split("-").map(Number);
    const primeiro = new Date(a, m - 1, 1);
    const inicio = new Date(primeiro); inicio.setDate(1 - primeiro.getDay());
    const porDia = {};
    dados.itens.forEach((i) => { if (i.data) (porDia[i.data] = porDia[i.data] || []).push(i); });

    let cel = SEM.map((s) => `<div class="sem">${s}</div>`).join("");
    for (let k = 0; k < 42; k++) {
      const d = new Date(inicio); d.setDate(inicio.getDate() + k);
      const s = iso(d);
      const lista = porDia[s] || [];
      const pontos = lista.slice(0, 6).map((i) => `<span class="ponto" style="--cor:${esc(corDe(i))};${i.feito ? "opacity:.35" : ""}"></span>`).join("");
      cel += `<button data-dia="${s}" class="${d.getMonth() !== m - 1 ? "fora" : ""} ${s === h ? "hoje" : ""} ${s === diaSel ? "sel" : ""}">${d.getDate()}<span class="pontos">${pontos}</span></button>`;
    }
    const doDia = ordenarItens(porDia[diaSel] || []);
    app.innerHTML = `
      <div class="mes-nav"><button data-mes="-1" aria-label="Mês anterior">‹</button><h2>${MES_LONGO[m - 1]} ${a}</h2><button data-mes="1" aria-label="Próximo mês">›</button></div>
      <div class="cal">${cel}</div>
      <div class="secao"><h2>${esc(dataCurta(diaSel))}</h2><span class="conta">${doDia.length}</span></div>
      ${doDia.length ? htmlLista(doDia) : `<div class="vazio">Nada neste dia.</div>`}
      <div class="botoes"><button class="btn" data-acao="novo-no-dia">+ Adicionar neste dia</button></div>`;
    app.querySelectorAll("[data-dia]").forEach((b) => b.addEventListener("click", () => { diaSel = b.dataset.dia; mesVisto = diaSel.slice(0, 7); render(); }));
    app.querySelectorAll("[data-mes]").forEach((b) => b.addEventListener("click", () => {
      const d = new Date(a, m - 1 + Number(b.dataset.mes), 1); mesVisto = iso(d).slice(0, 7); render();
    }));
    app.querySelector('[data-acao="novo-no-dia"]').addEventListener("click", () => dialogoItem({ data: diaSel }));
  }

  // ---------- Mapa ----------
  const PW = 200, PH = 58, TW = 168;
  const vista = { tx: 0, ty: 0, k: 1, ajustada: false };
  let modoLigar = false, selecionado = null, mostrarFeitos = false;

  function quebrar(txt, max, linhas) {
    const pal = String(txt).split(/\s+/); const out = []; let atual = "";
    pal.forEach((w) => {
      if ((atual + " " + w).trim().length <= max) atual = (atual + " " + w).trim();
      else { if (atual) out.push(atual); atual = w; }
    });
    if (atual) out.push(atual);
    if (out.length > linhas) { out.length = linhas; out[linhas - 1] = out[linhas - 1].slice(0, max - 1) + "…"; }
    return out.map((l) => (l.length > max ? l.slice(0, max - 1) + "…" : l));
  }

  function nosDoMapa() {
    const projs = dados.projetos.filter((p) => p.status !== "concluido");
    const itens = dados.itens.filter((i) => (mostrarFeitos || !i.feito) && itemVisivel(i));
    return { projs, itens };
  }

  // Coloca no mapa quem ainda não tem lugar: projetos num círculo, tarefas em volta do(s) projeto(s).
  // Projetos em grade (cabe melhor na tela do celular), tarefas em volta de cada um.
  function posicionar(projs, itens, largura, altura) {
    const M = dados.mapa;
    const CW = 430, CH = 400;
    const cols = Math.max(2, Math.round(Math.sqrt((projs.length + 1) * (largura / Math.max(altura, 1)) * (CH / CW))));
    const ocupados = new Set(projs.filter((p) => M["p:" + p.id]).map((p) => `${Math.round(M["p:" + p.id].x / CW)},${Math.round(M["p:" + p.id].y / CH)}`));
    let cel = 0;
    const proximaCelula = () => {
      for (;; cel++) {
        const c = cel % cols, l = Math.floor(cel / cols);
        if (!ocupados.has(`${c},${l}`)) { ocupados.add(`${c},${l}`); cel++; return { x: c * CW, y: l * CH }; }
      }
    };
    projs.forEach((p) => { if (!M["p:" + p.id]) M["p:" + p.id] = proximaCelula(); });
    let soltas = null;
    const grupos = {};
    itens.forEach((i) => {
      if (M["i:" + i.id]) return;
      const chave = i.projetoIds.filter((id) => M["p:" + id]).sort().join() || "solta";
      (grupos[chave] = grupos[chave] || []).push(i);
    });
    Object.entries(grupos).forEach(([chave, lista]) => {
      let cx, cy, raio0 = 150;
      if (chave === "solta") { soltas = soltas || proximaCelula(); cx = soltas.x; cy = soltas.y; raio0 = 0; }
      else {
        const ps = chave.split(",").map((id) => M["p:" + id]);
        cx = ps.reduce((s, q) => s + q.x, 0) / ps.length; cy = ps.reduce((s, q) => s + q.y, 0) / ps.length;
        if (ps.length > 1) { raio0 = 0; cy += 30; }
      }
      lista.forEach((i, n) => {
        const anel = Math.floor(n / 6), noAnel = Math.min(6, lista.length - anel * 6);
        const raio = raio0 ? raio0 + anel * 95 : (n === 0 ? 0 : 70 + anel * 70);
        const ang = (n % 6) / noAnel * Math.PI * 2 + Math.PI / 2 + anel * 0.5;
        M["i:" + i.id] = { x: Math.round(cx + Math.cos(ang) * raio * 1.15), y: Math.round(cy + Math.sin(ang) * raio * 0.95) };
      });
    });
  }

  function telaMapa() {
    titulo("Mapa");
    app.innerHTML = `
      <div class="mapa" id="mapa">
        <svg id="mapa-svg"><g id="mapa-g"></g></svg>
        <div class="mapa-ctrl">
          <button class="btn pequeno ${modoLigar ? "forte" : ""}" id="m-ligar">${modoLigar ? "Ligando… (toque p/ sair)" : "↔ Ligar"}</button>
          <button class="btn pequeno" id="m-feitos">${mostrarFeitos ? "Esconder feitos" : "Mostrar feitos"}</button>
          <button class="btn pequeno" id="m-centro" aria-label="Centralizar">⤢</button>
        </div>
        <div class="mapa-dica" id="mapa-dica"></div>
      </div>`;
    const svg = $("#mapa-svg"), g = $("#mapa-g");
    let { projs, itens } = nosDoMapa();
    const tam = () => { const r = svg.getBoundingClientRect(); return [r.width, r.height]; };
    posicionar(projs, itens, ...tam()); salvar();

    const dica = () => {
      $("#mapa-dica").textContent = modoLigar
        ? (selecionado ? "Agora toque na outra coisa para ligar (ou desligar)." : "Toque numa tarefa e depois em outra tarefa ou projeto.")
        : "Arraste para arrumar · toque para abrir · pinça para zoom";
    };

    function desenhar() {
      const M = dados.mapa;
      let linhas = "", nos = "";
      itens.forEach((i) => {
        const a = M["i:" + i.id];
        i.projetoIds.forEach((pid) => {
          const p = projeto(pid), b = M["p:" + pid];
          if (!p || !b || p.status === "concluido") return;
          linhas += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${esc(p.cor)}" class="l-proj"/>`;
        });
      });
      const vis = new Set(itens.map((i) => i.id));
      dados.ligacoes.forEach((l) => {
        if (!vis.has(l.a) || !vis.has(l.b)) return;
        const a = M["i:" + l.a], b = M["i:" + l.b];
        linhas += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="l-lig"/>`;
      });
      projs.forEach((p) => {
        const c = M["p:" + p.id], sel = selecionado === "p:" + p.id;
        nos += `<g class="no no-proj ${p.status} ${sel ? "sel" : ""}" data-no="p:${esc(p.id)}" transform="translate(${c.x},${c.y})">
          <rect x="${-PW / 2}" y="${-PH / 2}" width="${PW}" height="${PH}" rx="${PH / 2}" fill="${esc(p.cor)}"/>
          <text y="7" text-anchor="middle">${esc(quebrar(p.nome, 18, 1)[0])}</text></g>`;
      });
      itens.forEach((i) => {
        const c = M["i:" + i.id], sel = selecionado === "i:" + i.id;
        const ls = quebrar(i.titulo, 22, 3);
        const meta = i.data ? quando(i.data) : "";
        const h = 18 + ls.length * 17 + (meta ? 15 : 0);
        const atras = i.data && !i.feito && diasAte(i.data) < 0;
        nos += `<g class="no no-item ${i.feito ? "feito" : ""} ${sel ? "sel" : ""}" data-no="i:${esc(i.id)}" transform="translate(${c.x},${c.y})">
          <rect x="${-TW / 2}" y="${-h / 2}" width="${TW}" height="${h}" rx="12" stroke="${esc(corDe(i))}"/>
          ${ls.map((l, n) => `<text class="t" y="${-h / 2 + 22 + n * 17}" text-anchor="middle">${n === 0 && i.feito ? "✓ " : ""}${esc(l)}</text>`).join("")}
          ${meta ? `<text class="m ${atras ? "atras" : ""}" y="${h / 2 - 8}" text-anchor="middle">${esc(meta)}</text>` : ""}</g>`;
      });
      g.innerHTML = linhas + nos;
      g.setAttribute("transform", `translate(${vista.tx},${vista.ty}) scale(${vista.k})`);
    }

    function ajustar() {
      const r = svg.getBoundingClientRect();
      const pts = Object.entries(dados.mapa).filter(([k]) => projs.some((p) => "p:" + p.id === k) || itens.some((i) => "i:" + i.id === k)).map(([, v]) => v);
      if (!pts.length) { vista.tx = r.width / 2; vista.ty = r.height / 2; vista.k = 1; return; }
      const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
      const x0 = Math.min(...xs) - 110, x1 = Math.max(...xs) + 110, y0 = Math.min(...ys) - 60, y1 = Math.max(...ys) + 60;
      vista.k = Math.min(1.2, Math.max(0.15, Math.min(r.width / (x1 - x0), (r.height - 80) / (y1 - y0))));
      vista.tx = r.width / 2 - ((x0 + x1) / 2) * vista.k;
      vista.ty = 50 + (r.height - 50) / 2 - ((y0 + y1) / 2) * vista.k;
      vista.ajustada = true;
    }

    function tocar(no) {
      if (!modoLigar) {
        if (no.startsWith("p:")) location.hash = "#/p/" + no.slice(2);
        else { const i = item(no.slice(2)); if (i) dialogoItem(i); }
        return;
      }
      if (!selecionado) {
        if (no.startsWith("p:")) { aviso("Comece por uma tarefa."); return; }
        selecionado = no; dica(); desenhar(); return;
      }
      if (selecionado === no) { selecionado = null; dica(); desenhar(); return; }
      const a = selecionado.slice(2), alvo = no.slice(2);
      if (no.startsWith("i:")) {
        const ligou = alternarLigacao(a, alvo);
        aviso(ligou ? "Tarefas ligadas." : "Ligação desfeita.");
      } else {
        const i = item(a), p = projeto(alvo);
        if (i.projetoIds.includes(alvo)) { i.projetoIds = i.projetoIds.filter((x) => x !== alvo); aviso(`Tirada de ${p.nome}.`); }
        else { i.projetoIds.push(alvo); aviso(`Agora também em ${p.nome}.`); }
      }
      selecionado = null; salvar(); dica(); desenhar();
    }

    // Arrastar, mover a tela e pinça.
    const ponteiros = new Map();
    let arraste = null, pinca = null;
    const ponto = (e) => { const r = svg.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    svg.addEventListener("pointerdown", (e) => {
      svg.setPointerCapture(e.pointerId);
      ponteiros.set(e.pointerId, ponto(e));
      if (ponteiros.size === 2) {
        const [p1, p2] = [...ponteiros.values()];
        pinca = { d: Math.hypot(p1.x - p2.x, p1.y - p2.y), k: vista.k, tx: vista.tx, ty: vista.ty, mx: (p1.x + p2.x) / 2, my: (p1.y + p2.y) / 2 };
        arraste = null; return;
      }
      const alvo = e.target.closest("[data-no]");
      const p = ponto(e);
      if (alvo) {
        const pos = dados.mapa[alvo.dataset.no];
        arraste = { tipo: "no", no: alvo.dataset.no, x: p.x, y: p.y, ox: pos.x, oy: pos.y, moveu: false };
      } else arraste = { tipo: "tela", x: p.x, y: p.y, ox: vista.tx, oy: vista.ty, moveu: false };
    });
    svg.addEventListener("pointermove", (e) => {
      if (!ponteiros.has(e.pointerId)) return;
      ponteiros.set(e.pointerId, ponto(e));
      if (pinca && ponteiros.size === 2) {
        const [p1, p2] = [...ponteiros.values()];
        const k = Math.min(2.5, Math.max(0.2, pinca.k * Math.hypot(p1.x - p2.x, p1.y - p2.y) / pinca.d));
        const mx = (p1.x + p2.x) / 2, my = (p1.y + p2.y) / 2;
        vista.tx = mx - (pinca.mx - pinca.tx) * (k / pinca.k);
        vista.ty = my - (pinca.my - pinca.ty) * (k / pinca.k);
        vista.k = k; desenhar(); return;
      }
      if (!arraste) return;
      const p = ponto(e), dx = p.x - arraste.x, dy = p.y - arraste.y;
      if (!arraste.moveu && Math.hypot(dx, dy) < 6) return;
      arraste.moveu = true;
      if (arraste.tipo === "no") dados.mapa[arraste.no] = { x: Math.round(arraste.ox + dx / vista.k), y: Math.round(arraste.oy + dy / vista.k) };
      else { vista.tx = arraste.ox + dx; vista.ty = arraste.oy + dy; }
      desenhar();
    });
    const soltar = (e) => {
      ponteiros.delete(e.pointerId);
      if (pinca) { if (ponteiros.size < 2) pinca = null; arraste = null; return; }
      if (!arraste) return;
      if (arraste.tipo === "no") { if (arraste.moveu) salvar(); else tocar(arraste.no); }
      else if (!arraste.moveu && selecionado) { selecionado = null; dica(); desenhar(); }
      arraste = null;
    };
    svg.addEventListener("pointerup", soltar);
    svg.addEventListener("pointercancel", (e) => { ponteiros.delete(e.pointerId); pinca = null; arraste = null; });
    svg.addEventListener("wheel", (e) => {
      e.preventDefault();
      const p = ponto(e), k = Math.min(2.5, Math.max(0.2, vista.k * (e.deltaY < 0 ? 1.12 : 1 / 1.12)));
      vista.tx = p.x - (p.x - vista.tx) * (k / vista.k); vista.ty = p.y - (p.y - vista.ty) * (k / vista.k); vista.k = k;
      desenhar();
    }, { passive: false });

    $("#m-ligar").addEventListener("click", () => { modoLigar = !modoLigar; selecionado = null; telaMapa(); });
    $("#m-feitos").addEventListener("click", () => { mostrarFeitos = !mostrarFeitos; telaMapa(); });
    $("#m-centro").addEventListener("click", () => { ajustar(); desenhar(); });

    if (!vista.ajustada) ajustar();
    dica(); desenhar();
    telaMapa.redesenhar = () => { ({ projs, itens } = nosDoMapa()); posicionar(projs, itens, ...tam()); desenhar(); };
  }

  // ---------- Ajustes ----------
  const MODELO_CLAUDE = `{
  "agenda": {
    "projeto": "Tamires",
    "ondeParei": "Roteiro da aula 3 pronto; falta revisar.",
    "itens": [
      { "titulo": "Mandar roteiro da aula 3", "data": "2026-12-08", "notas": "…" },
      { "titulo": "Pro Mist 52mm", "tambem": ["Equipamento"], "ligadoA": ["Mandar roteiro da aula 3"] }
    ],
    "links": [
      { "titulo": "Conversa: roteiro aula 3", "url": "https://claude.ai/chat/…" }
    ]
  }
}`;

  function telaAjustes() {
    titulo("Ajustes");
    const total = dados.itens.length, feitos = dados.itens.filter((i) => i.feito).length;
    app.innerHTML = `
      <div class="secao"><h2>Trazer do Claude</h2></div>
      <div class="bloco">
        <p class="dica">No fim de uma conversa, peça: <b>“me dá o bloco pra minha agenda”</b>. Copie a resposta e cole aqui: cria o projeto (se não existir), adiciona as tarefas, o “onde parei”, os links e as ligações. Data é opcional.</p>
        <div class="botoes"><button class="btn forte" data-acao="colar">Colar bloco do Claude</button><button class="btn" data-acao="ver-modelo">Ver modelo</button></div>
      </div>

      <div class="secao"><h2>Cópia de segurança</h2></div>
      <div class="bloco">
        <p class="dica">A agenda fica guardada só neste aparelho e neste navegador (ninguém mais vê). Baixe uma cópia de vez em quando, e use “Restaurar” para levar tudo para outro aparelho.</p>
        <p class="dica">${dados.projetos.length} projetos · ${total} tarefas (${feitos} feitas) · ${dados.ligacoes.length} ligações</p>
        <div class="botoes">
          <button class="btn" data-acao="baixar">Baixar cópia</button>
          <label class="btn">Restaurar cópia<input type="file" accept="application/json,.json" id="arquivo" hidden></label>
          <button class="btn" data-acao="copiar">Copiar tudo (texto)</button>
        </div>
      </div>

      <div class="secao"><h2>Arrumação</h2></div>
      <div class="bloco">
        <div class="botoes">
          <button class="btn" data-acao="limpar-feitos">Apagar tarefas feitas</button>
          <button class="btn" data-acao="reorganizar">Reorganizar o mapa</button>
          <button class="btn perigo" data-acao="zerar">Apagar tudo</button>
        </div>
      </div>

      <div class="secao"><h2>Colocar na tela inicial</h2></div>
      <div class="bloco dica">
        <p><b>iPhone (Safari):</b> botão Compartilhar → “Adicionar à Tela de Início”.</p>
        <p><b>Android (Chrome):</b> menu ⋮ → “Adicionar à tela inicial” ou “Instalar app”.</p>
      </div>`;

    const on = (a, f) => app.querySelector(`[data-acao="${a}"]`).addEventListener("click", f);
    on("colar", dialogoColar);
    on("ver-modelo", () => abrirDialogo(`<h2>Modelo do bloco</h2><pre class="modelo">${esc(MODELO_CLAUDE)}</pre>
      <p class="dica"><code>tambem</code> põe a tarefa em mais projetos; <code>ligadoA</code> liga a outras tarefas pelo nome. Aceita também uma lista: <code>[{ "agenda": … }, { "agenda": … }]</code>.</p>
      <div class="acoes"><button class="btn forte" value="ok">Fechar</button></div>`));
    on("baixar", () => {
      const blob = new Blob([JSON.stringify(dados, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = `agenda-${hoje()}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });
    on("copiar", async () => {
      try { await navigator.clipboard.writeText(JSON.stringify(dados)); aviso("Copiado. Cole num lugar seguro."); }
      catch (e) { aviso("Não deu para copiar. Use “Baixar cópia”."); }
    });
    $("#arquivo").addEventListener("change", (ev) => {
      const f = ev.target.files[0]; if (!f) return;
      f.text().then((txt) => {
        const d = JSON.parse(txt);
        if (!d || !Array.isArray(d.projetos) || !Array.isArray(d.itens)) throw new Error("formato");
        if (!confirm("Isso troca a agenda deste aparelho pela da cópia. Continuar?")) return;
        dados = normalizar(d); salvar(); vista.ajustada = false; aviso("Agenda restaurada."); location.hash = "#/";
      }).catch(() => aviso("Esse arquivo não é uma cópia da agenda."));
    });
    on("limpar-feitos", () => {
      if (!feitos || !confirm(`Apagar ${feitos} tarefa(s) feita(s)?`)) return;
      dados.itens.filter((i) => i.feito).forEach((i) => apagarItem(i.id)); salvar(); render();
    });
    on("reorganizar", () => {
      if (!confirm("Voltar todas as bolhas do mapa para a posição automática?")) return;
      dados.mapa = {}; vista.ajustada = false; salvar(); location.hash = "#/mapa";
    });
    on("zerar", () => {
      if (!confirm("Apagar TODOS os projetos e tarefas deste aparelho? (baixe uma cópia antes)")) return;
      if (!confirm("Certeza mesmo?")) return;
      dados = { versao: 2, projetos: [], itens: [], ligacoes: [], mapa: {} }; salvar(); location.hash = "#/";
    });
  }

  // ---------- Diálogos ----------
  const dlg = $("#dialogo"), form = $("#dialogo-form");
  function abrirDialogo(html, aoSalvar) {
    form.innerHTML = html;
    form.onsubmit = (ev) => {
      const botao = ev.submitter && ev.submitter.value;
      if (botao === "salvar" && aoSalvar) {
        const ok = aoSalvar(new FormData(form), botao);
        if (ok === false) { ev.preventDefault(); return; }
      }
    };
    form.querySelectorAll("[data-extra]").forEach((b) => b.addEventListener("click", (ev) => {
      ev.preventDefault();
      if (aoSalvar && aoSalvar(new FormData(form), b.dataset.extra) !== false) dlg.close();
    }));
    dlg.showModal();
    const primeiro = form.querySelector("input[autofocus], textarea[autofocus]");
    if (primeiro) setTimeout(() => primeiro.focus(), 50);
  }

  function dialogoItem(base) {
    const existe = base && base.id;
    const padrao = rotaProjeto() ? [rotaProjeto()] : [];
    const i = Object.assign({ titulo: "", data: "", hora: "", notas: "", link: "", projetoIds: padrao }, base);
    let lig = existe ? vizinhos(i.id).map((v) => v.id) : [];
    const projetosEscolha = dados.projetos.filter((p) => p.status !== "concluido" || i.projetoIds.includes(p.id));

    abrirDialogo(`
      <h2>${existe ? "Editar" : "Nova tarefa"}</h2>
      <label class="campo">O quê<input name="titulo" required value="${esc(i.titulo)}" placeholder="Ex.: Editar entrevista" ${existe ? "" : "autofocus"}></label>
      <div class="campo">Projetos (pode marcar mais de um, ou nenhum)
        <div class="chips">${projetosEscolha.map((p) => `<label class="chip" style="--cor:${esc(p.cor)}"><input type="checkbox" name="projetoIds" value="${esc(p.id)}" ${i.projetoIds.includes(p.id) ? "checked" : ""}><span>${esc(p.nome)}</span></label>`).join("")}</div>
      </div>
      <div class="campo">Ligada a outras tarefas
        <div class="chips" id="lig-lista"></div>
        <select id="lig-add"></select>
      </div>
      <div class="duas">
        <label class="campo">Dia (opcional)<input type="date" name="data" value="${esc(i.data)}"></label>
        <label class="campo">Hora (opcional)<input type="time" name="hora" value="${esc(i.hora)}"></label>
      </div>
      <label class="campo">Notas<textarea name="notas" placeholder="Detalhes, valor, o que preparar…">${esc(i.notas)}</textarea></label>
      <label class="campo">Link (opcional)<input type="url" name="link" value="${esc(i.link)}" placeholder="https://claude.ai/chat/…"></label>
      <div class="acoes">
        ${existe ? `<button class="btn perigo esq" data-extra="apagar">Apagar</button>` : ""}
        <button class="btn" value="cancelar" formnovalidate>Cancelar</button>
        <button class="btn forte" value="salvar">Salvar</button>
      </div>`, (fd, acao) => {
      if (acao === "apagar") {
        if (!confirm("Apagar esta tarefa?")) return false;
        apagarItem(i.id); salvar(); render(); return;
      }
      const titulo = String(fd.get("titulo") || "").trim();
      if (!titulo) return false;
      const novo = {
        titulo, projetoIds: fd.getAll("projetoIds"), data: fd.get("data") || "", hora: fd.get("hora") || "",
        notas: String(fd.get("notas") || "").trim(), link: String(fd.get("link") || "").trim(),
      };
      let id = i.id;
      if (existe) Object.assign(item(id), novo);
      else { id = novoId(); dados.itens.push(Object.assign({ id, feito: false, criado: Date.now() }, novo)); }
      dados.ligacoes = dados.ligacoes.filter((l) => l.a !== id && l.b !== id);
      lig.forEach((o) => dados.ligacoes.push({ a: id, b: o }));
      salvar(); render(); aviso(existe ? "Atualizado." : "Adicionado.");
    });

    function desenharLig() {
      $("#lig-lista").innerHTML = lig.length
        ? lig.map((o) => { const x = item(o); return x ? `<span class="chip on" style="--cor:${esc(corDe(x))}"><span>${esc(x.titulo)}</span><button type="button" data-tirar="${esc(o)}" aria-label="Desligar">×</button></span>` : ""; }).join("")
        : `<span class="dica">Nenhuma ligação.</span>`;
      const outras = dados.itens.filter((x) => x.id !== i.id && !lig.includes(x.id) && (!x.feito || lig.includes(x.id)));
      const grupos = [...dados.projetos.map((p) => [p.nome, outras.filter((x) => x.projetoIds[0] === p.id)]), ["Soltas", outras.filter((x) => !x.projetoIds.length)]]
        .filter(([, l]) => l.length);
      $("#lig-add").innerHTML = `<option value="">＋ Ligar a uma tarefa…</option>` +
        grupos.map(([n, l]) => `<optgroup label="${esc(n)}">${l.map((x) => `<option value="${esc(x.id)}">${esc(x.titulo)}</option>`).join("")}</optgroup>`).join("");
      $("#lig-lista").querySelectorAll("[data-tirar]").forEach((b) => b.addEventListener("click", () => { lig = lig.filter((x) => x !== b.dataset.tirar); desenharLig(); }));
    }
    $("#lig-add").addEventListener("change", (e) => { if (e.target.value) { lig.push(e.target.value); desenharLig(); } });
    desenharLig();
  }

  function dialogoProjeto(p) {
    const existe = !!p;
    p = p || { nome: "", descricao: "", cor: CORES[dados.projetos.length % CORES.length] };
    abrirDialogo(`
      <h2>${existe ? "Editar projeto" : "Novo projeto"}</h2>
      <label class="campo">Nome<input name="nome" required value="${esc(p.nome)}" placeholder="Ex.: Tamires" ${existe ? "" : "autofocus"}></label>
      <label class="campo">Descrição (opcional)<input name="descricao" value="${esc(p.descricao)}" placeholder="Ex.: Professora, aulas e roteiros"></label>
      <div class="campo">Cor<div class="cores">${CORES.map((c) => `<label><input type="radio" name="cor" value="${c}" ${c === p.cor ? "checked" : ""}><span style="--c:${c}"></span></label>`).join("")}</div></div>
      <div class="acoes">
        ${existe ? `<button class="btn perigo esq" data-extra="apagar">Apagar projeto</button>` : ""}
        <button class="btn" value="cancelar" formnovalidate>Cancelar</button>
        <button class="btn forte" value="salvar">Salvar</button>
      </div>`, (fd, acao) => {
      if (acao === "apagar") {
        const so = itensDo(p.id).filter((i) => i.projetoIds.length === 1);
        const outros = itensDo(p.id).length - so.length;
        if (!confirm(`Apagar o projeto “${p.nome}”${so.length ? ` e as ${so.length} tarefas só dele` : ""}?${outros ? ` (${outros} tarefa(s) que também estão em outros projetos ficam lá)` : ""}`)) return false;
        so.forEach((i) => apagarItem(i.id));
        dados.itens.forEach((i) => { i.projetoIds = i.projetoIds.filter((x) => x !== p.id); });
        dados.projetos = dados.projetos.filter((x) => x.id !== p.id);
        delete dados.mapa["p:" + p.id];
        salvar(); location.hash = "#/projetos"; return;
      }
      const nome = String(fd.get("nome") || "").trim();
      if (!nome) return false;
      const campos = { nome, descricao: String(fd.get("descricao") || "").trim(), cor: fd.get("cor") || CORES[0] };
      if (existe) { Object.assign(p, campos); salvar(); render(); }
      else {
        const novo = Object.assign({ id: novoId(), status: "ativo", ondeParei: "", links: [] }, campos);
        dados.projetos.push(novo); salvar(); location.hash = `#/p/${novo.id}`;
      }
    });
  }

  function dialogoLink(p) {
    abrirDialogo(`
      <h2>Novo link · ${esc(p.nome)}</h2>
      <label class="campo">Endereço<input type="url" name="url" required placeholder="https://claude.ai/chat/…" autofocus></label>
      <label class="campo">Nome (opcional)<input name="titulo" placeholder="Ex.: Conversa do roteiro da aula 3"></label>
      <div class="acoes"><button class="btn" value="cancelar" formnovalidate>Cancelar</button><button class="btn forte" value="salvar">Salvar</button></div>`, (fd) => {
      const url = String(fd.get("url") || "").trim();
      if (!urlSegura(url)) { aviso("O link precisa começar com https://"); return false; }
      p.links.push({ titulo: String(fd.get("titulo") || "").trim(), url }); salvar(); render();
    });
  }

  function dialogoColar() {
    abrirDialogo(`
      <h2>Colar bloco do Claude</h2>
      <label class="campo">Cole aqui<textarea name="texto" style="min-height:200px;font-family:ui-monospace,monospace;font-size:13px" autofocus placeholder='{ "agenda": { "projeto": "…", "itens": [ … ] } }'></textarea></label>
      <div class="acoes"><button class="btn" value="cancelar" formnovalidate>Cancelar</button><button class="btn forte" value="salvar">Adicionar</button></div>`, (fd) => {
      try {
        const r = importarBloco(String(fd.get("texto") || ""));
        salvar(); render();
        aviso(`Pronto: ${r.itens} tarefa(s), ${r.links} link(s), ${r.ligacoes} ligação(ões)${r.novos ? `, ${r.novos} projeto(s) novo(s)` : ""}.`);
      } catch (e) {
        aviso("Não entendi o bloco. Confira se copiou tudo, das chaves { até }.");
        return false;
      }
    });
  }

  // Aceita {agenda:{…}}, [{agenda:{…}}, …] ou o bloco solto. Tolera ```json em volta.
  function importarBloco(texto) {
    const limpo = texto.trim().replace(/^```[a-z]*\s*/i, "").replace(/```\s*$/, "");
    const v = JSON.parse(limpo);
    const lista = (Array.isArray(v) ? v : [v]).map((x) => (x && x.agenda) || x);
    const r = { itens: 0, links: 0, novos: 0, ligacoes: 0 };
    const acharProjeto = (nome) => {
      let p = dados.projetos.find((x) => semAcento(x.nome) === semAcento(nome));
      if (!p) {
        p = { id: novoId(), nome: String(nome).trim(), descricao: "", cor: CORES[dados.projetos.length % CORES.length], status: "ativo", ondeParei: "", links: [] };
        dados.projetos.push(p); r.novos++;
      }
      return p;
    };
    const pendentesLig = [];
    lista.forEach((b) => {
      if (!b || (!b.projeto && !Array.isArray(b.itens))) throw new Error("vazio");
      const p = b.projeto ? acharProjeto(b.projeto) : null;
      if (p) {
        if (b.descricao && !p.descricao) p.descricao = String(b.descricao);
        if (b.ondeParei) p.ondeParei = String(b.ondeParei);
        if (b.status && STATUS[b.status]) p.status = b.status;
      }
      (b.itens || []).forEach((i) => {
        if (!i || !i.titulo) return;
        const data = /^\d{4}-\d{2}-\d{2}$/.test(i.data || "") ? i.data : "";
        const pids = [p && p.id, ...(Array.isArray(i.tambem) ? i.tambem : []).map((n) => acharProjeto(n).id)].filter(Boolean);
        let x = dados.itens.find((y) => semAcento(y.titulo) === semAcento(i.titulo) && y.data === data && (pids.length ? y.projetoIds.includes(pids[0]) : !y.projetoIds.length));
        if (x) {
          pids.forEach((id) => { if (!x.projetoIds.includes(id)) x.projetoIds.push(id); });
          if (typeof i.feito === "boolean") x.feito = i.feito;
        } else {
          x = {
            id: novoId(), projetoIds: [...new Set(pids)], titulo: String(i.titulo).trim(), data,
            hora: /^\d{2}:\d{2}$/.test(i.hora || "") ? i.hora : "", notas: String(i.notas || ""),
            link: String(i.link || ""), feito: !!i.feito, criado: Date.now(),
          };
          dados.itens.push(x); r.itens++;
        }
        (Array.isArray(i.ligadoA) ? i.ligadoA : []).forEach((t) => pendentesLig.push([x.id, t]));
      });
      if (p) (b.links || []).forEach((l) => {
        if (!l || !urlSegura(l.url) || p.links.some((x) => x.url === l.url)) return;
        p.links.push({ titulo: String(l.titulo || ""), url: String(l.url) }); r.links++;
      });
    });
    // Ligações por nome, depois que todas as tarefas existem.
    pendentesLig.forEach(([id, t]) => {
      const alvo = dados.itens.find((y) => y.id !== id && semAcento(y.titulo) === semAcento(t));
      if (alvo && !ligados(id, alvo.id)) { dados.ligacoes.push({ a: id, b: alvo.id }); r.ligacoes++; }
    });
    return r;
  }

  // ---------- Cliques nos itens (em qualquer tela) ----------
  app.addEventListener("click", (ev) => {
    const el = ev.target.closest("[data-acao]");
    if (!el || ev.target.closest("a")) return;
    const cartao = el.closest("[data-item]");
    if (cartao) {
      const i = item(cartao.dataset.item);
      if (!i) return;
      if (el.dataset.acao === "marcar") { i.feito = !i.feito; i.feitoEm = i.feito ? Date.now() : null; salvar(); render(); if (i.feito) aviso("Feito ✓"); }
      if (el.dataset.acao === "editar") dialogoItem(i);
      return;
    }
    if (el.dataset.acao === "novo-projeto") dialogoProjeto();
  });

  $("#btn-novo").addEventListener("click", () => {
    const h = location.hash || "";
    if (h.startsWith("#/projetos")) dialogoProjeto();
    else if (h.startsWith("#/mes")) dialogoItem({ data: diaSel || hoje() });
    else dialogoItem({});
  });

  // ---------- Rotas ----------
  function rotaProjeto() { const m = (location.hash || "").match(/^#\/p\/(.+)$/); return m ? m[1] : null; }
  function titulo(t) {
    $("#topo-titulo").textContent = t;
    const d = new Date();
    $("#topo-dia").textContent = `${SEM[d.getDay()]}, ${d.getDate()} de ${MES_LONGO[d.getMonth()]}`;
  }
  function abaAtual() {
    const h = location.hash || "#/";
    if (h.startsWith("#/p/") || h.startsWith("#/projetos")) return "projetos";
    if (h.startsWith("#/mapa")) return "mapa";
    if (h.startsWith("#/mes")) return "mes";
    if (h.startsWith("#/ajustes")) return "ajustes";
    return "inicio";
  }
  function render() {
    const aba = abaAtual();
    document.body.classList.toggle("no-mapa", aba === "mapa");
    document.querySelectorAll(".abas a").forEach((a) => a.classList.toggle("ativa", a.dataset.aba === aba));
    // No mapa, só redesenha (não perde zoom nem posição da tela).
    if (aba === "mapa" && $("#mapa") && telaMapa.redesenhar) { telaMapa.redesenhar(); return; }
    const pid = rotaProjeto();
    if (pid) telaProjeto(pid);
    else if (aba === "projetos") telaProjetos();
    else if (aba === "mapa") telaMapa();
    else if (aba === "mes") telaMes();
    else if (aba === "ajustes") telaAjustes();
    else telaInicio();
  }
  window.addEventListener("hashchange", () => { telaMapa.redesenhar = null; render(); window.scrollTo(0, 0); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden && !dlg.open) render(); });
  window.addEventListener("storage", (e) => { if (e.key === CHAVE) { dados = carregar(); render(); } });

  render();

  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
})();
