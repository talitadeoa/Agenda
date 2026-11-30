import { FIRST_VISIT_KEY } from './firstVisit';

export function clearAgendaLocalData(): void {
    if (typeof window === 'undefined') return;

    const Agenda_PREFIXES = ['Agenda_', 'notes_'];

    for (const key of Object.keys(localStorage)) {
        if (key !== FIRST_VISIT_KEY && Agenda_PREFIXES.some(prefix => key.startsWith(prefix))) {
            localStorage.removeItem(key);
        }
    }
}
