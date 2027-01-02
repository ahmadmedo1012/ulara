const CLOCK = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Tripoli', hour: '2-digit', minute: '2-digit', hour12: false });
const DAY = new Intl.DateTimeFormat('ar-LY-u-nu-latn', { timeZone: 'Africa/Tripoli', weekday: 'long', day: 'numeric', month: 'long' });

export const tripoliClock = (iso: string) => CLOCK.format(new Date(iso));
export const tripoliDayLabel = (iso: string) => DAY.format(new Date(iso));
