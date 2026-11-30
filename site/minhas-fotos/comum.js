// Funções usadas pela página do cliente (index.html) e pela de admin (admin.html).
window.LYRA = (() => {
  const CFG = window.LYRA_CONFIG;
  const NOME_INDICE = "lyra-indice.json";

  // ---------- ponte do Drive ----------
  async function api(acao, params = {}) {
    if (window.LYRA_API_TESTE) return window.LYRA_API_TESTE(acao, params);
    if (!CFG.ponte) throw new Error("A ponte do Drive ainda não foi configurada (config.js).");
    const u = new URL(CFG.ponte);
    u.searchParams.set("acao", acao);
    for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
    let r;
    try { r = await fetch(u, { redirect: "follow" }); }
    catch { throw new Error("Não deu para falar com o Drive. Confira a internet e tente de novo."); }
    let j;
    try { j = await r.json(); }
    catch { throw new Error("O Drive respondeu algo inesperado. A ponte está publicada para \"Qualquer pessoa\"?"); }
    if (j.erro) throw new Error(j.erro);
    return j;
  }

  function idDaPasta(texto) {
    const t = (texto || "").trim();
    const m = t.match(/folders\/([\w-]{10,})/) || t.match(/[?&]id=([\w-]{10,})/);
    if (m) return m[1];
    return /^[\w-]{10,}$/.test(t) ? t : "";
  }

  const miniatura = (id, lado = 480) => `https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w${lado}`;
  const miniatura2 = (id, lado = 480) => `https://lh3.googleusercontent.com/d/${encodeURIComponent(id)}=w${lado}`;
  // arquivo original, do jeito que foi enviado ao Drive (pasta precisa estar "qualquer pessoa com o link")
  const linkOriginal = (id) => `https://drive.usercontent.google.com/download?id=${encodeURIComponent(id)}&export=download`;
  // cópia do Google no tamanho cheio (mesma resolução, um pouco mais comprimida): plano B
  const linkCheio = (id) => `https://lh3.googleusercontent.com/d/${encodeURIComponent(id)}=s0`;
  const linkDrive = (id) => `https://drive.google.com/file/d/${encodeURIComponent(id)}/view`;

  // ---------- reconhecimento facial (biblioteca Human, licença MIT) ----------
  let modelos, human;
  function carregarModelos() {
    if (!modelos) {
      modelos = (async () => {
        if (!window.Human) throw new Error("A biblioteca de reconhecimento não carregou. Confira a internet.");
        human = new Human.Human({
          // WebGL de propósito: com WebGPU (o padrão em alguns navegadores) a análise travava
          backend: "webgl", modelBasePath: CFG.modelos, debug: false, cacheSensitivity: 0,
          face: {
            enabled: true,
            detector: { rotation: true, maxDetected: 60, minConfidence: 0.35, return: false },
            mesh: { enabled: true }, iris: { enabled: false }, description: { enabled: true },
            emotion: { enabled: false }, antispoof: { enabled: false }, liveness: { enabled: false },
          },
          body: { enabled: false }, hand: { enabled: false }, object: { enabled: false },
          gesture: { enabled: false }, segmentation: { enabled: false },
        });
        await human.load();
        // sem human.warmup(): ele espera quadros da tela e podia travar com a aba em segundo plano
      })();
      modelos.catch(() => { modelos = null; });
    }
    return modelos;
  }

  // Abre a imagem já virada certo (EXIF) e reduz para "lado" pixels no lado maior.
  async function imagemReduzida(arquivo, lado) {
    const bmp = await createImageBitmap(arquivo, { imageOrientation: "from-image" });
    const k = Math.min(1, lado / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k);
    c.height = Math.round(bmp.height * k);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close?.();
    return c;
  }

  // Acha os rostos e a "assinatura" de cada um. caixa = [x, y, largura, altura] de 0 a 1.
  // Rostos meio escondidos, de perfil ou borrados geram assinaturas "vazias" que se parecem com
  // tudo; por isso só são "bons" (usados na busca) os de qualidade >= CFG.qualidadeMin.
  // Os outros voltam com bom: false, para a Lyra Click poder conferir essas fotos.
  async function rostos(canvas) {
    const r = await human.detect(canvas);
    const r3 = (x) => Math.round(x * 1000) / 1000;
    return r.face.map((f) => {
      const nota = f.faceScore ?? f.score;
      const temDesc = !!(f.embedding && f.embedding.length);
      return { caixa: f.boxRaw.map(r3), desc: temDesc ? Array.from(f.embedding) : null, nota, bom: temDesc && nota >= CFG.qualidadeMin };
    });
  }

  // A assinatura (1024 números >= 0) vira 1 byte por número, para o índice ficar leve.
  function descParaTexto(desc) {
    const m = Math.max(...desc) || 1;
    let s = "";
    for (const x of desc) s += String.fromCharCode(Math.round((Math.max(0, x) / m) * 255));
    return { d: btoa(s), m: Math.round(m * 1e4) / 1e4 };
  }
  function textoParaDesc({ d, m }) {
    const s = atob(d), v = new Array(s.length);
    for (let i = 0; i < s.length; i++) v[i] = (s.charCodeAt(i) * m) / 255;
    return v;
  }
  // 0 = nada a ver, 1 = idêntico.
  const parecido = (a, b) => human.match.similarity(a, b);

  // ---------- arquivos ----------
  function base64ParaBlob(b64, tipo) {
    const s = atob(b64), bytes = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
    return new Blob([bytes], { type: tipo || "image/jpeg" });
  }

  const mb = (bytes) => (bytes / 1048576).toLocaleString("pt-BR", { maximumFractionDigits: bytes < 10485760 ? 1 : 0 }) + " MB";

  return { CFG, NOME_INDICE, api, idDaPasta, miniatura, miniatura2, linkOriginal, linkCheio, linkDrive, carregarModelos, imagemReduzida, rostos, descParaTexto, textoParaDesc, parecido, base64ParaBlob, mb };
})();

// Miniatura do Drive com plano B (outro endereço do Google) se a primeira falhar.
window.lyraMiniaturaFalhou = function (img) {
  if (img.dataset.tentou) { img.closest(".mf-foto")?.classList.add("sem-mini"); return; }
  img.dataset.tentou = "1";
  img.src = LYRA.miniatura2(img.dataset.id, img.dataset.lado || 480);
};
