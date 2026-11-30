# Minhas fotos · como instalar a ponte do Drive

É feito **uma vez só**, em uns 5 minutos. A ponte é um script do Google que roda na sua conta e
deixa o site pegar as fotos em alta para o cliente salvar na galeria.

Ela só **lê**. E só entrega fotos que estão dentro da pasta principal da Lyra Click no Drive
(e das subpastas). Qualquer outro arquivo do seu Drive é recusado.

## 1. Pasta principal no Drive

Se ainda não tiver, crie no Drive uma pasta para os freelas, por exemplo `Lyra Click - Freelas`.
Cada freela vira uma subpasta dentro dela. Abra a pasta principal e copie o **ID** do link:

```
https://drive.google.com/drive/folders/1AbCdEfGh...   ← o ID é o que vem depois de /folders/
```

## 2. Criar o script

1. Entre em https://script.google.com com a conta do Drive da Lyra Click e clique em **Novo projeto**.
2. Dê o nome `Lyra Click - Minhas fotos` (clique em "Projeto sem título", no alto).
3. Apague o que estiver no editor e cole todo o conteúdo de `ferramentas/minhas-fotos/Codigo.gs`.
4. Na linha `const PASTA_RAIZ = '...'`, troque o texto pelo ID do passo 1 (mantenha as aspas).
5. Clique na engrenagem (**Configurações do projeto**) e marque
   **"Mostrar arquivo de manifesto appsscript.json no editor"**.
6. Volte ao editor (ícone `< >`), abra `appsscript.json`, apague tudo e cole o conteúdo de
   `ferramentas/minhas-fotos/appsscript.json`. Ele limita o script a **só ler** o Drive.
7. Clique em **Salvar** (ícone de disquete).

## 3. Publicar

1. Clique em **Implantar › Nova implantação**.
2. Na engrenagem ao lado de "Selecione o tipo", escolha **App da Web**.
3. Preencha:
   - Executar como: **Eu**
   - Quem pode acessar: **Qualquer pessoa**
4. Clique em **Implantar**. O Google pede para autorizar: escolha sua conta. Se aparecer
   "O Google não verificou este app", clique em **Avançado › Acessar Lyra Click - Minhas fotos (não seguro)**.
   O aviso aparece porque o script é seu e não passou por revisão do Google; ele só pede para *ver* os arquivos do Drive.
5. Copie a **URL do app da Web** (termina em `/exec`).

Para conferir, abra essa URL no navegador. Deve aparecer `{"ok":true,"versao":1,"raizConfigurada":true}`.

## 4. Ligar ao site

Abra `site/minhas-fotos/config.js` e cole a URL em `ponte`:

```js
ponte: "https://script.google.com/macros/s/AKfy.../exec",
```

Depois envie para o GitHub (ou peça ao Claude):

```
git add -A
git commit -m "Minhas fotos: liga a ponte do Drive"
git push
```

## Se mudar o script depois

Use **Implantar › Gerenciar implantações › lápis › Versão: Nova versão › Implantar**.
Assim a URL continua a mesma. ("Nova implantação" cria uma URL nova, que teria que ir de novo para o config.js.)

## Atualizar para a versão 2 (lista "Seus álbuns")

1. Em https://script.google.com, abra o projeto `Lyra Click - Minhas fotos`.
2. Copie o ID que está em `const PASTA_RAIZ = '...'` (para não perder).
3. Apague tudo do `Codigo.gs` e cole o conteúdo novo de `ferramentas/minhas-fotos/Codigo.gs`.
4. Cole de volta o seu ID em `PASTA_RAIZ`.
5. Em `const SENHA_ADMIN = '...'`, troque o texto por uma senha sua (uma frase longa é melhor).
6. Salve e publique como no passo acima (**Gerenciar implantações › lápis › Nova versão › Implantar**).
7. Abra a URL `/exec`: deve aparecer `"versao":2` e `"senhaConfigurada":true`.

Na página de admin, em **Seus álbuns**, digite essa senha e clique em **Ver álbuns**. Ela fica guardada só naquele computador.

---

# Como usar em cada freela

1. Suba as fotos numa subpasta da pasta principal, compartilhada como **Qualquer pessoa com o link**.
2. Abra **https://lyraclick.github.io/minhas-fotos/admin.html** no computador.
3. Cole o link da pasta do freela e clique em **Ler pasta**.
4. Escolha a pasta com **as mesmas fotos no seu computador**. Elas são ligadas às do Drive pelo nome do arquivo.
5. Confira o nome do evento e clique em **Analisar fotos**. Com umas 500 fotos, leva poucos minutos.
6. Em **Para você conferir**, toque em **Quem está?** nas fotos sem rosto ou com rosto duvidoso e escolha a pessoa (o site junta os rostos parecidos em "Pessoa 1, 2…"). Quando essa pessoa fizer a selfie, a foto aparece junto com as dela.
7. Escolha a **foto de capa** (o site já sugere a foto com mais gente; toque em outra para trocar).
8. Baixe o `lyra-indice.json` e **arraste para dentro da pasta do freela no Drive**.
9. Clique em **Testar**. Se der certo, copie o link ou mande pelo botão do WhatsApp.

O cliente abre o link no celular e vê a capa, a busca por selfie e o **álbum completo** logo abaixo. Marca as fotos (pela selfie ou no álbum) e toca em **Salvar na galeria**.

Se você trocar a capa ou quem está nas fotos depois de baixar, baixe o `lyra-indice.json` de novo e substitua no Drive. As marcações ficam só na página até você baixar: não feche antes.

**Para tirar do ar:** apague o `lyra-indice.json` da pasta no Drive. A busca para na hora e as fotos continuam lá.

## Bom saber

- **A selfie não sai do celular do cliente.** A comparação é feita no próprio aparelho.
- O `lyra-indice.json` guarda uma "assinatura" numérica de cada rosto, não as fotos. Mesmo assim, pela LGPD
  isso conta como dado biométrico. Avise no contrato ou no evento que as fotos poderão ser buscadas por selfie
  e tire o arquivo do Drive depois de uns 30 a 60 dias.
- **Fotos para conferir:** depois da análise, a página de admin mostra as fotos sem rosto encontrado e as com rosto duvidoso (marcado em laranja). Essas o cliente provavelmente não acha pela selfie; mande à mão para quem aparece nelas.
- **Precisão:** funciona bem com selfie de frente e boa luz. Pode confundir pessoas muito parecidas e
  deixar passar fotos de perfil, de costas ou com o rosto pequeno no fundo. Por isso o cliente vê as fotos e
  desmarca o que não for dele antes de salvar, e a seção "Talvez seja você" mostra os casos em dúvida.
- Para deixar mais rígido ou mais solto, mude `limiarCerto` e `limiarTalvez` no `config.js`.
- O reconhecimento usa a biblioteca gratuita [Human](https://github.com/vladmandic/human) (licença MIT),
  baixada do jsDelivr na hora em que a página abre.
