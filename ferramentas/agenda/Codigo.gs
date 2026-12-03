/**
 * Minha Agenda · ponte de sincronização (celular + computador).
 *
 * Guarda a agenda na sua conta Google (nas propriedades deste script).
 * Não lê nem mexe no seu Drive, Gmail ou qualquer outra coisa.
 * Só responde a quem souber a SENHA abaixo.
 *
 * Instalação: ferramentas/agenda/COMO-INSTALAR.md
 */

// Troque por uma senha sua (uma frase longa é melhor). É a mesma que você digita na agenda.
const SENHA = 'TROQUE-POR-UMA-SENHA';

const VERSAO = 1;
const PEDACO = 2500; // caracteres por propriedade (o Google aceita até 9 KB por propriedade)

function doGet() {
  return saida({ ok: true, app: 'minha-agenda', versao: VERSAO, senhaConfigurada: senhaOk_() });
}

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (x) { return saida({ ok: false, erro: 'pedido' }); }
  if (!senhaOk_()) return saida({ ok: false, erro: 'senha-nao-configurada' });
  if (req.senha !== SENHA) { Utilities.sleep(1000); return saida({ ok: false, erro: 'senha' }); }

  const trava = LockService.getScriptLock();
  trava.waitLock(15000);
  try {
    const atual = le_('D') || { dados: null, atualizado: '' };
    if (req.acao === 'ler') return saida({ ok: true, dados: atual.dados, atualizado: atual.atualizado });

    if (req.acao === 'salvar') {
      // Só grava se o aparelho partiu da versão mais nova; senão devolve a atual para ele juntar.
      if ((atual.atualizado || '') !== (req.base || '')) {
        return saida({ ok: false, conflito: true, dados: atual.dados, atualizado: atual.atualizado });
      }
      if (!req.dados || !Array.isArray(req.dados.projetos) || !Array.isArray(req.dados.itens)) {
        return saida({ ok: false, erro: 'dados' });
      }
      copiaDoDia_(atual);
      const novo = { dados: req.dados, atualizado: new Date().toISOString() + '-' + Math.random().toString(36).slice(2, 7) };
      grava_('D', novo);
      return saida({ ok: true, atualizado: novo.atualizado });
    }

    if (req.acao === 'copia') return saida({ ok: true, copia: le_('C') });
    return saida({ ok: false, erro: 'acao' });
  } finally {
    trava.releaseLock();
  }
}

function senhaOk_() { return SENHA && SENHA !== 'TROQUE-POR-UMA-SENHA' && SENHA.length >= 6; }

function saida(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Uma cópia por dia da versão anterior, para recuperar se algo der errado.
function copiaDoDia_(atual) {
  if (!atual || !atual.dados) return;
  const props = PropertiesService.getScriptProperties();
  const hoje = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd');
  if (props.getProperty('COPIA_DIA') === hoje) return;
  grava_('C', { dados: atual.dados, atualizado: atual.atualizado, dia: hoje });
  props.setProperty('COPIA_DIA', hoje);
}

// O texto é dividido em pedaços porque cada propriedade aceita no máximo 9 KB.
function grava_(prefixo, obj) {
  const props = PropertiesService.getScriptProperties();
  const txt = JSON.stringify(obj);
  const n = Math.ceil(txt.length / PEDACO);
  const antes = Number(props.getProperty(prefixo + '_N') || 0);
  const novos = {};
  for (let i = 0; i < n; i++) novos[prefixo + '_' + i] = txt.slice(i * PEDACO, (i + 1) * PEDACO);
  novos[prefixo + '_N'] = String(n);
  props.setProperties(novos);
  for (let i = n; i < antes; i++) props.deleteProperty(prefixo + '_' + i);
}

function le_(prefixo) {
  const props = PropertiesService.getScriptProperties();
  const n = Number(props.getProperty(prefixo + '_N') || 0);
  if (!n) return null;
  let txt = '';
  for (let i = 0; i < n; i++) txt += props.getProperty(prefixo + '_' + i) || '';
  try { return JSON.parse(txt); } catch (e) { return null; }
}
