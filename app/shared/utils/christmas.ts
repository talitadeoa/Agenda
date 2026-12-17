/**
 * Janela sazonal de Natal: abre dois meses antes do Natal (25/10) e fecha no
 * próprio dia 25/12, no fuso local do aparelho. Fora dessa janela o app não
 * renderiza gorro, pisca-pisca nem neve.
 */
export const CHRISTMAS_SEASON_LEAD_MONTHS = 2;

const CHRISTMAS_MONTH = 11; // dezembro (0-based)
const CHRISTMAS_DAY = 25;

export interface ChristmasSeasonWindow {
  start: Date;
  end: Date;
}

export function getChristmasSeasonWindow(year: number): ChristmasSeasonWindow {
  return {
    start: new Date(
      year,
      CHRISTMAS_MONTH - CHRISTMAS_SEASON_LEAD_MONTHS,
      CHRISTMAS_DAY,
      0,
      0,
      0,
      0,
    ),
    end: new Date(
      year,
      CHRISTMAS_MONTH,
      CHRISTMAS_DAY,
      23,
      59,
      59,
      999,
    ),
  };
}

export function isChristmasSeason(now: Date = new Date()): boolean {
  if (Number.isNaN(now.getTime())) return false;

  const { start, end } = getChristmasSeasonWindow(now.getFullYear());
  return now.getTime() >= start.getTime() && now.getTime() <= end.getTime();
}
