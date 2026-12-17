/**
 * Janela sazonal de Natal: abre dois meses antes do Natal (25/10) e dura até
 * 7/1 do ano seguinte, no fuso local do aparelho. Fora dessa janela o app não
 * renderiza gorro, pisca-pisca nem neve.
 */
export const CHRISTMAS_SEASON_LEAD_MONTHS = 2;

const CHRISTMAS_MONTH = 11; // dezembro (0-based)
const CHRISTMAS_DAY = 25;
const SEASON_END_MONTH = 0; // janeiro (0-based)
const SEASON_END_DAY = 7;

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
      year + 1,
      SEASON_END_MONTH,
      SEASON_END_DAY,
      23,
      59,
      59,
      999,
    ),
  };
}

function isWithinWindow(now: Date, window: ChristmasSeasonWindow): boolean {
  return (
    now.getTime() >= window.start.getTime() &&
    now.getTime() <= window.end.getTime()
  );
}

export function isChristmasSeason(now: Date = new Date()): boolean {
  if (Number.isNaN(now.getTime())) return false;

  const year = now.getFullYear();
  // Em janeiro o Natal vigente é o do ano anterior; verificar as duas janelas
  // cobre a virada do ano sem tratar janeiro como uma estação separada.
  return (
    isWithinWindow(now, getChristmasSeasonWindow(year)) ||
    isWithinWindow(now, getChristmasSeasonWindow(year - 1))
  );
}
