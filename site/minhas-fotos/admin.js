// Página de admin: liga as fotos do computador às do Drive, acha os rostos e gera o lyra-indice.json.
(() => {
  const { CFG } = LYRA;
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const liberar = (n) => $("#passo" + n).classList.remove("travada");
  const travar = (n) => $("#passo" + n).classList.add("travada");

  let pasta = "", drive = null;   // resposta do "listar"
  let pares = [];                 // [{drive: {n,id,t}, arquivo: File}]
  let semLocal = [];              // fotos do Drive sem arquivo no computador
  let indice = null;
  let parar = false;

  if (!CFG.ponte && !window.LYRA_API_TESTE) $("#sem-ponte").hidden = false;
  LYRA.carregarModelos().catch(() => {});

  // ---------- 1. pasta do Drive ----------
  $("#bt-ler").onclick = async () => {
    const res = $("#res1");
    pasta = LYRA.idDaPasta($("#link").value);
    if (!pasta) { res.innerHTML = `<div class="mf-erro">Esse link não parece de uma pasta do Drive.</div>`; return; }
    res.innerHTML = `<p class="mf-status">Lendo a pasta…</p>`;
    [2, 3, 4].forEach(travar);
    try {
      drive = await LYRA.api("listar", { pasta });
    } catch (e) { res.innerHTML = `<div class="mf-erro">${esc(e.message)}</div>`; return; }
    if (!drive.fotos.length) { res.innerHTML = `<div class="mf-erro">Não achei fotos nessa pasta. O upload terminou?</div>`; return; }
    res.innerHTML =
      `<div class="mf-ok"><b>${esc(drive.nome)}</b>: ${drive.fotos.length} fotos.</div>` +
      (drive.compartilhada ? "" : `<div class="mf-erro">A pasta não está como "Qualquer pessoa com o link". Os clientes não vão ver as miniaturas. No Drive: botão direito na pasta › Compartilhar › Acesso geral › Qualquer pessoa com o link.</div>`);
    if (!$("#evento").value) $("#evento").value = drive.nome.replace(/\s*\d{2}[.\/-]\d{2}[.\/-]\d{4}\s*/, " ").replace(/\s+-\s*$/, "").trim();
    const d = drive.nome.match(/(\d{2})[.\/-](\d{2})[.\/-](\d{4})/);
    if (d && !$("#data").value) $("#data").value = `${d[3]}-${d[2]}-${d[1]}`;
    liberar(2);
    if (pares.length) ligar(pares.map((p) => p.arquivo));
  };

  // ---------- 2. fotos do computador ----------
  ["#arq-pasta", "#arq-fotos"].forEach((s) =>
    $(s).addEventListener("change", (e) => { ligar([...e.target.files]); e.target.value = ""; })
  );

  function ligar(arquivos) {
    const imgs = arquivos.filter((f) => /^image\//.test(f.type) || /\.(jpe?g|png|heic|webp)$/i.test(f.name));
    const porNome = new Map();
    for (const f of imgs) {
      const k = f.name.toLowerCase();
      if (!porNome.has(k)) porNome.set(k, []);
      porNome.get(k).push(f);
    }
    pares = []; semLocal = [];
    for (const d of drive.fotos) {
      const candidatos = porNome.get(d.n.toLowerCase()) || [];
      const arq = candidatos.find((f) => f.size === d.t) || candidatos[0];
      if (arq) pares.push({ drive: d, arquivo: arq });
      else semLocal.push(d);
    }
    const usados = new Set(pares.map((p) => p.arquivo));
    const soLocal = imgs.filter((f) => !usados.has(f));
    let html = `<div class="mf-numeros"><div><b>${pares.length}</b>ligadas</div><div><b>${semLocal.length}</b>só no Drive</div><div><b>${soLocal.length}</b>só no computador</div></div>`;
    if (semLocal.length)
      html += `<div class="mf-erro">Essas fotos estão no Drive mas não foram achadas no computador, então não vão aparecer na busca por selfie:<ul class="mf-lista-curta">${semLocal.slice(0, 50).map((d) => `<li>${esc(d.n)}</li>`).join("")}${semLocal.length > 50 ? `<li>… e mais ${semLocal.length - 50}</li>` : ""}</ul></div>`;
    if (!pares.length) html += `<div class="mf-erro">Nenhuma foto bateu pelo nome. Escolheu a pasta certa?</div>`;
    $("#res2").innerHTML = html;
    pares.length ? liberar(3) : travar(3);
    travar(4);
  }

  // ---------- 3. analisar ----------
  $("#bt-analisar").onclick = async () => {
    parar = false;
    $("#bt-analisar").disabled = true;
    $("#bt-parar").hidden = false;
    $("#progresso").hidden = false;
    $("#numeros").hidden = true;
    travar(4);
    const barra = $("#barra"), status = $("#status");
    status.textContent = "Carregando o reconhecimento facial…";
    try {
      await LYRA.carregarModelos();
    } catch (e) {
      status.textContent = e.message;
      $("#bt-analisar").disabled = false; $("#bt-parar").hidden = true;
      return;
    }
    const saida = [];
    conferir = { sem: [], dif: [], erro: [] };
    minis = [];
    todosRostos = [];
    let nRostos = 0, comRosto = 0, erros = 0;
    const inicio = performance.now();
    for (let i = 0; i < pares.length && !parar; i++) {
      const { drive: d, arquivo } = pares[i];
      let r = [], x;
      try {
        const canvas = await LYRA.imagemReduzida(arquivo, CFG.ladoAnalise);
        const minimo = 28 / Math.max(canvas.width, canvas.height); // rosto pequeno demais (gente lá no fundo) não conta
        const achados = (await LYRA.rostos(canvas)).filter((a) => Math.max(a.caixa[2], a.caixa[3]) >= minimo);
        const bons = achados.filter((a) => a.bom), ruins = achados.filter((a) => !a.bom);
        r = bons.map((a) => ({ b: a.caixa, ...LYRA.descParaTexto(a.desc) }));
        const fi = saida.length;
        bons.forEach((a, ri) => todosRostos.push({ fi, ri, desc: a.desc, nota: a.nota, mini: recorteRosto(canvas, a.caixa) }));
        if (!achados.length) x = "sem";
        else if (ruins.length) x = "dif";
        if (x) conferir[x].push({ fi, n: d.n, mini: miniaturaMarcada(canvas, ruins), bons: bons.length, ruins: ruins.length });
        minis.push({ id: d.id, n: d.n, rostos: bons.length, mini: miniaturaSimples(canvas, 200) });
        canvas.width = canvas.height = 0;
      } catch (e) {
        erros++;
        x = "sem";
        conferir.erro.push({ fi: saida.length, n: d.n });
        console.warn("Falhou:", arquivo.name, e);
      }
      nRostos += r.length;
      if (r.length) comRosto++;
      saida.push(x ? { n: d.n, id: d.id, t: d.t, r, x } : { n: d.n, id: d.id, t: d.t, r });
      const feito = i + 1, seg = (performance.now() - inicio) / 1000;
      const falta = Math.round((seg / feito) * (pares.length - feito));
      barra.style.width = (100 * feito) / pares.length + "%";
      status.textContent = `${feito} de ${pares.length} fotos · ${nRostos} rostos` + (feito < pares.length ? ` · falta ${falta > 90 ? Math.round(falta / 60) + " min" : falta + " s"}` : "");
    }
    $("#bt-analisar").disabled = false;
    $("#bt-parar").hidden = true;
    if (parar) { status.textContent += " · parado. Clique em Analisar para começar de novo."; return; }

    // fotos que estão só no Drive entram sem rostos (não aparecem na busca)
    semLocal.forEach((d) => saida.push({ n: d.n, id: d.id, t: d.t, r: [] }));
    indice = {
      v: 1,
      evento: $("#evento").value.trim() || drive.nome,
      data: $("#data").value || "",
      pasta,
      criado: new Date().toISOString(),
      modelo: "human 3.3.6 · faceres",
      fotos: saida,
    };
    status.textContent += " · separando as pessoas…";
    await new Promise((ok) => setTimeout(ok, 30));
    pessoas = agruparPessoas(todosRostos);
    // no índice: cada pessoa = lista de [foto, rosto]; as fotos marcadas à mão ganham "m": [pessoas]
    indice.pessoas = pessoas.map((p) => p.membros.map((m) => [m.fi, m.ri]));
    status.textContent = status.textContent.replace(" · separando as pessoas…", ` · ${pessoas.length} pessoas`);
    $("#numeros").innerHTML = `<div><b>${pares.length}</b>fotos analisadas</div><div><b>${comRosto}</b>com rosto reconhecido</div><div><b>${nRostos}</b>rostos</div><div><b>${conferir.sem.length}</b>sem rosto</div><div><b>${conferir.dif.length}</b>com rosto duvidoso</div>` + (erros ? `<div><b>${erros}</b>não abriram</div>` : "");
    $("#numeros").hidden = false;
    mostrarConferir();
    // capa sugerida: a foto com mais gente reconhecida (dá para trocar no passo 4)
    const sugerida = minis.reduce((a, b) => (b.rostos > a.rostos ? b : a), minis[0]);
    baixado = false; pendente = true;
    escolherCapa(sugerida && sugerida.id);
    prepararLink();
    liberar(4);
    $("#passo4").scrollIntoView({ behavior: "smooth", block: "start" });
  };
  $("#bt-parar").onclick = () => (parar = true);

  // ---------- foto de capa ----------
  let minis = [], baixado = false;

  function miniaturaSimples(canvas, lado) {
    const k = lado / Math.max(canvas.width, canvas.height);
    const c = document.createElement("canvas");
    c.width = Math.round(canvas.width * k); c.height = Math.round(canvas.height * k);
    c.getContext("2d").drawImage(canvas, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.7);
  }

  function escolherCapa(id) {
    if (!indice) return;
    const antes = indice.capa;
    if (id) indice.capa = id; else delete indice.capa;
    const m = minis.find((f) => f.id === id);
    $("#capa-escolhida").innerHTML = m ? `<img src="${m.mini}" alt="Capa: ${esc(m.n)}">` : `<p class="mf-status">Sem capa.</p>`;
    const grade = $("#capa-grade");
    if (grade.children.length !== minis.length)
      grade.innerHTML = minis.map((f) =>
        `<button type="button" data-capa="${esc(f.id)}" aria-pressed="false" title="${esc(f.n)}"><img src="${f.mini}" alt="${esc(f.n)}" loading="lazy"></button>`).join("");
    for (const b of grade.children) b.setAttribute("aria-pressed", b.dataset.capa === id);
    if (antes !== indice.capa) avisarMudou("trocou a capa");
  }
  $("#capa-grade").addEventListener("click", (e) => {
    const b = e.target.closest("[data-capa]");
    if (b) escolherCapa(b.dataset.capa);
  });

  // ---------- fotos para a Lyra Click conferir ----------
  let conferir = { sem: [], dif: [], erro: [] };

  // Miniatura leve, com os rostos que não deu para reconhecer marcados em laranja.
  function miniaturaMarcada(canvas, ruins) {
    const k = 260 / Math.max(canvas.width, canvas.height);
    const c = document.createElement("canvas");
    c.width = Math.round(canvas.width * k); c.height = Math.round(canvas.height * k);
    const g = c.getContext("2d");
    g.drawImage(canvas, 0, 0, c.width, c.height);
    g.strokeStyle = "#e09a50"; g.lineWidth = 3;
    for (const a of ruins) g.strokeRect(a.caixa[0] * c.width, a.caixa[1] * c.height, a.caixa[2] * c.width, a.caixa[3] * c.height);
    return c.toDataURL("image/jpeg", 0.75);
  }

  // ---------- pessoas (rostos parecidos agrupados) ----------
  let todosRostos = [], pessoas = [];

  function recorteRosto(canvas, [x, y, w, h]) {
    const W = canvas.width, H = canvas.height;
    const lado = Math.max(w * W, h * H) * 1.5, cx = (x + w / 2) * W, cy = (y + h / 2) * H;
    const c = document.createElement("canvas");
    c.width = c.height = 72;
    c.getContext("2d").drawImage(canvas, cx - lado / 2, cy - lado / 2, lado, lado, 0, 0, 72, 72);
    return c.toDataURL("image/jpeg", 0.7);
  }

  // Junta rostos parecidos em "pessoas". Regra rígida: um rosto só entra num grupo se parecer
  // com TODOS os rostos que já estão nele, e nunca junta dois rostos da mesma foto (são pessoas
  // diferentes). Comparar com a "média" do grupo juntava quase todo mundo numa pessoa só,
  // principalmente crianças e bebês. A mesma pessoa pode virar 2 grupos; aí é só marcar os dois.
  function agruparPessoas(rostos) {
    const grupos = [];
    const ordem = [...rostos].sort((a, b) => b.nota - a.nota); // os rostos mais nítidos primeiro
    for (const r of ordem) {
      let melhor = null, nota = 0;
      for (const g of grupos) {
        if (g.fotos.has(r.fi)) continue;
        let pior = 1;
        for (const m of g.membros) { pior = Math.min(pior, LYRA.parecido(m.desc, r.desc)); if (pior < CFG.limiarGrupo) break; }
        if (pior > nota) { nota = pior; melhor = g; }
      }
      if (melhor && nota >= CFG.limiarGrupo) { melhor.membros.push(r); melhor.fotos.add(r.fi); }
      else grupos.push({ membros: [r], fotos: new Set([r.fi]) });
    }
    grupos.sort((a, b) => b.fotos.size - a.fotos.size);
    return grupos.map((g, i) => ({ i, membros: g.membros, fotos: g.fotos.size, mini: g.membros[0].mini, minis: g.membros.slice(0, 4).map((m) => m.mini) }));
  }

  function marcadas(fi) { return indice.fotos[fi].m || []; }

  function chipsPessoas(fi) {
    const m = marcadas(fi);
    return m.length
      ? m.map((k) => `<img class="mf-chip" src="${pessoas[k].mini}" alt="Pessoa ${k + 1}" title="Pessoa ${k + 1}">`).join("")
      : `<span class="mf-status">ninguém marcado</span>`;
  }

  // Avisa antes de fechar a página se tem coisa que ainda não foi baixada no lyra-indice.json.
  let pendente = false;
  addEventListener("beforeunload", (e) => { if (pendente) { e.preventDefault(); e.returnValue = ""; } });

  function avisarMudou(oque) {
    pendente = true;
    if (baixado)
      $("#res4").innerHTML = `<div class="mf-erro">Você ${oque}. Baixe o lyra-indice.json de novo e substitua o que está no Drive.</div>`;
  }

  // Painel "Quem está nesta foto?"
  let fotoEmEdicao = null;
  function abrirQuemEsta(fi, mini) {
    fotoEmEdicao = fi;
    let p = $("#quem-painel");
    if (!p) {
      p = document.createElement("div");
      p.id = "quem-painel";
      p.className = "mf-painel";
      p.innerHTML = `<div class="mf-painel-corpo" role="dialog" aria-modal="true" aria-labelledby="quem-titulo">
        <div class="mf-painel-cab"><div><h2 id="quem-titulo">Quem está nesta foto?</h2>
        <p class="mf-status">Toque nas pessoas. Quando elas fizerem a selfie, esta foto aparece junto com as delas.</p></div>
        <button class="mf-fechar" data-fechar aria-label="Fechar">&times;</button></div>
        <img class="mf-quem-foto" alt=""><p class="mf-status mf-quem-nome"></p>
        <div class="mf-pessoas"></div>
        <div class="mf-acoes" style="margin-top:16px"><button class="mf-botao" data-fechar>Pronto</button></div></div>`;
      document.body.appendChild(p);
      p.addEventListener("click", (e) => {
        if (e.target === p || e.target.closest("[data-fechar]")) return fecharQuemEsta();
        const b = e.target.closest("[data-pessoa]");
        if (!b) return;
        const k = +b.dataset.pessoa, f = indice.fotos[fotoEmEdicao];
        const m = new Set(f.m || []);
        m.has(k) ? m.delete(k) : m.add(k);
        if (m.size) f.m = [...m].sort((a, c) => a - c); else delete f.m;
        b.setAttribute("aria-pressed", m.has(k));
        avisarMudou("mudou quem está nas fotos");
      });
    }
    p.querySelector(".mf-quem-foto").src = mini;
    p.querySelector(".mf-quem-nome").textContent = indice.fotos[fi].n;
    const m = new Set(marcadas(fi));
    p.querySelector(".mf-pessoas").innerHTML = pessoas.length
      ? pessoas.map((pe) => `<button type="button" class="mf-pessoa" data-pessoa="${pe.i}" aria-pressed="${m.has(pe.i)}">
          <img src="${pe.mini}" alt="">${pe.minis.length > 1 ? `<span class="mf-pessoa-mais">${pe.minis.slice(1).map((m) => `<img src="${m}" alt="">`).join("")}</span>` : ""}
          <span>Pessoa ${pe.i + 1}<small>${pe.fotos} foto${pe.fotos > 1 ? "s" : ""}</small></span></button>`).join("")
      : `<p class="mf-status">Nenhum rosto foi reconhecido neste álbum, então não há pessoas para escolher.</p>`;
    p.hidden = false;
  }
  function fecharQuemEsta() {
    $("#quem-painel").hidden = true;
    const card = document.querySelector(`.mf-conferir[data-fi="${fotoEmEdicao}"] .mf-chips`);
    if (card) card.innerHTML = chipsPessoas(fotoEmEdicao);
    const total = indice.fotos.filter((f) => f.m && f.m.length).length;
    const cont = $("#n-marcadas");
    if (cont) cont.textContent = total;
  }

  function mostrarConferir() {
    const bloco = $("#conferir");
    const grade = (lista, legenda) => `<div class="mf-grade">${lista.map((f) =>
      `<figure class="mf-conferir" data-fi="${f.fi}"><img src="${f.mini}" alt=""><figcaption>${esc(f.n)}${legenda(f)}</figcaption>
        <div class="mf-chips">${chipsPessoas(f.fi)}</div>
        <button type="button" class="mf-botao claro pequeno" data-quem="${f.fi}">Quem está?</button></figure>`).join("")}</div>`;
    let html = "";
    if (conferir.dif.length)
      html += `<h3>Rosto duvidoso (${conferir.dif.length})</h3>
        <p class="mf-status">Tem gente nessas fotos, mas o rosto marcado em laranja está de perfil, coberto ou borrado. Essa pessoa provavelmente <b>não vai achar</b> a foto pela selfie.</p>
        ${grade(conferir.dif, (f) => `<br><small>${f.ruins} duvidoso${f.ruins > 1 ? "s" : ""}${f.bons ? ` · ${f.bons} reconhecido${f.bons > 1 ? "s" : ""}` : ""}</small>`)}`;
    if (conferir.sem.length)
      html += `<h3>Nenhum rosto encontrado (${conferir.sem.length})</h3>
        <p class="mf-status">Paisagem, detalhe, gente de costas ou muito longe. Ninguém acha essas pela selfie; o cliente vê todas em "Fotos sem rosto reconhecido".</p>
        ${grade(conferir.sem, () => "")}`;
    if (conferir.erro.length)
      html += `<h3>Não abriram (${conferir.erro.length})</h3><ul class="mf-lista-curta">${conferir.erro.map((f) => `<li>${esc(f.n)}</li>`).join("")}</ul>`;
    if (!html) html = `<div class="mf-ok">Todas as fotos têm rosto reconhecido. Nada para conferir.</div>`;
    else html = `<p class="mf-status">Em cada foto, toque em <b>Quem está?</b> e escolha a pessoa: a foto passa a aparecer para ela na busca por selfie. <b id="n-marcadas">0</b> fotos marcadas.</p>
      <p class="mf-status"><button class="mf-botao claro pequeno" id="bt-copiar-nomes">Copiar nomes dos arquivos</button></p>` + html;
    bloco.innerHTML = `<h2>Para você conferir</h2>` + html;
    bloco.hidden = false;
    bloco.onclick = (e) => {
      const b = e.target.closest("[data-quem]");
      if (b) abrirQuemEsta(+b.dataset.quem, b.closest(".mf-conferir").querySelector("img").src);
    };
    const bt = $("#bt-copiar-nomes");
    if (bt) bt.onclick = async () => {
      const txt = [...conferir.dif.map((f) => f.n + " (rosto duvidoso)"), ...conferir.sem.map((f) => f.n + " (sem rosto)"), ...conferir.erro.map((f) => f.n + " (não abriu)")].join("\n");
      try { await navigator.clipboard.writeText(txt); bt.textContent = "Copiado ✓"; } catch { bt.textContent = "Não deu para copiar"; }
    };
  }

  // ---------- 4. publicar ----------
  function linkCliente(id = pasta) {
    return new URL("./?e=" + encodeURIComponent(id), location.href).href;
  }
  function linkWhats(evento, url) {
    const msg = `Oi! As fotos de ${evento} estão prontas 📸\n\nAbra o link, tire uma selfie e salve as suas fotos direto no celular: ${url}\n\nO reconhecimento facial nem sempre acha todas, então dá uma olhada também no álbum completo, logo abaixo na mesma página.\n\nSe postar, marca a @lyraclick 💚`;
    return "https://wa.me/?text=" + encodeURIComponent(msg);
  }
  function prepararLink() {
    const url = linkCliente();
    $("#link-cliente").textContent = url;
    $("#bt-abrir").href = url;
    $("#bt-whats").href = linkWhats(indice.evento, url);
  }

  // ---------- seus álbuns ----------
  const CHAVE_LOCAL = "lyra-admin-chave";
  try { $("#chave").value = localStorage.getItem(CHAVE_LOCAL) || ""; } catch {}

  $("#form-albuns").addEventListener("submit", async (e) => {
    e.preventDefault();
    const chave = $("#chave").value, lista = $("#lista-albuns");
    lista.innerHTML = `<p class="mf-status">Procurando os álbuns no Drive…</p>`;
    let r;
    try { r = await LYRA.api("albuns", { chave }); }
    catch (err) {
      const velha = /acao|desconhecida/i.test(err.message) || /Unexpected|inesperado/i.test(err.message);
      lista.innerHTML = `<div class="mf-erro">${esc(err.message)}${velha ? "<br>A ponte do Drive parece ser a versão antiga: atualize o script (veja o COMO-INSTALAR.md)." : ""}</div>`;
      return;
    }
    try { localStorage.setItem(CHAVE_LOCAL, chave); } catch {}
    if (!r.albuns || !r.albuns.length) {
      lista.innerHTML = `<p class="mf-status">Nenhum álbum pronto ainda. Prepare um aqui embaixo.</p>`;
      return;
    }
    lista.innerHTML = `<ul class="mf-albuns">${r.albuns.map((a) => {
      const url = linkCliente(a.pasta);
      const data = a.data ? new Date(a.data + "T12:00").toLocaleDateString("pt-BR", { day: "numeric", month: "short", year: "numeric" }) : "";
      const capa = a.capa
        ? `<img src="${LYRA.miniatura(a.capa, 240)}" data-id="${esc(a.capa)}" data-lado="240" onerror="lyraMiniaturaFalhou(this)" alt="">`
        : `<div class="sem-capa"></div>`;
      return `<li class="mf-album-item">${capa}<div>
        <h3>${esc(a.evento)}</h3>
        <p class="mf-status">${[data, a.fotos + " fotos"].filter(Boolean).join(" · ")}</p>
        <div class="mf-acoes">
          <button type="button" class="mf-botao claro" data-copiar="${esc(url)}">Copiar link</button>
          <a class="mf-botao claro" href="${esc(linkWhats(a.evento, url))}" target="_blank" rel="noopener">WhatsApp</a>
          <a class="mf-botao claro" href="${esc(url)}" target="_blank" rel="noopener">Abrir</a>
          <button type="button" class="mf-botao claro" data-refazer="${esc(a.pasta)}">Refazer</button>
        </div></div></li>`;
    }).join("")}</ul>`;
  });

  $("#lista-albuns").addEventListener("click", async (e) => {
    const c = e.target.closest("[data-copiar]");
    if (c) {
      try { await navigator.clipboard.writeText(c.dataset.copiar); c.textContent = "Copiado ✓"; }
      catch { c.textContent = "Copie à mão"; }
      setTimeout(() => (c.textContent = "Copiar link"), 2000);
    }
    const r = e.target.closest("[data-refazer]");
    if (r) {
      $("#link").value = "https://drive.google.com/drive/folders/" + r.dataset.refazer;
      $("#passo1").scrollIntoView({ behavior: "smooth" });
      $("#bt-ler").click();
    }
  });

  $("#bt-baixar").onclick = () => {
    const blob = new Blob([JSON.stringify(indice)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = LYRA.NOME_INDICE;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    baixado = true; pendente = false;
    $("#res4").innerHTML = `<div class="mf-ok">Baixado (${LYRA.mb(blob.size)}). Agora arraste para a pasta do freela no Drive e clique em Testar.</div>`;
  };

  $("#bt-testar").onclick = async () => {
    const res = $("#res4");
    res.innerHTML = `<p class="mf-status">Testando…</p>`;
    try {
      const { indice: noDrive } = await LYRA.api("indice", { pasta });
      const igual = indice && noDrive.criado === indice.criado;
      res.innerHTML = igual
        ? `<div class="mf-ok">Tudo certo! O álbum "${esc(noDrive.evento)}" está no ar com ${noDrive.fotos.length} fotos. Pode mandar o link.</div>`
        : `<div class="mf-erro">Achei um lyra-indice.json na pasta, mas é de outra análise (de ${new Date(noDrive.criado).toLocaleString("pt-BR")}). Substitua pelo que você acabou de baixar.</div>`;
    } catch (e) {
      res.innerHTML = `<div class="mf-erro">${esc(e.message)}</div>`;
    }
  };

  $("#bt-copiar").onclick = async () => {
    try { await navigator.clipboard.writeText(linkCliente()); $("#bt-copiar").textContent = "Copiado ✓"; }
    catch { $("#bt-copiar").textContent = "Copie à mão"; }
    setTimeout(() => ($("#bt-copiar").textContent = "Copiar"), 2000);
  };

  window.LYRA_ADMIN = { ligar, indice: () => indice, pessoas: () => pessoas };
})();
