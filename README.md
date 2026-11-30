# Pico Quiz

Tarefas para alunos com **código de 4 caracteres**, pontuação e ranking. Os alunos entram sem login. As tarefas somem em 24 horas; o professor guarda o que quiser na biblioteca (com conta opcional por e-mail).

**No ar:** https://quiz.javaijafoi.dev

## Como funciona
1. O professor abre **Criar tarefa**, escolhe o formato (complete a frase, múltipla escolha, verdadeiro ou falso, combinar pares, resposta digitada, anagrama, forca, cartas de estudo ou jogo da memória). No complete a frase, digita as frases (ou fotografa o caderno: o OCR roda no navegador com Tesseract.js) e toca nas palavras que viram lacuna. O app sorteia opções erradas com palavras do próprio texto, e o professor pode trocar.
2. Escolhe o modo: **Corrida** (500 a 1000 pontos por acerto, conforme a velocidade) ou **Sem pressa** (1000 por acerto), mais bônus de até 250 por acertos seguidos.
3. Recebe o código (alfabeto sem 0/O/1/I/L), um link para os alunos e um **painel secreto** (token no fragmento da URL, nunca enviado em texto ao servidor de arquivos).
4. Os alunos entram com o código e um apelido, jogam uma vez e veem o ranking top 10.
5. O painel mostra quem terminou, as lacunas mais erradas e exporta CSV.

## Técnica
- Site estático (`public/`), JavaScript puro, sem build. Deploy na Vercel.
- Banco: Supabase, schema `quiz` (`tarefas`, `jogadas`), acessado só por funções `public.quiz_*` (SECURITY DEFINER). As respostas certas **nunca** vão para o navegador do aluno: a conferência e a pontuação são feitas no servidor. SQL em [`supabase/001_quiz.sql`](supabase/001_quiz.sql).
- Identidade Pico com paleta própria de 16 cores, fonte Press Start 2P nos títulos e Atkinson Hyperlegible no texto.

## Mais do Peter
Portfólio: https://javaijafoi.dev
