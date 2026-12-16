export interface DailyQuote {
  text: string;
  author: string;
}

/**
 * Lista local e curta (custo zero, sem rede): uma citação por dia, escolhida
 * de forma determinística pela data. Dias consecutivos pegam a próxima.
 */
const QUOTES: DailyQuote[] = [
  { text: "A jornada de mil milhas começa com um único passo.", author: "Lao Tsé" },
  { text: "O que você faz hoje importa mais do que o que você planeja fazer amanhã.", author: "Provérbio" },
  { text: "Pouco a pouco se vai longe.", author: "Provérbio português" },
  { text: "A constância vence o talento quando o talento não é constante.", author: "Provérbio" },
  { text: "Quem tem um porquê suporta quase qualquer como.", author: "Friedrich Nietzsche" },
  { text: "A atenção é a forma mais rara de generosidade.", author: "Simone Weil" },
  { text: "Não é que tenhamos pouco tempo, é que perdemos muito dele.", author: "Sêneca" },
  { text: "Faça o que pode, com o que tem, onde está.", author: "Theodore Roosevelt" },
  { text: "A simplicidade é o último grau de sofisticação.", author: "Leonardo da Vinci" },
  { text: "Um dia de cada vez, um passo de cada vez.", author: "Provérbio" },
  { text: "O hábito é uma segunda natureza.", author: "Cícero" },
  { text: "Comece onde você está. Use o que você tem. Faça o que você pode.", author: "Arthur Ashe" },
  { text: "A pressa é inimiga da perfeição.", author: "Provérbio" },
  { text: "Quem descansa também está trabalhando para o que quer.", author: "Provérbio" },
  { text: "A melhor hora para plantar uma árvore era há vinte anos. A segunda melhor é agora.", author: "Provérbio chinês" },
  { text: "Não deixe para amanhã o que pode fazer hoje.", author: "Provérbio" },
  { text: "O essencial é invisível aos olhos.", author: "Antoine de Saint-Exupéry" },
  { text: "A disciplina é a ponte entre metas e realizações.", author: "Jim Rohn" },
  { text: "Cada coisa no seu tempo.", author: "Provérbio" },
  { text: "Devagar se vai ao longe.", author: "Provérbio português" },
  { text: "A dúvida é o princípio da sabedoria.", author: "Aristóteles" },
  { text: "Nada é tão nosso quanto o nosso tempo.", author: "Sêneca" },
  { text: "Fazer bem feito é melhor do que fazer muito.", author: "Provérbio" },
  { text: "A calma é uma forma de força.", author: "Provérbio" },
  { text: "Semeie um hábito e colha um caráter.", author: "Provérbio" },
  { text: "O caminho se faz ao caminhar.", author: "Antonio Machado" },
  { text: "A gratidão transforma o que temos em suficiente.", author: "Provérbio" },
  { text: "Quem quer, dá um jeito; quem não quer, dá uma desculpa.", author: "Provérbio" },
  { text: "A mente que se abre a uma nova ideia jamais volta ao seu tamanho original.", author: "Albert Einstein" },
  { text: "Termine o que começou antes de começar outra coisa.", author: "Provérbio" },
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

export function resolveDailyQuote(dateStr: string): DailyQuote {
  const dayNumber = resolveDayNumber(dateStr) ?? 0;
  const index = ((dayNumber % QUOTES.length) + QUOTES.length) % QUOTES.length;
  return QUOTES[index];
}
