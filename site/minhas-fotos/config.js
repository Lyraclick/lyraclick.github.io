// Configuração do "Minhas fotos" (busca de fotos por selfie).
// Depois de instalar a ponte do Drive (ferramentas/minhas-fotos/COMO-INSTALAR.md),
// cole o link do App da Web em "ponte". Ele termina em /exec.
window.LYRA_CONFIG = {
  ponte: "https://script.google.com/macros/s/AKfycbzxdcdbkx0BYw5hBik5BUYIXDpiNRpOKSdD7Fh8OwaHjh_z2dB27EzuhNJ4tPv-GHQ8/exec",

  // Reconhecimento facial (roda no aparelho de quem usa, nada é enviado).
  modelos: "https://cdn.jsdelivr.net/npm/@vladmandic/human@3.3.6/models/",

  // Semelhança de 0 a 1. A partir de 0.47 = "é você"; de 0.40 a 0.47 = "talvez seja você".
  // Se aparecer gente errada em "é você", suba o primeiro número; se faltar foto, desça.
  limiarCerto: 0.47,
  limiarTalvez: 0.40,

  // Para separar as "pessoas" no admin (Quem está?): um rosto só entra numa pessoa se tiver
  // pelo menos essa semelhança com todos os rostos dela. Maior = grupos menores e mais certos.
  limiarGrupo: 0.5,

  // Qualidade mínima do rosto (0 a 1) para entrar na busca. Abaixo disso a comparação não é confiável.
  qualidadeMin: 0.7,

  // Tamanho (lado maior, em pixels) usado para procurar rostos nas fotos do evento.
  ladoAnalise: 1600,

  // Salvar na galeria em lotes, para o celular não travar.
  loteFotos: 15,
  loteMB: 120,
};
