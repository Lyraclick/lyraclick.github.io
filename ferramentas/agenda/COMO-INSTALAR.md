# Minha Agenda · como ligar a sincronização (celular + computador)

É feito **uma vez só**, em uns 5 minutos. A ponte é um script do Google que roda na sua conta
e guarda a agenda lá. Ela **não** mexe no seu Drive, Gmail nem em nada: só guarda a agenda,
e só responde para quem souber a senha.

## 1. Criar o script

1. Entre em https://script.google.com e clique em **Novo projeto**.
2. Dê o nome `Minha Agenda - ponte` (clique em "Projeto sem título", no alto).
3. Apague o que estiver no editor e cole todo o conteúdo de `ferramentas/agenda/Codigo.gs`.
4. Na linha `const SENHA = 'TROQUE-POR-UMA-SENHA';`, troque o texto por uma senha sua
   (mantenha as aspas). Uma frase longa é melhor, por exemplo `'agenda do caio na serra 2026'`.
5. Clique na engrenagem (**Configurações do projeto**) e marque
   **"Mostrar arquivo de manifesto appsscript.json no editor"**.
6. Volte ao editor (ícone `< >`), abra `appsscript.json`, apague tudo e cole o conteúdo de
   `ferramentas/agenda/appsscript.json`.
7. Clique em **Salvar** (ícone de disquete).

## 2. Publicar

1. Clique em **Implantar › Nova implantação**.
2. Na engrenagem ao lado de "Selecione o tipo", escolha **App da Web**.
3. Preencha:
   - Executar como: **Eu**
   - Quem pode acessar: **Qualquer pessoa**
4. Clique em **Implantar**. Se o Google pedir para autorizar, escolha sua conta. Se aparecer
   "O Google não verificou este app", clique em **Avançado › Acessar Minha Agenda - ponte (não seguro)**.
   O aviso aparece só porque o script é seu e não passou por revisão do Google.
5. Copie a **URL do app da Web** (termina em `/exec`).

Para conferir, abra essa URL no navegador. Deve aparecer
`{"ok":true,"app":"minha-agenda","versao":1,"senhaConfigurada":true}`.

## 3. Ligar na agenda

Faça isso **primeiro no aparelho que tem a agenda certa** (o app da tela de início do celular):

1. Abra a agenda, desça até o fim e toque em **Cópia de segurança e mais**.
2. Em **Sincronizar**, cole a URL `/exec` e digite a senha. Toque em **Ligar**.
3. No alto aparece **☁ sincronizado**.

Depois, no computador (e em qualquer outro aparelho), faça o mesmo. Se ele já tiver alguma coisa,
a agenda pergunta se pode usar a da nuvem: responda **OK**.

## Como funciona

- A agenda envia as mudanças sozinha, poucos segundos depois de você mexer, e busca as
  novidades quando abre e a cada 30 segundos.
- Se você mexer nos dois aparelhos ao mesmo tempo, ela junta: o que cada um mudou é mantido.
  Se os dois mudaram **a mesma tarefa**, fica a do último que sincronizou.
- O script guarda também uma cópia por dia da versão anterior.
- **⚠ sem conexão** no alto: a mudança ficou guardada no aparelho e vai assim que tiver internet.
- **⚠ senha errada**: a senha no script foi trocada. Desligue e ligue de novo com a senha nova.

## Se mudar o script depois

Use **Implantar › Gerenciar implantações › lápis › Versão: Nova versão › Implantar**.
Assim a URL continua a mesma.
