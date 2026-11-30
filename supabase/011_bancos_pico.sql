-- Bancos públicos do Pico (publico = true, sem biblioteca). Conteúdo conferido à mão.

insert into quiz.bancos (biblioteca, titulo, tipo, itens, nivel, etiquetas, publico)
select null, 'Animais', 'forca', $b$girafa | pescoço comprido
elefante | tem tromba
macaco | adora banana
tartaruga | carrega a casa nas costas
golfinho | mamífero do mar
coruja | ave que caça à noite
jacaré | réptil de rios e pântanos
borboleta | começa como lagarta
cavalo | animal de montaria
pinguim | ave que não voa e vive no gelo
leão | rei da selva
formiga | inseto trabalhador
tubarão | peixe de dentes afiados
coelho | orelhas longas
abelha | faz mel$b$, 'fácil', ARRAY['animais'], true
 where not exists (select 1 from quiz.bancos where biblioteca is null and titulo = 'Animais');

insert into quiz.bancos (biblioteca, titulo, tipo, itens, nivel, etiquetas, publico)
select null, 'Frutas', 'forca', $b$banana | amarela e curva
laranja | fruta e cor
morango | pequeno e vermelho
abacaxi | coroa de folhas
melancia | grande e verde por fora
mamão | laranja por dentro, cheio de sementes
manga | fruta tropical doce
uva | cresce em cachos
limão | azedo e verde
goiaba | vermelha por dentro
maçã | a favorita da bruxa
pêssego | casca aveludada
abacate | verde e cremoso
caju | a castanha fica do lado de fora
acerola | rica em vitamina C$b$, 'fácil', ARRAY['frutas'], true
 where not exists (select 1 from quiz.bancos where biblioteca is null and titulo = 'Frutas');

insert into quiz.bancos (biblioteca, titulo, tipo, itens, nivel, etiquetas, publico)
select null, 'Escola e material', 'ana', $b$caderno | para escrever a lição
lápis | escreve e apaga
borracha | apaga o erro
mochila | carrega os livros
professor | ensina a turma
recreio | hora de brincar
biblioteca | lugar cheio de livros
quadro | onde o professor escreve
régua | mede e traça linhas
apontador | deixa o lápis com ponta
tesoura | corta papel
caneta | escreve com tinta
estojo | guarda os lápis
lição | tarefa de casa
merenda | lanche da escola$b$, 'fácil', ARRAY['escola'], true
 where not exists (select 1 from quiz.bancos where biblioteca is null and titulo = 'Escola e material');

insert into quiz.bancos (biblioteca, titulo, tipo, itens, nivel, etiquetas, publico)
select null, 'Profissões', 'ana', $b$médico | cuida da saúde
professor | ensina
padeiro | faz pão
bombeiro | apaga incêndios
motorista | dirige ônibus
pedreiro | constrói casas
cozinheiro | prepara a comida
dentista | cuida dos dentes
cantor | usa a voz
engenheiro | projeta pontes e prédios
advogado | defende no tribunal
jornalista | conta as notícias
policial | protege a cidade
agricultor | planta e colhe
piloto | conduz o avião$b$, 'médio', ARRAY['profissões'], true
 where not exists (select 1 from quiz.bancos where biblioteca is null and titulo = 'Profissões');

insert into quiz.bancos (biblioteca, titulo, tipo, itens, nivel, etiquetas, publico)
select null, 'Inglês: animais', 'pares', $b$dog = cachorro
cat = gato
bird = pássaro
fish = peixe
horse = cavalo
cow = vaca
pig = porco
sheep = ovelha
duck = pato
rabbit = coelho
monkey = macaco
lion = leão
elephant = elefante
snake = cobra
frog = sapo$b$, 'fácil', ARRAY['inglês','animais'], true
 where not exists (select 1 from quiz.bancos where biblioteca is null and titulo = 'Inglês: animais');

insert into quiz.bancos (biblioteca, titulo, tipo, itens, nivel, etiquetas, publico)
select null, 'Inglês: cores e números', 'pares', $b$red = vermelho
blue = azul
green = verde
yellow = amarelo
black = preto
white = branco
orange = laranja
pink = rosa
purple = roxo
brown = marrom
one = um
two = dois
three = três
four = quatro
five = cinco
ten = dez$b$, 'fácil', ARRAY['inglês','cores','números'], true
 where not exists (select 1 from quiz.bancos where biblioteca is null and titulo = 'Inglês: cores e números');

insert into quiz.bancos (biblioteca, titulo, tipo, itens, nivel, etiquetas, publico)
select null, 'Capitais do Brasil', 'pares', $b$São Paulo = São Paulo
Rio de Janeiro = Rio de Janeiro
Minas Gerais = Belo Horizonte
Bahia = Salvador
Paraná = Curitiba
Rio Grande do Sul = Porto Alegre
Pernambuco = Recife
Ceará = Fortaleza
Pará = Belém
Amazonas = Manaus
Goiás = Goiânia
Santa Catarina = Florianópolis
Distrito Federal = Brasília
Maranhão = São Luís
Mato Grosso = Cuiabá$b$, 'médio', ARRAY['geografia','capitais'], true
 where not exists (select 1 from quiz.bancos where biblioteca is null and titulo = 'Capitais do Brasil');

insert into quiz.bancos (biblioteca, titulo, tipo, itens, nivel, etiquetas, publico)
select null, 'Tabuada do 7 ao 9', 'mc', $b$Quanto é 7 x 6? | 42 | 36 | 48 | 49
Quanto é 7 x 7? | 49 | 42 | 56 | 63
Quanto é 7 x 8? | 56 | 54 | 49 | 63
Quanto é 7 x 9? | 63 | 56 | 72 | 69
Quanto é 8 x 6? | 48 | 42 | 54 | 56
Quanto é 8 x 7? | 56 | 48 | 63 | 64
Quanto é 8 x 8? | 64 | 56 | 72 | 48
Quanto é 8 x 9? | 72 | 64 | 81 | 63
Quanto é 9 x 6? | 54 | 63 | 48 | 56
Quanto é 9 x 7? | 63 | 54 | 72 | 56
Quanto é 9 x 8? | 72 | 63 | 81 | 64
Quanto é 9 x 9? | 81 | 72 | 90 | 99$b$, 'fácil', ARRAY['matemática','tabuada'], true
 where not exists (select 1 from quiz.bancos where biblioteca is null and titulo = 'Tabuada do 7 ao 9');

insert into quiz.bancos (biblioteca, titulo, tipo, itens, nivel, etiquetas, publico)
select null, 'Sistema solar', 'vf', $b$O Sol é uma estrela. | V
A Terra é o maior planeta do sistema solar. | F
Júpiter é o maior planeta do sistema solar. | V
Marte é conhecido como planeta vermelho. | V
A Lua é um planeta. | F
Saturno é famoso por seus anéis. | V
Mercúrio é o planeta mais distante do Sol. | F
A Terra leva cerca de 365 dias para dar uma volta ao redor do Sol. | V
Vênus é o planeta mais próximo do Sol. | F
Netuno está mais longe do Sol que a Terra. | V$b$, 'médio', ARRAY['ciências','astronomia'], true
 where not exists (select 1 from quiz.bancos where biblioteca is null and titulo = 'Sistema solar');

insert into quiz.bancos (biblioteca, titulo, tipo, itens, nivel, etiquetas, publico)
select null, 'Ortografia: S, SS ou Ç?', 'dig', $b$Complete: pa___agem (s, ss ou ç)? | ss
Complete: ma___ã (s, ss ou ç)? | ç
Complete: a___ucar (s, ss ou ç)? | ç
Complete: cur___o (s, ss ou ç)? | s
Complete: pe___oa (s, ss ou ç)? | ss
Complete: ca___aco (s, ss ou ç)? | s$b$, 'médio', ARRAY['português','ortografia'], true
 where not exists (select 1 from quiz.bancos where biblioteca is null and titulo = 'Ortografia: S, SS ou Ç?');
