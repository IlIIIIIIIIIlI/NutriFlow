## Equivalência por linha da matriz

Crie ou edite uma matriz tocando nas células para escolher alimentos do catálogo. Se o alimento não estiver salvo, use **Buscar na web** e **Usar na célula**. O alimento fica disponível no catálogo e preenche a célula escolhida. Em **Referência**, escolha um alimento da linha, a quantidade e o nutriente a igualar. A porção da fonte fica selecionada quando disponível. A grade mostra a quantidade de cada opção que entrega o mesmo valor do nutriente escolhido. Opções sem o dado, com valor zero ou que excederiam 2.000 na unidade base ficam sem equivalência.

Ao aplicar, cada opção marcada entra com sua quantidade equivalente. Se marcar duas opções da mesma linha, as duas entram na refeição. Quantidades fixas já salvas são preservadas. As matrizes antigas continuam úteis sem configuração de equivalência.

## Atualizar alimentos e visualizar planos

Em **Alimentos**, o lápis abre a edição. Nos produtos do Open Food Facts, o botão de atualizar consulta a ficha pelo código e mostra os valores salvos ao lado dos atuais. Confirme em **Restaurar da fonte** para substituir os dados editados. Os planos conservam as quantidades e recalculam os totais.

Em **Meus Planos**, toque em um dos cartões da grade de três colunas para abrir a prévia com as refeições, ingredientes e quantidades. A prévia também oferece editar, duplicar e excluir.

## Medidas da fonte

O NutriFlow sugere ovo médio sem casca para o ovo do catálogo inicial (50 g de referência, TBCA BRC0012J). Para produtos online, aproveita medidas descritas no rótulo, como três quadradinhos em 25 g. Quando só há um peso ou volume, usa gramas ou mililitros, conforme a base da tabela. A medida apresentada pode ser editada em **Alimentos**. Não há conversão entre massa e volume.

## Matrizes e ajuste de porções

Em Montar Refeições, Minhas matrizes permite criar, editar, duplicar e excluir modelos. No editor da refeição, Matriz de alimentos permite marcar quais opções entram e escolher acrescentar ou substituir. Os grupos iniciais incluem proteína, carboidrato/cereal, fruta, leguminosa, legume, verdura, vegetal e gordura. Cada matriz nova pode ter até cinco categorias com nomes editáveis e cinco opções por categoria. Os presets de café da manhã e de almoço/janta preenchem nomes de categorias. A seleção em grade aceita várias opções na mesma categoria. Matrizes guardam opções, não porções nem regras de equivalência nutricional, e acompanham o backup JSON. Limite: 100 matrizes.

Sliders e campos numéricos ajustam de 0 a 2000 g ou mL e atualizam os totais da refeição e do dia durante a interação. Para ovos e outras unidades, edite o alimento e informe o peso comestível de uma unidade: dois ovos de 50 g correspondem a 100 g. A medida indicada pela fonte, quando disponível, já vem preenchida. O campo Fixo protege contra o otimizador híbrido; ainda é possível editar manualmente. O botão **Sugerir porções do dia** usa a meta diária em conjunto, respeita os pesos fixos e mostra os desvios. A soma do dia é automática; o botão Calcular no modo automático/híbrido ajusta porções às metas.

Validação desta atualização: 41 testes de lógica; interface móvel e serviço online ao vivo ainda precisam de conferência. As fotos do histórico não têm garantia de disponibilidade offline. Dados recentes são cache separado e descartável; alimentos revisados no catálogo e nos planos permanecem protegidos.

## Busca e recentes

A aba Alimentos abre a busca online por padrão; Fechar retorna ao catálogo pessoal. A caixa de busca da refeição filtra o catálogo e os recentes ao digitar. Use Buscar na web para consultar o Open Food Facts. Resultados com informação nutricional por 100 g mostram os valores disponíveis e oferecem tabela, fonte e adição direta à refeição. Os 300 últimos produtos distintos retornados ficam em um histórico separado, preservado entre sessões. Remover um item desse histórico pelo limite não remove alimentos do catálogo nem dos planos. Itens com tabela parcial podem ser adicionados. Campos ausentes são destacados e os totais afetados mostram apenas o subtotal conhecido. Preencha energia e macros antes de usar a sugestão automática. Fotos remotas podem ficar indisponíveis offline. O histórico é cache descartável e não acompanha a exportação JSON dos planos.

## Atualização: navegação e horários

A navegação agora segue Meu Dia, Montar Refeições, Alimentos e Meus Planos. No Meu Dia, as refeições ficam em coluna com rolagem própria. O lápis de cada refeição permite cadastrar um horário opcional. O destaque acompanha o último horário iniciado (antes do primeiro horário, destaca a primeira refeição); não registra consumo. Horários usam o relógio local e são preservados nos planos e backups. Tocar no banner abre diretamente a seleção múltipla de alimentos.

Matrizes reutilizáveis e sliders incluídos nesta atualização. O Open Food Facts permanece a única fonte online. Validação: testes de horários e regressão da lógica; validação visual móvel pendente.

# NutriFlow 1.3 — refeições personalizáveis

Seis refeições iniciais: Café da manhã, Almoço, Café da tarde, Pré treino, Janta e Ceia. Em **Montar Refeições**, use **+ Adicionar refeição**, o lápis para editar nome/ilustração e a lixeira para remover (com confirmação e opção Desfazer). Cada plano admite de 1 a 12 refeições e mantém sua própria configuração. Os banners usam seis imagens ilustrativas geradas por IA, locais, incluídas no cache offline.

Planos antigos de quatro refeições são migrados preservando alimentos e quantidades; Pré treino e Ceia começam vazios. As metas por refeição passam à distribuição abaixo. Adicionar/remover refeições renormaliza as frações, sem alterar pesos já informados.

## Busca online

Nova opção: **Alimentos → Buscar online**. Consulta produtos e fotos do Open Food Facts sem baixar a base inteira. A documentação da integração, limites e testes está em [ONLINE.md](ONLINE.md).

# NutriFlow

Primeira versão funcional local, em português, sem instalação de bibliotecas e com busca online opcional no Open Food Facts. Interface escura/amarela, responsiva, seis refeições iniciais personalizáveis, catálogo editável, planos locais e PWA offline.

## Executar e testar

Requer Node.js 20 ou superior apenas para o servidor de desenvolvimento e testes. Abra o terminal nesta pasta:

```powershell
npm start
```

Abra http://localhost:4173/NutriFlow/ (simula o subdiretório do GitHub Pages). Também funciona em http://localhost:4173/. Não abra `index.html` via `file://`: módulos e service worker precisam de HTTP local ou HTTPS.

```powershell
npm test
```

Não é necessário `npm install`. Para encerrar o servidor, Ctrl+C.

## Uso

1. **Meu Dia**: veja os totais planejados e edite as metas. Padrões: 2400 kcal, 130 g P, 308 g C, 72 g G. Distribuição inicial: café da manhã 20%, almoço 30%, café da tarde 15%, pré treino 10%, janta 20% e ceia 5%. As frações são normalizadas ao adicionar/remover refeições; a edição individual de percentuais não está disponível.
2. **Alimentos**: busque, filtre, adicione ou edite composição por 100 g. A matriz apresenta pesos equivalentes a 25 g P, 30 g C, 10 g G e, para frutas, 20 g C. Todos os demais macros continuam contando.
3. **Montar Refeições**: selecione vários alimentos de quaisquer categorias. Os novos começam com 0 g. Manual: informe os pesos. Automático: calcule todos os selecionados. Híbrido: marque “Fixo” nos pesos que devem ser preservados. Os limites editáveis aplicam-se apenas às quantidades ajustadas automaticamente; um fixo pode exceder o limite. O campo aceita até 2000 g por alimento/refeição.
4. Alterne entre refeição, dia inteiro e preparo conjunto de almoço/jantar. A lista conjunta soma pesos crus/secos por alimento. O cálculo de um dia resolve cada refeição segundo sua fração da meta; não redistribui nutrientes livremente entre refeições.
5. **Meus Planos**: salve com nome, reabra para editar/reutilizar e salve novamente para atualizar. Duplique para criar uma variação. Rascunho é salvo a cada alteração; biblioteca só é atualizada ao salvar. Novo plano vazio pede confirmação antes de substituir o rascunho.
6. Exporte JSON regularmente. Importar substitui todos os dados após validação e confirmação; não mescla bibliotecas. Limites: 2 MB por arquivo, 300 alimentos, 100 planos. Dados inválidos não são aplicados. Strings são escapadas na interface.

## Dados e pesagem

Catálogo inicial: 13 alimentos, com ilustrações SVG locais originais (não fotografias). Fontes e IDs estão em `foods.js` e nos cartões. Referência: [TACO, 4ª edição, NEPA/Unicamp, 2011](https://nepa.unicamp.br/wp-content/uploads/sites/27/2023/10/taco_4_edicao_ampliada_e_revisada.pdf). Proteína vegetal: exemplo de rótulo, não marca real, deve ser editado antes do uso. Para verificar a lactose em industrializados, consulte o rótulo do fabricante. A ausência de dados no catálogo não confirma que o produto é sem lactose.

Arroz, aveia, leguminosas: pesos crus/secos. Frango cru sem pele/osso. Frutas: parte comestível; banana sem casca, abacate sem casca/caroço. Ovos crus sem casca. Azeite pesado em gramas. Industrializados conforme vendidos, nunca confundir valores por porção com valores por 100 g. “Cru” é a base da pesagem, não uma sugestão de consumo cru. Não há conversão para peso cozido, ajuste por perdas ou rendimento de receitas. Edite rótulos para a marca usada. A composição é uma estimativa, não uma análise individual do produto.

Calorias são somadas da tabela independentemente dos macros. As metas padrão coincidem com 4P+4C+9G=2400, mas os valores dos alimentos podem diferir dessa fórmula. Alterar um alimento recalcula todos os planos que o referenciam: planos não congelam versões históricas da composição.

## Otimização

Mínimos quadrados por descida coordenada, com pesos não negativos e tetos por alimento/refeição. Minimiza a soma dos quadrados dos desvios de kcal/P/C/G normalizados por `max(meta, piso)`; pisos: 100 kcal e 10 g. Até 12000 iterações, convergência quando a maior mudança é inferior a 1e-7 g. Quantidades livres são arredondadas para 0,1 g; fixos são preservados exatamente. Exibe desvios assinados de cada nutriente. Sucesso significa desvio de até 5% (mínimo absoluto 0,5) em todos os componentes. Caso contrário, informa metas não atingidas e possível inviabilidade; isso não é uma prova matemática de inviabilidade do intervalo de tolerância. Pode zerar alimentos selecionados. Não avalia variedade, micronutrientes, preferências culinárias ou adequação clínica. Os limites iniciais são guardas de porção, não recomendações individuais.

## Offline, armazenamento e atualizações

Após o primeiro acesso completo, aguarde “NutriFlow pronto para usar offline”. O service worker guarda HTML, JS, CSS, manifest e todas as imagens. O escopo e os caminhos são relativos ao subdiretório. Os caches são separados pelo escopo; não remove caches de outros aplicativos. Dados ficam no `localStorage` deste navegador/origem, sem conta ou sincronização. A chave é `nutriflow-v2`; os dados antigos em `nutriflow-v1` são migrados e a chave original é preservada; duas instalações na mesma origem compartilham essa chave. Limpeza de dados do navegador remove planos: use backup JSON. Navegação privada, falta de espaço ou bloqueio de armazenamento podem impedir persistência; o aplicativo mostra aviso. Dados locais inválidos são preservados até a importação de backup válido.

Em cada versão publicada, atualize o número em `version.js` e em `package.json`. O número abaixo das abas identifica os arquivos carregados pelo app. O service worker usa o mesmo número para o cache. Não usa `skipWaiting`: feche todas as abas/janelas do app e reabra para ativar a versão nova com segurança. Alterar somente os arquivos sem versionar o cache pode deixar a versão anterior ativa. O catálogo inicial não substitui automaticamente o catálogo já salvo no dispositivo.

## Publicar no GitHub Pages (somente quando desejar)

Nada foi publicado por esta implementação. Quando decidir publicar:

1. Revise os arquivos no GitHub Desktop, faça commit e envie para seu repositório NutriFlow.
2. No GitHub: **Settings → Pages → Build and deployment → Deploy from a branch**.
3. Escolha a branch que contém os arquivos (por exemplo `main`) e a pasta **/(root)**; salve.
4. Aguarde a publicação e abra o endereço exibido, normalmente `https://SEU-USUARIO.github.io/NutriFlow/`.

`index.html` está na raiz; `.nojekyll` desativa o processamento Jekyll. Não há build nem dependências remotas em tempo de execução. Código e catálogo ficam públicos se a hospedagem/repositório forem públicos; os planos pessoais não são enviados por este app. Não inclua backups pessoais no repositório. [Documentação do GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

## Instalar no Android

Abra o endereço HTTPS publicado no Chrome do Android. Aguarde o carregamento offline. No menu do Chrome, escolha a opção de instalar aplicativo/adicionar à tela inicial (o texto varia por versão) e confirme. Abra pelo ícone criado; teste em modo avião após a primeira carga. `localhost` do computador não é acessível como localhost do telefone; HTTP por IP da rede não oferece o mesmo suporte seguro a PWA. [Ajuda do Chrome](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid).

## Validação da versão 1.3

- 35 testes automatizados passaram, incluindo migração de planos, seis refeições, adição/remoção/desfazer, limites, metas proporcionais, JSON e cálculos com quantidades fixas.
- Imagens locais e arquivos do cache conferidos; sintaxe JavaScript validada.
- A verificação visual interativa desta atualização ficou bloqueada pela indisponibilidade do navegador de teste. A instalação em Android físico não foi testada.

## Validação anterior (versão inicial)

- 9 testes automatizados: soma de macros, equivalências e divisões por zero, recuperação de alvo conhecido, limites e fixos, inviabilidade/vazio, nutrientes/metas zero, metas agregadas, roundtrip JSON e rejeição de importações inválidas.
- Navegador local sob `/NutriFlow/`: seleção múltipla, cálculo automático, salvar, duplicar e persistência após recarga.
- Reabertura com servidor desligado: aplicativo, catálogo, 13 imagens e matriz continuaram funcionando pelo cache.
- Layout inspecionado em largura móvel de 390 px; sem elemento ultrapassando a largura nessa tela.
- Instalação em Android físico e publicação real no GitHub Pages não foram executadas. Importação/exportação foram validadas na lógica de dados, sem teste completo de transferência entre dispositivos. Não há alegação de auditoria completa de acessibilidade ou compatibilidade com todos os navegadores.

## Arquivos

`index.html`, `style.css`, `app.js`: interface; `core.js`: cálculos/validação; `foods.js`: catálogo; `assets/`: ilustrações e ícones; `sw.js` e `manifest.webmanifest`: PWA; `server.js`: servidor local; `tests/`: testes nativos do Node. Não há backend nem telemetria própria. A busca opcional conecta ao Open Food Facts; consulte ONLINE.md.
