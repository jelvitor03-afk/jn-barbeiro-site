# JN Barbeiro - Landing + Admin MVP

MVP em Next.js para landing page de barbearia com marcação por WhatsApp, painel admin protegido, serviços/preços, galeria, configurações públicas e exportação CSV.

## Instalar localmente

```bash
npm.cmd install
npm.cmd run dev
```

Acesse:

- Site público: `http://localhost:3000`
- Login admin: `http://localhost:3000/admin/login`
- Painel admin: `http://localhost:3000/admin`

## Configurar `.env`

Copie `.env.example` para `.env.local` e ajuste:

```env
NEXT_PUBLIC_SITE_NAME=JN Barbeiro
NEXT_PUBLIC_WHATSAPP_NUMBER=351000000000
NEXT_PUBLIC_INSTAGRAM_URL=https://www.instagram.com/jn_barbeir00/
NEXT_PUBLIC_GOOGLE_MAPS_URL=https://www.google.com/maps/search/?api=1&query=...
ADMIN_PASSWORD=uma-senha-forte
ADMIN_SESSION_SECRET=um-segredo-longo
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
```

`ADMIN_PASSWORD` protege o painel. A sessão usa cookie HTTP-only assinado por `ADMIN_SESSION_SECRET`.

## Supabase

Produção deve usar Supabase. Sem Supabase configurado, o app usa JSON local apenas para desenvolvimento/demo.

1. Crie um projeto no Supabase.
2. Abra o SQL Editor.
3. Execute `supabase/schema.sql`.
4. Configure na Vercel: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_PASSWORD` e `ADMIN_SESSION_SECRET`.

O MVP grava marcações na tabela `bookings`. Serviços, galeria e configurações editáveis são persistidos no registro `site_config` como JSON; as tabelas `services` e `gallery_images` ficam preparadas para normalização futura.

## Publicar na Vercel

1. Envie o projeto para um repositório Git.
2. Importe o repositório na Vercel.
3. Configure todas as variáveis de ambiente.
4. Rode o build padrão `npm run build`.
5. Depois do deploy, acesse `/admin/login` e valide o fluxo.

## Usar o painel

Em `/admin`, o barbeiro consegue ver marcações, alterar status, abrir WhatsApp do cliente, excluir marcações, exportar CSV, editar serviços/preços, mostrar/ocultar preços, editar WhatsApp, Instagram, endereço, horário, slogan, Google Maps e gerenciar galeria por URL/path local.

## Imagens

As imagens autorizadas foram colocadas em `public/images/gallery/authorized`.

Para trocar ou adicionar imagens no MVP:

1. Coloque o arquivo em `public/images/gallery`.
2. No painel, use o path, por exemplo `/images/gallery/nova-foto.jpeg`.
3. Marque se está ativa e se deve ser destaque do hero.

Não use imagem de cliente ou menor de idade sem autorização expressa do cliente/responsável.

## WhatsApp e Instagram

O WhatsApp e Instagram podem ser alterados pelo painel em "Configurações do site". O formulário gera link `wa.me` com mensagem pré-preenchida contendo nome, serviço, data, horário e observação.

## Limitações do MVP

- Upload real de imagem ainda não existe; usa URL/path local.
- Serviços e galeria são persistidos em `site_config` JSON no Supabase, não nas tabelas normalizadas.
- Login é por senha única de admin, sem múltiplos usuários.
- Não há calendário com bloqueio automático de horários.

## Checklist de entrega ao cliente

- Site público abre em `/`.
- `/admin/login` abre.
- Login funciona com `ADMIN_PASSWORD`.
- `/admin` fica bloqueado sem login.
- Formulário cria marcação.
- Painel lista marcação.
- Status muda.
- WhatsApp do cliente abre.
- CSV exporta.
- Serviço/preço editado aparece na landing.
- Galeria editada aparece na landing.
- Configurações editadas aparecem na landing.
- Supabase configurado em produção.
- Nenhuma chave sensível exposta no client.
