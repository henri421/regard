// GENERE depuis aedificium-ui/src/cartouche-projet.ts par aedificium-ui/scripts/copier-projets.mjs.
// Ne pas modifier a la main.
/**
 * Cartouche tire du projet ouvert (audit du 10/11/2026, I15) : quand une app
 * travaille dans une feuille de projet, le nom du projet et le repere de
 * l'element viennent du projet, au lieu d'etre ressaisis dans chaque outil.
 */
import { trouverCalcul, trouverFeuille,             } from './projets.js';

                                  
                       
                 
                                                                                         
                  
 

/** Le cartouche de la feuille `feuilleId` du calcul `calculId`, ou null s'il est introuvable. */
export function cartoucheDuProjet(p        , calculId        , feuilleId        )                         {
  const t = trouverCalcul(p, calculId);
  if (t === null) return null;
  const f = trouverFeuille(t.calcul, feuilleId);
  const element = t.calcul.feuilles.length > 1 ? `${t.element.nom} · ${f.nom}` : t.element.nom;
  return { projet: p.nom, element };
}
