# Layout de l'interface

1. Dimensions retenues pour la fenêtre (popup)
Largeur : 450px

C'est un compromis idéal pour un popup d'extension : suffisamment large pour afficher les accordéons, les badges et des libellés de filtres longs sans les tronquer, tout en restant compact.

Hauteur : 560px

On fixe une hauteur confortable sous la barre des 600px imposée par les navigateurs. Cela évite que Chrome/Firefox/Safari ne rajoutent une barre de défilement globale par-dessus notre propre interface.

2. Le Layout "Sticky" (Composants Fixes + Zone Défilante)
Pour garantir que l'utilisateur garde toujours accès à l'entête et aux boutons d'action (Copier / Appliquer), nous découpons le corps de la page (body) en 3 sections Flexbox verticales :

Plaintext
+-------------------------------------------------------+
|  1. HEADER & TABS (FIXE EN HAUT)                      |
|  - Titre + Bouton du dernier domaine visité           |
|  - Onglets de navigation (Recherche, Filtres, Avancé) |
+-------------------------------------------------------+
|                                                       |
|  2. CONTENU DE L'ONGLET ACTIF (ZONE DÉFILANTE)        |
|  - overflow-y: auto                                   |
|  - C'est la SEULE zone qui défile quand il y a        |
|    beaucoup de filtres ou de données JSON.             |
|                                                       |
+-------------------------------------------------------+
|  3. FOOTER (FIXE EN BAS)                              |
|  - Aperçu de l'URL finale                             |
|  - Boutons "Copier l'URL" et "Appliquer"              |
+-------------------------------------------------------+
3. Fonctionnement technique (Côté CSS)
Sur le body :

On applique display: flex; flex-direction: column; width: 450px; height: 560px; margin: 0; box-sizing: border-border; overflow: hidden;.

Le overflow: hidden sur le body interdit au navigateur de faire défiler toute la fenêtre d'un bloc.

Sur le conteneur des onglets (.tab-content) :

On lui donne flex: 1; overflow-y: auto;.

Grâce à flex: 1, il prend tout l'espace vertical disponible entre l'entête et le pied de page, et overflow-y: auto active le défilement uniquement à l'intérieur de cet onglet lorsqu'il déborde.

Sur l'en-tête et le pied de page (.header, .footer) :

Ils gardent leur taille naturelle (flex-shrink: 0) et restent toujours ancrés en haut et en bas.

