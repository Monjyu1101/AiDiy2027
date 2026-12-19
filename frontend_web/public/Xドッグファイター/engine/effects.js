// Shared by the bank builder and reader. A stale bank must never silently
// drop just the new sounds while continuing to play the old ones.
export const variants=Object.freeze({report:4,snap:3,wake:3,hull:5,impact:4})
export const effects=Object.freeze([
  'gun0','gun1','gun2','clack','rocket','boom0','boom1','pass','flare','sonic','thunder',
  ...Object.entries(variants).flatMap(([name,count])=>Array.from({length:count},(_,i)=>name+i)),
  'ignition','missilePass','warhead','earth','water'
])
