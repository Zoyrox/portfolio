// Stato condiviso (mutabile) tra la transizione "proiettore" e la scena 3D.
export const fx = {
  /** velocita' di scorrimento forzata della pellicola, in fotogrammi/secondo */
  speed: 0,
  /** 0..1: abbassamento di luminosita' dello schermo (sfarfallio) */
  flicker: 0,
  /** 0..1: intensita' aggiuntiva del faro durante la transizione */
  boost: 0,
};
export const resetFx = () => {
  fx.speed = 0;
  fx.flicker = 0;
  fx.boost = 0;
};
