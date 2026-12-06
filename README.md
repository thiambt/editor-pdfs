# EditorPDF

Site para editar PDFs direto no navegador. Todo o processamento é feito no
computador de quem usa (pdf.js + pdf-lib): nenhum arquivo é enviado a servidores.

## Ferramentas

| Grupo | Ferramenta | O que faz |
| --- | --- | --- |
| Editar e assinar | Editar PDF | Texto (14 fontes), imagens, desenho livre, retângulo, elipse, linha, marca-texto e corretivo, com desfazer/refazer e zoom |
| | Assinar PDF | Assinatura desenhada, digitada ou enviada como imagem (com remoção de fundo); assinaturas ficam salvas no navegador |
| | Preencher formulário | Preenche campos de texto, caixas de seleção, listas e opções, com pré-visualização; opção de tornar os campos fixos |
| Organizar | Organizar páginas | Reordenar (arrastar), girar, duplicar, excluir e inserir páginas em branco, juntando vários PDFs |
| | Juntar PDFs | Combina arquivos na ordem escolhida, com intervalo de páginas por arquivo |
| | Dividir PDF | Por intervalos, a cada N páginas, uma por arquivo ou extraindo páginas escolhidas (.zip quando gera vários) |
| Converter | Imagens para PDF | JPG, PNG, WEBP, GIF, BMP → PDF (A4, Carta ou tamanho da imagem) |
| | PDF para imagens | PNG ou JPG em 72–300 dpi |
| Marcar e proteger | Marca d'água | Texto centralizado ou em mosaico, com ângulo, cor e opacidade |
| | Numerar páginas | 6 posições, formatos prontos ou personalizados, pular capa |
| | Proteger com senha | Criptografia AES-256 e restrições (imprimir, copiar, modificar...) |
| | Remover senha | Gera uma cópia sem senha de um PDF cuja senha você conhece |

## Como rodar

Requer Node.js 20 ou mais recente.

```powershell
npm install
npm run dev
```

Abra http://localhost:5173.

## Publicar

O site está no ar em **https://thiambt.github.io/editor-pdfs/**. Cada `git push`
na branch `main` gera e publica uma nova versão automaticamente
(`.github/workflows/deploy.yml`); o andamento aparece na aba Actions do repositório.

Para gerar a versão estática manualmente:

```powershell
npm run build
```

A pasta `dist/` é um site estático: pode ser publicada em qualquer hospedagem
de arquivos (Netlify, Vercel, GitHub Pages, Cloudflare Pages, um servidor
Apache/Nginx...). Como o site usa rotas com `#`, não é preciso configurar
redirecionamentos.

## Estrutura

```
src/
  App.jsx                 página inicial e roteamento (#/ferramenta)
  tools/registry.js       lista de ferramentas (título, ícone, cor)
  tools/editor/           editor visual (páginas, anotações, assinatura, exportação)
  tools/*.jsx             demais ferramentas
  components/             upload, senha, miniaturas, pré-visualização, modal
  lib/                    pdf.js, pdf-lib, intervalos de páginas, geometria, arquivos
```

## Limitações conhecidas

- O editor adiciona conteúdo por cima do PDF; não altera o texto que já existe no arquivo.
- O corretivo apenas cobre visualmente: o conteúdo original continua no arquivo por baixo.
  Campos de formulário ficam sempre por cima do conteúdo da página e não são cobertos.
- Fontes: as 3 padrão do PDF (Helvetica, Times, Courier) e 11 incorporadas ao arquivo
  (Roboto, Open Sans, Lato, Montserrat, Poppins, Merriweather, Playfair Display, Lora,
  Roboto Mono, Dancing Script, Caveat; pacotes `@fontsource`, licença SIL OFL). Só o
  alfabeto latino está incluído: acentos do português funcionam, mas emojis e outros
  alfabetos viram "?". Dancing Script e Caveat não têm itálico.
- Formulários no formato XFA não são suportados.
