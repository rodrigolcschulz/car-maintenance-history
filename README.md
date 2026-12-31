# Garagem — histórico de manutenção

Aplicação web para organizar a manutenção de veículos. O app recebe relatos em
texto ou artifacts, solicita a extração ao serviço de agentes, guarda a resposta
como pendente de revisão, permite associá-la a um veículo e salva no histórico
somente os serviços que o usuário confirma como realizados.

## Stack inicial

- Next.js App Router, React e TypeScript.
- PostgreSQL com Prisma.
- O serviço extractor é chamado exclusivamente pelo backend do Next.js; sua URL
  não é exposta ao navegador.

## Desenvolvimento local

Requisitos: Node.js compatível com a versão atual do Next.js e PostgreSQL.

1. Copie `.env.example` para `.env` e configure `DATABASE_URL` e
   `EXTRACTOR_API_BASE_URL`.
2. Instale dependências: `npm install`.
3. Gere o cliente: `npm run db:generate`.
4. Crie/aplique a migration local: `npm run db:migrate`.
5. Inicie o app: `npm run dev`.

O serviço de agentes deve estar acessível na URL configurada. O app chama
`POST /v1/artifacts` para uploads e `POST /v1/maintenance/extractions` para
extração, de acordo com o contrato em
[maintenance-service-extractor-roadmap.md](./docs/maintenance-service-extractor-roadmap.md).
Relatos textuais são limitados a 1 MiB; uploads, a 25 MiB. O roadmap do extractor
documenta suporte a áudio, imagem, Markdown UTF-8 e PDF. A tela de entrada do
app, porém, atualmente permite selecionar arquivos de áudio e imagem. Para
importar um Markdown como `data/88-mecanica.md`, cole o conteúdo no campo de
texto.

## Fluxo e dados

`POST /api/extractions` é a fronteira server-side do app: recebe texto ou
arquivo, chama o extractor, valida o contrato `1.0` e persiste uma
`MaintenanceDraft` com run/trace e proveniência. A tela apresenta os serviços e
evidências como **pendentes de revisão**. O piloto já permite cadastrar/listar
veículos, revisar extrações e consultar o histórico confirmado. Na revisão, o
usuário escolhe o veículo, pode corrigir descrições, data e valores, seleciona
individualmente os serviços executados e confirma ou descarta o rascunho. A
confirmação e a criação do `MaintenanceRecord` acontecem na mesma transação;
apenas os itens selecionados entram no histórico.

Importar `data/88-mecanica.md` pelo campo de texto chama a extração e salva uma
`MaintenanceDraft` pendente de revisão; isso não cria um veículo nem um registro
no histórico. Cadastre ou escolha o HB20 na revisão e marque somente os serviços
que realmente foram executados. Valores individuais extraídos aparecem como
referência, mas começam vazios no campo de valor final; o total do orçamento
nunca é copiado automaticamente. O documento é um orçamento e não deve ser
tratado automaticamente como manutenção realizada.

Autenticação e isolamento por usuário ainda não estão implementados. A API do
extractor também não implementa autenticação: use este piloto somente em
ambiente local ou rede controlada; não exponha o app ou o serviço a usuários
finais até definir autorização, isolamento e retenção.

## Verificações

- `npm run lint`
- `npm run build`
