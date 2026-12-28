import type { Dictionary } from "../dictionary";

export const avatarPicker: Dictionary["avatarPicker"] = {
  heading: "Scegli il tuo disegno",
  greeting: "Ciao, {name}!",
  taken: "Occupato",
  picked: "Scelto",
  scrollHint: "Scorri per vederne altri",
  done: "Questo fa per me",
  chooseAlt: "Scegli l'avatar {id}",
  takenAlt: "Avatar {id}, già preso da {owner}",
  names: {
    blob: "macchia",
    toast: "toast",
    drop: "goccia",
    cloud: "nuvola",
    star: "stella",
    cat: "gatto",
    ghost: "fantasma",
    bean: "fagiolo",
    robot: "robot",
    mushroom: "fungo",
    egg: "uovo",
    sun: "sole",
  },
  // Neutral on purpose: "giocatore" would give the player a gender.
  fallbackPlayer: "ospite",
};
