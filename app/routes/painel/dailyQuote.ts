export interface DailyQuote {
  text: string;
  author: string;
}

/**
 * Curadoria local (custo zero, sem rede): uma citação por dia, escolhida de
 * forma determinística pela data. Dias consecutivos pegam a próxima; o botão
 * de atualizar avança para a seguinte.
 */
const QUOTES: DailyQuote[] = [
  { text: "Liberdade é pouco. O que eu desejo ainda não tem nome.", author: "Clarice Lispector" },
  { text: "O que a vida quer da gente é coragem.", author: "Guimarães Rosa" },
  { text: "O que é bom para o lixo é ruim para a poesia.", author: "Manoel de Barros" },
  { text: "Se podes olhar, vê. Se podes ver, repara.", author: "José Saramago" },
  { text: "Eu sempre imaginei que o Paraíso fosse uma espécie de biblioteca.", author: "Jorge Luis Borges" },
  { text: "O caminho se faz ao caminhar.", author: "Antonio Machado" },
  { text: "O essencial é invisível aos olhos.", author: "Antoine de Saint-Exupéry" },
  { text: "Conhecer os outros é sabedoria; conhecer a si mesmo é iluminação.", author: "Lao Tsé" },
  { text: "Ninguém entra duas vezes no mesmo rio, porque já não será o mesmo rio, nem ele o mesmo homem.", author: "Heráclito" },
  { text: "A atenção é a forma mais rara de generosidade.", author: "Simone Weil" },
  { text: "Não é que tenhamos pouco tempo, é que perdemos muito dele.", author: "Sêneca" },
  { text: "Você tem poder sobre a sua mente, não sobre os acontecimentos. Perceba isso e encontrará força.", author: "Marco Aurélio" },
  { text: "Não estragues o que tens desejando o que não tens; lembra que o que tens hoje foi um dia aquilo que desejavas.", author: "Epicuro" },
  { text: "Quem tem um porquê suporta quase qualquer como.", author: "Friedrich Nietzsche" },
  { text: "A vida só pode ser compreendida olhando para trás, mas só pode ser vivida olhando para frente.", author: "Søren Kierkegaard" },
  { text: "No meio do inverno, aprendi enfim que havia em mim um verão invencível.", author: "Albert Camus" },
  { text: "Que nada nos defina. Que nada nos sujeite. Que a liberdade seja a nossa própria substância.", author: "Simone de Beauvoir" },
  { text: "A vida encolhe ou se expande na proporção da própria coragem.", author: "Anaïs Nin" },
  { text: "A partir de certo ponto, não há mais retorno. Esse é o ponto que precisa ser alcançado.", author: "Franz Kafka" },
  { text: "Viva as perguntas agora. Talvez você então viva até chegar, sem perceber, a resposta.", author: "Rainer Maria Rilke" },
  { text: "Fui para os bosques porque queria viver deliberadamente.", author: "Henry David Thoreau" },
  { text: "A esperança é a coisa com penas que pousa na alma.", author: "Emily Dickinson" },
  { text: "Se há um livro que você quer ler e ele ainda não foi escrito, então você deve escrevê-lo.", author: "Toni Morrison" },
  { text: "Eu escrevo inteiramente para descobrir o que estou pensando.", author: "Joan Didion" },
  { text: "Como você gasta seus dias é como você gasta sua vida.", author: "Annie Dillard" },
  { text: "É bom ter um fim para o qual se viaja. Mas é o viajar que importa.", author: "Ursula K. Le Guin" },
  { text: "Não tudo o que é enfrentado pode ser mudado, mas nada pode ser mudado até ser enfrentado.", author: "James Baldwin" },
  { text: "Podemos cortar todas as flores, mas não podemos impedir que a primavera chegue.", author: "Pablo Neruda" },
  { text: "Diga-me, o que você planeja fazer com a sua única e selvagem e preciosa vida?", author: "Mary Oliver" },
  { text: "Você não pode esgotar a criatividade; quanto mais usa, mais tem.", author: "Maya Angelou" },
  { text: "O que vale na vida não é o ponto de partida e sim a caminhada.", author: "Cora Coralina" },
  { text: "Distraídos venceremos.", author: "Paulo Leminski" },
  { text: "A vida é a arte do encontro, embora haja tanto desencontro pela vida.", author: "Vinicius de Moraes" },
  { text: "A poesia é o espanto de as coisas serem o que são.", author: "Adélia Prado" },
  { text: "Escrever é uma forma de sangrar.", author: "Conceição Evaristo" },
  { text: "A educação não transforma o mundo. A educação muda as pessoas. As pessoas transformam o mundo.", author: "Paulo Freire" },
  { text: "A vida é uma ópera e uma grande ópera.", author: "Machado de Assis" },
  { text: "Navegar é preciso; viver não é preciso.", author: "Fernando Pessoa" },
  { text: "A melhor hora para plantar uma árvore era há vinte anos. A segunda melhor é agora.", author: "Provérbio chinês" },
  { text: "Hoje é um bom dia para fazer o próximo pequeno passo.", author: "Agenda" },
];

function resolveDayNumber(dateStr: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const time = Date.UTC(year, month - 1, day);
  if (!Number.isFinite(time)) return null;
  const date = new Date(time);
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return Math.floor(time / 86_400_000);
}

export function resolveDailyQuote(
  dateStr: string,
  offset: number = 0,
): DailyQuote {
  const dayNumber = resolveDayNumber(dateStr) ?? 0;
  const safeOffset = Number.isFinite(offset) ? Math.trunc(offset) : 0;
  const index =
    (((dayNumber + safeOffset) % QUOTES.length) + QUOTES.length) % QUOTES.length;
  return QUOTES[index];
}
