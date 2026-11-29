// lab switcher entries, shared by Lab.astro and Journey.astro
export const LABS: [string, string][] = [['stack', 'Stack (now)'], ['split', 'Split'], ['deck', 'Deck'], ['rail', 'Rail'], ['index', 'Index'], ['bento', 'Bento'], ['depth', 'Depth'], ['dutch', 'Dutch'], ['spread', 'Spread'], ['orbit', 'Orbit'], ['collage', 'Collage'], ['room', 'Room'], ['type', 'Type'], ['shutter', 'Shutter'], ['grid', 'Grid']];
// b31 switcher: only this batch's pages (route suffix, label)
export const B31: [string, string][] = [['type', 'Type'], ['bento2', 'Bento+'], ['spread2', 'Spread'], ['spread-bento', 'Spread→Bento']];
// b32 switcher: projects window (B), scroll vs click, two work-history row forms; hover variants ride on ?hv=1|2|3
export const B32: [string, string][] = [['win', 'Window · scroll'], ['win-click', 'Window · click'], ['win-list', 'Window · row list']];
export const F32: [string, string][] = [['win', 'Scroll'], ['win-click', 'Click']]; // b32 full: real content, /f-*
