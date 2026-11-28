// Stato condiviso (mutabile) tra la transizione "proiettore" e le scene 3D.
export const fx = {
  /** velocita' di scorrimento forzata della pellicola, in fotogrammi/secondo (transizione) */
  speed: 0,
  /** 0..1: la camera si tuffa nel fotogramma centrale della home */
  dolly: 0,
  /** 0..1: abbassamento di luminosita' dello schermo/pellicola (sfarfallio) */
  flicker: 0,
  /** 0..1: intensita' aggiuntiva del faro durante la transizione */
  boost: 0,
  /** true tra l'avvio della transizione e la comparsa del portfolio */
  entering: false,
  /** il portfolio chiama questa funzione quando e' pronto (prima immagine disegnata) */
  pageReady: null as null | (() => void),
  /** la transizione chiama questa funzione quando il portfolio puo' iniziare l'animazione d'ingresso */
  startEnter: null as null | (() => void),
};
export const resetFx = () => {
  fx.speed = 0;
  fx.dolly = 0;
  fx.flicker = 0;
  fx.boost = 0;
};
