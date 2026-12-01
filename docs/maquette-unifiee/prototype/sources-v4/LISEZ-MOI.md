# Sources du prototype v4 (maquette, pas le widget)

Ces fichiers fabriquent `../ProtoV4.dc.html`, la maquette cliquable. Ce n'est pas le code du widget : couleurs écrites en dur, pas de kit, aucune règle de GFS. Le code du widget est dans `app/` et dans le module du kit.

- `python3 build.py` : assemble `head.html`, les `part_*.html` (le gabarit), les styles et `data.js` + `js1.js` à `js7.js` (la logique) en `ProtoV4.dc.html`, à côté.
- `python3 data.py` : refait `data.js` (les cinq jeux de données).
- `python3 icons.py` : refait `icons.css` (icônes au trait, en masques).
- `node t4.js` : essai de fumée sous Node, chaque vue, rôle, taille, fenêtre et jeu de données (plus de 30 000 rendus, aucune erreur attendue).
