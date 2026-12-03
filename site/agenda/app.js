/* Minha Agenda — uma tela só: datas em cima, projetos embaixo.
   Tudo fica guardado só neste aparelho (localStorage). Nada vai para o GitHub. */
(function () {
  "use strict";

  const CHAVE = "minha-agenda-v1";
  const CORES = ["#c0782b", "#3d7a5a", "#3b6ea8", "#9a4f9e", "#c2453b", "#b8932a", "#2f8f8f", "#6b6f3a"];

  // ---------- Dados ----------
  let dados = carregar();
  function novoId() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }
  function normalizar(d) {
    d.itens.forEach((i) => {
      if (!Array.isArray(i.projetoIds)) i.projetoIds = i.projetoId ? [i.projetoId] : [];
      delete i.projetoId;
    });
    return d;
  }
  function carregar() {
    try {
      const d = JSON.parse(localStorage.getItem(CHAVE));
      if (d && Array.isArray(d.projetos) && Array.isArray(d.itens)) return normalizar(d);
    } catch (e) { /* começa do zero */ }
    const p = (nome, cor) => ({ id: novoId(), nome, cor, status: "ativo", ondeParei: "" });
    return { versao: 2, projetos: [p("Tamires", CORES[0]), p("Aya", CORES[1]), p("Professor de História", CORES[2]), p("Professor de Literatura", CORES[3])], itens: [] };
  }
  function salvar() { localStorage.setItem(CHAVE, JSON.stringify(dados)); }
  const projeto = (id) => dados.projetos.find((p) => p.id === id);
  const item = (id) => dados.itens.find((i) => i.id === id);
  const corDe = (i) => (projeto(i.projetoIds[0]) || {}).cor || "#8a8f80";

  // ---------- Datas ----------
  const pad = (n) => String(n).padStart(2, "0");
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const deIso = (s) => { const [a, m, d] = s.split("-").map(Number); return new Date(a, m - 1, d); };
  const SEM = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
  const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const MES_LONGO = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const diasAte = (s) => Math.round((deIso(s) - deIso(iso(new Date()))) / 86400000);
  function quando(s) {
    const n = diasAte(s), d = deIso(s);
    if (n === 0) return "hoje";
    if (n === 1) return "amanhã";
    if (n < 0) return `${d.getDate()} ${MES[d.getMonth()]} · atrasado`;
    if (n < 7) return `${SEM[d.getDay()]}, ${d.getDate()}`;
    return `${d.getDate()} ${MES[d.getMonth()]}`;
  }

  // ---------- Utilidades ----------
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const semAcento = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
  const $ = (s) => document.querySelector(s);
  const app = $("#app");

  function aviso(txt, desfazer) {
    const el = $("#aviso");
    el.innerHTML = esc(txt) + (desfazer ? ` <button type="button">Desfazer</button>` : "");
    el.hidden = false;
    if (desfazer) el.querySelector("button").onclick = () => { desfazer(); el.hidden = true; };
    clearTimeout(aviso.t); aviso.t = setTimeout(() => (el.hidden = true), 4000);
  }

  // ---------- Tela ----------
  function linha(i, contexto) {
    const outros = i.projetoIds.filter((id) => id !== contexto).map(projeto).filter(Boolean);
    const atras = i.data && diasAte(i.data) < 0;
    const cor = (projeto(contexto) || {}).cor || corDe(i);
    return `<li class="item" data-item="${esc(i.id)}" style="--cor:${esc(cor)}">
      <button class="check" data-marcar aria-label="Marcar como feito"></button>
      <span class="texto" data-abrir>${esc(i.titulo)}
        ${i.data ? `<span class="data ${atras ? "atras" : ""}">${esc(quando(i.data))}</span>` : ""}
        ${outros.map((p) => `<span class="tag" style="--cor:${esc(p.cor)}">${esc(p.nome)}</span>`).join("")}
        ${i.notas ? `<span class="nota">${esc(i.notas)}</span>` : ""}
      </span>
    </li>`;
  }

  function render() {
    const d = new Date();
    $("#topo-dia").textContent = `${SEM[d.getDay()]}, ${d.getDate()} de ${MES_LONGO[d.getMonth()]}`;
    const ativos = dados.projetos.filter((p) => p.status !== "concluido");
    const arquivados = dados.projetos.filter((p) => p.status === "concluido");
    const pend = dados.itens.filter((i) => !i.feito);
    const comData = pend.filter((i) => i.data && i.projetoIds.some((id) => (projeto(id) || {}).status !== "concluido"))
      .sort((a, b) => a.data.localeCompare(b.data));

    let html = "";
    if (comData.length) {
      html += `<section class="datas"><h2>Datas</h2><ul>${comData.map((i) => {
        const p = projeto(i.projetoIds[0]);
        return `<li class="item" data-item="${esc(i.id)}" style="--cor:${esc(corDe(i))}">
          <span class="quando ${diasAte(i.data) < 0 ? "atras" : ""}">${esc(quando(i.data))}</span>
          <span class="texto" data-abrir><b>${esc(p ? p.nome : "")}</b> ${esc(i.titulo)}</span></li>`;
      }).join("")}</ul></section>`;
    }

    html += ativos.map((p) => {
      const lista = pend.filter((i) => i.projetoIds.includes(p.id))
        .sort((a, b) => (a.data || "9999").localeCompare(b.data || "9999") || (a.criado || 0) - (b.criado || 0));
      return `<section class="projeto" style="--cor:${esc(p.cor)}" data-projeto="${esc(p.id)}">
        <h2 data-editar-projeto>${esc(p.nome)}</h2>
        <input class="parei" data-parei value="${esc(p.ondeParei)}" placeholder="Onde parei…" enterkeyhint="done">
        <ul>${lista.map((i) => linha(i, p.id)).join("")}</ul>
        <input class="novo" data-novo placeholder="+ adicionar" enterkeyhint="done">
      </section>`;
    }).join("");

    html += `<button class="btn-projeto" data-novo-projeto>+ Novo projeto</button>`;
    html += `<footer>
      ${arquivados.length ? `<details><summary>Arquivados (${arquivados.length})</summary>${arquivados.map((p) => `<button class="arq" data-reativar="${esc(p.id)}">${esc(p.nome)} · reativar</button>`).join("")}</details>` : ""}
      <button data-mais>Colar do Claude · Cópia de segurança</button>
    </footer>`;
    app.innerHTML = html;
  }

  // ---------- Ações na tela ----------
  app.addEventListener("click", (ev) => {
    const t = ev.target;
    const li = t.closest("[data-item]");
    if (t.closest("[data-marcar]") && li) {
      const i = item(li.dataset.item);
      i.feito = true; i.feitoEm = Date.now(); salvar(); render();
      aviso("Feito ✓", () => { i.feito = false; salvar(); render(); });
      return;
    }
    if (t.closest("[data-abrir]") && li) return editarItem(item(li.dataset.item));
    if (t.closest("[data-editar-projeto]")) return editarProjeto(projeto(t.closest("[data-projeto]").dataset.projeto));
    if (t.closest("[data-novo-projeto]")) return editarProjeto();
    if (t.closest("[data-reativar]")) { projeto(t.dataset.reativar).status = "ativo"; salvar(); render(); return; }
    if (t.closest("[data-mais]")) return mais();
  });

  app.addEventListener("keydown", (ev) => {
    if (ev.key !== "Enter") return;
    const sec = ev.target.closest("[data-projeto]");
    if (!sec) return;
    ev.preventDefault();
    if (ev.target.matches("[data-novo]")) {
      const titulo = ev.target.value.trim();
      if (!titulo) return;
      dados.itens.push({ id: novoId(), projetoIds: [sec.dataset.projeto], titulo, data: "", notas: "", feito: false, criado: Date.now() });
      salvar(); render();
      const de = app.querySelector(`[data-projeto="${sec.dataset.projeto}"] [data-novo]`);
      if (de) de.focus(); // continua escrevendo a próxima
    } else ev.target.blur();
  });

  // "Onde parei" salva sozinho.
  app.addEventListener("change", (ev) => {
    if (!ev.target.matches("[data-parei]")) return;
    projeto(ev.target.closest("[data-projeto]").dataset.projeto).ondeParei = ev.target.value.trim();
    salvar();
  });

  // ---------- Janelas ----------
  const dlg = $("#dialogo"), form = $("#dialogo-form");
  function janela(html, aoSalvar) {
    form.innerHTML = html;
    form.onsubmit = (ev) => {
      const b = ev.submitter && ev.submitter.value;
      if (b && b !== "cancelar" && aoSalvar && aoSalvar(new FormData(form), b) === false) ev.preventDefault();
    };
    dlg.showModal();
  }

  function editarItem(i) {
    janela(`
      <input name="titulo" class="grande" value="${esc(i.titulo)}" required>
      <label class="campo">Data (se tiver)<input type="date" name="data" value="${esc(i.data || "")}"></label>
      <div class="campo">Faz parte de
        <div class="chips">${dados.projetos.filter((p) => p.status !== "concluido" || i.projetoIds.includes(p.id)).map((p) =>
          `<label class="chip" style="--cor:${esc(p.cor)}"><input type="checkbox" name="p" value="${esc(p.id)}" ${i.projetoIds.includes(p.id) ? "checked" : ""}><span>${esc(p.nome)}</span></label>`).join("")}</div>
      </div>
      <label class="campo">Anotação<input name="notas" value="${esc(i.notas || "")}" placeholder="Ex.: R$ 300,00"></label>
      <div class="acoes">
        <button class="btn perigo" value="apagar" formnovalidate>Apagar</button>
        <span></span>
        <button class="btn" value="cancelar" formnovalidate>Cancelar</button>
        <button class="btn forte" value="salvar">Salvar</button>
      </div>`, (fd, b) => {
      if (b === "apagar") { dados.itens = dados.itens.filter((x) => x !== i); salvar(); render(); return; }
      const titulo = String(fd.get("titulo") || "").trim();
      const ps = fd.getAll("p");
      if (!titulo) return false;
      if (!ps.length) { aviso("Marque pelo menos um projeto."); return false; }
      Object.assign(i, { titulo, data: fd.get("data") || "", projetoIds: ps, notas: String(fd.get("notas") || "").trim() });
      salvar(); render();
    });
  }

  function editarProjeto(p) {
    const novo = !p;
    p = p || { nome: "", cor: CORES[dados.projetos.length % CORES.length] };
    janela(`
      <input name="nome" class="grande" value="${esc(p.nome)}" placeholder="Nome do projeto" required ${novo ? "autofocus" : ""}>
      <div class="cores">${CORES.map((c) => `<label><input type="radio" name="cor" value="${c}" ${c === p.cor ? "checked" : ""}><span style="--c:${c}"></span></label>`).join("")}</div>
      <div class="acoes">
        ${novo ? "<span></span>" : `<button class="btn perigo" value="apagar" formnovalidate>Apagar</button><button class="btn" value="arquivar" formnovalidate>Arquivar</button>`}
        <button class="btn" value="cancelar" formnovalidate>Cancelar</button>
        <button class="btn forte" value="salvar">Salvar</button>
      </div>`, (fd, b) => {
      if (b === "arquivar") { p.status = "concluido"; salvar(); render(); aviso(`${p.nome} arquivado.`); return; }
      if (b === "apagar") {
        if (!confirm(`Apagar “${p.nome}” e as tarefas dele?`)) return false;
        dados.itens.forEach((i) => { i.projetoIds = i.projetoIds.filter((x) => x !== p.id); });
        dados.itens = dados.itens.filter((i) => i.projetoIds.length);
        dados.projetos = dados.projetos.filter((x) => x !== p);
        salvar(); render(); return;
      }
      const nome = String(fd.get("nome") || "").trim();
      if (!nome) return false;
      if (novo) dados.projetos.push({ id: novoId(), nome, cor: fd.get("cor"), status: "ativo", ondeParei: "" });
      else Object.assign(p, { nome, cor: fd.get("cor") });
      salvar(); render();
    });
  }

  function mais() {
    janela(`
      <h2>Colar do Claude</h2>
      <p class="dica">Peça ao Claude “o bloco pra minha agenda” e cole aqui.</p>
      <textarea name="texto" placeholder='{ "agenda": { "projeto": "…", "itens": [ … ] } }'></textarea>
      <div class="acoes"><span></span><button class="btn" value="cancelar" formnovalidate>Fechar</button><button class="btn forte" value="colar">Adicionar</button></div>
      <h2>Cópia de segurança</h2>
      <p class="dica">Fica tudo só neste celular. Baixe uma cópia de vez em quando.</p>
      <div class="acoes"><button class="btn" value="baixar" formnovalidate>Baixar cópia</button>
        <label class="btn">Restaurar<input type="file" accept=".json,application/json" id="arquivo" hidden></label></div>`, (fd, b) => {
      if (b === "baixar") {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([JSON.stringify(dados, null, 2)], { type: "application/json" }));
        a.download = `agenda-${iso(new Date())}.json`; document.body.appendChild(a); a.click(); a.remove();
        return false;
      }
      if (b === "colar") {
        try { const n = importar(String(fd.get("texto") || "")); salvar(); render(); aviso(`Adicionado: ${n} tarefa(s).`); }
        catch (e) { aviso("Não entendi o bloco. Copie tudo, das chaves { até }."); return false; }
      }
    });
    $("#arquivo").addEventListener("change", (ev) => {
      const f = ev.target.files[0]; if (!f) return;
      f.text().then((txt) => {
        const d = JSON.parse(txt);
        if (!d || !Array.isArray(d.projetos) || !Array.isArray(d.itens)) throw new Error();
        if (!confirm("Trocar a agenda deste celular pela da cópia?")) return;
        dados = normalizar(d); salvar(); dlg.close(); render(); aviso("Agenda restaurada.");
      }).catch(() => aviso("Esse arquivo não é uma cópia da agenda."));
    });
  }

  // Aceita {agenda:{…}} ou uma lista deles. Tolera ```json em volta.
  function importar(texto) {
    const v = JSON.parse(texto.trim().replace(/^```[a-z]*\s*/i, "").replace(/```\s*$/, ""));
    let n = 0;
    const acharProjeto = (nome) => {
      let p = dados.projetos.find((x) => semAcento(x.nome) === semAcento(nome));
      if (!p) { p = { id: novoId(), nome: String(nome).trim(), cor: CORES[dados.projetos.length % CORES.length], status: "ativo", ondeParei: "" }; dados.projetos.push(p); }
      return p;
    };
    (Array.isArray(v) ? v : [v]).map((x) => (x && x.agenda) || x).forEach((b) => {
      if (!b || !b.projeto) throw new Error();
      const p = acharProjeto(b.projeto);
      if (b.ondeParei) p.ondeParei = String(b.ondeParei);
      if (b.status === "concluido" || b.status === "ativo") p.status = b.status;
      (b.itens || []).forEach((i) => {
        if (!i || !i.titulo) return;
        const data = /^\d{4}-\d{2}-\d{2}$/.test(i.data || "") ? i.data : "";
        const ids = [p.id, ...(i.tambem || []).map((x) => acharProjeto(x).id)];
        const ja = dados.itens.find((x) => semAcento(x.titulo) === semAcento(i.titulo) && x.projetoIds.includes(p.id));
        if (ja) { if (typeof i.feito === "boolean") ja.feito = i.feito; return; }
        dados.itens.push({ id: novoId(), projetoIds: [...new Set(ids)], titulo: String(i.titulo).trim(), data, notas: String(i.notas || ""), feito: !!i.feito, criado: Date.now() });
        n++;
      });
    });
    return n;
  }

  document.addEventListener("visibilitychange", () => { if (!document.hidden && !dlg.open && !app.contains(document.activeElement)) render(); });
  render();
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
})();
