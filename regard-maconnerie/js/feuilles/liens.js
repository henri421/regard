// GENERE depuis aedificium-ui/src/liens.ts par aedificium-ui/scripts/copier-projets.mjs.
// Ne pas modifier a la main.
/**
 * Liens entre feuilles d'un projet, par action (fiche V0, tâche T7, mécanisme B2 de la fiche 11.2).
 *
 * - Une feuille **publie** des sorties : des valeurs caractéristiques par action (une réaction
 *   d'appui `{ G: 120, Q_B: 45 }`), non combinées.
 * - Une autre feuille **lie** un de ses groupes de charges à une ou plusieurs de ces sorties, avec
 *   un facteur (signe, nombre d'appuis). Elle lit la somme et la combine elle-même, selon sa norme.
 * - Quand une source change, le lien devient **périmé** et la feuille qui reçoit est « à
 *   recalculer », de même que tout ce qui dépend d'elle. Rien n'est recalculé sans l'app : c'est
 *   en rouvrant la feuille qu'on applique les nouvelles valeurs (`actualiserLien`).
 * - Un lien qui fermerait une boucle est refusé ; une source supprimée laisse la dernière valeur
 *   appliquée, figée et signalée.
 *
 * Module pur, sans DOM ni stockage.
 */
import { elements, trouverCalcul, trouverFeuille,                                                                                               } from './projets.js';
import { controlerParAction, sommeParAction,                } from './moteur.js';

/** Adresse d'une feuille dans le projet. */
                             
                 
                  
 

/** Une sortie publiée, avec la feuille qui la publie. */
                                                    
                        
                                                                       
                     
 

                                                           
                                                                

const cleRef = (r            )         => `${r.calcul}/${r.feuille}`;

function feuilleDe(p        , r            )                                                               {
  const t = trouverCalcul(p, r.calcul);
  if (!t) return null;
  const f = t.calcul.feuilles.find((x) => x.id === r.feuille);
  return f ? { calcul: t.calcul, feuille: f, element: t.element.nom } : null;
}

function exigerFeuille(p        , r            )                                                        {
  const t = feuilleDe(p, r);
  if (!t) throw new Error(`Feuille introuvable : ${cleRef(r)}.`);
  return t;
}

const egal = (a           , b           )          => {
  const ka = Object.keys(a).filter((k) => (a                          )[k] !== 0).sort();
  const kb = Object.keys(b).filter((k) => (b                          )[k] !== 0).sort();
  return ka.length === kb.length && ka.every((k, i) => k === kb[i] && (a                          )[k] === (b                          )[k]);
};

// --- Publier -------------------------------------------------------------------------

/**
 * Remplace les sorties publiées d'une feuille. L'app l'appelle après chaque calcul.
 * Lève sur une clé en double, une unité vide ou une valeur qui n'est pas un nombre fini.
 */
export function publierSorties(c        , feuilleId        , sorties                          )       {
  const f = trouverFeuille(c, feuilleId);
  const vues = new Set        ();
  for (const s of sorties) {
    if (vues.has(s.cle)) throw new Error(`Sortie ${s.cle} publiée deux fois.`);
    vues.add(s.cle);
    if (s.unite.trim() === '') throw new Error(`Sortie ${s.cle} : unité manquante.`);
    controlerParAction(s.parAction             , `Sortie ${s.cle}`);
  }
  f.sorties = sorties.map((s) => ({ cle: s.cle, libelle: s.libelle, unite: s.unite, parAction: { ...s.parAction } }));
}

/** Toutes les sorties publiées dans le projet, dans l'ordre de l'arbre. */
export function sortiesDuProjet(p        )                   {
  const r                   = [];
  for (const e of elements(p)) {
    for (const c of e.calculs) {
      for (const f of c.feuilles) {
        for (const s of f.sorties ?? []) r.push({ calcul: c.id, feuille: f.id, sortie: s, provenance: `${e.nom} › ${c.nom || c.app} › ${f.nom}` });
      }
    }
  }
  return r;
}

// --- Graphe et cycles -----------------------------------------------------------------

/** Feuilles dont `r` dépend directement (les sources de ses liens). */
function amont(p        , r            )               {
  const t = feuilleDe(p, r);
  return (t?.feuille.liens ?? []).flatMap((l) => l.sources.map((s) => ({ calcul: s.calcul, feuille: s.feuille })));
}

/** `true` si `de` dépend, directement ou non, de `vers`. */
function depend(p        , de            , vers            )          {
  const vus = new Set        ();
  const pile = [de];
  while (pile.length) {
    const x = pile.pop() ;
    if (cleRef(x) === cleRef(vers)) return true;
    if (vus.has(cleRef(x))) continue;
    vus.add(cleRef(x));
    pile.push(...amont(p, x));
  }
  return false;
}

/**
 * Sorties qu'un groupe de charges de `cible` peut recevoir : même unité, une autre feuille, et
 * aucune dont la feuille dépend déjà de `cible` (le lien fermerait une boucle).
 */
export function sortiesProposees(p        , cible            , unite        )                   {
  return sortiesDuProjet(p).filter((s) => s.sortie.unite === unite && cleRef(s) !== cleRef(cible) && !depend(p, s, cible));
}

// --- Lier ----------------------------------------------------------------------------

function sourceCourante(p        , s            )                       {
  const t = feuilleDe(p, s);
  return t?.feuille.sorties?.find((x) => x.cle === s.sortie) ?? null;
}

/**
 * Lie le groupe de charges `cle` de la feuille `cible` à une ou plusieurs sorties. Remplace un
 * lien existant du même groupe. Rend la valeur appliquée (somme des sources × facteurs).
 *
 * Refuse : une sortie introuvable, une unité différente, la feuille elle-même, un lien qui
 * fermerait une boucle, un facteur qui n'est pas un nombre fini.
 */
export function lier(
  p        ,
  cible            ,
  cle        ,
  unite        ,
  sources                                                                                  ,
)            {
  const t = exigerFeuille(p, cible);
  if (sources.length === 0) throw new Error(`Lien ${cle} : aucune source.`);
  const liste               = sources.map((s) => {
    const src = feuilleDe(p, s);
    const sortie = src?.feuille.sorties?.find((x) => x.cle === s.sortie);
    if (!src || !sortie) throw new Error(`Lien ${cle} : la sortie ${s.sortie} de ${cleRef(s)} est introuvable.`);
    if (sortie.unite !== unite) throw new Error(`Lien ${cle} : la sortie « ${sortie.libelle} » est en ${sortie.unite}, le groupe attend des ${unite}.`);
    if (cleRef(s) === cleRef(cible)) throw new Error(`Lien ${cle} : une feuille ne peut pas recevoir ses propres sorties.`);
    if (depend(p, s, cible)) throw new Error(`Lien ${cle} : « ${sortie.libelle} » dépend déjà de cette feuille ; le lien fermerait une boucle.`);
    const facteur = s.facteur ?? 1;
    if (!Number.isFinite(facteur)) throw new Error(`Lien ${cle} : le facteur ${facteur} n'est pas un nombre fini.`);
    return {
      calcul: s.calcul, feuille: s.feuille, sortie: s.sortie, facteur,
      applique: { ...sortie.parAction },
      libelle: `${src.element} › ${src.calcul.nom || src.calcul.app} › ${src.feuille.nom} › ${sortie.libelle}`,
    };
  });
  const valeur = sommeParAction(liste.map((s) => ({ valeurs: s.applique             , facteur: s.facteur })));
  const lien              = { cible: cle, unite, sources: liste, valeur: valeur                           };
  t.feuille.liens = [...(t.feuille.liens ?? []).filter((l) => l.cible !== cle), lien];
  return valeur;
}

/** Retire le lien du groupe `cle` ; la feuille garde la dernière valeur appliquée comme saisie. */
export function delier(p        , cible            , cle        )                   {
  const t = exigerFeuille(p, cible);
  const l = t.feuille.liens?.find((x) => x.cible === cle);
  if (!l) return null;
  t.feuille.liens = t.feuille.liens .filter((x) => x.cible !== cle);
  if (t.feuille.liens.length === 0) delete t.feuille.liens;
  return { ...l.valeur }             ;
}

/** Lien du groupe `cle` de la feuille, ou `null`. */
export function lienDe(p        , cible            , cle        )                     {
  return feuilleDe(p, cible)?.feuille.liens?.find((l) => l.cible === cle) ?? null;
}

// --- Péremption ----------------------------------------------------------------------

/** État d'une source : à jour, périmée (la sortie a changé ou sa feuille est à recalculer), supprimée. */
export function etatSource(p        , s            )             {
  const courante = sourceCourante(p, s);
  if (!courante) return 'supprimee';
  if (!egal(courante.parAction             , s.applique             )) return 'perime';
  return aRecalculer(p, s) ? 'perime' : 'a-jour';
}

/** État d'un lien : la pire de ses sources. */
export function etatLien(p        , l             )           {
  const etats = l.sources.map((s) => etatSource(p, s));
  if (etats.includes('supprimee')) return 'source-supprimee';
  return etats.includes('perime') ? 'perime' : 'a-jour';
}

/**
 * `true` si la feuille doit être rouverte : un de ses liens est périmé, directement ou parce
 * qu'une feuille en amont l'est (cascade poutre → poteau → semelle).
 */
export function aRecalculer(p        , r            , vus              = new Set())          {
  if (vus.has(cleRef(r))) return false;
  vus.add(cleRef(r));
  const t = feuilleDe(p, r);
  for (const l of t?.feuille.liens ?? []) {
    for (const s of l.sources) {
      const courante = sourceCourante(p, s);
      if (!courante || !egal(courante.parAction             , s.applique             )) return true;
      if (aRecalculer(p, s, vus)) return true;
    }
  }
  return false;
}

/** Feuilles à rouvrir, dans l'ordre où les recalculer (l'amont d'abord). */
export function feuillesARecalculer(p        )               {
  const toutes               = elements(p).flatMap((e) => e.calculs.flatMap((c) => c.feuilles.map((f) => ({ calcul: c.id, feuille: f.id }))));
  const perimees = toutes.filter((r) => aRecalculer(p, r));
  const rang = (r            , vus = new Set        ())         => {
    if (vus.has(cleRef(r))) return 0;
    vus.add(cleRef(r));
    return Math.max(0, ...amont(p, r).map((a) => 1 + rang(a, vus)));
  };
  return perimees.sort((a, b) => rang(a) - rang(b));
}

/**
 * Réapplique les sources d'un lien : l'app l'appelle en rouvrant la feuille, puis recalcule.
 * Une source supprimée garde sa dernière valeur appliquée (figée) ; la fonction rend alors
 * aussi les libellés de ces sources, pour l'avertissement de la note.
 */
export function actualiserLien(p        , cible            , cle        )                                          {
  const l = lienDe(p, cible, cle);
  if (!l) throw new Error(`Aucun lien pour le groupe ${cle}.`);
  const figees           = [];
  for (const s of l.sources) {
    const courante = sourceCourante(p, s);
    if (courante) s.applique = { ...courante.parAction };
    else figees.push(s.libelle);
  }
  l.valeur = sommeParAction(l.sources.map((s) => ({ valeurs: s.applique             , facteur: s.facteur })))                          ;
  return { valeur: { ...l.valeur }             , figees };
}

/** Provenance d'un lien pour la note de calcul : une ligne par source. */
export function provenanceDuLien(p        , l             )           {
  return l.sources.map((s) => {
    const etat = etatSource(p, s);
    const facteur = s.facteur === 1 ? '' : ` × ${s.facteur}`;
    const suffixe = etat === 'supprimee' ? ' (source supprimée : dernière valeur figée)' : etat === 'perime' ? ' (à actualiser)' : '';
    return `${s.libelle}${facteur}${suffixe}`;
  });
}
