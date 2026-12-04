# MM Impressão 3D

Loja com catálogo no SQLite, páginas de produto e categoria, galeria por cor, carrinho persistente no navegador e fechamento de pedido pelo WhatsApp. O carrinho registra a intenção de compra como pendente e abre a mensagem para o cliente conferir e enviar. Pagamento, entrega e confirmação são combinados na conversa.

## Executar localmente

Use Node.js 22.13 ou superior com npm.

```powershell
npm ci
npm run dev
```

Abra http://localhost:3000. Em PowerShell, use `npm.cmd` se a política de execução bloquear o script `npm.ps1`.

```powershell
npm run lint
npm run typecheck
npm run build
npm start
```

## Contas e painel

Em http://localhost:3000/conta, clientes podem criar conta com nome, e-mail e senha, acompanhar a etapa e a previsão de conclusão dos próprios pedidos e preencher o carrinho automaticamente com o nome salvo. As senhas são derivadas com scrypt e as sessões ficam no banco.

O painel fica em http://localhost:3000/admin. Entre com o usuário administrador e a senha. Na seção Administradores, cadastre usuários, altere senhas e desative ou reative acessos. A senha inicial cadastrada neste banco deve ser trocada antes de publicar a loja.

Em um banco novo, configure `ADMIN_PASSWORD` com pelo menos 12 caracteres e `ADMIN_SESSION_SECRET` com pelo menos 32 caracteres aleatórios no `.env.local`. Reinicie o servidor e entre com o usuário `recuperacao` e a senha do ambiente para cadastrar administradores.

Após entrar como administrador, use o botão Adicionar produto e o lápis nos cards para editar o catálogo na própria loja. O editor permite escolher a categoria, trocar a foto principal, adicionar cores e gerenciar mídia. Use JPG, PNG, WebP, MP4 ou WebM de até 12 MB. Uma foto vinculada a uma cor fica em destaque na galeria daquela cor. As abas Pedidos e Usuários separam o acompanhamento e a gestão de acessos. A tabela de pedidos atualiza a cada cinco segundos. Para marcar um pedido como Em produção, informe a previsão de conclusão.

SQLite cria `.store/catalog.sqlite` e insere o catálogo inicial automaticamente. O mesmo banco guarda contas, sessões, uploads e pedidos. Use `STORE_DATABASE_PATH` para indicar outro arquivo persistente. O banco e as credenciais locais ficam fora do Git.

## Contato e imagens

Pedidos são direcionados ao WhatsApp (16) 99225-2408. As variáveis `STORE_WHATSAPP_URL`, `STORE_INSTAGRAM_URL`, `STORE_EMAIL`, `STORE_PRIVACY_URL` e `STORE_RETURNS_URL` configuram os canais e políticas exibidos. Definindo `STORE_WHATSAPP_URL`, muda-se apenas o endereço de contato da seção de orçamentos. Sem Instagram configurado, a seção informa que o perfil está em preparação.

As imagens de demonstração ficam em `public/images/`. A geração integrada criou, para esta atualização, uma fotografia de oficina em azul-marinho com impressora 3D, vaso marfim e peças ciano, além de fotos em fundo cinza-claro do leão geométrico em marfim e grafite e do organizador de mesa em turquesa e marfim. A marca provisória pode ser substituída em `public/images/brand.png`.



## Publicar na Vercel

1. Crie um banco **libSQL** no Turso Cloud, por exemplo `mm-3d-prod`. Copie a URL `libsql://...` e gere um token do banco com leitura, escrita e permissão para criar o esquema inicial. Há também uma integração do Turso no Marketplace da Vercel.
2. Envie as alterações para o branch `main` do GitHub. Na importação da Vercel, use Next.js, diretório raiz `./` e deixe os três campos de build, saída e instalação no padrão. O projeto fixa Node.js 22.x.
3. Em **Variáveis de ambiente**, preencha as chaves abaixo para **Produção**. Use outro banco e outros segredos se também habilitar Pré-visualização.

| Chave | Valor |
| --- | --- |
| `TURSO_DATABASE_URL` | URL do banco Turso, começando com `libsql://` |
| `TURSO_AUTH_TOKEN` | Token do banco Turso com acesso de escrita |
| `ADMIN_PASSWORD` | Senha inicial forte para o usuário `recuperacao`, com pelo menos 12 caracteres |
| `ADMIN_SESSION_SECRET` | Segredo aleatório de sessão com pelo menos 32 caracteres |

Para gerar os valores de administração em outra máquina, execute `node -e "const c=require('node:crypto'); console.log('ADMIN_PASSWORD='+c.randomBytes(24).toString('base64url')); console.log('ADMIN_SESSION_SECRET='+c.randomBytes(32).toString('hex'))"`. Guarde-os fora do Git. As variáveis de contato são opcionais e `STORE_DATABASE_PATH` é exclusivo do ambiente local.

Depois de implantar, visite a página inicial para inicializar o catálogo e entre em `/admin` com o usuário `recuperacao` e o valor de `ADMIN_PASSWORD`. Crie o seu administrador na aba Usuários. O banco remoto vazio recebe os produtos iniciais do código. As contas, pedidos, mídias enviadas e edições do SQLite local continuam na cópia local até que se faça uma migração explícita. Os uploads são limitados a 3 MiB quando o banco Turso está em uso ou quando a aplicação roda na Vercel.

Para a operação comercial, selecione um plano da Vercel que permita uso comercial.
