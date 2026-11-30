/**
 * Lyra Click · ponte do Drive para "Minhas fotos"
 *
 * Este script roda na SUA conta Google e só LÊ arquivos.
 * Ele não cria, não altera e não apaga nada no Drive.
 *
 * Ele só entrega arquivos que estão DENTRO da pasta principal abaixo
 * (ou em subpastas dela). Qualquer outro arquivo do seu Drive é recusado.
 *
 * O que ele faz:
 *   ?acao=listar&pasta=ID  -> lista as fotos de uma pasta de freela (nome, id, tamanho)
 *   ?acao=indice&pasta=ID  -> devolve o arquivo lyra-indice.json dessa pasta
 *   ?acao=foto&id=ID       -> devolve uma foto em alta (para salvar na galeria)
 *   ?acao=albuns&chave=... -> lista os álbuns prontos (só com a SENHA abaixo)
 *
 * Passo a passo para instalar: ferramentas/minhas-fotos/COMO-INSTALAR.md
 */

// 1) Cole aqui o ID da pasta principal dos freelas no Drive.
//    É o trecho do link depois de /folders/
//    Ex.: https://drive.google.com/drive/folders/1AbCdEf...  ->  '1AbCdEf...'
const PASTA_RAIZ = 'COLE_AQUI_O_ID_DA_PASTA_PRINCIPAL';

// 2) Invente uma senha para ver a lista de álbuns na página de admin.
//    Use uma frase longa (ex.: 'girassol-na-trilha-de-maresias-2026'). Sem ela, a lista fica bloqueada.
const SENHA_ADMIN = 'TROQUE_POR_UMA_SENHA';

const NOME_INDICE = 'lyra-indice.json';
const VERSAO = 2;

function doGet(e) {
  const p = (e && e.parameter) || {};
  try {
    if (p.acao === 'listar') return saida(listar(p.pasta));
    if (p.acao === 'indice') return saida(indice(p.pasta));
    if (p.acao === 'foto') return saida(foto(p.id));
    if (p.acao === 'albuns') return saida(albuns(p.chave));
    return saida({ ok: true, versao: VERSAO, raizConfigurada: PASTA_RAIZ.indexOf('COLE_AQUI') !== 0, senhaConfigurada: SENHA_ADMIN.indexOf('TROQUE_') !== 0 });
  } catch (err) {
    return saida({ erro: String((err && err.message) || err) });
  }
}

function saida(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Sobe pelas pastas "mãe" até achar a pasta principal (no máximo 15 níveis).
function dentroDaRaiz(item) {
  if (item.getId() === PASTA_RAIZ) return true;
  const vistos = {};
  let fila = [item];
  for (let nivel = 0; nivel < 15 && fila.length; nivel++) {
    const proxima = [];
    for (let i = 0; i < fila.length; i++) {
      const maes = fila[i].getParents();
      while (maes.hasNext()) {
        const m = maes.next();
        const id = m.getId();
        if (id === PASTA_RAIZ) return true;
        if (!vistos[id]) { vistos[id] = 1; proxima.push(m); }
      }
    }
    fila = proxima;
  }
  return false;
}

function pastaPermitida(id) {
  if (!id) throw new Error('Faltou o ID da pasta.');
  const pasta = DriveApp.getFolderById(id);
  if (!dentroDaRaiz(pasta)) throw new Error('Essa pasta não está dentro da pasta principal da Lyra Click.');
  return pasta;
}

function listar(id) {
  const pasta = pastaPermitida(id);
  const fotos = [];
  const fila = [{ pasta: pasta, caminho: '' }];
  while (fila.length) {
    const atual = fila.shift();
    const arqs = atual.pasta.getFiles();
    while (arqs.hasNext()) {
      const f = arqs.next();
      if (f.getMimeType().indexOf('image/') !== 0) continue;
      fotos.push({ n: f.getName(), id: f.getId(), t: f.getSize(), sub: atual.caminho });
    }
    const subs = atual.pasta.getFolders();
    while (subs.hasNext()) {
      const s = subs.next();
      fila.push({ pasta: s, caminho: (atual.caminho ? atual.caminho + '/' : '') + s.getName() });
    }
  }
  return { nome: pasta.getName(), compartilhada: pasta.getSharingAccess() === DriveApp.Access.ANYONE_WITH_LINK, fotos: fotos };
}

function indice(id) {
  const pasta = pastaPermitida(id);
  const achados = pasta.getFilesByName(NOME_INDICE);
  if (!achados.hasNext()) throw new Error('Ainda não tem o arquivo ' + NOME_INDICE + ' nessa pasta.');
  return { indice: JSON.parse(achados.next().getBlob().getDataAsString('UTF-8')) };
}

// Todos os álbuns prontos: pastas dentro da principal que têm o lyra-indice.json.
function albuns(chave) {
  if (SENHA_ADMIN.indexOf('TROQUE_') === 0) throw new Error('Defina a SENHA_ADMIN no script e publique uma nova versão.');
  if (!chave || chave !== SENHA_ADMIN) {
    Utilities.sleep(1500); // deixa lento quem fica tentando adivinhar
    throw new Error('Senha errada.');
  }
  const lista = [];
  const achados = DriveApp.searchFiles("title = '" + NOME_INDICE + "' and trashed = false");
  while (achados.hasNext()) {
    const f = achados.next();
    if (!dentroDaRaiz(f)) continue;
    const maes = f.getParents();
    if (!maes.hasNext()) continue;
    const pasta = maes.next();
    let ix = {};
    try { ix = JSON.parse(f.getBlob().getDataAsString('UTF-8')); } catch (err) { /* arquivo estragado: lista mesmo assim */ }
    lista.push({
      pasta: pasta.getId(),
      nomePasta: pasta.getName(),
      evento: ix.evento || pasta.getName(),
      data: ix.data || '',
      capa: ix.capa || '',
      fotos: (ix.fotos || []).length,
      atualizado: f.getLastUpdated().toISOString(),
    });
  }
  lista.sort(function (a, b) { return (b.data || b.atualizado).localeCompare(a.data || a.atualizado); });
  return { albuns: lista };
}

function foto(id) {
  if (!id) throw new Error('Faltou o ID da foto.');
  const f = DriveApp.getFileById(id);
  if (f.getMimeType().indexOf('image/') !== 0) throw new Error('Esse arquivo não é uma foto.');
  if (!dentroDaRaiz(f)) throw new Error('Essa foto não está dentro da pasta principal da Lyra Click.');
  return { nome: f.getName(), tipo: f.getMimeType(), b64: Utilities.base64Encode(f.getBlob().getBytes()) };
}
