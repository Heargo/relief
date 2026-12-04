# L02 Adapter Java

Status: ready-for-agent
Type: task
Blocked by: L01
UI: non
Doc: docs/user `about` (langages supportés : Java et ses limites)

Spec: `../spec.md` (Java : Décisions, sauf le detector)

## Comportement

- Crate `relief-lang-java` (tree-sitter-java) qui implémente `LanguageAdapter` (nom `java`, extension `java`), sur le modèle de `relief-lang-python`, et déclaré à la composition root.
- Symboles : types de haut niveau et imbriqués, méthodes et constructeurs `Type.methode`, sous-genres, visibilité, surcharges suffixées dans l'ordre du fichier.
- Imports : simples, `*`, `static` ; racine de source déduite du `package` ; types du même paquet sans import ; externes `pkg:external/<deux premiers segments>`.
- Refs : `extends`/`implements`, types de champs, paramètres, retours, `new T()` ; appels `m()`, `this.m()`, `T.m()`, `champ.m()` au type connu.
- `content_hash`/`signature_hash` sur les tokens ; comparateur positionnel (paramètre ajouté/retiré/retypé, retour, `throws` élargi, visibilité réduite = cassant).

## Critères d'acceptation

- [ ] Fixture `java-shop` (Maven ou dossier simple : le detector est L03) avec une PR `feat/currency` : `PriceCalculator.total` gagne `String currency` et `Money` passe de `com.acme.shop.core` à `com.acme.shop.core.money`. `Session::diff` trouve la signature cassante (raison littérale) et le déplacement (snapshot `insta`).
- [ ] Deux surcharges `total(List)` et `total(List, String)` donnent deux nœuds distincts.
- [ ] Un reformatage seul d'un fichier Java est classé format seul.
- [ ] Aucune modification de `relief-diff`, de `relief-app/src` ni de `src/ui/` (hors l'enregistrement à la composition root).
