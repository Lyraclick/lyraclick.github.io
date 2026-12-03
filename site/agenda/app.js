/* Minha Agenda — uma tela só: datas em cima, projetos embaixo.
   Tudo fica guardado só neste aparelho (localStorage). Nada vai para o GitHub. */
(function () {
  "use strict";

  const CHAVE = "minha-agenda-v1";
  const CORES = ["#c0782b", "#3d7a5a", "#3b6ea8", "#9a4f9e", "#c2453b", "#b8932a", "#2f8f8f", "#6b6f3a"];

  const BALOES_PADRAO = [["Editar", "#e0583f"], ["Gravar", "#d63384"], ["Fotografar", "#7b5cd6"], ["Postar", "#1f9bd1"],
    ["Roteiro", "#d99a06"], ["Cobrar", "#2e9e5b"], ["Pagar", "#0f9d8a"], ["Comprar", "#6c757d"]];

  // ---------- Dados ----------
  let dados = carregar();
  function novoId() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }
  function normalizar(d) {
    d.itens.forEach((i) => {
      if (!Array.isArray(i.projetoIds)) i.projetoIds = i.projetoId ? [i.projetoId] : [];
      delete i.projetoId;
      if (!Array.isArray(i.baloes)) i.baloes = [];
    });
    if (!Array.isArray(d.baloes)) d.baloes = BALOES_PADRAO.map(([nome, cor]) => ({ id: novoId(), nome, cor }));
    return d;
  }
  function carregar() {
    try {
      const d = JSON.parse(localStorage.getItem(CHAVE));
      if (d && Array.isArray(d.projetos) && Array.isArray(d.itens)) return normalizar(d);
    } catch (e) { /* começa do zero */ }
    const p = (nome, cor) => ({ id: novoId(), nome, cor, status: "ativo", ondeParei: "" });
    return normalizar({ versao: 2, projetos: [p("Tamires", CORES[0]), p("Aya", CORES[1]), p("Professor de História", CORES[2]), p("Professor de Literatura", CORES[3])], itens: [] });
  }
  function salvarLocal() { localStorage.setItem(CHAVE, JSON.stringify(dados)); }
  function salvar() { salvarLocal(); agendarSync(); }
  const projeto = (id) => dados.projetos.find((p) => p.id === id);
  const item = (id) => dados.itens.find((i) => i.id === id);
  const balao = (id) => dados.baloes.find((b) => b.id === id);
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
    return `<li class="item ${i.feito ? "feito" : ""}" data-item="${esc(i.id)}" style="--cor:${esc(cor)}">
      <button class="check" data-marcar aria-label="${i.feito ? "Desmarcar" : "Marcar como feito"}">${i.feito ? "✓" : ""}</button>
      <span class="texto" data-abrir>${esc(i.titulo)}
        ${i.data ? `<span class="data ${atras ? "atras" : ""}">${esc(quando(i.data))}</span>` : ""}
        ${i.baloes.map(balao).filter(Boolean).map((b) => `<button type="button" class="balao" data-tirar-balao="${esc(b.id)}" style="--b:${esc(b.cor)}" aria-label="Tirar ${esc(b.nome)}">${esc(b.nome)}<span class="x">×</span></button>`).join("")}
        ${outros.map((p) => `<span class="tag" style="--cor:${esc(p.cor)}">${esc(p.nome)}</span>`).join("")}
        ${i.notas ? `<span class="nota">${esc(i.notas)}</span>` : ""}
      </span>
      <span class="alca" data-alca aria-label="Arrastar para mudar a ordem">≡</span>
    </li>`;
  }

  const posicao = (i) => (typeof i.ordem === "number" ? i.ordem : i.criado || 0);

  function render() {
    const d = new Date();
    $("#topo-dia").textContent = `${SEM[d.getDay()]}, ${d.getDate()} de ${MES_LONGO[d.getMonth()]}`;
    const ativos = dados.projetos.filter((p) => p.status !== "concluido");
    const arquivados = dados.projetos.filter((p) => p.status === "concluido");
    const pend = dados.itens.filter((i) => !i.feito);
    const comData = pend.filter((i) => i.data && i.projetoIds.some((id) => (projeto(id) || {}).status !== "concluido"))
      .sort((a, b) => a.data.localeCompare(b.data));

    $("#barra").innerHTML = dados.baloes.map((b) => `<span class="balao" data-balao="${esc(b.id)}" style="--b:${esc(b.cor)}">${esc(b.nome)}</span>`).join("") +
      `<button class="balao lapis" data-editar-baloes aria-label="Editar balões">✎</button>`;
    let html = "";
    if (!dados.itens.length) {
      html += `<section class="vazia"><b>Agenda vazia?</b> Copie o link que o Claude mandou e toque aqui:
        <button class="btn forte" data-colar>📋 Colar link do Claude</button></section>`;
    }
    if (comData.length) {
      html += `<section class="datas"><h2>Datas</h2><ul>${comData.map((i) => {
        const p = projeto(i.projetoIds[0]);
        return `<li class="item" data-item="${esc(i.id)}" style="--cor:${esc(corDe(i))}">
          <span class="quando ${diasAte(i.data) < 0 ? "atras" : ""}">${esc(quando(i.data))}</span>
          <span class="texto" data-abrir><b>${esc(p ? p.nome : "")}</b> ${esc(i.titulo)}</span></li>`;
      }).join("")}</ul></section>`;
    }

    html += `<div class="projetos">` + ativos.map((p) => {
      const todas = dados.itens.filter((i) => i.projetoIds.includes(p.id)).sort((a, b) => posicao(a) - posicao(b));
      const lista = todas.filter((i) => !i.feito);
      const riscadas = todas.length - lista.length;
      const n = (parseInt(p.id.slice(-3), 36) || 0) % 7;
      const giro = ((n - 3) * 0.5).toFixed(1); // solto, cada cartão fica um pouco torto
      return `<section class="projeto" style="--cor:${esc(p.cor)};--giro:${giro}deg" data-projeto="${esc(p.id)}">
        <div class="cab"><h2 data-editar-projeto>${esc(p.nome)}</h2><span class="alca" data-alca-projeto aria-label="Arrastar para mudar a ordem do projeto">≡</span></div>
        <input class="parei" data-parei value="${esc(p.ondeParei)}" placeholder="Onde parei…" enterkeyhint="done">
        <ul>${todas.map((i) => linha(i, p.id)).join("")}</ul>
        ${riscadas ? `<button type="button" class="limpar" data-limpar>Apagar riscadas (${riscadas})</button>` : ""}
        <input class="novo" data-novo placeholder="+ adicionar" enterkeyhint="done">
      </section>`;
    }).join("") + `</div>`;

    html += `<button class="btn-projeto" data-novo-projeto>+ Novo projeto</button>`;
    html += `<footer>
      ${arquivados.length ? `<details><summary>Arquivados (${arquivados.length})</summary>${arquivados.map((p) => `<button class="arq" data-reativar="${esc(p.id)}">${esc(p.nome)} · reativar</button>`).join("")}</details>` : ""}
      <button class="colar" data-colar>📋 Colar link do Claude</button>
      <button data-mais>Cópia de segurança e mais</button>
    </footer>`;
    app.innerHTML = html;
    posicionarQuadro();
  }

  // ---------- Ações na tela ----------
  app.addEventListener("click", (ev) => {
    const t = ev.target;
    if (cartaoArrastado) { cartaoArrastado = false; return; } // foi o fim de um arraste, não um toque
    const li = t.closest("[data-item]");
    if (t.closest("[data-marcar]") && li) {
      const i = item(li.dataset.item);
      i.feito = !i.feito; i.feitoEm = i.feito ? Date.now() : null; salvar(); render();
      return;
    }
    const tb = t.closest("[data-tirar-balao]");
    if (tb && ignorarClique) { ignorarClique = false; return; }
    if (tb && li) {
      const i = item(li.dataset.item), id = tb.dataset.tirarBalao, b = balao(id);
      i.baloes = i.baloes.filter((x) => x !== id); salvar(); render();
      aviso(`${b ? b.nome : "Balão"} tirado`, () => { i.baloes.push(id); salvar(); render(); });
      return;
    }
    if (t.closest("[data-abrir]") && li) return editarItem(item(li.dataset.item));
    if (t.closest("[data-editar-projeto]")) return editarProjeto(projeto(t.closest("[data-projeto]").dataset.projeto));
    if (t.closest("[data-novo-projeto]")) return editarProjeto();
    if (t.closest("[data-reativar]")) { projeto(t.dataset.reativar).status = "ativo"; salvar(); render(); return; }
    if (t.closest("[data-mais]")) return mais();
    if (t.closest("[data-limpar]")) {
      const pid = t.closest("[data-projeto]").dataset.projeto;
      const feitas = dados.itens.filter((i) => i.feito && i.projetoIds.includes(pid));
      if (!feitas.length || !confirm(`Apagar ${feitas.length} tarefa(s) riscada(s) de ${projeto(pid).nome}?`)) return;
      // Se a tarefa também está em outro projeto, sai só deste.
      feitas.forEach((i) => { i.projetoIds = i.projetoIds.filter((x) => x !== pid); });
      dados.itens = dados.itens.filter((i) => i.projetoIds.length);
      salvar(); render(); return;
    }
    if (t.closest("[data-colar]")) return colarRapido();
  });

  app.addEventListener("keydown", (ev) => {
    if (ev.key !== "Enter") return;
    const sec = ev.target.closest("[data-projeto]");
    if (!sec) return;
    ev.preventDefault();
    if (ev.target.matches("[data-novo]")) {
      const titulo = ev.target.value.trim();
      if (!titulo) return;
      dados.itens.push({ id: novoId(), projetoIds: [sec.dataset.projeto], baloes: [], ordem: Date.now(), titulo, data: "", notas: "", feito: false, criado: Date.now() });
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
  // Enter num campo = botão principal (Salvar). Nunca o primeiro botão da janela, que pode ser "Apagar".
  form.addEventListener("keydown", (ev) => {
    if (ev.key !== "Enter" || ev.target.tagName !== "INPUT" || ev.isComposing) return;
    ev.preventDefault();
    const principal = form.querySelector(".btn.forte");
    if (principal) form.requestSubmit(principal);
  });

  function editarItem(i) {
    janela(`
      <input name="titulo" class="grande" value="${esc(i.titulo)}" required>
      <label class="campo">Data (se tiver)<input type="date" name="data" value="${esc(i.data || "")}"></label>
      <div class="campo">Faz parte de
        <div class="chips">${dados.projetos.filter((p) => p.status !== "concluido" || i.projetoIds.includes(p.id)).map((p) =>
          `<label class="chip" style="--cor:${esc(p.cor)}"><input type="checkbox" name="p" value="${esc(p.id)}" ${i.projetoIds.includes(p.id) ? "checked" : ""}><span>${esc(p.nome)}</span></label>`).join("")}</div>
      </div>
      <div class="campo">Balões
        <div class="chips">${dados.baloes.map((b) =>
          `<label class="chip" style="--cor:${esc(b.cor)}"><input type="checkbox" name="b" value="${esc(b.id)}" ${i.baloes.includes(b.id) ? "checked" : ""}><span>${esc(b.nome)}</span></label>`).join("")}</div>
      </div>
      <label class="campo">Anotação<input name="notas" value="${esc(i.notas || "")}" placeholder="Ex.: R$ 300,00"></label>
      <div class="acoes">
        <button class="btn perigo" value="apagar" formnovalidate>Apagar</button>
        <span></span>
        <button class="btn" value="cancelar" formnovalidate>Cancelar</button>
        <button class="btn forte" value="salvar">Salvar</button>
      </div>`, (fd, b) => {
      if (b === "apagar") {
        if (!confirm(`Apagar “${i.titulo}”?`)) return false;
        dados.itens = dados.itens.filter((x) => x !== i); salvar(); render(); return;
      }
      const titulo = String(fd.get("titulo") || "").trim();
      const ps = fd.getAll("p");
      if (!titulo) return false;
      if (!ps.length) { aviso("Marque pelo menos um projeto."); return false; }
      Object.assign(i, { titulo, data: fd.get("data") || "", projetoIds: ps, baloes: fd.getAll("b"), notas: String(fd.get("notas") || "").trim() });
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
    const nuvem = sync
      ? `<p class="dica">Ligada ✓ — celular e computador ficam iguais.</p>
         <div class="acoes"><button class="btn" value="sync-agora" formnovalidate>Sincronizar agora</button>
         <button class="btn perigo" value="desligar" formnovalidate>Desligar neste aparelho</button></div>`
      : `<p class="dica">Para usar no celular e no computador. Veja como criar a ponte em <b>ferramentas/agenda/COMO-INSTALAR.md</b> (ou peça ao Claude).</p>
         <label class="campo">Link da ponte (termina em /exec)<input name="url" type="url" placeholder="https://script.google.com/macros/s/…/exec"></label>
         <label class="campo">Senha<input name="senha" type="password" autocomplete="current-password"></label>
         <div class="acoes"><span></span><button class="btn forte" value="ligar" formnovalidate>Ligar</button></div>`;
    janela(`
      <h2>Sincronizar (celular + computador)</h2>
      ${nuvem}
      <h2>Colar do Claude</h2>
      <p class="dica">Cole aqui o link ou o bloco que o Claude mandou.</p>
      <textarea name="texto" placeholder="https://lyraclick.github.io/agenda/#importar=…"></textarea>
      <div class="acoes"><span></span><button class="btn" value="cancelar" formnovalidate>Fechar</button><button class="btn forte" value="colar">Adicionar</button></div>
      <h2>Cópia de segurança</h2>
      <p class="dica">Fica tudo só neste celular. Baixe uma cópia de vez em quando.</p>
      <div class="acoes"><button class="btn" value="baixar" formnovalidate>Baixar cópia</button>
        <label class="btn">Restaurar<input type="file" accept=".json,application/json" id="arquivo" hidden></label></div>`, (fd, b) => {
      if (b === "ligar") { ligarNuvem(String(fd.get("url") || "").trim(), String(fd.get("senha") || "")); return false; }
      if (b === "sync-agora") { sincronizar(); return; }
      if (b === "desligar") {
        if (!confirm("Desligar a sincronização neste aparelho? A agenda continua aqui, só para de atualizar com os outros.")) return false;
        sync = null; base = null; localStorage.removeItem(CHAVE_SYNC); localStorage.removeItem(CHAVE_BASE); estadoNuvem(""); return;
      }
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
  // Aceita o link (.../#importar=...) ou só o código dele, além do bloco em texto.
  function deLink(texto) {
    const m = String(texto).match(/importar=([A-Za-z0-9_\-+/=]+)/);
    if (!m) return texto;
    const b64 = m[1].replace(/-/g, "+").replace(/_/g, "/");
    return new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)));
  }
  function importar(texto) {
    texto = deLink(texto);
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
        const bs = (i.baloes || []).map((nome) => {
          let b = dados.baloes.find((x) => semAcento(x.nome) === semAcento(nome));
          if (!b) {
            const padrao = BALOES_PADRAO.find(([n]) => semAcento(n) === semAcento(nome));
            b = { id: novoId(), nome: String(nome).trim(), cor: padrao ? padrao[1] : "#6c757d" }; dados.baloes.push(b);
          }
          return b.id;
        });
        // Já existe (ex.: colou o mesmo bloco de novo): só completa, não duplica.
        const ja = dados.itens.find((x) => semAcento(x.titulo) === semAcento(i.titulo) && x.projetoIds.includes(p.id));
        if (ja) {
          if (typeof i.feito === "boolean") ja.feito = i.feito;
          if (data && !ja.data) ja.data = data;
          ja.baloes = [...new Set([...(ja.baloes || []), ...bs])];
          ids.forEach((id) => { if (!ja.projetoIds.includes(id)) ja.projetoIds.push(id); });
          return;
        }
        dados.itens.push({ id: novoId(), baloes: bs, projetoIds: [...new Set(ids)], titulo: String(i.titulo).trim(), data, notas: String(i.notas || ""), feito: !!i.feito, criado: Date.now() });
        n++;
      });
    });
    return n;
  }

  // ---------- Ver como lista ou com os cartões soltos ----------
  const CHAVE_VISTA = "minha-agenda-vista", CHAVE_QUADRO = "minha-agenda-quadro";
  const botaoVista = $("#btn-vista");
  let quadro = lerJSON(CHAVE_QUADRO) || {}; // posição de cada cartão solto neste aparelho: { id: {x, y, z} }
  const modoSolto = () => document.body.classList.contains("modo-solto");
  function aplicarVista(modo, animar) {
    const els = animar ? [...app.querySelectorAll(".projeto")] : [];
    const antes = new Map(els.map((el) => [el, el.getBoundingClientRect()]));
    document.body.classList.toggle("modo-solto", modo === "solto");
    botaoVista.textContent = modo === "solto" ? "☰ Lista" : "✦ Soltar";
    botaoVista.setAttribute("aria-pressed", modo === "solto");
    localStorage.setItem(CHAVE_VISTA, modo);
    posicionarQuadro();
    if (!animar || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Cada cartão desliza da posição antiga para a nova.
    els.forEach((el) => {
      const a = antes.get(el), b = el.getBoundingClientRect();
      if (!a || !b.width) return;
      el.animate([{ translate: `${a.left - b.left}px ${a.top - b.top}px` }, { translate: "0 0" }], { duration: 500, easing: "cubic-bezier(.2,.8,.2,1)" });
    });
  }

  // Coloca cada cartão no lugar dele. Quem ainda não tem lugar vai para baixo, em colunas.
  function posicionarQuadro() {
    const cont = app.querySelector(".projetos");
    if (!cont) return;
    const cards = [...cont.querySelectorAll(".projeto")];
    if (!modoSolto()) {
      cont.style.height = "";
      cards.forEach((c) => { c.style.left = c.style.top = c.style.width = c.style.zIndex = ""; });
      return;
    }
    const W = cont.clientWidth, gap = 16;
    const cw = Math.round(Math.min(330, W * 0.88));
    const cols = Math.max(1, Math.floor((W + gap) / (cw + gap)));
    const margem = Math.max(0, (W - cols * cw - (cols - 1) * gap) / 2);
    cards.forEach((c) => { c.style.width = cw + "px"; });
    let fundo = 0, novo = false;
    const sem = [];
    cards.forEach((c) => {
      const pos = quadro[c.dataset.projeto];
      if (!pos) { sem.push(c); return; }
      pos.x = Math.max(0, Math.min(pos.x, W - cw));
      c.style.left = pos.x + "px"; c.style.top = pos.y + "px"; c.style.zIndex = pos.z || 1;
      fundo = Math.max(fundo, pos.y + c.offsetHeight + gap);
    });
    const alturas = Array(cols).fill(fundo);
    sem.forEach((c, k) => {
      const col = alturas.indexOf(Math.min(...alturas));
      const solto = cols === 1 ? ((k % 3) - 1) * (W - cw) / 2 : 0; // no celular, um pouco para os lados
      const pos = { x: Math.round(margem + col * (cw + gap) + solto + (W - cw) / 2 * (cols === 1 ? 1 : 0)), y: alturas[col], z: 1 };
      pos.x = Math.max(0, Math.min(pos.x, W - cw));
      quadro[c.dataset.projeto] = pos; novo = true;
      c.style.left = pos.x + "px"; c.style.top = pos.y + "px"; c.style.zIndex = 1;
      alturas[col] += c.offsetHeight + gap;
    });
    fundo = Math.max(fundo, ...alturas);
    cont.style.height = fundo + 60 + "px";
    if (novo) localStorage.setItem(CHAVE_QUADRO, JSON.stringify(quadro));
  }
  window.addEventListener("resize", () => posicionarQuadro());

  // Arrastar um cartão solto pelo topo dele (nome do projeto).
  let cartao = null, cartaoArrastado = false;
  app.addEventListener("pointerdown", (e) => {
    if (!modoSolto() || e.button > 0) return;
    const card = e.target.closest(".projeto");
    if (!card || !(e.target.closest(".cab") || e.target === card)) return;
    const pos = quadro[card.dataset.projeto] || { x: 0, y: 0 };
    cartao = { card, id: card.dataset.projeto, x0: e.clientX, y0: e.clientY + scrollY, ox: pos.x, oy: pos.y, x: e.clientX, y: e.clientY, ativo: false };
  });
  function moverCartao() {
    const c = cartao, cont = c.card.parentElement;
    const W = cont.clientWidth, cw = c.card.offsetWidth;
    const x = Math.max(0, Math.min(c.ox + c.x - c.x0, W - cw));
    const y = Math.max(0, c.oy + c.y + scrollY - c.y0);
    quadro[c.id] = Object.assign(quadro[c.id] || {}, { x: Math.round(x), y: Math.round(y) });
    c.card.style.left = x + "px"; c.card.style.top = y + "px";
    const alt = y + c.card.offsetHeight + 60;
    if (alt > cont.offsetHeight) cont.style.height = alt + "px";
  }
  function rolarCartao() {
    if (!cartao || !cartao.ativo) return;
    const h = window.innerHeight, topo = barra.getBoundingClientRect().bottom;
    if (cartao.y > h - 60) window.scrollBy(0, 12);
    else if (cartao.y < topo + 30 && scrollY > 0) window.scrollBy(0, -12);
    moverCartao();
    requestAnimationFrame(rolarCartao);
  }
  window.addEventListener("pointermove", (e) => {
    if (!cartao) return;
    cartao.x = e.clientX; cartao.y = e.clientY;
    if (!cartao.ativo) {
      if (Math.hypot(e.clientX - cartao.x0, e.clientY + scrollY - cartao.y0) < 6) return;
      cartao.ativo = true;
      const z = Math.max(1, ...Object.values(quadro).map((p) => p.z || 1)) + 1; // vem para a frente
      quadro[cartao.id] = Object.assign(quadro[cartao.id] || {}, { z });
      cartao.card.style.zIndex = z;
      cartao.card.classList.add("no-ar"); document.body.classList.add("arrastando");
      requestAnimationFrame(rolarCartao);
    }
    e.preventDefault();
    moverCartao();
  }, { passive: false });
  function soltarCartao() {
    if (!cartao) return;
    const c = cartao; cartao = null;
    if (!c.ativo) return;
    cartaoArrastado = true; setTimeout(() => (cartaoArrastado = false), 60);
    c.card.classList.remove("no-ar"); document.body.classList.remove("arrastando");
    localStorage.setItem(CHAVE_QUADRO, JSON.stringify(quadro));
  }
  window.addEventListener("pointerup", soltarCartao);
  window.addEventListener("pointercancel", soltarCartao);
  window.addEventListener("touchmove", (e) => { if (cartao && cartao.ativo) e.preventDefault(); }, { passive: false });

  botaoVista.addEventListener("click", () => aplicarVista(modoSolto() ? "lista" : "solto", true));

  // ---------- Mudar a ordem (alça ≡) ----------
  let reordem = null;
  function pegar(el, deProjeto, e) {
    const lista = el.parentElement;
    const irmaos = () => [...lista.children].filter((x) => (deProjeto ? x.matches(".projeto") : x.matches("[data-item]")));
    reordem = { el, lista, irmaos, deProjeto, x: e.clientX, y: e.clientY, mudou: false };
    el.classList.add("pegando");
    document.body.classList.add("arrastando");
    if (navigator.vibrate) navigator.vibrate(10);
    requestAnimationFrame(rolarReordem);
  }
  app.addEventListener("pointerdown", (e) => {
    const alca = e.target.closest("[data-alca], [data-alca-projeto]");
    if (!alca) return;
    e.preventDefault();
    const deProjeto = alca.hasAttribute("data-alca-projeto");
    if (deProjeto && modoSolto()) return; // solto, o cartão é arrastado inteiro
    pegar(deProjeto ? alca.closest(".projeto") : alca.closest("[data-item]"), deProjeto, e);
  });
  // Enquanto arrasta, a página não rola com o dedo (só sozinha, perto das bordas).
  window.addEventListener("touchmove", (e) => { if (reordem) e.preventDefault(); }, { passive: false });
  function rolarReordem() {
    if (!reordem) return;
    const h = window.innerHeight, topo = barra.getBoundingClientRect().bottom;
    if (reordem.y > h - 70) window.scrollBy(0, 10);
    else if (reordem.y < topo + 40) window.scrollBy(0, -10);
    moverReordem();
    requestAnimationFrame(rolarReordem);
  }
  function moverReordem() {
    const { el, lista, irmaos, y } = reordem;
    for (const outro of irmaos()) {
      if (outro === el) continue;
      const r = outro.getBoundingClientRect();
      const meio = r.top + r.height / 2;
      const elR = el.getBoundingClientRect();
      if (y < meio && elR.top > r.top) { lista.insertBefore(el, outro); reordem.mudou = true; break; }
      if (y > meio && elR.top < r.top) { lista.insertBefore(el, outro.nextSibling); reordem.mudou = true; break; }
    }
  }
  window.addEventListener("pointermove", (e) => {
    if (reordem) { e.preventDefault(); reordem.x = e.clientX; reordem.y = e.clientY; moverReordem(); }
  }, { passive: false });
  function soltarReordem() {
    if (!reordem) return;
    const { el, irmaos, deProjeto, mudou } = reordem;
    reordem = null;
    el.classList.remove("pegando"); document.body.classList.remove("arrastando");
    if (!mudou) return;
    const ids = irmaos().map((x) => (deProjeto ? x.dataset.projeto : x.dataset.item));
    if (deProjeto) {
      const ativos = ids.map(projeto).filter(Boolean);
      dados.projetos = [...ativos, ...dados.projetos.filter((p) => !ids.includes(p.id))];
    } else {
      ids.forEach((id, k) => { const i = item(id); if (i) i.ordem = k; });
    }
    salvar(); render();
  }
  window.addEventListener("pointerup", soltarReordem);
  window.addEventListener("pointercancel", soltarReordem);

  // ---------- Balões: arrastar ----------
  const barra = $("#barra");
  let arraste = null, ignorarClique = false;
  function alvoEm(x, y) {
    const el = document.elementFromPoint(x, y);
    if (!el) return null;
    return el.closest("[data-item]") || el.closest("[data-projeto]");
  }
  function marcarAlvo(el) {
    // Balão tirado de uma tarefa: só vale soltar em outra tarefa; o resto é "tirar".
    if (arraste.origem && el && (!el.dataset.item || el.dataset.item === arraste.origem)) el = null;
    if (arraste.fantasma) arraste.fantasma.classList.toggle("tirando", !!arraste.origem && !el);
    if (arraste.alvo === el) return;
    if (arraste.alvo) arraste.alvo.classList.remove("alvo");
    arraste.alvo = el;
    if (el) el.classList.add("alvo");
  }
  function rolar() {
    if (!arraste || !arraste.ativo) return;
    const y = arraste.y, h = window.innerHeight, topo = barra.getBoundingClientRect().bottom;
    // Só rola para cima depois que o dedo já desceu (senão rola logo ao sair da barra).
    if (y > topo + 120) arraste.desceu = true;
    if (y > h - 70) window.scrollBy(0, 12);
    else if (arraste.desceu && y < topo + 50) window.scrollBy(0, -12);
    marcarAlvo(alvoEm(arraste.x, arraste.y));
    requestAnimationFrame(rolar);
  }
  function comecar() {
    arraste.ativo = true;
    const g = arraste.el.cloneNode(true);
    g.className = "balao fantasma"; g.querySelectorAll(".x").forEach((x) => x.remove()); g.style.setProperty("--b", arraste.el.style.getPropertyValue("--b"));
    document.body.appendChild(g); arraste.fantasma = g;
    mover(arraste.x, arraste.y);
    document.body.classList.add("arrastando");
    if (navigator.vibrate) navigator.vibrate(15);
    requestAnimationFrame(rolar);
  }
  function mover(x, y) {
    arraste.x = x; arraste.y = y;
    if (arraste.fantasma) arraste.fantasma.style.transform = `translate(${x}px, ${y}px) translate(-50%, -130%)`;
  }
  barra.addEventListener("pointerdown", (e) => {
    const el = e.target.closest("[data-balao]");
    if (!el) return;
    arraste = { el, id: el.dataset.balao, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, ativo: false, alvo: null };
    arraste.timer = setTimeout(() => arraste && !arraste.ativo && comecar(), 280); // segurar também começa
  });
  // Balão que já está numa tarefa: arrastar para outra tarefa muda; soltar fora tira.
  app.addEventListener("pointerdown", (e) => {
    const el = e.target.closest("[data-tirar-balao]"), li = e.target.closest("[data-item]");
    if (!el || !li) return;
    arraste = { el, id: el.dataset.tirarBalao, origem: li.dataset.item, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, ativo: false, alvo: null, livre: true };
  });
  window.addEventListener("pointermove", (e) => {
    if (!arraste) return;
    if (!arraste.ativo) {
      const dx = e.clientX - arraste.x0, dy = e.clientY - arraste.y0;
      if (arraste.livre && Math.hypot(dx, dy) > 8) { arraste.x = e.clientX; arraste.y = e.clientY; comecar(); }
      else if (arraste.livre) return;
      else if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) { arraste.x = e.clientX; arraste.y = e.clientY; comecar(); }
      else if (Math.abs(dx) > 8) { clearTimeout(arraste.timer); arraste = null; return; }
      else return;
    }
    e.preventDefault();
    mover(e.clientX, e.clientY);
    marcarAlvo(alvoEm(e.clientX, e.clientY));
  }, { passive: false });
  function soltar(e, cancelar) {
    if (!arraste) return;
    clearTimeout(arraste.timer);
    const a = arraste; arraste = null;
    if (!a.ativo) return;
    a.fantasma.remove(); document.body.classList.remove("arrastando");
    if (a.alvo) a.alvo.classList.remove("alvo");
    const b = balao(a.id);
    if (a.origem) {
      ignorarClique = true; setTimeout(() => (ignorarClique = false), 400);
      if (cancelar) return;
      const de = item(a.origem);
      de.baloes = de.baloes.filter((x) => x !== a.id);
      if (a.alvo) {
        const para = item(a.alvo.dataset.item);
        if (!para.baloes.includes(a.id)) para.baloes.push(a.id);
        salvar(); render();
        aviso(`${b.nome} → ${para.titulo}`, () => { para.baloes = para.baloes.filter((x) => x !== a.id); de.baloes.push(a.id); salvar(); render(); });
      } else {
        salvar(); render();
        aviso(`${b.nome} tirado`, () => { de.baloes.push(a.id); salvar(); render(); });
      }
      return;
    }
    if (cancelar || !a.alvo) return;
    if (a.alvo.dataset.item) {
      const i = item(a.alvo.dataset.item);
      if (!i.baloes.includes(b.id)) i.baloes.push(b.id);
      salvar(); render(); aviso(`${b.nome} → ${i.titulo}`);
    } else {
      const pid = a.alvo.dataset.projeto;
      const i = { id: novoId(), projetoIds: [pid], baloes: [b.id], titulo: b.nome, data: "", notas: "", feito: false, criado: Date.now() };
      dados.itens.push(i); salvar(); render();
      aviso(`Nova tarefa “${b.nome}” em ${projeto(pid).nome}`, () => { dados.itens = dados.itens.filter((x) => x !== i); salvar(); render(); });
    }
  }
  window.addEventListener("pointerup", (e) => soltar(e, false));
  window.addEventListener("pointercancel", (e) => soltar(e, true));
  barra.addEventListener("contextmenu", (e) => e.preventDefault());
  // No computador, a rodinha do mouse rola a barra para o lado.
  barra.addEventListener("wheel", (e) => {
    if (barra.scrollWidth <= barra.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    e.preventDefault(); barra.scrollLeft += e.deltaY;
  }, { passive: false });
  barra.addEventListener("click", (e) => { if (e.target.closest("[data-editar-baloes]")) editarBaloes(); });

  function editarBaloes() {
    const linhaB = (b) => `<div class="linha-balao"><input type="color" name="cor" value="${esc(b.cor)}"><input name="nome" value="${esc(b.nome)}" placeholder="Novo balão…"><input type="hidden" name="id" value="${esc(b.id || "")}"></div>`;
    janela(`
      <h2>Balões</h2>
      <p class="dica">Toque na bolinha para trocar a cor. Apague o nome para tirar o balão.</p>
      ${dados.baloes.map(linhaB).join("")}
      ${linhaB({ cor: "#888888", nome: "" })}
      ${linhaB({ cor: "#2f8f8f", nome: "" })}
      <div class="acoes"><span></span><button class="btn" value="cancelar" formnovalidate>Cancelar</button><button class="btn forte" value="salvar">Salvar</button></div>`, (fd) => {
      const nomes = fd.getAll("nome"), cores = fd.getAll("cor"), ids = fd.getAll("id");
      const novos = [];
      nomes.forEach((n, k) => { n = n.trim(); if (n) novos.push({ id: ids[k] || novoId(), nome: n, cor: cores[k] }); });
      const ficam = new Set(novos.map((b) => b.id));
      dados.itens.forEach((i) => { i.baloes = i.baloes.filter((id) => ficam.has(id)); });
      dados.baloes = novos; salvar(); render();
    });
  }

  // ---------- Sincronizar (ponte no Google: ferramentas/agenda/Codigo.gs) ----------
  const CHAVE_SYNC = "minha-agenda-sync", CHAVE_BASE = "minha-agenda-base";
  let sync = lerJSON(CHAVE_SYNC);   // { url, senha }
  let base = lerJSON(CHAVE_BASE);   // { atualizado, dados }: a última versão igual nos dois lados
  let timerSync = null, sincronizando = false, deNovo = false, renderPendente = false;
  function lerJSON(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function definirBase(atualizado, d) { base = { atualizado, dados: JSON.parse(JSON.stringify(d)) }; localStorage.setItem(CHAVE_BASE, JSON.stringify(base)); }

  function estadoNuvem(e) {
    const el = $("#nuvem"); if (!el) return;
    const txt = { ok: "☁ sincronizado", indo: "☁ salvando…", erro: "⚠ sem conexão", senha: "⚠ senha errada" }[e] || "";
    el.textContent = txt; el.className = "nuvem " + (e || "");
  }
  function agendarSync(ms = 1200) {
    if (!sync) return;
    clearTimeout(timerSync); timerSync = setTimeout(sincronizar, ms);
    estadoNuvem("indo");
  }
  async function pedir(corpo) {
    // Texto simples: o navegador não precisa pedir licença antes (o Google não responderia).
    const r = await fetch(sync.url, { method: "POST", body: JSON.stringify(Object.assign({ senha: sync.senha }, corpo)), redirect: "follow" });
    return r.json();
  }
  const editando = () => dlg.open || (document.activeElement && app.contains(document.activeElement) && document.activeElement.matches("input, textarea"));
  function redesenhar() { if (editando()) renderPendente = true; else render(); }

  // Junta duas versões a partir da última comum: o que só um lado mudou, vale; se os dois mudaram, vale este aparelho.
  function juntar(antes, local, remoto) {
    const res = Object.assign({}, remoto, local);
    ["projetos", "itens", "baloes"].forEach((k) => {
      const mapa = (l) => new Map((l || []).map((x) => [x.id, x]));
      const B = mapa(antes && antes[k]), L = mapa(local[k]), R = mapa(remoto[k]);
      const ordemMudou = JSON.stringify([...L.keys()]) !== JSON.stringify([...B.keys()]);
      const ids = ordemMudou ? [...new Set([...L.keys(), ...R.keys()])] : [...new Set([...R.keys(), ...L.keys()])];
      const t = (x) => (x ? JSON.stringify(x) : null);
      res[k] = ids.map((id) => {
        const b = B.get(id), l = L.get(id), r = R.get(id);
        return t(l) !== t(b) ? l : r;
      }).filter(Boolean);
    });
    return normalizar(res);
  }

  async function sincronizar() {
    if (!sync) return;
    if (sincronizando) { deNovo = true; return; }
    if (editando()) { agendarSync(2500); return; } // não troca a agenda no meio de uma edição
    sincronizando = true;
    estadoNuvem("indo");
    try {
      const enviado = JSON.parse(JSON.stringify(dados));
      const mudou = !base || JSON.stringify(enviado) !== JSON.stringify(base.dados);
      if (!mudou) {
        const r = await pedir({ acao: "ler" });
        if (!r.ok) throw r;
        if (r.atualizado && r.atualizado !== base.atualizado && r.dados) {
          dados = juntar(enviado, dados, r.dados); salvarLocal(); definirBase(r.atualizado, r.dados); redesenhar();
        }
      } else {
        let r = await pedir({ acao: "salvar", base: base ? base.atualizado : "", dados: enviado });
        if (!r.ok && r.conflito) {
          // Outro aparelho salvou antes: junta e tenta de novo.
          const junto = juntar(base && base.dados, enviado, r.dados || { projetos: [], itens: [], baloes: [] });
          r = await pedir({ acao: "salvar", base: r.atualizado, dados: junto });
          if (!r.ok) throw r;
          dados = juntar(enviado, dados, junto); salvarLocal(); definirBase(r.atualizado, junto); redesenhar();
        } else if (!r.ok) throw r;
        else definirBase(r.atualizado, enviado);
      }
      estadoNuvem("ok");
    } catch (e) {
      estadoNuvem(e && e.erro === "senha" ? "senha" : "erro");
    } finally {
      sincronizando = false;
      if (deNovo) { deNovo = false; agendarSync(300); }
    }
  }

  async function ligarNuvem(url, senha) {
    if (!/^https:\/\/script\.google(usercontent)?\.com\/.+\/exec$/.test(url)) { aviso("O link da ponte termina em /exec."); return; }
    if (!senha) { aviso("Digite a senha."); return; }
    sync = { url, senha };
    let r;
    try { r = await pedir({ acao: "ler" }); } catch (e) { sync = null; aviso("Não consegui falar com a ponte. Ela está publicada para “Qualquer pessoa”?"); return; }
    if (!r.ok) { sync = null; aviso(r.erro === "senha" ? "Senha errada." : r.erro === "senha-nao-configurada" ? "Troque a SENHA no script e publique de novo." : "A ponte respondeu com erro."); return; }
    const remotoTem = r.dados && r.dados.itens && r.dados.itens.length;
    if (remotoTem && dados.itens.length) {
      if (!confirm(`Já existe uma agenda na nuvem (${r.dados.itens.length} tarefas). Usar ela neste aparelho?\n\nOK: usar a da nuvem (a deste aparelho é trocada).\nCancelar: não ligar agora.`)) { sync = null; return; }
    }
    localStorage.setItem(CHAVE_SYNC, JSON.stringify(sync));
    if (remotoTem) { dados = normalizar(r.dados); salvarLocal(); definirBase(r.atualizado, r.dados); }
    else { base = { atualizado: r.atualizado || "", dados: { projetos: [], itens: [], baloes: [] } }; }
    dlg.close(); render(); aviso("Sincronização ligada ✓");
    sincronizar();
  }

  dlg.addEventListener("close", () => { if (renderPendente) { renderPendente = false; render(); } });
  app.addEventListener("focusout", () => setTimeout(() => { if (renderPendente && !editando()) { renderPendente = false; render(); } }, 250));
  setInterval(() => { if (sync && !document.hidden) sincronizar(); }, 30000);

  // Lê o que foi copiado (o celular mostra "Colar"); se não der, abre a caixa para colar à mão.
  async function colarRapido() {
    let texto = "";
    try { texto = await navigator.clipboard.readText(); } catch (e) { /* sem permissão */ }
    if (!texto || !(texto.includes("importar=") || texto.includes("agenda"))) { mais(); return; }
    try {
      const n = importar(texto); salvar(); render();
      aviso(n ? `Adicionado: ${n} tarefa(s).` : "Tudo isso já estava na agenda.");
    } catch (e) { mais(); }
  }

  // Link que já traz tarefas: .../agenda/#importar=<texto em base64>.
  // O que vem depois do # não é enviado ao servidor: fica só no celular.
  function importarDoLink() {
    const m = location.hash.match(/^#importar=(.+)$/);
    if (!m) return;
    history.replaceState(null, "", location.pathname);
    try {
      const texto = deLink(location.href.includes("importar=") ? location.href : "importar=" + m[1]);
      const lista = JSON.parse(texto);
      const nomes = [...new Set((Array.isArray(lista) ? lista : [lista]).map((x) => (x.agenda || x).projeto))];
      if (!confirm(`Adicionar à agenda?\n\n${nomes.join(", ")}`)) return;
      const n = importar(texto); salvar(); render();
      aviso(`Adicionado: ${n} tarefa(s) nova(s).`);
    } catch (e) { aviso("Esse link de importação veio quebrado."); }
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) return;
    if (!dlg.open && !app.contains(document.activeElement)) render();
    sincronizar();
  });
  render();
  { const v = localStorage.getItem(CHAVE_VISTA); aplicarVista(v === "solto" || v === "baloes" ? "solto" : "lista", false); }
  importarDoLink();
  if (sync) { estadoNuvem("indo"); sincronizar(); }
  window.addEventListener("hashchange", importarDoLink);
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
})();
