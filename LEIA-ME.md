# Vida na Natureza · Caio & Bru

O site de vocês com as viagens, as fotos e as espécies.

## Como abrir

Dê dois cliques em `site/index.html`. Ele abre no navegador.
O mapa precisa de internet para carregar. O resto funciona offline.

## O que tem em cada pasta

```
Vida na Natureza - Caio e Bru/
├── Horto Florestal 07.11.2026 - Bauru/   ← fotos ORIGINAIS (o site não mexe nelas)
├── site/
│   ├── index.html      ← abra este
│   ├── dados.js        ← viagens e espécies (é o único arquivo que vocês editam)
│   ├── app.js, estilo.css
│   └── fotos/<viagem>/thumb e web   ← cópias leves, geradas pelo script
└── ferramentas/
    └── preparar-fotos.ps1   ← prepara as fotos de uma viagem nova
```

## Adicionar uma viagem nova

1. Coloque as fotos numa pasta aqui dentro, por exemplo `Serra do Cipó 15.12.2026`.
2. Abra o PowerShell nesta pasta (Shift + botão direito na pasta > "Abrir no Terminal") e rode:
   ```
   .\ferramentas\preparar-fotos.ps1 -Pasta "Serra do Cipó 15.12.2026" -Id "serra-do-cipo-2026-12-15"
   ```
   O `Id` é um nome curto, sem espaços nem acentos.
3. O script mostra um bloco pronto. Cole esse bloco em `site/dados.js`, dentro de `VIAGENS = [ ... ]`, logo depois da última viagem.
4. Preencha o bloco:
   - `titulo`, `lugar`, `resumo`
   - `lat` e `lng`: no Google Maps, clique com o botão direito no lugar e clique nos números que aparecem para copiar.
   - `capa`: a foto que aparece no mapa e no card.
   - Em cada foto: `tipo` (`"ave"`, `"inseto"`, `"paisagem"` ou `"nos"`), `especie` (chave do catálogo `ESPECIES`, ou apague o campo) e `legenda` (opcional).
5. Para uma espécie que ainda não está no catálogo, copie um bloco de `ESPECIES` e ajuste.
   `confianca` pode ser `"alta"`, `"provavel"` ou `"a-confirmar"`.

Ou mandem as fotos para o Claude: ele roda o script, identifica os bichos e preenche tudo.

## GitHub Pages

O site está em **https://lyraclick.github.io**
(repositório: https://github.com/Lyraclick/lyraclick.github.io, na organização "Lyraclick").

Para atualizar depois de mudar algo, abra o PowerShell nesta pasta e rode:
```
git add -A
git commit -m "o que mudou"
git push
```
Em um ou dois minutos o site novo está no ar.

Se mudou `app.js`, `estilo.css`, `dados.js` ou `roteiro.js`, troque antes o número depois de `?v=` no `site/index.html` (e no `publicar.html`), por exemplo de `20261109a` para `20261109b`. Assim os celulares baixam a versão nova em vez de usar a que guardaram.

Como está configurado:
- `.gitignore` manda só `site/`, `ferramentas/` e este guia. As fotos originais não sobem.
- `.github/workflows/pages.yml` publica a pasta `site/` sozinho a cada envio para a branch `main`.
- No GitHub, em Settings > Pages, escolha "Source: GitHub Actions".

No GitHub Pages o mapa mostra as ruas (OpenStreetMap). Na página publicada no Claude as imagens de outros sites são bloqueadas, então lá o mapa volta a mostrar só o contorno dos estados.

## Site online e fotos em alta

- O site publicado fica em https://claude.ai/artifact/SuauY5onM4UQqiS1b8grne. Ele usa as fotos em baixa. Para a Bru abrir, compartilhe pelo menu Share da página.
- `site/publicar.html` é a versão do `index.html` usada na publicação. Se mudar um, mude o outro.
- Os botões "Drive" levam às fotos em alta na pasta compartilhada do Google Drive (`DRIVE_GERAL` e `drive` de cada viagem, no `dados.js`).
- Para o botão de cada foto abrir direto o arquivo dela, rode:
  ```
  .\ferramentas\links-drive.ps1 -Pasta "link da pasta da viagem no Drive"
  ```
  e cole o resultado no `driveArquivos` da viagem. A pasta precisa estar como "Qualquer pessoa com o link".

## Minhas fotos (freelas: o cliente acha as fotos dele por selfie)

- Página do cliente: `site/minhas-fotos/index.html`. Cada freela tem um link `lyraclick.github.io/minhas-fotos/?e=<ID da pasta no Drive>`.
- Página para preparar um álbum: `lyraclick.github.io/minhas-fotos/admin.html`.
- A ponte do Drive (script do Google) e o passo a passo estão em `ferramentas/minhas-fotos/COMO-INSTALAR.md`.
- Ajustes (link da ponte, rigor da busca, tamanho das partes ao salvar) ficam em `site/minhas-fotos/config.js`.

## Roteiro

A aba Roteiro lê o arquivo `site/roteiro.js`: lugares perto de Bauru, os um pouco mais longe, o PETAR e o TOP 10. Para adicionar ou mudar um lugar, copie um bloco parecido e ajuste nome, cidade, km, coordenadas (lat e lng, do Google Maps), temas, situação e preço. A pesquisa completa, com todas as fontes, está em `roteiro/ideias-de-roteiro.md` (esse arquivo fica só no computador).

## Sons dos bichos

Os sons ficam em `site/sons/`. Vêm do [iNaturalist](https://www.inaturalist.org), de gravações com licença Creative Commons, e o crédito de cada um (quem gravou, onde, licença e link) está no campo `som` da espécie no `dados.js`. As licenças "NC" só permitem uso não comercial, então mantenha o crédito e não use os sons para vender nada.

## Sobre as identificações

As espécies foram identificadas pelas fotos, e o selo de cada uma mostra o grau de certeza.
Para confirmar as marcadas como "a confirmar" (os dois besouros e a borboleta de faixas amarelas),
postem as fotos no [iNaturalist](https://www.inaturalist.org). A comunidade de especialistas costuma responder em poucos dias.
Depois é só atualizar o `dados.js`.

## Minha Agenda (agenda por projeto)

- Fica em `lyraclick.github.io/agenda/`. Arquivos em `site/agenda/`.
- Uma tela só: em cima as tarefas que têm data; embaixo um cartão por projeto, com "onde parei" e a lista. Toque na bolinha para marcar como feito, escreva em "+ adicionar" para criar. Toque numa tarefa para pôr data, anotação ou colocá-la em mais de um projeto. Toque no nome do projeto para renomear, arquivar ou apagar.
- Balões coloridos no topo (Editar, Gravar, Postar…): arraste um balão para uma tarefa para marcá-la, ou para o espaço vazio de um projeto para criar uma tarefa com aquele nome. Para tirar: toque na tarefa (ou no balão dela) e desmarque o balão no menu. Os balões de uma tarefa não se arrastam, para não sumirem ao rolar a página. O ✎ no fim da barra cria, renomeia, troca a cor e apaga balões.
- Link que já adiciona tarefas: `lyraclick.github.io/agenda/#importar=<bloco em base64>`. O Claude pode gerar esse link; o que vem depois do # não vai para o servidor.
- Sincronizar celular e computador: a ponte do Google em `ferramentas/agenda/` (passo a passo em `ferramentas/agenda/COMO-INSTALAR.md`). Sem a ponte, os dados ficam **só no aparelho** (no navegador), não no GitHub. No rodapé: "Colar do Claude" e "Cópia de segurança".
- Se mudar `app.js` ou `estilo.css`, troque o `?v=` no `site/agenda/index.html` e no `site/agenda/sw.js`.
