/* Minha Agenda — agenda por projeto.
   Tudo fica guardado só neste aparelho (localStorage). Nada vai para o GitHub.
   Para levar para outro aparelho: Ajustes > Baixar cópia / Restaurar cópia. */
(function () {
  "use strict";

  const CHAVE = "minha-agenda-v1";
  const CORES = ["#c0782b", "#3d7a5a", "#3b6ea8", "#9a4f9e", "#c2453b", "#b8932a", "#2f8f8f", "#6b6f3a"];
  const STATUS = { ativo: "Ativo", pausado: "Pausado", concluido: "Concluído" };

  // ---------- Dados ----------
  let dados = carregar();

  function novoId() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }

  function inicial() {
    const p = (nome, cor, descricao) => ({ id: novoId(), nome, cor, descricao, status: "ativo", ondeParei: "", links: [] });
    return {
      versao: 1,
      projetos: [
        p("Tamires", CORES[0], "Professora"),
        p("Aya", CORES[1], "Grupo: resolvo as questões"),
        p("Professor de História", CORES[2], ""),
        p("Professor de Literatura", CORES[3], ""),
      ],
      itens: [],
    };
  }

  function carregar() {
    try {
      const bruto = localStorage.getItem(CHAVE);
      if (bruto) {
        const d = JSON.parse(bruto);
        if (d && Array.isArray(d.projetos) && Array.isArray(d.itens)) return d;
      }
    } catch (e) { /* começa do zero */ }
    const d = inicial();
    localStorage.setItem(CHAVE, JSON.stringify(d));
    return d;
  }
  function salvar() { localStorage.setItem(CHAVE, JSON.stringify(dados)); }

  const projeto = (id) => dados.projetos.find((p) => p.id === id);
  const itensDo = (id) => dados.itens.filter((i) => i.projetoId === id);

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
  function htmlItem(i, mostrarProjeto) {
    const p = projeto(i.projetoId) || { nome: "?", cor: "#888" };
    const atrasado = i.data && !i.feito && diasAte(i.data) < 0;
    const meta = [];
    if (mostrarProjeto) meta.push(`<span class="proj">${esc(p.nome)}</span>`);
    if (i.data) meta.push(`<span class="${atrasado ? "atras" : ""}">${esc(quando(i.data))}${i.hora ? " · " + esc(i.hora) : ""}</span>`);
    else meta.push("<span>sem data</span>");
    const link = urlSegura(i.link);
    const d = i.data ? deIso(i.data) : null;
    return `<div class="item ${i.feito ? "feito" : ""}" style="--cor:${esc(p.cor)}" data-item="${esc(i.id)}">
      <button class="check" data-acao="marcar" aria-label="${i.feito ? "Desmarcar" : "Marcar como feito"}">${i.feito ? "✓" : ""}</button>
      <div class="item-corpo" data-acao="editar">
        <div class="item-titulo">${esc(i.titulo)}</div>
        <div class="item-meta">${meta.join("")}</div>
        ${i.notas ? `<div class="item-notas">${esc(i.notas)}</div>` : ""}
        ${link ? `<a class="item-link" href="${esc(link)}" target="_blank" rel="noopener">Abrir link ↗</a>` : ""}
      </div>
      <div class="item-data">${d ? `<b>${d.getDate()}</b>${MES[d.getMonth()]}` : ""}</div>
    </div>`;
  }

  function htmlLista(lista, mostrarProjeto) {
    return `<div class="lista">${lista.map((i) => htmlItem(i, mostrarProjeto)).join("")}</div>`;
  }

  function secao(titulo, lista, classe = "", mostrarProjeto = true) {
    if (!lista.length) return "";
    return `<div class="secao ${classe}"><h2>${esc(titulo)}</h2><span class="conta">${lista.length}</span></div>${htmlLista(lista, mostrarProjeto)}`;
  }

  function resumoProjeto(p) {
    const pend = ordenarItens(itensDo(p.id).filter((i) => !i.feito));
    const atras = pend.filter((i) => i.data && diasAte(i.data) < 0).length;
    const prox = pend.find((i) => i.data && diasAte(i.data) >= 0) || pend.find((i) => !i.data);
    return `<a class="projeto" href="#/p/${esc(p.id)}" style="--cor:${esc(p.cor)}">
      <div class="projeto-topo"><h3>${esc(p.nome)}</h3><span class="selo ${esc(p.status)}">${esc(STATUS[p.status] || p.status)}</span></div>
      ${p.descricao ? `<div class="desc">${esc(p.descricao)}</div>` : ""}
      ${p.ondeParei ? `<div class="parei">${esc(p.ondeParei)}</div>` : ""}
      <div class="prox">${prox ? `Próximo: <b>${prox.data ? esc(quando(prox.data)) : "sem data"}</b> · ${esc(prox.titulo)}` : `<span class="dica">Nada pendente.</span>`}</div>
      <div class="rodape"><span>${pend.length} pendente${pend.length === 1 ? "" : "s"}</span>${atras ? `<span class="atras">${atras} atrasado${atras === 1 ? "" : "s"}</span>` : ""}${p.links.length ? `<span>${p.links.length} link${p.links.length === 1 ? "" : "s"}</span>` : ""}</div>
    </a>`;
  }

  // ---------- Telas ----------
  function telaInicio() {
    titulo("Agenda");
    const h = hoje();
    const pend = ordenarItens(dados.itens.filter((i) => !i.feito && (projeto(i.projetoId) || {}).status !== "concluido"));
    const atrasados = pend.filter((i) => i.data && i.data < h);
    const deHoje = pend.filter((i) => i.data === h);
    const semana = pend.filter((i) => i.data && i.data > h && i.data <= somaDias(h, 7));
    const depois = pend.filter((i) => i.data && i.data > somaDias(h, 7));
    const semData = pend.filter((i) => !i.data);
    const ativos = dados.projetos.filter((p) => p.status === "ativo");

    let html = "";
    html += secao("Atrasados", atrasados, "atrasado");
    html += `<div class="secao"><h2>Hoje</h2><span class="conta">${deHoje.length}</span></div>`;
    html += deHoje.length ? htmlLista(deHoje, true) : `<div class="vazio">Nada marcado para hoje.</div>`;
    html += secao("Próximos 7 dias", semana);
    html += secao("Mais pra frente", depois.slice(0, 15));
    html += secao("Sem data", semData);
    html += `<div class="secao"><h2>Onde estou em cada projeto</h2><a class="conta" href="#/projetos">ver todos</a></div>`;
    html += ativos.length ? `<div class="grade">${ativos.map(resumoProjeto).join("")}</div>` : `<div class="vazio">Nenhum projeto ativo.</div>`;
    app.innerHTML = html;
  }

  function telaProjetos() {
    titulo("Projetos");
    const grupo = (st, nome) => {
      const l = dados.projetos.filter((p) => p.status === st);
      return l.length ? `<div class="secao"><h2>${nome}</h2><span class="conta">${l.length}</span></div><div class="grade">${l.map(resumoProjeto).join("")}</div>` : "";
    };
    app.innerHTML = grupo("ativo", "Ativos") + grupo("pausado", "Pausados") + grupo("concluido", "Concluídos") +
      `<div class="botoes"><button class="btn forte" data-acao="novo-projeto">+ Novo projeto</button></div>`;
  }

  function telaProjeto(id) {
    const p = projeto(id);
    if (!p) { location.hash = "#/projetos"; return; }
    titulo(p.nome);
    const todos = ordenarItens(itensDo(id));
    const pend = todos.filter((i) => !i.feito);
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

      <div class="secao"><h2>Próximos passos</h2><span class="conta">${pend.length}</span></div>
      ${pend.length ? htmlLista(pend, false) : `<div class="vazio">Nada pendente aqui.</div>`}
      <div class="botoes"><button class="btn forte" data-acao="novo-item">+ Adicionar tarefa / data</button></div>

      <div class="secao"><h2>Links e conversas</h2><span class="conta">${p.links.length}</span></div>
      <div class="bloco">
        ${p.links.length ? `<ul class="links">${p.links.map((l, n) => {
          const u = urlSegura(l.url);
          return `<li>${u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(l.titulo || u)}</a>` : `<span>${esc(l.titulo)}</span>`}<button class="x" data-tirar-link="${n}" aria-label="Remover">×</button></li>`;
        }).join("")}</ul>` : `<div class="vazio">Guarde aqui os links das conversas com o Claude, documentos, pastas do Drive…</div>`}
        <div class="botoes"><button class="btn pequeno" data-acao="novo-link">+ Link</button></div>
      </div>

      ${feitos.length ? `<details class="feitos"><summary>Feitos (${feitos.length})</summary>${htmlLista(feitos, false)}</details>` : ""}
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
    app.querySelector('[data-acao="novo-item"]').addEventListener("click", () => dialogoItem({ projetoId: p.id }));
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
      const pontos = lista.slice(0, 6).map((i) => `<span class="ponto" style="--cor:${esc((projeto(i.projetoId) || {}).cor || "#888")};${i.feito ? "opacity:.35" : ""}"></span>`).join("");
      cel += `<button data-dia="${s}" class="${d.getMonth() !== m - 1 ? "fora" : ""} ${s === h ? "hoje" : ""} ${s === diaSel ? "sel" : ""}">${d.getDate()}<span class="pontos">${pontos}</span></button>`;
    }
    const doDia = ordenarItens(porDia[diaSel] || []);
    app.innerHTML = `
      <div class="mes-nav"><button data-mes="-1" aria-label="Mês anterior">‹</button><h2>${MES_LONGO[m - 1]} ${a}</h2><button data-mes="1" aria-label="Próximo mês">›</button></div>
      <div class="cal">${cel}</div>
      <div class="secao"><h2>${esc(dataCurta(diaSel))}</h2><span class="conta">${doDia.length}</span></div>
      ${doDia.length ? htmlLista(doDia, true) : `<div class="vazio">Nada neste dia.</div>`}
      <div class="botoes"><button class="btn" data-acao="novo-no-dia">+ Adicionar neste dia</button></div>`;
    app.querySelectorAll("[data-dia]").forEach((b) => b.addEventListener("click", () => { diaSel = b.dataset.dia; mesVisto = diaSel.slice(0, 7); render(); }));
    app.querySelectorAll("[data-mes]").forEach((b) => b.addEventListener("click", () => {
      const d = new Date(a, m - 1 + Number(b.dataset.mes), 1); mesVisto = iso(d).slice(0, 7); render();
    }));
    app.querySelector('[data-acao="novo-no-dia"]').addEventListener("click", () => dialogoItem({ data: diaSel }));
  }

  const MODELO_CLAUDE = `{
  "agenda": {
    "projeto": "Tamires",
    "ondeParei": "Roteiro da aula 3 pronto; falta revisar.",
    "itens": [
      { "titulo": "Mandar roteiro da aula 3", "data": "2026-12-08", "hora": "14:00", "notas": "…" }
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
        <p class="dica">No fim de uma conversa, peça: <b>“me dá o bloco pra minha agenda”</b>. O Claude responde com um texto como o de baixo. Copie e cole aqui: ele cria o projeto (se ainda não existir) e adiciona as tarefas, o “onde parei” e os links.</p>
        <div class="botoes"><button class="btn forte" data-acao="colar">Colar bloco do Claude</button><button class="btn" data-acao="ver-modelo">Ver modelo</button></div>
      </div>

      <div class="secao"><h2>Cópia de segurança</h2></div>
      <div class="bloco">
        <p class="dica">A agenda fica guardada só neste aparelho e neste navegador (ninguém mais vê). Baixe uma cópia de vez em quando, e use “Restaurar” para levar tudo para outro aparelho.</p>
        <p class="dica">${dados.projetos.length} projetos · ${total} tarefas (${feitos} feitas)</p>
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
      <p class="dica">Também aceita uma lista com vários blocos: <code>[{ "agenda": … }, { "agenda": … }]</code>.</p>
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
        dados = d; salvar(); aviso("Agenda restaurada."); location.hash = "#/";
      }).catch(() => aviso("Esse arquivo não é uma cópia da agenda."));
    });
    on("limpar-feitos", () => {
      if (!feitos || !confirm(`Apagar ${feitos} tarefa(s) feita(s)?`)) return;
      dados.itens = dados.itens.filter((i) => !i.feito); salvar(); render();
    });
    on("zerar", () => {
      if (!confirm("Apagar TODOS os projetos e tarefas deste aparelho? (baixe uma cópia antes)")) return;
      if (!confirm("Certeza mesmo?")) return;
      dados = { versao: 1, projetos: [], itens: [] }; salvar(); location.hash = "#/";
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

  function opcoesProjetos(sel) {
    return dados.projetos.filter((p) => p.status !== "concluido" || p.id === sel)
      .map((p) => `<option value="${esc(p.id)}" ${p.id === sel ? "selected" : ""}>${esc(p.nome)}</option>`).join("");
  }

  function dialogoItem(base) {
    if (!dados.projetos.length) { aviso("Crie um projeto primeiro."); dialogoProjeto(); return; }
    const existe = base && base.id;
    const i = Object.assign({ titulo: "", data: "", hora: "", notas: "", link: "", projetoId: rotaProjeto() || dados.projetos.find((p) => p.status === "ativo")?.id || dados.projetos[0].id }, base);
    abrirDialogo(`
      <h2>${existe ? "Editar" : "Nova tarefa / data"}</h2>
      <label class="campo">O quê<input name="titulo" required value="${esc(i.titulo)}" placeholder="Ex.: Preparar roteiro da aula" ${existe ? "" : "autofocus"}></label>
      <label class="campo">Projeto<select name="projetoId">${opcoesProjetos(i.projetoId)}</select></label>
      <div class="duas">
        <label class="campo">Dia<input type="date" name="data" value="${esc(i.data)}"></label>
        <label class="campo">Hora (opcional)<input type="time" name="hora" value="${esc(i.hora)}"></label>
      </div>
      <label class="campo">Notas<textarea name="notas" placeholder="Detalhes, o que preparar…">${esc(i.notas)}</textarea></label>
      <label class="campo">Link (opcional)<input type="url" name="link" value="${esc(i.link)}" placeholder="https://claude.ai/chat/…"></label>
      <div class="acoes">
        ${existe ? `<button class="btn perigo esq" data-extra="apagar">Apagar</button>` : ""}
        <button class="btn" value="cancelar" formnovalidate>Cancelar</button>
        <button class="btn forte" value="salvar">Salvar</button>
      </div>`, (fd, acao) => {
      if (acao === "apagar") {
        if (!confirm("Apagar esta tarefa?")) return false;
        dados.itens = dados.itens.filter((x) => x.id !== i.id); salvar(); render(); return;
      }
      const titulo = String(fd.get("titulo") || "").trim();
      if (!titulo) return false;
      const novo = {
        titulo, projetoId: fd.get("projetoId"), data: fd.get("data") || "", hora: fd.get("hora") || "",
        notas: String(fd.get("notas") || "").trim(), link: String(fd.get("link") || "").trim(),
      };
      if (existe) Object.assign(dados.itens.find((x) => x.id === i.id), novo);
      else dados.itens.push(Object.assign({ id: novoId(), feito: false, criado: Date.now() }, novo));
      salvar(); render(); aviso(existe ? "Atualizado." : "Adicionado.");
    });
  }

  function dialogoProjeto(p) {
    const existe = !!p;
    p = p || { nome: "", descricao: "", cor: CORES[dados.projetos.length % CORES.length] };
    abrirDialogo(`
      <h2>${existe ? "Editar projeto" : "Novo projeto"}</h2>
      <label class="campo">Nome<input name="nome" required value="${esc(p.nome)}" placeholder="Ex.: Tamires" ${existe ? "" : "autofocus"}></label>
      <label class="campo">Descrição (opcional)<input name="descricao" value="${esc(p.descricao)}" placeholder="Ex.: Professora de inglês, aulas e roteiros"></label>
      <div class="campo">Cor<div class="cores">${CORES.map((c) => `<label><input type="radio" name="cor" value="${c}" ${c === p.cor ? "checked" : ""}><span style="--c:${c}"></span></label>`).join("")}</div></div>
      <div class="acoes">
        ${existe ? `<button class="btn perigo esq" data-extra="apagar">Apagar projeto</button>` : ""}
        <button class="btn" value="cancelar" formnovalidate>Cancelar</button>
        <button class="btn forte" value="salvar">Salvar</button>
      </div>`, (fd, acao) => {
      if (acao === "apagar") {
        const n = itensDo(p.id).length;
        if (!confirm(`Apagar o projeto “${p.nome}”${n ? ` e as ${n} tarefas dele` : ""}?`)) return false;
        dados.projetos = dados.projetos.filter((x) => x.id !== p.id);
        dados.itens = dados.itens.filter((x) => x.projetoId !== p.id);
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
        aviso(`Pronto: ${r.itens} tarefa(s), ${r.links} link(s)${r.novos ? `, ${r.novos} projeto(s) novo(s)` : ""}.`);
      } catch (e) {
        aviso("Não entendi o bloco. Confira se copiou tudo, das chaves { até }.");
        return false;
      }
    });
  }

  // Aceita {agenda:{…}}, [{agenda:{…}}, …] ou o bloco solto. Tolera ```json em volta.
  function importarBloco(texto) {
    const limpo = texto.trim().replace(/^```[a-z]*\s*/i, "").replace(/```\s*$/, "");
    let v = JSON.parse(limpo);
    const lista = (Array.isArray(v) ? v : [v]).map((x) => (x && x.agenda) || x);
    const r = { itens: 0, links: 0, novos: 0 };
    lista.forEach((b) => {
      if (!b || !b.projeto) throw new Error("sem projeto");
      let p = dados.projetos.find((x) => semAcento(x.nome) === semAcento(b.projeto));
      if (!p) {
        p = { id: novoId(), nome: String(b.projeto).trim(), descricao: String(b.descricao || ""), cor: CORES[dados.projetos.length % CORES.length], status: "ativo", ondeParei: "", links: [] };
        dados.projetos.push(p); r.novos++;
      }
      if (b.descricao && !p.descricao) p.descricao = String(b.descricao);
      if (b.ondeParei) p.ondeParei = String(b.ondeParei);
      if (b.status && STATUS[b.status]) p.status = b.status;
      (b.itens || []).forEach((i) => {
        if (!i || !i.titulo) return;
        const data = /^\d{4}-\d{2}-\d{2}$/.test(i.data || "") ? i.data : "";
        const repetido = dados.itens.some((x) => x.projetoId === p.id && semAcento(x.titulo) === semAcento(i.titulo) && x.data === data);
        if (repetido) return;
        dados.itens.push({
          id: novoId(), projetoId: p.id, titulo: String(i.titulo).trim(), data,
          hora: /^\d{2}:\d{2}$/.test(i.hora || "") ? i.hora : "", notas: String(i.notas || ""),
          link: String(i.link || ""), feito: !!i.feito, criado: Date.now(),
        });
        r.itens++;
      });
      (b.links || []).forEach((l) => {
        if (!l || !urlSegura(l.url) || p.links.some((x) => x.url === l.url)) return;
        p.links.push({ titulo: String(l.titulo || ""), url: String(l.url) }); r.links++;
      });
    });
    return r;
  }

  // ---------- Cliques nos itens (em qualquer tela) ----------
  app.addEventListener("click", (ev) => {
    const el = ev.target.closest("[data-acao]");
    if (!el || ev.target.closest("a")) return;
    const cartao = el.closest("[data-item]");
    if (cartao) {
      const i = dados.itens.find((x) => x.id === cartao.dataset.item);
      if (!i) return;
      if (el.dataset.acao === "marcar") { i.feito = !i.feito; i.feitoEm = i.feito ? Date.now() : null; salvar(); render(); if (i.feito) aviso("Feito ✓"); }
      if (el.dataset.acao === "editar") dialogoItem(i);
      return;
    }
    if (el.dataset.acao === "novo-projeto") dialogoProjeto();
  });

  $("#btn-novo").addEventListener("click", () => {
    if ((location.hash || "").startsWith("#/projetos")) dialogoProjeto();
    else if ((location.hash || "").startsWith("#/mes")) dialogoItem({ data: diaSel || hoje() });
    else dialogoItem({});
  });

  // ---------- Rotas ----------
  function rotaProjeto() { const m = (location.hash || "").match(/^#\/p\/(.+)$/); return m ? m[1] : null; }
  function titulo(t) {
    $("#topo-titulo").textContent = t;
    const d = new Date();
    $("#topo-dia").textContent = `${SEM[d.getDay()]}, ${d.getDate()} de ${MES_LONGO[d.getMonth()]}`;
  }
  function render() {
    const h = location.hash || "#/";
    const aba = h.startsWith("#/p/") || h.startsWith("#/projetos") ? "projetos" : h.startsWith("#/mes") ? "mes" : h.startsWith("#/ajustes") ? "ajustes" : "inicio";
    document.querySelectorAll(".abas a").forEach((a) => a.classList.toggle("ativa", a.dataset.aba === aba));
    const pid = rotaProjeto();
    if (pid) telaProjeto(pid);
    else if (aba === "projetos") telaProjetos();
    else if (aba === "mes") telaMes();
    else if (aba === "ajustes") telaAjustes();
    else telaInicio();
  }
  window.addEventListener("hashchange", () => { render(); window.scrollTo(0, 0); });
  // Volta para a tela certa quando o app é reaberto em outro dia.
  document.addEventListener("visibilitychange", () => { if (!document.hidden && !dlg.open) render(); });
  // Se outra aba mudou os dados, recarrega.
  window.addEventListener("storage", (e) => { if (e.key === CHAVE) { dados = carregar(); render(); } });

  render();

  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
})();
