# starlight-sync

Publica repositórios GitHub como sites de documentação estáticos (Astro/Starlight) via painel web com autenticação Google.

## Como funciona

1. Você conecta um repositório GitHub com arquivos `.md`
2. Clica em **Build** no painel
3. O sistema clona o repo, gera o site com Astro/Starlight e faz deploy no Vercel
4. Cada projeto tem seu próprio site em `https://<id>.vercel.app`

## Setup

### 1. Credenciais Google OAuth

1. Acesse [Google Cloud Console](https://console.cloud.google.com) → APIs & Services → Credentials
2. Crie um OAuth 2.0 Client ID (tipo: Web application)
3. Em **Authorized redirect URIs**, adicione:
   - Local: `http://localhost:3333/auth/google/callback`
   - Produção: `https://SEU-DOMINIO.railway.app/auth/google/callback`
4. Copie o Client ID e Client Secret

### 2. Token do Vercel

1. Acesse [vercel.com/account/tokens](https://vercel.com/account/tokens)
2. Crie um token com escopo **Full Account**

### 3. Token do GitHub (repos privados)

1. Acesse [github.com/settings/tokens](https://github.com/settings/tokens)
2. Crie um Personal Access Token com escopo `repo`

### 4. Deploy no Railway

1. Faça push deste repositório para o seu GitHub
2. Acesse [railway.app](https://railway.app) → New Project → Deploy from GitHub
3. Selecione o repositório
4. Em **Variables**, adicione:

```
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
CALLBACK_URL=https://SEU-DOMINIO.railway.app/auth/google/callback
SESSION_SECRET=string-aleatoria-longa-e-segura
GITHUB_TOKEN=
VERCEL_TOKEN=
```

5. O Railway detecta o `Procfile` e faz o deploy automaticamente.

## Uso local

```bash
cp .env.example .env
# Preencher .env com as credenciais
npm install
npm start
# Abrir http://localhost:3333
```

## Estrutura dos docs no GitHub

O repositório conectado pode ter os `.md` na raiz ou em uma subpasta (configurável por projeto). Cada arquivo `.md` vira uma página no site gerado.

```
meu-repo/
├── introducao.md
├── guia-rapido.md
└── referencia/
    └── api.md
```

## Stack

- **Servidor:** Node.js + Express + WebSocket (Railway)
- **Sites gerados:** Astro + Starlight (Vercel)
- **Auth:** Google OAuth via Passport.js
- **Fonte dos docs:** GitHub
