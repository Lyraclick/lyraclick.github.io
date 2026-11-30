// Página do cliente: abre o álbum do evento, recebe a selfie, acha as fotos e salva na galeria.
(() => {
  const { CFG } = LYRA;
  const $ = (s) => document.querySelector(s);
  const etapas = ["carregando", "erro", "selfie", "busca", "resultado"];
  const mostrar = (nome) => {
    etapas.forEach((e) => ($("#etapa-" + e).hidden = e !== nome));
    $("#album").hidden = !(nome === "selfie" || nome === "resultado"); // álbum completo sempre embaixo
    atualizarRodape();
  };

  const pasta = LYRA.idDaPasta(new URLSearchParams(location.search).get("e") || "");
  let indice = null;          // conteúdo do lyra-indice.json
  let fotos = [];             // [{n, id, t, m, rostos: [assinaturas]}], em ordem de nome
  let orig = [];              // as mesmas fotos, na ordem do índice (as "pessoas" apontam para ela)
  let pessoas = [];           // grupos de rostos da mesma pessoa: [[foto, rosto], ...]
  const selfies = [];         // [{desc, mini}]
  let certos = [], talvez = [], semRosto = [];
  const selecao = new Set();  // ids marcados
  const porId = new Map();

  // Celular com menu de compartilhar que aceita fotos -> "Salvar na galeria". Senão -> download.
  const modoGaleria = (() => {
    try {
      const f = new File([new Blob(["x"], { type: "image/jpeg" })], "t.jpg", { type: "image/jpeg" });
      return !!(navigator.canShare && navigator.canShare({ files: [f] }) && matchMedia("(pointer: coarse)").matches);
    } catch { return false; }
  })();
  $("#bt-salvar").textContent = modoGaleria ? "Salvar na galeria" : "Baixar fotos";
  $("#painel-titulo").textContent = modoGaleria ? "Salvar na galeria" : "Baixar fotos";

  function erroFatal(msg) { $("#erro-texto").textContent = msg; mostrar("erro"); }

  // ---------- abrir o álbum ----------
  async function abrir() {
    if (!pasta) return erroFatal("O link está sem o código do álbum.");
    LYRA.carregarModelos().catch(() => {}); // já vai baixando enquanto a pessoa lê
    try {
      indice = (await LYRA.api("indice", { pasta })).indice;
    } catch (e) { return erroFatal(e.message); }
    orig = (indice.fotos || []).map((f) => ({ n: f.n, id: f.id, t: f.t || 0, m: f.m || [], x: f.x || (f.r && f.r.length ? "" : "sem"), rostos: (f.r || []).map((r) => LYRA.textoParaDesc(r)) }));
    pessoas = indice.pessoas || [];
    fotos = [...orig];
    fotos.sort((a, b) => a.n.localeCompare(b.n, "pt-BR", { numeric: true }));
    fotos.forEach((f) => porId.set(f.id, f));

    const nome = indice.evento || "Encontre suas fotos";
    document.title = nome + " · Lyra Click";
    $("#ev-nome").textContent = nome;
    $("#res-evento").textContent = nome;
    $("#ev-data").textContent = indice.data ? new Date(indice.data + "T12:00").toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" }) : "Lyra Click";
    $("#ev-total").textContent = `${fotos.length} fotos neste álbum.`;
    if (indice.capa) {
      const img = $("#ev-capa img");
      img.dataset.id = indice.capa; img.dataset.lado = 1600;
      img.onerror = () => { if (img.dataset.tentou) $("#ev-capa").hidden = true; else lyraMiniaturaFalhou(img); };
      img.src = LYRA.miniatura(indice.capa, 1600);
      img.alt = "Capa do álbum " + nome;
      $("#ev-capa").hidden = false;
    }
    $("#link-pasta").href = "https://drive.google.com/drive/folders/" + encodeURIComponent(pasta);
    $("#album-n").textContent = `· ${fotos.length} fotos`;
    desenharGrade($("#grade-album"), fotos);
    mostrar("selfie");
  }

  // ---------- selfie ----------
  document.querySelectorAll("[data-selfie]").forEach((inp) =>
    inp.addEventListener("change", async () => {
      const arq = inp.files[0];
      inp.value = "";
      if (arq) await receberSelfie(arq);
    })
  );

  async function receberSelfie(arq) {
    const primeira = selfies.length === 0;
    mostrar("busca");
    $("#rodape").hidden = true;
    const barra = $("#busca-barra"), status = $("#busca-status");
    barra.style.width = "10%";
    status.textContent = "Preparando o reconhecimento… (só na primeira vez demora um pouco)";
    try {
      await LYRA.carregarModelos();
      barra.style.width = "55%";
      status.textContent = "Lendo o seu rosto…";
      const canvas = await LYRA.imagemReduzida(arq, 1000);
      const achados = (await LYRA.rostos(canvas)).filter((x) => x.bom);
      if (!achados.length) throw new Error("Não deu para ver bem o seu rosto nessa foto. Tente de novo: de frente, sem boné ou óculos escuros e com boa luz.");
      // o maior rosto é o da pessoa
      const r = achados.reduce((a, b) => (b.caixa[2] * b.caixa[3] > a.caixa[2] * a.caixa[3] ? b : a));
      selfies.push({ desc: r.desc, mini: recorte(canvas, r.caixa) });
      barra.style.width = "85%";
      status.textContent = `Procurando você em ${fotos.length} fotos…`;
      await new Promise((ok) => setTimeout(ok, 30));
      comparar();
      barra.style.width = "100%";
      mostrarResultado();
    } catch (e) {
      if (primeira) {
        mostrar("selfie");
        alert(e.message);
      } else {
        mostrarResultado();
        const box = $("#res-erro");
        box.textContent = e.message;
        box.hidden = false;
      }
    }
  }

  function recorte(canvas, [x, y, w, h]) {
    const W = canvas.width, H = canvas.height, m = 0.35;
    const lado = Math.max(w * W, h * H) * (1 + m * 2);
    const cx = (x + w / 2) * W, cy = (y + h / 2) * H;
    const c = document.createElement("canvas");
    c.width = c.height = 112;
    c.getContext("2d").drawImage(canvas, cx - lado / 2, cy - lado / 2, lado, lado, 0, 0, 112, 112);
    return c.toDataURL("image/jpeg", 0.85);
  }

  function comparar() {
    certos = []; talvez = []; semRosto = [];
    // Quanto cada "pessoa" do álbum se parece com a selfie (o melhor rosto dela).
    const notaPessoa = pessoas.map((membros) => {
      let p = 0;
      for (const [fi, ri] of membros) {
        const rosto = orig[fi] && orig[fi].rostos[ri];
        if (rosto) for (const s of selfies) p = Math.max(p, LYRA.parecido(rosto, s.desc));
      }
      return p;
    });
    for (const f of fotos) {
      let p = 0;
      for (const rosto of f.rostos) for (const s of selfies) p = Math.max(p, LYRA.parecido(rosto, s.desc));
      // fotos em que a Lyra Click marcou à mão quem está
      for (const k of f.m) p = Math.max(p, notaPessoa[k] || 0);
      f.p = p;
      if (p >= CFG.limiarCerto) certos.push(f);
      else if (p >= CFG.limiarTalvez) talvez.push(f);
      else if (f.x) semRosto.push(f); // o reconhecimento não conseguiu ler algum rosto nessa foto
    }
    // marca automaticamente as "com certeza" novas; mantém o que a pessoa já tinha escolhido (inclusive no álbum)
    certos.forEach((f) => { if (!f.vista) selecao.add(f.id); f.vista = true; });
    talvez.forEach((f) => (f.vista = true));
  }

  // ---------- resultado ----------
  function mostrarResultado() {
    $("#res-erro").hidden = true;
    $("#res-titulo").textContent = certos.length
      ? `Achamos você em ${certos.length} ${certos.length === 1 ? "foto" : "fotos"}`
      : "Hum, não achamos você com certeza";
    $("#res-selfies").innerHTML = selfies.map((s) => `<img src="${s.mini}" alt="Sua selfie">`).join("");
    desenharGrade($("#grade-certo"), certos);
    desenharGrade($("#grade-talvez"), talvez);
    $("#vazio-certo").hidden = certos.length > 0;
    $("#n-talvez").textContent = talvez.length;
    $("#bloco-talvez").hidden = talvez.length === 0;
    if (!certos.length && talvez.length) $("#bloco-talvez").open = true;
    desenharGrade($("#grade-sem"), semRosto);
    $("#n-sem").textContent = semRosto.length;
    $("#bloco-sem").hidden = semRosto.length === 0;
    mostrar("resultado");
    atualizarRodape();
  }

  function desenharGrade(el, lista) {
    el.innerHTML = lista
      .map(
        (f) => `<button class="mf-foto" data-id="${f.id}" aria-pressed="${selecao.has(f.id)}" aria-label="${esc(f.n)}">
          <img loading="lazy" alt="" data-id="${f.id}" data-lado="400" src="${LYRA.miniatura(f.id, 400)}" onerror="lyraMiniaturaFalhou(this)">
          <span class="marca-sel"></span>
          <span class="ampliar" role="button" aria-label="Ver maior" data-ampliar>⤢</span>
        </button>`
      )
      .join("");
  }

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  function alternar(id, valor) {
    const marcar = valor ?? !selecao.has(id);
    marcar ? selecao.add(id) : selecao.delete(id);
    document.querySelectorAll(`.mf-foto[data-id="${CSS.escape(id)}"]`).forEach((b) => b.setAttribute("aria-pressed", marcar));
    atualizarRodape();
  }

  document.querySelector("main").addEventListener("click", (ev) => {
    const foto = ev.target.closest(".mf-foto");
    if (foto) {
      if (ev.target.closest("[data-ampliar]")) return abrirFoto(foto.dataset.id);
      return alternar(foto.dataset.id);
    }
    if (ev.target.closest("[data-todas]")) certos.forEach((f) => alternar(f.id, true));
    if (ev.target.closest("[data-nenhuma]")) [...certos, ...talvez, ...semRosto].forEach((f) => alternar(f.id, false));
    if (ev.target.closest("[data-album-todas]")) fotos.forEach((f) => alternar(f.id, true));
    if (ev.target.closest("[data-album-nenhuma]")) fotos.forEach((f) => alternar(f.id, false));
  });

  function selecionadas() { return fotos.filter((f) => selecao.has(f.id)); }

  function atualizarRodape() {
    const sel = selecionadas();
    $("#rodape").hidden = $("#etapa-resultado").hidden && ($("#album").hidden || sel.length === 0);
    $("#n-sel").textContent = sel.length;
    const bytes = sel.reduce((s, f) => s + (f.t || 0), 0);
    $("#mb-sel").textContent = bytes ? "≈ " + LYRA.mb(bytes) + " em alta" : "";
    $("#bt-salvar").disabled = sel.length === 0;
  }

  // ---------- ver maior ----------
  let fotoAberta = null;
  function abrirFoto(id) {
    fotoAberta = id;
    const f = porId.get(id), img = $("#lb img");
    img.dataset.id = id; img.dataset.lado = 1600; delete img.dataset.tentou;
    img.onerror = () => lyraMiniaturaFalhou(img);
    img.src = LYRA.miniatura(id, 1600);
    $("#lb-nome").textContent = f.n;
    pintarBotaoLb();
    $("#lb").hidden = false;
  }
  function pintarBotaoLb() { $("#lb-sel").textContent = selecao.has(fotoAberta) ? "✓ Marcada" : "Marcar"; }
  $("#lb-sel").onclick = () => { alternar(fotoAberta); pintarBotaoLb(); };
  $("#lb-fechar").onclick = () => ($("#lb").hidden = true);
  $("#lb img").onclick = () => ($("#lb").hidden = true);

  // ---------- salvar na galeria / baixar ----------
  let lotes = [];

  $("#bt-salvar").onclick = () => {
    const sel = selecionadas();
    if (!sel.length) return;
    lotes = [];
    let atual = null;
    const limite = CFG.loteMB * 1048576;
    for (const f of sel) {
      const t = f.t || 8 * 1048576;
      if (!atual || atual.fotos.length >= CFG.loteFotos || (atual.bytes + t > limite && atual.fotos.length)) {
        atual = { fotos: [], bytes: 0, estado: "espera", feitos: 0, arquivos: [], falhas: [] };
        lotes.push(atual);
      }
      atual.fotos.push(f);
      atual.bytes += t;
    }
    const demora = "As fotos vêm em alta resolução, direto do Drive, então pode demorar um pouco (mais ainda no 4G). Deixe esta tela aberta.";
    $("#painel-dica").textContent = (modoGaleria
      ? lotes.length > 1
        ? `Separamos em ${lotes.length} partes para o celular não travar. Em cada uma, toque em "Salvar" e depois em "Salvar imagens". `
        : 'Quando ficar pronto, toque em "Salvar" e depois em "Salvar imagens". '
      : "") + demora;
    $("#painel-erro").hidden = true;
    desenharLotes();
    $("#painel").hidden = false;
    baixarLote(0);
  };

  $("#painel-fechar").onclick = fecharPainel;
  $("#painel").addEventListener("click", (e) => { if (e.target.id === "painel") fecharPainel(); });
  function fecharPainel() {
    $("#painel").hidden = true;
    lotes.forEach((l) => { l.cancelado = true; l.arquivos = []; });
    lotes = [];
  }

  function desenharLotes() {
    $("#lotes").innerHTML = lotes
      .map((l, i) => {
        const nome = lotes.length > 1 ? `Parte ${i + 1} de ${lotes.length}` : "Suas fotos";
        const info = `${l.fotos.length} ${l.fotos.length === 1 ? "foto" : "fotos"} · ${LYRA.mb(l.bytes)}`;
        let lado = "", extra = "";
        if (l.estado === "espera") extra = `<small>${info} · na fila</small>`;
        if (l.estado === "baixando") {
          extra = `<small>Preparando ${l.feitos} de ${l.fotos.length}… (fotos em alta, pode levar um tempinho)</small><div class="mf-barra"><i style="width:${(100 * l.feitos) / l.fotos.length}%"></i></div>`;
          lado = `<div class="mf-girando"></div>`;
        }
        if (l.estado === "pronto") {
          extra = `<small>${info} · pronto</small>`;
          lado = `<button class="mf-botao pequeno ocre" data-salvar="${i}">${modoGaleria ? "Salvar" : "Baixar"}</button>`;
        }
        if (l.estado === "salvo") { extra = `<small>${info} · ${modoGaleria ? "salvas" : "baixadas"}</small>`; lado = `<span class="feito">✓</span>`; }
        if (l.falhas.length)
          extra += `<small><br>${l.falhas.length} não vieram: ${l.falhas.map((f) => `<a href="${LYRA.linkDrive(f.id)}" target="_blank" rel="noopener">${esc(f.n)}</a>`).join(", ")}</small>`;
        return `<li class="mf-lote ${l.estado}"><div class="txt"><b>${nome}</b>${extra}</div>${lado}</li>`;
      })
      .join("");
  }

  async function baixarLote(i) {
    const l = lotes[i];
    if (!l || l.estado !== "espera") return;
    l.estado = "baixando";
    desenharLotes();
    const fila = [...l.fotos];
    const trabalhador = async () => {
      while (fila.length && !l.cancelado) {
        const f = fila.shift();
        try {
          l.arquivos.push(await baixarFoto(f));
        } catch {
          l.falhas.push(f);
        }
        l.feitos++;
        if (!l.cancelado) desenharLotes();
      }
    };
    await Promise.all([trabalhador(), trabalhador(), trabalhador()]);
    if (l.cancelado) return;
    l.arquivos.sort((a, b) => a.name.localeCompare(b.name, "pt-BR", { numeric: true }));
    l.estado = l.arquivos.length ? "pronto" : "salvo";
    desenharLotes();
    // já vai preparando a próxima parte
    baixarLote(i + 1);
  }

  // 1º: baixa o arquivo original direto do Drive (rápido, sem passar pelo script).
  // 2º (se falhar): pede à ponte do Drive. Cada tentativa tem tempo máximo, para não girar para sempre.
  async function baixarFoto(f) {
    // a) arquivo original; b) cópia do Google no tamanho cheio (mesma resolução, um pouco mais comprimida)
    for (const url of [LYRA.linkOriginal(f.id), LYRA.linkCheio(f.id)]) {
      try { return await baixarDireto(f, url); }
      catch (e) { console.warn("Download falhou:", f.n, url, e.message); }
    }
    // c) último recurso: a ponte do Drive (mais lenta)
    const r = await comTempo(LYRA.api("foto", { id: f.id }), 120000);
    const tipo = r.tipo || "image/jpeg";
    return new File([LYRA.base64ParaBlob(r.b64, tipo)], r.nome || f.n, { type: tipo });
  }

  async function baixarDireto(f, url) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 120000);
    try {
      const r = await fetch(url, { signal: ctl.signal });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const blob = await r.blob();
      // o Drive devolve uma página (HTML) quando não deixa baixar direto
      if (/text\/html/i.test(blob.type) || blob.size < 1000) throw new Error("O Drive não entregou a foto");
      const tipo = /^image\//.test(blob.type) ? blob.type : tipoPeloNome(f.n);
      return new File([blob], f.n, { type: tipo });
    } finally {
      clearTimeout(t);
    }
  }

  const tipoPeloNome = (n) => (/\.png$/i.test(n) ? "image/png" : /\.webp$/i.test(n) ? "image/webp" : /\.hei[cf]$/i.test(n) ? "image/heic" : "image/jpeg");

  function comTempo(promessa, ms) {
    return Promise.race([promessa, new Promise((_, nao) => setTimeout(() => nao(new Error("O Drive demorou demais")), ms))]);
  }

  $("#lotes").addEventListener("click", async (ev) => {
    const bt = ev.target.closest("[data-salvar]");
    if (!bt) return;
    const i = +bt.dataset.salvar, l = lotes[i];
    $("#painel-erro").hidden = true;
    try {
      if (modoGaleria) await navigator.share({ files: l.arquivos });
      else await baixarArquivos(l.arquivos);
      l.estado = "salvo";
      l.arquivos = [];
      desenharLotes();
      baixarLote(i + 1);
    } catch (e) {
      if (e && e.name === "AbortError") return; // a pessoa fechou o menu; pode tentar de novo
      const box = $("#painel-erro");
      box.innerHTML = e && e.name === "NotAllowedError"
        ? "O celular pediu um toque novo. Toque em Salvar de novo."
        : `Não deu para salvar por aqui (${esc(e?.message || e)}). <a href="#" data-baixar="${i}">Baixar como arquivos</a>`;
      box.hidden = false;
    }
  });
  $("#painel-erro").addEventListener("click", async (ev) => {
    const a = ev.target.closest("[data-baixar]");
    if (!a) return;
    ev.preventDefault();
    const l = lotes[+a.dataset.baixar];
    await baixarArquivos(l.arquivos);
    l.estado = "salvo";
    desenharLotes();
    $("#painel-erro").hidden = true;
  });

  async function baixarArquivos(arquivos) {
    for (const arq of arquivos) {
      const url = URL.createObjectURL(arq);
      const a = document.createElement("a");
      a.href = url; a.download = arq.name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      await new Promise((ok) => setTimeout(ok, 350));
    }
  }

  addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (!$("#lb").hidden) $("#lb").hidden = true;
    else if (!$("#painel").hidden) fecharPainel();
  });

  window.LYRA_CLIENTE = { receberSelfie, baixarFoto, estado: () => ({ certos, talvez, semRosto, selecao, selfies }) };
  abrir();
})();
