# Consulta online ao Open Food Facts

Em **Alimentos**, o botão **Buscar na web** consulta a API do Open Food Facts sem baixar a base inteira. A mesma busca aparece ao incluir um alimento na refeição e ao escolher opções de uma matriz. Digitar filtra apenas o que já está no aparelho; a consulta só sai quando você toca no botão.

## Como usar

1. Busque por nome/marca (pelo menos 2 caracteres) ou código de barras de 8 a 14 dígitos.
2. Por padrão, a busca por nome filtra produtos vendidos no Brasil. A busca por código é mundial, já que identifica um produto específico.
3. A lista mostra energia e macros por 100 g ou 100 mL. Cada resultado permite ver a tabela nutricional, abrir a fonte e guardar o alimento: **Salvar** no catálogo, **Adicionar** à refeição ou **Usar** na matriz. Nos dois últimos casos, uma cópia também fica no catálogo. No celular, esses botões mostram só o ícone, e o endereço da fonte fica dentro da tabela.
4. O produto salvo aparece em **Alimentos** e pode ser usado em refeições e matrizes. Confira o rótulo quando precisar verificar a lactose. Metas e cálculos não são enviados ao Open Food Facts. Não há cadastro ou chave de API no app.
5. Os últimos 300 produtos vistos ficam em **produtos vistos na web**, no fim da busca. Esse histórico é um cache separado: não acompanha o backup e pode ser descartado sem afetar catálogo ou planos.

## Internet e offline

Buscas e fotos precisam de internet. Os alimentos salvos são persistidos no `localStorage`, incluindo cópia dos nutrientes, código, URL de imagem e data de importação. Essa cópia não muda automaticamente quando o serviço altera um produto; você pode revisar manualmente seus valores.

Os planos e cálculos com alimentos salvos funcionam offline. Fotos remotas não são incluídas no cache obrigatório: se não carregarem, aparece a ilustração genérica local. A integração não faz download em massa e não envia planos, metas ou quantidades ao serviço. As consultas enviam o termo/código, filtros e identificação do app; conexões externas também expõem ao provedor o IP usual da conexão.

O service worker guarda os módulos locais, com o número de `version.js` no nome do cache. Após atualizar ou publicar, feche todas as abas do NutriFlow e reabra para ativar a nova versão. Caminhos locais relativos continuam compatíveis com GitHub Pages em subdiretório. Não é necessário backend.

## Qualidade dos dados

- Dados colaborativos: a presença de um cadastro não confirma exatidão ou ausência de lactose.
- Tabelas parciais podem ser adicionadas se tiverem pelo menos um valor válido por 100 g ou 100 mL. Valores ausentes aparecem como “Não informado”, e os totais afetados mostram o subtotal conhecido. O cálculo automático requer energia, proteínas, carboidratos e gorduras dos alimentos selecionados.
- Energia em kJ, quando disponível sem kcal, é convertida dividindo por 4,184.
- Produtos com base de volume confirmada são calculados em mL. Cadastros com unidade ambígua ou contraditória são bloqueados, sem converter volume em massa.
- O sufixo `_100g` da API pode representar 100 mL. Há verificações da unidade, quantidade e porção. Uma medida explícita, como “3 quadrados (25 g)”, permite calcular a quantidade por unidade. Um peso ou volume sem nome de medida mantém g ou mL.
- Lactose informada acima de zero impede importação; selo “sem lactose” não sobrescreve valor contraditório.
- Produtos entram na condição **como vendidos**, sem conversão para cru. Todos os nutrientes importados são arredondados a duas casas decimais para compatibilidade com o formulário. Em **Alimentos**, o botão de atualizar compara a ficha salva com a atual antes de restaurar.
- Limites pessoais existentes permanecem: 300 alimentos, 100 planos e backup de até 2 MB. Backups antigos continuam válidos; os novos preservam metadados OFF.

## Conexão e limites

Busca por nome ou marca usa Search-a-licious. A tabela dos resultados vem do índice de busca. A consulta por código continua usando a ficha do produto. Os recentes guardam até 300 resultados válidos.

Busca por envio do formulário, não a cada tecla; páginas de 12 produtos. Intervalo mínimo de 6,5 segundos entre buscas por nome e 650 ms entre fichas por instância do app. Cache de 20 consultas em memória, com validade de 5 minutos. Após HTTP 429, pausa local de 60 segundos. Tempo máximo de consulta: 15 segundos. Nenhuma repetição automática. Várias abas/usuários na mesma rede podem compartilhar o limite do provedor; falhas de rede/CORS/indisponibilidade são informadas sem apagar planos.

O navegador envia `X-User-Agent: NutriFlow/1.2 (origem do site)`; `User-Agent` não é substituído por JavaScript. A conexão CORS com esse cabeçalho funcionou no teste local. Requisições usam `credentials: omit` e não enviam login do usuário.

Referência: https://openfoodfacts.github.io/documentation/docs/Product-Opener/api/

## Fontes, fotos e licenças

Dados: colaboradores do Open Food Facts, ODbL 1.0 e DbCL 1.0. Fotos: colaboradores do Open Food Facts, CC BY-SA 3.0. A interface mantém crédito e link para a página específica de cada produto. Dados importados e exportados continuam sujeitos às licenças de origem; a licença de dados não transforma automaticamente o código do aplicativo em ODbL. Fotos podem conter marcas e outros elementos com direitos próprios.

https://github.com/openfoodfacts/openfoodfacts-server/blob/main/docs/api/tutorials/license-be-on-the-legal-side.md
https://opendatacommons.org/licenses/odbl/1-0/
https://opendatacommons.org/licenses/dbcl/1-0/
https://creativecommons.org/licenses/by-sa/3.0/

## Validação da integração inicial

25 testes automatizados: cálculos anteriores, URLs de busca, filtros, códigos de barras, macros ausentes, conversão de energia, bloqueio de volume e lactose, validação de metadados/URLs, precisão decimal, compatibilidade de backup, cache, espaçamento, limite 429 e erros de rede/resposta.

Teste real no navegador local: busca “aveia”, filtro Brasil, retorno de 430 resultados informado pelo serviço naquele momento, fotos dos primeiros cartões carregadas, seleção de produto e preenchimento da revisão com nutrientes reais. A contagem é dinâmica. A confirmação de rótulo não foi marcada nem o produto real salvo por esse teste. O fluxo de dados salvos foi validado nos testes de roundtrip. Instalação Android e publicação GitHub Pages não foram executadas nesta atualização.

## Validação do Search-a-licious

A busca por “sucrilhos” com filtro Brasil foi testada com o cliente novo contra o serviço ao vivo. A ficha do código 7896004011677 retornou energia, proteína, carboidratos e gorduras por 100 g. Também foram verificadas as respostas CORS para uma origem GitHub Pages. Os testes automatizados cobrem a nova rota, a abertura da ficha e a preservação no histórico.

## Porção, Nutri-Score e NOVA

O cartão mostra a porção oficial do cadastro quando o texto ou os campos estruturados fornecem uma quantidade compatível com a base nutricional. A tabela pode mostrar os nutrientes por 100 g ou mL e por porção. O valor por porção é calculado a partir da quantidade indicada pela fonte.

Os ícones coloridos exibem o Nutri-Score (A–E), o grupo NOVA (1–4) e os alertas de altos teores reportados pelo Open Food Facts. NOVA 4 indica ultraprocessado. Os alertas seguem o semáforo nutricional do Open Food Facts e são distintos da rotulagem frontal brasileira. O link “Como ler a porção e os ícones” explica os campos e a ausência de dados.
