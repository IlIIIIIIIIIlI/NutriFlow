# NutriFlow

Aplicativo em português para montar cardápios com matrizes de alimentos. Em cada linha da matriz você escolhe uma ou mais opções, e a soma de energia, proteínas, carboidratos e gorduras da refeição e do dia acompanha na hora. Funciona offline, guarda os dados só no navegador e não usa bibliotecas externas. A busca no Open Food Facts é opcional e está descrita em [ONLINE.md](ONLINE.md).

## Executar e testar

Requer Node.js 20 ou superior apenas para o servidor de desenvolvimento e os testes. Abra o terminal nesta pasta:

```powershell
npm start
```

Abra http://localhost:4173/NutriFlow/ (simula o subdiretório do GitHub Pages). Também funciona em http://localhost:4173/. Não abra `index.html` via `file://`: módulos e service worker precisam de HTTP local ou HTTPS.

```powershell
npm test
```

Não é necessário `npm install`. Para encerrar o servidor, Ctrl+C.

## Uso

### Cardápio

O aplicativo abre no cardápio em edição, com a matriz da refeição à vista.

1. Escolha a refeição nas abas. As iniciais são Café da manhã, Almoço, Café da tarde, Pré treino, Janta e Ceia.
2. Toque nas opções da matriz. O alimento entra na refeição com a porção indicada; tocar de novo tira. Você pode marcar várias opções na mesma linha, e todas somam.
3. Acompanhe a **Somatória**, que compara a refeição e o dia com as metas. A marca verde indica até 5% de diferença.
4. Em **Porções**, mude quantidades pelos botões − e +, pelo campo em gramas ou mL, pela medida caseira (quando existe) ou pelo controle deslizante. **Buscar alimento** inclui algo que não está na matriz.
5. **Ajustar à meta** recalcula as porções da refeição. O cadeado fixa uma quantidade, e **máx.** limita até onde o ajuste pode subir.
6. **Salvar plano** guarda o cardápio em **Planos**. O cardápio em edição é salvo no navegador a cada mudança; o plano guardado só muda quando você salva de novo.

O lápis da refeição edita nome, tipo e horário, e a lixeira remove a refeição. Cada cardápio tem de 1 a 12 refeições. Incluir ou remover uma refeição redistribui as metas entre elas, sem mudar as porções. Cada porção aceita até 2.000 g ou mL.

Ações que apagam ou substituem algo mostram **Desfazer** por 12 segundos ou até a próxima mudança.

### Matrizes

Uma matriz tem até cinco categorias (linhas), com até cinco opções cada. O aplicativo traz seis prontas, uma para cada tipo de refeição:

| Matriz | Categorias |
|---|---|
| Café da manhã | Proteínas; cereais e carboidratos; frutas; gorduras |
| Almoço | Proteínas; carboidratos; leguminosas; legumes e verduras; gorduras |
| Café da tarde | Proteínas; cereais e carboidratos; frutas; gorduras |
| Pré treino | Frutas; carboidratos; proteínas; gorduras |
| Janta | Proteínas; carboidratos; legumes; verduras; gorduras |
| Ceia | Frutas; proteínas; gorduras |

Em **Matrizes** você edita, duplica, exclui e cria as suas. **Restaurar modelos** aparece quando falta alguma das seis. Limite: 100 matrizes.

- **Igualar porções por** define o nutriente que todas as opções da linha entregam na mesma quantidade. Ao mudar a porção de uma opção, as outras acompanham. Com **Não igualar**, cada opção guarda a própria porção. Opções sem o dado, com valor zero ou que passariam de 2.000 g ou mL ficam sem equivalente.
- **Sugerir para** define o tipo de refeição em que a matriz aparece.
- Cada refeição mostra a matriz escolhida na lista. Se nenhuma foi escolhida, usa uma matriz sua, sem tipo definido, que tenha o nome da refeição ou, na falta dela, a primeira do mesmo tipo.
- Editar ou trocar a matriz não muda os alimentos que já estão na refeição.

### Meu dia

Mostra as refeições em sequência, com os totais do dia. **Ajustar dia à meta** considera a meta diária em conjunto e respeita as quantidades fixas. **Ingredientes** soma o peso de cada alimento no dia inteiro ou só em almoço e janta. Com horários cadastrados, a marca “Agora” acompanha o último horário iniciado; antes do primeiro, fica na primeira refeição com horário. São totais planejados, não um registro de consumo.

As metas padrão são 2.400 kcal, 130 g de proteínas, 308 g de carboidratos e 72 g de gorduras, editáveis em **Metas**. A divisão inicial é café da manhã 20%, almoço 30%, café da tarde 15%, pré treino 10%, janta 20% e ceia 5%. Não é possível editar esses percentuais um a um.

### Alimentos

Busque, filtre, cadastre e edite a composição por 100 g ou 100 mL, a medida caseira e o limite por refeição usado no ajuste. **Equivalências** mostra quanto pesar de cada alimento para chegar a 25 g de proteínas, 30 g de carboidratos, 10 g de gorduras e, nas frutas, 20 g de carboidratos. Nos produtos do Open Food Facts, o botão de atualizar mostra os valores salvos ao lado dos atuais antes de restaurar. Alterar um alimento recalcula todos os planos que o usam.

### Planos

Toque em um plano para ver as refeições e quantidades; ali você pode editar, duplicar ou excluir. Exporte o backup em JSON com regularidade. Importar substitui todos os dados, depois de validação e confirmação. Limites: 2 MB por arquivo, 300 alimentos e 100 planos.

## Dados e pesagem

O catálogo inicial tem 43 alimentos, com ilustrações SVG locais, e não inclui laticínios. As fontes e os números de referência estão em `foods.js` e nos cartões: [TACO, 4ª edição, NEPA/Unicamp, 2011](https://nepa.unicamp.br/wp-content/uploads/sites/27/2023/10/taco_4_edicao_ampliada_e_revisada.pdf). A proteína vegetal é um exemplo de rótulo, não uma marca real: edite antes de usar. Para verificar a lactose em industrializados, consulte o rótulo do fabricante. A ausência de dados no catálogo não confirma que o produto é sem lactose.

A base de pesagem aparece em cada alimento. Arroz, aveia, massas e leguminosas: peso cru ou seco. Carnes, peixes frescos e ovos: crus, sem pele, osso ou casca. Frutas e vegetais: parte comestível. Azeite: em gramas. Industrializados e conservas: como vendidos; não confunda valores por porção com valores por 100 g. “Cru” é a base da pesagem, não uma sugestão de consumo cru. Não há conversão para peso cozido, entre massa e volume, nem ajuste por perdas ou rendimento de receitas. A composição é uma estimativa, não uma análise do produto.

O ovo do catálogo usa como medida o ovo médio sem casca (50 g, TBCA BRC0012J). As calorias vêm da tabela, independentemente dos macros. As metas padrão coincidem com 4P+4C+9G=2400, mas os valores dos alimentos podem diferir dessa fórmula. Os planos não congelam versões antigas da composição.

## Ajuste à meta

Mínimos quadrados por descida coordenada. Minimiza a soma dos quadrados dos desvios de kcal, proteínas, carboidratos e gorduras, normalizados por `max(meta, piso)`, com pisos de 100 kcal e 10 g. Até 12.000 iterações; converge quando a maior mudança é inferior a 1e-7 g.

- Cada porção livre fica entre 25% da quantidade atual e o máximo definido, então nenhuma escolha é zerada. As fixas não mudam.
- O resultado é arredondado para 1 g, ou 0,1 g abaixo de 10 g.
- Sucesso significa até 5% de diferença (mínimo absoluto de 0,5) nos quatro valores. Se não for possível, o aplicativo informa o que ficou fora e quanto. Isso não prova que a meta seja inviável.
- Alimentos com tabela parcial precisam ter energia e macros preenchidos antes do ajuste.

O ajuste não avalia variedade, micronutrientes, preferências ou adequação clínica. Os limites iniciais são guardas de porção, não recomendações individuais.

## Offline, armazenamento e atualizações

Após o primeiro acesso completo, aguarde “NutriFlow pronto para usar offline”. O service worker guarda HTML, JS, CSS, manifest e as imagens locais. O escopo e os caminhos são relativos ao subdiretório, e os caches de outros aplicativos não são removidos.

Os dados ficam no `localStorage` deste navegador, sem conta ou sincronização, na chave `nutriflow-v2`. Dados antigos em `nutriflow-v1` são migrados, e a chave original é preservada. Duas instalações na mesma origem compartilham a chave. Limpar os dados do navegador remove tudo: use o backup JSON. Se o armazenamento estiver bloqueado ou cheio, o aplicativo avisa. Dados inválidos são preservados até a importação de um backup válido.

Quem já usava uma versão anterior recebe uma única vez, ao abrir a 1.6, as matrizes prontas e os alimentos que faltam para elas. Alimentos, matrizes e planos existentes não são alterados.

Em cada versão publicada, atualize o número em `version.js` e em `package.json`. O número no rodapé identifica os arquivos carregados, e o service worker usa o mesmo número no cache. Não usa `skipWaiting`: feche todas as abas do aplicativo e reabra para ativar a versão nova. Mudar arquivos sem mudar a versão pode deixar a anterior ativa. Ao criar um arquivo novo, inclua-o também na lista de `sw.js`; um teste confere essa lista.

## Publicar no GitHub Pages (somente quando desejar)

Nada foi publicado por esta implementação. Quando decidir publicar:

1. Revise os arquivos no GitHub Desktop, faça commit e envie para seu repositório NutriFlow.
2. No GitHub: **Settings → Pages → Build and deployment → Deploy from a branch**.
3. Escolha a branch que contém os arquivos (por exemplo `main`) e a pasta **/(root)**; salve.
4. Aguarde a publicação e abra o endereço exibido, normalmente `https://SEU-USUARIO.github.io/NutriFlow/`.

`index.html` está na raiz; `.nojekyll` desativa o processamento Jekyll. Não há build nem dependências remotas em tempo de execução. Código e catálogo ficam públicos se a hospedagem/repositório forem públicos; os planos pessoais não são enviados por este app. Não inclua backups pessoais no repositório. [Documentação do GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

## Instalar no Android

Abra o endereço HTTPS publicado no Chrome do Android. Aguarde o carregamento offline. No menu do Chrome, escolha a opção de instalar aplicativo/adicionar à tela inicial (o texto varia por versão) e confirme. Abra pelo ícone criado; teste em modo avião após a primeira carga. `localhost` do computador não é acessível como localhost do telefone; HTTP por IP da rede não oferece o mesmo suporte seguro a PWA. [Ajuda do Chrome](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid).

## Validação da versão 1.6

- 83 testes automatizados: cálculos, matrizes, medidas, migração e validação de dados, integração online, telas e lista de arquivos offline.
- Navegador Chrome automatizado: montagem do cardápio, editor de matriz, busca, planos, backup, desfazer, dados de versões anteriores, armazenamento corrompido e abertura offline com todas as imagens.
- Onze larguras de 320 a 1920 px, com nomes muito longos, sem rolagem horizontal da página. Uso só pelo teclado, toque emulado e movimento reduzido.
- Uma busca real no Open Food Facts, com um produto salvo no catálogo.

Não foram testados: aparelho Android físico, leitor de tela, Firefox, Safari e a publicação no GitHub Pages.

## Arquivos

| Arquivos | Conteúdo |
|---|---|
| `index.html`, `style.css`, `app.js` | Página, estilos e controle das telas |
| `builder.js`, `matrices.js`, `day.js`, `catalog.js`, `plans.js` | Uma tela por arquivo: Cardápio, Matrizes, Meu dia, Alimentos e Planos |
| `matrix-editor.js`, `off-ui.js`, `dialogs.js`, `ui.js`, `icons.js` | Editor de matriz, busca, diálogos, componentes comuns e ícones |
| `core.js`, `templates.js`, `meals.js`, `measures.js` | Cálculos, matrizes, refeições, medidas e validação dos dados |
| `foods.js`, `presets.js` | Alimentos e matrizes iniciais |
| `off-data.js`, `off-client.js`, `food-labels.js`, `recent-foods.js` | Integração com o Open Food Facts |
| `sw.js`, `version.js`, `manifest.webmanifest` | Uso offline e instalação |
| `design.md` | Referência visual da interface |
| `server.js`, `tests/` | Servidor local e testes nativos do Node |

Ícones: [Lucide](https://lucide.dev), com a licença reproduzida em `icons.js`. Os seis banners de refeição são imagens geradas por IA. Não há backend nem telemetria própria.
