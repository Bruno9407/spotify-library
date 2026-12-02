# Minha Biblioteca Spotify

App 100% front-end (Vue 3 + TypeScript + Vite + Pinia + vue-router) que mostra seu perfil, seus top artistas e músicas (4 semanas, 6 meses ou todo o período), permite buscar artistas e músicas e ver detalhes de cada um. Login via Spotify usando Authorization Code + PKCE (sem client secret).

## 1. Criar o app no Spotify Developer Dashboard

1. Acesse <https://developer.spotify.com/dashboard> e entre com sua conta Spotify.
2. Clique em **Create app** e preencha nome e descrição.
3. Em **Redirect URIs**, adicione exatamente:

   ```
   http://127.0.0.1:5173/callback
   ```

   (use `127.0.0.1`, não `localhost`; a URI deve ser idêntica à do `.env`, inclusive porta e caminho).
4. Marque **Web API** e salve.
5. Copie o **Client ID** (o Client Secret não é usado e não deve ir para o front-end).
6. Enquanto o app estiver em **modo de desenvolvimento**, apenas usuários autorizados conseguem logar: em **Settings > User Management**, adicione o nome e o e-mail da conta Spotify de cada pessoa que for usar o app.

## 2. Configuração

```bash
cp .env.example .env
```

Edite o `.env`:

```
VITE_SPOTIFY_CLIENT_ID=<seu client id>
VITE_SPOTIFY_REDIRECT_URI=http://127.0.0.1:5173/callback
```

Sem `VITE_SPOTIFY_CLIENT_ID` a tela de login mostra um erro claro. Escopos pedidos: `user-top-read` e `user-read-private`.

## 3. Scripts

```bash
npm install
npm run dev        # servidor em http://127.0.0.1:5173 (porta fixa)
npm run build      # typecheck + build de produção em dist/
npm run preview    # serve o build localmente
npm test           # testes (Vitest + jsdom)
npm run typecheck  # vue-tsc
npm run lint       # ESLint
```

Abra o app em `http://127.0.0.1:5173` (e não em `localhost`), para que a origem coincida com o Redirect URI.

> **Projeto no OneDrive:** a pasta `node_modules` tem muitos arquivos e não precisa ser sincronizada. Você pode excluí-la da sincronização do OneDrive (ou manter o projeto fora de pastas sincronizadas). Ela é recriada com `npm install`.
>
> No Windows, rode os comandos em um terminal cujo diretório atual use a letra do drive em maiúscula (`C:\...`); com `c:\...` o Vitest pode falhar com "Vitest failed to find the runner".

## 4. Deploy estático

`npm run build` gera `dist/`. Publique em qualquer hospedagem estática, HTTPS obrigatório fora de `127.0.0.1`. Como o app usa vue-router em modo history, configure **fallback SPA**: qualquer caminho desconhecido (incluindo `/callback`) deve servir `index.html`.

Exemplos:

- Nginx: `location / { try_files $uri /index.html; }`
- Netlify: arquivo `public/_redirects` com `/*  /index.html  200`
- Vercel: `rewrites` de `/(.*)` para `/index.html`

No deploy, defina `VITE_SPOTIFY_REDIRECT_URI` com a URL pública de `/callback`, cadastre a mesma URI no Dashboard e refaça o build (variáveis `VITE_*` são embutidas no build).

### Cabeçalhos recomendados

```
Content-Security-Policy: default-src 'self'; img-src 'self' https://i.scdn.co https://*.scdn.co data:; connect-src 'self' https://api.spotify.com https://accounts.spotify.com
Referrer-Policy: no-referrer
```

(Se usar `style-src` restritivo, lembre que o build injeta CSS como arquivo, sem estilos inline.)

## 5. Segurança

- Tokens ficam apenas em `sessionStorage` (somem ao fechar a aba) e nunca vão para URL, console ou mensagens de erro.
- **Aviso:** `sessionStorage` é legível por qualquer script da mesma origem. Uma falha de XSS expõe o token. Por isso o app não usa `v-html`, só aceita URLs `https://` para links e imagens e recomenda a CSP acima. Mantenha as dependências atualizadas.
- O `state` do OAuth é validado e o `returnTo` aceita apenas caminhos internos.
- Em caso de 401 o app tenta renovar o token uma vez; se falhar, encerra a sessão ("Sessão expirada").

## 6. Atribuição

Dados e imagens vêm da Web API do Spotify. O rodapé traz a atribuição ao Spotify e cada item tem o link "Abrir no Spotify". Este projeto não é afiliado ao Spotify; siga os [Developer Terms](https://developer.spotify.com/terms) e as diretrizes de design/atribuição do Spotify.

## 7. Limitações conhecidas

- Informações extras (lançamento, tipo de álbum, número da faixa, explícita, popularidade, ISRC, álbuns e singles do artista) são opcionais: só aparecem se a API devolver o campo. A seção "Álbuns e singles" mostra apenas os 10 mais recentes (sem paginação) e some se o endpoint não estiver disponível.
- Nunca foi testado contra a API real (não há Client ID neste repositório); os testes usam mocks de `fetch`.
- A API do Spotify mudou várias vezes para apps novos. Campos como `followers` e `popularity` de artistas e o endpoint de top músicas do artista podem não estar disponíveis: nesses casos a informação/seção é simplesmente omitida.
