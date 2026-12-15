# Rôles PostgreSQL et bases d'essai des agents

Tâche [A45](../tasks/A45.md), commencée le 14 novembre 2026. Jusqu'ici l'API, l'ingestion et les agents utilisent la même identité `property_platform`, super-utilisateur de création du serveur ([audit du 8 novembre](AUDIT_STRUCTURE_20261108.md)). Un agent peut donc écrire dans la base partagée par erreur, et aucun ne peut essayer une donnée réelle sans risque.

`scripts/db/database.mjs` pose des rôles séparés et crée ou supprime une base d'essai par agent, par une procédure rejouable : aucun SQL manuel sur la base partagée. Sans `--yes`, rien ne change : le plan est affiché.

## Les rôles

| Rôle | Pour qui | Droits |
| --- | --- | --- |
| `pp_agent_readonly` | Agents qui lisent la base partagée | Connexion à `property_platform` ; lecture de toutes les tables (`pg_read_all_data`) ; transactions en lecture seule par défaut, requêtes limitées à 120 s. Aucun droit d'écriture : même en repassant la session en écriture, PostgreSQL refuse (`permission denied`). |
| `pp_agent_scratch` | Agents qui essaient une donnée réelle | Propriétaire des bases `scratch_*` ; **aucune connexion** à `property_platform`. |
| `pp_app` | API et ingestion, plus tard | Ni super-utilisateur ni création de rôle ; peut créer des bases (contrôles `restore-check`, `rebuild-check`, bases de test). Lecture de toutes les tables (`pg_read_all_data`), pour que `pg_dump` lise aussi les tables des extensions PostGIS (`tiger`, `topology`). Connexion à `property_platform` ; propriétaire des schémas et objets métier après `ownership --yes` (ci-dessous). |

La procédure retire aussi la connexion à `property_platform` au rôle `PUBLIC` : seuls le propriétaire, les super-utilisateurs, `pp_agent_readonly` et `pp_app` s'y connectent. Les autres bases du serveur ne changent pas.

```bash
node scripts/db/database.mjs roles          # plan
node scripts/db/database.mjs roles --yes    # applique, rejouable
```

**Mots de passe.** Générés au premier `roles --yes`, gardés dans `.cache/db/roles.local.json` du dossier principal (ignoré par Git, partagé par tous les worktrees), puis passés à `psql` par l'environnement (`\getenv`) : jamais sur une ligne de commande, jamais affichés, jamais dans une image. Un mot de passe existant est conservé ; en supprimer un du fichier puis relancer `roles --yes` le remplace.

**Ce que ce n'est pas.** Un garde-fou contre l'erreur, pas une frontière de sécurité contre un agent malveillant : un agent qui a accès à Docker peut toujours ouvrir `psql` en super-utilisateur dans le conteneur. La règle d'[AGENTS.md](../../AGENTS.md) reste : pas de SQL manuel sur la base partagée.

## Lire la base partagée

```bash
node scripts/db/database.mjs psql --as readonly -- -c "select count(*) from real_estate.parcel"
```

La connexion passe par TCP dans le conteneur, sous le rôle `pp_agent_readonly` : ses droits s'appliquent. Dans l'image PostGIS officielle, l'accès local au conteneur est en `trust` : le mot de passe ne sert vraiment que depuis l'hôte (port 5432).

## Base d'essai par agent

```bash
node scripts/db/database.mjs scratch create claude --name a45 --yes
node scripts/db/database.mjs psql --as scratch --db scratch_claude_a45
node scripts/db/database.mjs scratch drop claude --name a45 --yes
node scripts/db/database.mjs scratch list
```

- Nom `scratch_<agent>` ou `scratch_<agent>_<suffixe>` (minuscules et chiffres) ; la commande refuse tout autre nom, si bien qu'elle ne peut pas supprimer `property_platform`, `restore_check_*`, `rebuild_check_*` ni une base de test.
- Créée depuis `template_postgis` (PostGIS déjà installé, puisque `pp_agent_scratch` ne peut pas créer l'extension), propriétaire `pp_agent_scratch`, fermée à `PUBLIC`, lisible par `pp_agent_readonly`.
- **Place disque contrôlée avant** : au moins 12 Go libres sur le disque du PC (qui porte le disque de Docker) et sur le volume du serveur, comme pour les déploiements ; sinon rien n'est créé. `--min-free-gb` change le seuil (essais sur un petit serveur jetable seulement).
- La suppression ferme les connexions ouvertes (`WITH (FORCE)`) et demande `--yes`.
- Une base d'essai se remplit par les migrations et les commandes documentées, ou par une restauration de sauvegarde ; elle ne remplace pas une base de test des contrôles.

Options communes : `--container` (par défaut `property-platform-local-db-1`), `--superuser` (par défaut `property_platform`), `--secrets` (autre fichier de mots de passe, pour un serveur jetable).

## Extensions après un changement d'image

`node scripts/db/database.mjs extensions [--yes]` (A47) aligne les extensions PostGIS de `property_platform` et `template_postgis` sur la version du serveur. Déroulé et marche arrière dans [TOOLCHAIN.md](TOOLCHAIN.md#postgis-36-vers-37--15-décembre-2026-a47).

## Essai du 14 novembre 2026

Sur un serveur PostGIS jetable (même image figée, données en mémoire, sans réseau), jamais sur la base partagée :

- `roles --yes` deux fois : mêmes attributs, aucune erreur ;
- `pp_agent_readonly` lit, ne peut ni écrire ni créer de table, même après `set default_transaction_read_only = off` (`permission denied`) ;
- `pp_agent_scratch` refusé sur `property_platform` (`User does not have CONNECT privilege`), crée tables et géométries dans sa base d'essai ;
- `pp_app` se connecte mais ne lit pas encore `real_estate` (pas propriétaire) ;
- création refusée avec 0,9 Go libres ; création, recréation (rien à faire), suppression, re-suppression (rien à faire).

## Sauvegarde et contrôles sous `pp_app` (essai du 14 novembre 2026)

PostGIS n'est pas une extension « de confiance » : seul un super-utilisateur peut l'installer. Mesuré sur un serveur jetable (même image, réseau interne sans sortie, données en mémoire) :

- `pg_restore` d'une sauvegarde complète par `pp_app` dans une base vide : refusé (`permission denied to create extension "postgis"`) ;
- dans une base créée depuis `template_postgis` : refusé aussi, car le modèle a déjà les schémas `tiger` et `topology` (`schema "tiger" already exists`), les commentaires des extensions et les lignes de leurs tables, qui appartiennent au super-utilisateur ;
- `pg_dump` complet par `pp_app` : refusé sur `tiger` tant qu'il n'a pas `pg_read_all_data`.

D'où, dans le code de l'ingestion (`scratch_template.py`) :

- `restore-check` crée sa base depuis `template_postgis` quand le serveur l'a, relit dans cette base neuve ce que le modèle fournit (extensions, schémas, tables des extensions), puis restaure avec une liste `pg_restore --use-list` qui saute exactement ces objets. Les schémas métier (`real_estate`, `evidence`, tables Django) sont restaurés en entier ; seules les lignes ajoutées à la main dans une table d'extension (un SRID personnalisé dans `spatial_ref_sys`, par exemple) ne le seraient pas, et le projet n'en ajoute pas.
- `rebuild-check` crée sa base depuis `template_postgis` (sinon `template0`, comme avant) ; la migration de Django trouve PostGIS déjà là (`CREATE EXTENSION IF NOT EXISTS` ne fait rien). Le contrôle « base vide » ignore les tables des extensions.
- Sans `template_postgis`, tout se passe comme avant.

Essai complet sous `pp_app` (image de l'ingestion, code de la branche, conteneur à part) : procédure `roles --yes`, schémas métier possédés par `pp_app`, `create_backup` puis `restore_check` verts (2 tables, 252 lignes, aucun écart), base `rebuild_check_*` créée, PostGIS accepté par `CREATE EXTENSION IF NOT EXISTS`, cible reconnue vide, puis supprimée. Le serveur jetable a été supprimé ensuite.

## Propriété des objets métier

```bash
node scripts/db/database.mjs ownership          # plan
node scripts/db/database.mjs ownership --yes    # applique, rejouable
```

`REASSIGN OWNED` n'est pas possible depuis le rôle de création du serveur (il possède aussi les objets système). La commande transfère donc à `pp_app`, objet par objet, dans `property_platform` (ou une base `scratch_*`, `--db`) :

- les schémas `real_estate` et `evidence` ;
- les tables, vues, vues matérialisées et séquences autonomes de `public`, `real_estate` et `evidence` ; les séquences liées à une colonne suivent leur table ;
- les fonctions et les types (énumérations, domaines, intervalles) de ces schémas ;
- jamais les objets d'une extension (`spatial_ref_sys` et les vues de PostGIS restent au super-utilisateur) ;
- `CREATE` sur la base (les migrations font `CREATE SCHEMA IF NOT EXISTS`, qui vérifie ce droit avant de voir que le schéma existe) et `USAGE, CREATE` sur `public` (nouvelles tables Django).

Elle finit par un décompte par schéma : objets à `pp_app`, autres objets métier (doit être 0), objets d'extension.

**Bases de test.** `scripts/checks/api.sh` et la CI créent la base de test de Django depuis `template_postgis` (`PROPERTY_PLATFORM_TEST_DB_TEMPLATE`, réglage `TEST.TEMPLATE` ; seule cette valeur est acceptée), comme le demandera `pp_app`, qui ne peut pas installer PostGIS. Sous le super-utilisateur, rien ne change : la migration trouve PostGIS déjà là.

## Essai du changement d'identité (14 novembre 2026, 3ᵉ étape)

Serveur PostGIS jetable (même image figée, données en mémoire, réseau interne sans sortie, aucun volume), jamais sur la base partagée :

- schéma complet de la dernière sauvegarde réelle (13 novembre, 21 h 30 UTC) restauré par le super-utilisateur, avec le journal des migrations : même état de propriété que le serveur partagé. Les lignes ne sont pas restaurées (3,6 Go, plus que la mémoire disponible pour un serveur en mémoire) ;
- `roles --yes`, puis `ownership --yes` deux fois : 70 tables et vues métier à `pp_app` (53 dans `evidence`, 10 dans `public`, 7 dans `real_estate`), 0 restante à un autre rôle, 3 objets de PostGIS inchangés ; le second passage ne change rien ;
- sous `pp_app` : `migrate` (rien à appliquer, signaux de fin de migration acceptés) ; dans une transaction annulée, `CREATE SCHEMA IF NOT EXISTS`, ajout de colonne et d'index sur une table de `real_estate`, création d'une table géométrique dans `evidence` ;
- sous `pp_app` : `checks-api` complet, base de test copiée de `template_postgis` : 765 tests verts ;
- sous `pp_app`, code de la branche : `create_backup` puis `restore_check` verts (58 tables, aucun écart).

Le conteneur et son réseau ont été supprimés ensuite.

## Essai avec les vraies lignes (12 décembre 2026)

Serveur PostGIS jetable sur disque (même image figée, réseau interne sans sortie, volume anonyme supprimé avec le conteneur), jamais sur la base partagée. Décision déléguée par Karim : l'essai coûte quelques Go au disque de Docker, qui ne rétrécit pas seul, alors que le PC avait 168 Go libres ; attendre la bascule aurait fait découvrir les écarts sur le serveur partagé.

- Sauvegarde réelle du 11 décembre (21 h 30 UTC, 732 Mo) restaurée par le super-utilisateur dans une base créée depuis `template0` : 3,1 Go, 3 min 56 ;
- `roles --yes`, puis `ownership --yes` deux fois : 70 objets métier à `pp_app`, 0 restant, 3 objets de PostGIS inchangés ;
- sous `pp_app`, image de l'ingestion et code de la branche : `restore_check` de la sauvegarde réelle **vert** en 4 min 07 (58 tables, 3 005 955 lignes, 2 985 objets vérifiés par taille et SHA-256, 1,28 Go), base jetable supprimée ;
- sous `pp_app` : `create_backup` vert en 2 min 30 (dump de 732 Mo, 58 tables, comptes identiques à ceux du manifeste réel).

**Écart trouvé et corrigé.** Au premier passage, la restauration était bonne mais la suppression de la base jetable a échoué : `DROP DATABASE … WITH (FORCE)` doit pouvoir terminer toutes les sessions de la base, et un rôle sans super-utilisateur ne peut pas terminer un processus d'autovacuum (`permission denied to terminate process`). `restore-check` retombe désormais sur un `DROP DATABASE` simple, qui arrête lui-même l'autovacuum (`drop_scratch`). `rebuild-check` faisait déjà un `DROP DATABASE` simple. Plutôt que de donner `pg_signal_backend` à `pp_app` (qui pourrait alors couper les sessions des agents), le code s'adapte : option écartée.

- sous `pp_app`, même conteneur : `rebuild_check` **vert** en 1 h 44 (export des captures, base `rebuild_check_*` créée depuis `template_postgis` et migrée par `pp_app`, 5 152 étapes rejouées, 58 tables, 0 étape en échec ou divergente, `ok: True`), base supprimée par le `DROP DATABASE` simple du contrôle.

Le serveur jetable, son réseau et les fichiers de l'essai (dump, paquet de captures, mots de passe d'essai) ont été supprimés ensuite ; aucune base `restore_check_*` ni `rebuild_check_*` n'est restée.

## Reste à faire (A45)

1. **Après fusion, avec Karim** : `roles --yes` puis `ownership --yes` sur le serveur partagé, mot de passe de `pp_app` dans les secrets du déploiement, bascule des fichiers Compose de l'API et de l'ingestion vers `pp_app`, puis `restore-check` et `rebuild-check` réels.
