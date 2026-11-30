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
        if (!achados.length) x = "sem";
        else if (ruins.length) x = "dif";
        if (x) conferir[x].push({ n: d.n, mini: miniaturaMarcada(canvas, ruins), bons: bons.length, ruins: ruins.length });
        minis.push({ id: d.id, n: d.n, rostos: bons.length, mini: miniaturaSimples(canvas, 200) });
        canvas.width = canvas.height = 0;
      } catch (e) {
        erros++;
        x = "sem";
        conferir.erro.push({ n: d.n });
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
    $("#numeros").innerHTML = `<div><b>${pares.length}</b>fotos analisadas</div><div><b>${comRosto}</b>com rosto reconhecido</div><div><b>${nRostos}</b>rostos</div><div><b>${conferir.sem.length}</b>sem rosto</div><div><b>${conferir.dif.length}</b>com rosto duvidoso</div>` + (erros ? `<div><b>${erros}</b>não abriram</div>` : "");
    $("#numeros").hidden = false;
    mostrarConferir();
    // capa sugerida: a foto com mais gente reconhecida (dá para trocar no passo 4)
    const sugerida = minis.reduce((a, b) => (b.rostos > a.rostos ? b : a), minis[0]);
    baixado = false;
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
    if (baixado && antes !== indice.capa)
      $("#res4").innerHTML = `<div class="mf-erro">Você trocou a capa. Baixe o lyra-indice.json de novo e substitua o que está no Drive.</div>`;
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

  function mostrarConferir() {
    const bloco = $("#conferir");
    const grade = (lista, legenda) => `<div class="mf-grade">${lista.map((f) =>
      `<figure class="mf-conferir"><img src="${f.mini}" alt=""><figcaption>${esc(f.n)}${legenda(f)}</figcaption></figure>`).join("")}</div>`;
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
    else html = `<p class="mf-status">Vale mandar essas à mão para quem aparece nelas. <button class="mf-botao claro pequeno" id="bt-copiar-nomes">Copiar nomes dos arquivos</button></p>` + html;
    bloco.innerHTML = `<h2>Para você conferir</h2>` + html;
    bloco.hidden = false;
    const bt = $("#bt-copiar-nomes");
    if (bt) bt.onclick = async () => {
      const txt = [...conferir.dif.map((f) => f.n + " (rosto duvidoso)"), ...conferir.sem.map((f) => f.n + " (sem rosto)"), ...conferir.erro.map((f) => f.n + " (não abriu)")].join("\n");
      try { await navigator.clipboard.writeText(txt); bt.textContent = "Copiado ✓"; } catch { bt.textContent = "Não deu para copiar"; }
    };
  }

  // ---------- 4. publicar ----------
  function linkCliente() {
    return new URL("./?e=" + encodeURIComponent(pasta), location.href).href;
  }
  function prepararLink() {
    const url = linkCliente();
    $("#link-cliente").textContent = url;
    $("#bt-abrir").href = url;
    const msg = `Oi! As fotos de ${indice.evento} estão prontas 📸\n\nAbra o link, tire uma selfie e salve as suas fotos direto no celular: ${url}\n\nO reconhecimento facial nem sempre acha todas, então dá uma olhada também em "Ver todas no Drive".\n\nSe postar, marca a @lyraclick 💚`;
    $("#bt-whats").href = "https://wa.me/?text=" + encodeURIComponent(msg);
  }

  $("#bt-baixar").onclick = () => {
    const blob = new Blob([JSON.stringify(indice)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = LYRA.NOME_INDICE;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    baixado = true;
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

  window.LYRA_ADMIN = { ligar, indice: () => indice };
})();
