// The Clock's localStorage keys, on their own so the Settings page's "Clock data" row can use them
// without loading the schema, luxon or the zone table (docs/clock.md §6).
export const storageKey = 'winmetta.clock';
/** An unreadable value is moved here, not deleted. */
export const backupKey = 'winmetta.clock.backup';
