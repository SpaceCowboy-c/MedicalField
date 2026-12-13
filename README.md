# MedicalField

Plataforma de registro de atendimentos pré-hospitalares (SAMU, ambulâncias de rodovias, desastres naturais) com abordagem **Offline-First**, arquitetura de microsserviços em linguagens distintas e aplicativo para **Socorristas** e **Administradores**.

## Arquitetura e Serviços

O sistema grava os dados localmente no dispositivo quando não há conexão (ou quando o modo offline é ativado) e sincroniza com o servidor central quando a rede retorna, mantendo rastreabilidade auditável e tratamento de conflitos.

| Serviço | Stack | Porta | Responsabilidade |
| :--- | :--- | :--- | :--- |
| **api/core** | Java + Spring Boot | **8081** | Pessoas, prontuários, atendimentos, medicamentos e sincronização |
| **api/auth** | TypeScript + Node.js (Express) | **8082** | Login, emissão de JWT, profissionais e envio de logs (`/log`) |
| **api/docs** | Python + FastAPI | **8083** | Geração de PDF da ficha e envio de e-mail com anexo |
| **app** | TypeScript + React Native (Expo) | — | Interface **SOCORRISTA** (offline-first, PDF, e-mail) e **ADMIN** |

## Principais Funcionalidades

* **Offline-First e Sincronização:** cadastro de pessoas, prontuários e atendimentos localmente com indicador de não enviado, exclusão de itens locais e sincronização ao voltar para Online.
* **Triagem e Medicamentos:** registo de sinais vitais, escala de Glasgow, protocolo/classificação de risco, administração de medicamentos com validação de dose e opção de cadastrar medicamento quando não encontrado.
* **Documentos (PDF e E-mail):** geração de ficha de atendimento em PDF e envio por e-mail com anexo via **api/docs**.
* **Segurança e Auditoria:** autenticação via JWT (**JwtFilter**, **CorsConfig**, **SecurityConfig**) e registo de logs com **Data_hora**, **IP do Cliente**, **ID do Profissional Autenticado**, **Método HTTP**, **Rota**, **Status Code** e **Tempo de Processamento**.

## Rotas Principais (Swagger)

### api/core (8081)
* **GET /pessoa**, **POST /pessoa** — Lista e cadastra pessoas.
* **GET /prontuario**, **POST /prontuario**, **PUT /prontuario/{id}** — Consulta, cria e atualiza prontuários.
* **GET /atendimento**, **GET /atendimento/{id}**, **POST /atendimento** — Lista, busca por pessoa e cria atendimentos.
* **GET /atendimento/ficha/{id}** — Retorna atendimento, prontuário e pessoa para geração de ficha.
* **GET /medicamento** — Lista catálogo de medicamentos.

### api/auth (8082)
* **POST /auth/login** — Autentica profissional e emite token JWT.
* **POST /log** — Recebe logs registados em operação offline.

### api/docs (8083)
* **GET /health** — Verifica disponibilidade do serviço.
* **GET /documento/ficha/{atendimento_id}** — Gera e retorna o PDF da ficha.
* **POST /documento/ficha/{atendimento_id}/email** — Envia a ficha em PDF por e-mail com anexo.

## Design Patterns Utilizados

* **Repository:** isola consultas e persistência de dados (ex.: **MedicamentoRepository.java**).
* **DTO:** define e valida contratos de dados entre camadas/serviços (ex.: **PessoaRequest.java**, **AtendimentoRequest.java**).
* **Chain of Responsibility:** encadeia filtros de auditoria e autenticação JWT antes das rotas (**AuditoriaFilter.java**, **JwtFilter.java**, **SecurityConfig.java**).
* **Strategy:** encapsula regras intercambiáveis, como tratamento de conflitos/sincronização.
* **Observer:** reage a mudanças de estado, como conectividade online/offline e pendências.

## Como Executar e Testar

1. Configure as variáveis de ambiente de cada serviço (PostgreSQL, **JWT_SECRET**, **CORE_URL**, **SMTP_*** e URLs da API no app).
2. Inicie os serviços **api/core** (**8081**), **api/auth** (**8082**) e **api/docs** (**8083**) e confira as rotas no Swagger.
3. Inicie o aplicativo Expo e valide os fluxos de **SOCORRISTA** e **ADMIN** (login, bloqueio sem JWT, cadastro online/offline, exclusão local, sincronização, PDF e e-mail).

---

Projeto Académico — Arquitetura de Software (UNIVATES) | Autora: **Caroline Martini**
