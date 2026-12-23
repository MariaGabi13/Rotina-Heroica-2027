# Rotina Heróica 2027 (Etapa 1 + metas)

## Supabase
1. Crie um projeto em supabase.com.
2. No SQL Editor, execute `database/schema.sql` e depois `database/rls-policies.sql` (uma vez cada; o schema já ativa o Realtime).
3. Copie `js/config.example.js` para `js/config.js` com a URL e a chave publishable/anon.

## GitHub Pages
1. Crie um repositório, envie todos os arquivos (incluindo `js/config.js`) e faça o commit.
2. Settings > Pages > Deploy from a branch > `main` > `/ (root)` > Save.
3. No Supabase, em Authentication > URL Configuration, coloque `https://USUARIO.github.io/REPOSITORIO/` em Site URL e em Redirect URLs.

## Os dois usuários
1. Pessoa 1: cria a conta, cria o espaço e gera o convite.
2. Pessoa 2: cria a própria conta e cola o código.

## Checklist (ainda não testado)
- [ ] Cadastro, login, logout e recuperação de senha
- [ ] Convite aceito uma única vez
- [ ] Metas individuais e compartilhadas; permissões de edição
- [ ] Sincronização entre dois navegadores
- [ ] Uma terceira conta não vê nada do casal
- [ ] Celular e GitHub Pages
