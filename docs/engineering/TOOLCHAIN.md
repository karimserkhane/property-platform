# Versions des outils — vérification du 10 octobre 2026

**Analyses cartographiques — 20 octobre 2026.** Ajouts web verrouillés : SunCalc **2.1.1**, modules Turf `area`, `length`, `boolean-point-in-polygon`, `convex`, `destination` **7.4.0**, et types GeoJSON **7946.0.16**. SunCalc 2 utilise des degrés depuis le nord, pas les radians de ses anciennes API. Aucun changement de compilateur ou de peer TypeScript Next.js/OpenAPI. Le moteur natif facultatif utilise `ghcr.io/valhalla/valhalla-scripted@sha256:eaad372b8ef31e3e4592c442875aeb1375fbf5aeaa0d259b469e3b46583ab10d`, version observée **3.9.1-618cad5eb**, dans son propre conteneur ; il n'entre pas dans les runtimes web/API/Python. Manifeste, lockfile, Docker de routage et contrôle Compose CI sont alignés. Voir [MAP_ANALYSIS.md](MAP_ANALYSIS.md).

La demande de mise à jour porte sur les dernières versions stables des outils du dépôt. Les versions directes sont fixées et les dépendances transitives verrouillées ; une nouvelle version publiée demain ne modifie pas automatiquement le projet. Les préversions, branches master et versions sans compatibilité requise ne sont pas assimilées à une mise à jour fonctionnelle.

## Versions exécutées ou configurées

**Ajout facultatif du 16 octobre :** Tailscale, image officielle `tailscale/tailscale` fixée par digest (**1.104.2** depuis le 6 novembre 2026, [A40](../tasks/A40.md) : la 1.104.1 embarquait une bibliothèque Go vulnérable) dans `infra/local/compose.remote-preview.yaml`, fournit la prévisualisation privée sur téléphone. Sa version a été vérifiée dans la distribution officielle et l'image téléchargée. Il n'est ajouté à aucun runtime web/API/ingestion. Voir [REMOTE_PREVIEW.md](REMOTE_PREVIEW.md) et les [paramètres Docker officiels](https://tailscale.com/docs/features/containers/docker/docker-params).

| Outil | Version | Emplacement / rôle |
|---|---|---|
| Node.js | 26.15.0 | .node-version, CI, images web ; engines >=26.12.1 <27 (26.11.1 : faille exploitée activement, A40) |
| pnpm | 12.18.0 | packageManager, image de build et instructions ; 12.18.0 depuis le 13 novembre 2026 (cycle de mises à jour, publiée le 5 novembre). engines garde `>=12.10.1 <13` : un pnpm 12 plus ancien sur le poste bascule seul sur la version de packageManager |
| npm | 12.2.0 | Installation des outils et image de build web ; pnpm gère les dépendances du projet |
| TypeScript | 7.0.2 | Compilateur natif de typecheck web et contrats, alias @typescript/compiler |
| Paquet de compatibilité TypeScript pour Next.js | 6.0.2 | Alias typescript → @typescript/typescript6 ; l'API embarquée annonce 6.0.3 |
| API TypeScript pour openapi-typescript | 5.9.3 | Peer ^5.x du générateur, isolé dans packages/contracts |
| @types/node | 26.6.5 | Types du runtime web |
| Next.js | 16.4.1 | Correctif de deux avis critiques de 16.4.0 (A40, 6 novembre 2026) |
| next-intl | 4.14.9 | Déjà dernière version stable vérifiée |
| React / React DOM / leurs types | 19.3.0 | Déjà dernières versions stables vérifiées |
| Biome | 2.5.15 | Déjà dernière version stable vérifiée |
| Playwright (`@playwright/test`, image `mcr.microsoft.com/playwright:v1.65.0-noble` par digest) | 1.65.0 | Parcours navigateur `checks-e2e` uniquement, jamais dans le runtime web. Paquet npm publié le 5 novembre 2026, pris le 14 novembre (cycle de mises à jour) ; le digest de l'image date du 11 novembre (image reconstruite par Microsoft), d'où une PR tenue en brouillon jusqu'au 18 novembre. Corrige les failles critiques du Firefox 157.0 de la 1.64.0 : l'exception de `.grype.yaml` est retirée (A40). Le paquet npm et l'image doivent rester à la même version. Voir [E2E.md](E2E.md) |
| openapi-typescript | 7.13.0 | Déjà dernière version stable vérifiée |
| Python | 3.14.10 | Version compatible Django la plus récente ; .python-version, CI et image API ; correctif de sécurité de 3.14.8 (A40) |
| uv | 0.13.7 | Images API, ingestion et contrôles, CI ; connaît Python 3.14.10, ce qui retire `setup-python` de la CI (13 novembre 2026) |
| Django | 6.1.4 | Mise à jour du framework, désormais hors branche 5.2 LTS ; 6.1.4 corrige une injection SQL critique (GHSA-c7wh-8726-4mmj) |
| Django Ninja | 1.7.1 | Dernière version stable vérifiée |
| dj-database-url | 3.1.2 | Dernière version stable vérifiée |
| psycopg / psycopg-binary | 3.3.6 | Dernière version stable vérifiée |
| Gunicorn | 26.2.0 | Mise à jour du serveur WSGI |
| Prefect | 3.8.8 | Orchestration, serveur/UI et runner ; uniquement dans `apps/ingestion` |
| SQLAlchemy | 2.0.55 | Compatibilité du planificateur Prefect 3.8.8 ; uniquement dans `apps/ingestion` |
| HTTPX | 0.28.1 | Transport HTTPS borné des collecteurs ; uniquement dans `apps/ingestion` |
| boto3 / botocore | 1.43.114 / 1.43.114 | SDK S3/R2, ajouté le 15 octobre ; API et ingestion, aucune dépendance web |
| age | 1.2.1-1+b5 (paquet Debian trixie) | Chiffrement côté poste de la copie des sauvegardes (A30) ; image d'ingestion et contrôles d'ingestion, jamais l'API ni le web. Paquet Debian plutôt qu'un binaire téléchargé ou une liaison Python : dépôt signé déjà utilisé par l'image, format standard relisible avec l'outil officiel. Une version figée retirée de Debian fait échouer la construction : prendre alors la nouvelle version du paquet, aux deux Dockerfile |
| Garage (image `dxflrs/garage` par digest) | 2.5.0 | Serveur S3 local facultatif qui reçoit la copie chiffrée des sauvegardes (A30, choix de Karim du 14 novembre 2026), profil `backup-s3` de `infra/local/compose.backup-s3.yaml`, jamais dans l'API, le web ou l'ingestion. Projet libre (AGPL) fait pour l'auto-hébergement, un seul binaire, configuration d'un nœud par variables d'environnement ; MinIO n'est plus publié en image. Version publiée le 24 octobre 2026. Suivi par Dependabot (Compose) et l'inventaire des versions (source Docker Hub) |
| pytest / pytest-django | 9.1.1 / 4.14.0 | Dernières versions stables vérifiées |
| Ruff / Import Linter | 0.17.0 / 2.15 | Dernières versions stables vérifiées |
| Hatchling | 1.32.4 | Backend de construction Python fixé |
| PostgreSQL / PostGIS | Tag 18-3.7, figé par digest (PostgreSQL 18.7, PostGIS 3.7.0) | Seul couple encore reconstruit en amont depuis novembre 2026 ([A47](../tasks/A47.md)) ; passage décrit plus bas |
| Client PostgreSQL de l'ingestion | postgresql-client-18 (dépôt PGDG `trixie-pgdg`, clé vérifiée par empreinte) | `pg_dump`/`pg_restore` de même version majeure que le serveur, pour les [sauvegardes](BACKUPS.md) |
| PostgreSQL des métadonnées Prefect | Image 18.6-trixie | Base distincte `prefect`, sans PostGIS ni port publié vers l'hôte |
| Base des images applicatives | Debian Trixie | Node 26.15.0-trixie-slim / Python 3.14.10-slim-trixie |
| GitHub checkout / setup-node | 7.0.1 / 7.1.0 | Releases stables vérifiées |
| pnpm action-setup / setup-uv | 6.1.0 / 10.3.0 | Releases stables vérifiées via l'API GitHub |

Les versions npm proviennent du dist-tag latest du registre officiel ; les versions Python des métadonnées PyPI. Les lockfiles ont été régénérés avec pnpm 12 et uv, sans assouplir le contrôle des peers. L'exception d'âge de publication ajoutée par pnpm concerne uniquement @types/node@26.6.5, pas toutes les futures dépendances.

## Compatibilités qui empêchent un remplacement aveugle

**Planificateur Prefect — correction du 20 octobre 2026.** SQLAlchemy 2.1.4, précédemment résolu transitivement, faisait échouer `schedule_deployments` lors des insertions ORM groupées (`Can't evaluate bulk DML statement; please supply a bulk_dml decorated function`). Les lancements manuels fonctionnaient malgré cet échec des calendriers. L’API des [hybrides SQLAlchemy 2.1](https://docs.sqlalchemy.org/en/21/orm/extensions/hybrid.html) explique le nouveau hook de DML. L’ingestion fixe désormais [SQLAlchemy 2.0.55](https://pypi.org/project/SQLAlchemy/2.0.55/), dernière maintenance 2.0 vérifiée, compatible avec la contrainte Prefect. Le manifeste et le lockfile sont alignés ; serveur et runner utilisent la même image. La CI conserve `uv lock --check`, le build gelé et les tests ingestion. Une mise à jour 2.1 exige de vérifier une création automatique de runs planifiés sur PostgreSQL, en plus des lancements manuels. Aucune migration de schéma Prefect ou de base métier n’est requise par cette correction.

**Python 3.15.0 vient d'être publié, mais Django 6.1 documente uniquement Python 3.12 à 3.14.** L'image Python officielle vérifiée publie aussi 3.14.10 comme version stable de la branche 3.14. Nous utilisons donc 3.14.10, et ne déclarons pas 3.15 validé. Une prochaine mise à jour pourra le tester lorsque framework, wheels et image stable seront disponibles ensemble.

**TypeScript 7 n'expose plus l'ancienne API du compilateur.** Next.js en utilise encore une, et openapi-typescript 7.13.0 annonce un peer TypeScript ^5.x. Le typage du code utilise bien 7.0.2, avec des commandes explicites ; l'API 6 est fournie via le paquet de compatibilité officiel pour Next (version du paquet 6.0.2, API embarquée 6.0.3 constatée), et l'API 5 reste locale au générateur. Aucun peer n'est forcé ou ignoré pour masquer ce décalage. Supprimer ces dépendances de compatibilité demande une évolution des outils qui les consomment.

**PostgreSQL 19 est encore en bêta dans les sources vérifiées.** Le tag stable PostGIS retenu est 18-3.7 ; aucun tag master/beta n'est utilisé. Les bibliothèques GDAL/GEOS/PROJ de l'image API proviennent des paquets de Debian stable, pas de compilations arbitraires des derniers commits. Trixie requiert les noms libgdal36, libgeos-c1t64 et libproj25.

Le dépôt ne gère pas les installations système de Git, Docker Desktop ni l'éditeur. Les guides pointent vers leurs distributions officielles ; cette mise à jour ne les installe ou remplace pas sur la machine. Node 26 est la branche Current, pas encore le choix LTS 24 de l'ancien socle.

## Ajout cartographique — 11 octobre 2026

**MapLibre GL JS 6.14.0**, version stable du registre npm vérifiée lors de l'installation, est fixé dans `apps/web/package.json` et le lockfile. Il est chargé dans le seul module d'exploration ; les versions des compilateurs existants restent inchangées. Son ajout explicite a produit une exception de délai de publication pour cette version dans `pnpm-workspace.yaml` ; aucune désactivation générale des contrôles de dépendances ou de TLS n'a été faite. Le plan utilise les géométries de la base ; le fond satellite optionnel utilise Esri ou les aperçus Sentinel conservés. La diffusion publique et les droits des fournisseurs restent une décision séparée. [Documentation MapLibre](https://maplibre.org/maplibre-gl-js/docs/).

## PostgreSQL : données existantes

Le passage de 17 à 18 est une migration majeure, pas une simple mise à jour de fichiers. Le Compose crée un volume postgres18-data monté sous /var/lib/postgresql. L'ancien volume postgres-data n'est ni supprimé ni réutilisé directement. Les données existantes demandent un export/restauration ou pg_upgrade validé séparément. Voir [le lancement détaillé](DEVELOPMENT.md).

## PostGIS 3.6 vers 3.7 — 15 décembre 2026 (A47)

Le tag `18-3.6` n'est plus reconstruit depuis le 26 octobre 2026 : ses paquets Debian gardent des failles corrigées ailleurs. `18-3.7` (digest publié le 7 décembre) apporte PostgreSQL 18.7, PostGIS 3.7.0, GEOS 3.15.1 et PROJ 9.9.0. Les exceptions MariaDB de `.grype.yaml` disparaissent.

**Ce qui change pour nous : le géocodeur américain.** PostGIS 3.7 ne fournit plus `postgis_tiger_geocoder`, que l'ancienne image installait d'office et que le projet n'utilise pas. Tant qu'il reste inscrit dans la base, chaque sauvegarde le réclame, et `pg_restore` échoue sur un serveur 3.7 (`extension "postgis_tiger_geocoder" is not available`, mesuré). Deux réponses :

- `restore-check` saute cette seule extension et ses schémas `tiger` et `tiger_data` quand le serveur ne la fournit pas : les sauvegardes prises en 3.6 restent contrôlables. Toute autre extension absente fait toujours échouer la restauration ;
- `node scripts/db/database.mjs extensions --yes` met à jour `postgis` et `postgis_topology` dans `property_platform` et `template_postgis`, retire le géocodeur si l'image ne le fournit plus (sans `CASCADE` : un objet qui en dépendrait arrête tout), nettoie le `search_path` et reconstruit les index GIN, par précaution, selon les [notes de PostgreSQL 18.7](https://www.postgresql.org/docs/release/18.7/). Rejouable ; sans `--yes`, seul le plan s'affiche.

**Passage de la base partagée (avec l'accord de Karim, après fusion).** Depuis le dossier principal, à jour, sans import ni contrôle en cours dans Prefect :

1. Déployer le code fusionné, ingestion comprise ([AGENT_WORKFLOW.md](AGENT_WORKFLOW.md), section 7) ; `db` n'est pas touchée par ce script.
2. Lancer `backup-database`, puis `restore-check` : les deux doivent être verts.
3. Recréer le seul conteneur `db`, volume conservé : `docker compose -f infra/local/compose.yaml up -d --no-deps db`, puis attendre `healthy`. Le site est coupé quelques secondes.
4. `node scripts/db/database.mjs extensions --yes`.
5. Contrôler : API en bonne santé, site en `401`, carte et fiche projet, puis `backup-database` et `restore-check`.

**Marche arrière.** Avant l'étape 4, remettre l'image `18-3.6` avec son ancien digest et recréer `db` suffit (essayé : mêmes résultats). Après l'étape 4, PostGIS ne propose aucun retour (`no update path from version "3.7.0" to version "3.6.4"`) : recréer `db` avec l'ancienne image, restaurer la sauvegarde de l'étape 2 dans une nouvelle base et basculer ([BACKUPS.md](BACKUPS.md#restaurer-manuellement)).

## Orchestration isolée — 13 octobre 2026

**Prefect 3.8.8 et HTTPX 0.28.1** sont les dernières versions stables vérifiées dans les métadonnées officielles PyPI pour cet ajout. Elles sont fixées dans [apps/ingestion/pyproject.toml](../../apps/ingestion/pyproject.toml) et résolues avec leurs dépendances dans [apps/ingestion/uv.lock](../../apps/ingestion/uv.lock). Prefect annonce Python `>=3.10,<3.15`, dont Python 3.14 ; le runtime reste **Python 3.14.10** pour respecter aussi la compatibilité Django. Cet ajout ne remplace pas les compilateurs et leurs dépendances de compatibilité web. Sources : [Prefect 3.8.8](https://pypi.org/project/prefect/3.8.8/), [HTTPX 0.28.1](https://pypi.org/project/httpx/0.28.1/).

L'image [apps/ingestion/Dockerfile](../../apps/ingestion/Dockerfile) utilise `python:3.14.10-slim-trixie` et `ghcr.io/astral-sh/uv:0.13.7`. Elle installe le paquet API local comme dépendance, ainsi que les bibliothèques système GDAL/GEOS/PROJ nécessaires à ses services géographiques. Prefect et HTTPX ne sont pas ajoutés au runtime web/API. Rasterio, OCR et rendu 3D restent hors de cette image.

Le profil [infra/local/compose.ingestion.yaml](../../infra/local/compose.ingestion.yaml) utilise cette image pour le serveur Prefect et le runner, ainsi que `postgres:18.6-trixie` pour leurs métadonnées séparées. La base métier garde son image PostGIS et son volume existant. L'accès UI local est [localhost:4200](http://localhost:4200) ; aucune instance Prefect Cloud ni ressource S3 n'est créée. Le guide [INGESTION.md](INGESTION.md) distingue enregistrement des jobs, activation d'un horaire et véritable exécution d'un import.

Les contrôles ingestion vérifient le lock, Ruff, les tests de transport sans réseau, les checkpoints et la conservation des horaires modifiés dans l'UI ; la CI construit aussi son image et liste les déploiements sans réseau. Les tests de passerelle et de mutation métier nécessitent PostGIS réel dans la suite API. Un build réussi ne prouve pas qu'une source distante est disponible ni qu'un import a été exécuté. La vérification TLS reste active ; un certificat supplémentaire doit être identifié et approuvé avant de configurer le secret de build facultatif. [Documentation du serveur Prefect dans Docker](https://docs.prefect.io/v3/how-to-guides/self-hosted/server-docker).

### Autorité HTTPS supplémentaire dans Docker

Les trois Dockerfiles web, API et ingestion acceptent le même secret BuildKit **`platform_extra_ca`**, facultatif. Il contient uniquement un certificat **public** d'autorité déjà approuvé par l'opérateur. Le build l'ajoute au magasin Debian avec `update-ca-certificates` ; sans ce secret, le magasin standard reste utilisé. La clé privée n'est jamais fournie et le certificat local n'est pas versionné dans Git.

Sur le poste Karim, les connexions Windows vers PyPI, pythonhosted et le registre npm ont une chaîne vérifiée vers l'autorité d'inspection HTTPS Avast déjà présente dans les magasins approuvés. Le fichier ignoré `C:\Users\Karim\Repositories\property-platform\.cache\validation\ingestion-trusted-ca.crt` contient seulement ce certificat public ; voir [le parcours de build dans INGESTION.md](INGESTION.md). Une nouvelle autorité ou un renouvellement exige une nouvelle vérification, pas la réutilisation aveugle d'un certificat trouvé dans une erreur. Le cache BuildKit ne dépend pas du contenu du secret : après remplacement du certificat, invalider la couche correspondante ou reconstruire sans cache.

Le web utilise **`NODE_USE_SYSTEM_CA=1`** et **`SSL_CERT_FILE=/etc/ssl/certs/ca-certificates.crt`** pour Node 26 et le client embarqué de pnpm 12. Python/uv utilise **`UV_SYSTEM_CERTS=true`** ; les collecteurs HTTPS utilisent un contexte SSL système avec validation du certificat et du nom d'hôte. Les contrôles d'intégrité, de provenance des paquets et de délai de publication de pnpm restent actifs. Aucun `strict-ssl=false`, `NODE_TLS_REJECT_UNAUTHORIZED=0` ni mode HTTP non vérifié n'est utilisé. Cette adaptation ne modifie ni les versions verrouillées, ni les permissions des fichiers ou propriétaires de caches SWC. [Certificats système Node.js](https://nodejs.org/api/cli.html#node_use_system_ca1), [certificats TLS uv](https://docs.astral.sh/uv/concepts/authentication/certificates/).

## Vérifications et limites

Les contrôles locaux doivent couvrir installation verrouillée, qualité, TypeScript 7, traductions, contrats OpenAPI, build standalone et HTTP sur toutes les langues du registre. Python est vérifié avec Ruff, Import Linter, tests HTTP et export OpenAPI. Les tests SQLite ne valident pas PostGIS ; Docker et l'intégration PostGIS sont exécutés par la CI et leur résultat doit être observé. Les images et actions sont figées par digest (section suivante) ; les paquets système Debian installés par `apt-get` ne sont pas figés par un snapshot.

## Chaîne d'approvisionnement

Mise en place le 3 novembre 2026 (tâche [A38](../tasks/A38.md), outil choisi par Karim : Dependabot).

**Digests.** Chaque action GitHub est appelée par le SHA de son commit, la version restant en commentaire (`actions/checkout@3d3c42e… # v7.0.1`). Chaque image de base est écrite `tag@sha256:…` dans les Dockerfile, les fichiers Compose et la CI : le tag reste lisible, le digest décide. Les bases de données (`postgis/postgis:18-3.6` à l'époque, `postgres:18.6-trixie`) et `python`/`uv` ont d'abord été figées sur les digests en service sur le poste de Karim au 3 novembre, pour qu'un `up` ne recrée aucun conteneur par surprise ; `node` sur le digest publié ce jour-là. Le 6 novembre ([A40](../tasks/A40.md)), PostGIS passe à un digest plus récent du même tag (paquets Debian corrigés) : le conteneur `db` en place garde son ancienne image tant que Karim n'a pas accepté de le recréer (volume conservé), et un `docker compose up` qui inclut `db` le recréerait. `postgres:18.6-trixie` (métadonnées Prefect) et `uv` gardent leur digest : aucune vulnérabilité critique corrigeable. `node scripts/check-supply-chain-pins.mjs` (job CI `supply-chain-pins`) refuse une action sans SHA, une image sans digest, et un même tag figé sur deux digests différents : une mise à jour partielle échoue tant que toutes les copies ne sont pas alignées (le service PostGIS de `ci.yml` n'est pas vu par Dependabot et s'aligne à la main dans sa PR).

**Mises à jour.** Le rythme complet, y compris ce que Dependabot ne couvre pas, est dans [RELEASE_CYCLE.md](RELEASE_CYCLE.md). [`.github/dependabot.yml`](../../.github/dependabot.yml) : actions, Dockerfile, Compose, `uv` (API et ingestion) et `pnpm`, chaque lundi à 06:00 (heure de Dubaï), regroupées par écosystème, vers `main`. Une version n'est proposée qu'après 7 jours de publication (`cooldown`). Aucune fusion sans CI verte. Exclusions, qui reprennent les compatibilités ci-dessus : Python ≥ 3.15, SQLAlchemy ≥ 2.1, les paquets de compatibilité TypeScript, Playwright (paquet npm et image changent ensemble, à la main), les montées de version majeure de PostgreSQL/PostGIS (dump et restauration du volume), et les images figées sans tag (Valhalla, text-embeddings-inference). Dependabot nomme les images sans leur registre (`playwright`, `valhalla/valhalla-scripted`, `huggingface/text-embeddings-inference`) : les exclusions utilisent ces noms (A40).

**Analyse de vulnérabilités.** Job CI `vulnerabilities` : [Grype](https://github.com/anchore/grype) v0.122.1 (Apache-2.0, sans compte ; publiée le 18 novembre 2026, prise le 13 décembre par le cycle de mises à jour), par `anchore/scan-action` v7.4.2 figée par SHA, sur les lockfiles (`uv.lock`, `pnpm-lock.yaml`) et sur chaque image figée, une image par job. **Politique de blocage** : une vulnérabilité critique pour laquelle un correctif est publié fait échouer le job ; tout le reste est listé dans le résumé du job sans bloquer. **Appliquée depuis le 6 novembre 2026** ([A40](../tasks/A40.md)) : la première analyse (3 novembre, run 41668475256) avait trouvé de telles vulnérabilités dans l'existant (Node 26.11.1, faille de la liste KEV ; Python 3.14.8 ; Next 16.4.0 ; `certifi` ; paquets Debian de PostGIS ; Firefox de Playwright ; bibliothèque Go de Tailscale ; paquets Debian de text-embeddings-inference). Toutes sont corrigées par une version ou un digest plus récent, sauf deux images tierces couvertes par une exception. **Exceptions** : [`.grype.yaml`](../../.grype.yaml), lu par chaque job (d'où le checkout pour toutes les cibles). Chaque règle vise une vulnérabilité dans un paquet à une version exacte, avec sa raison et sa date, pour que la même CVE reste bloquante ailleurs. Exceptions au 6 novembre : les paquets Debian 12 de text-embeddings-inference cpu-1.9.3 (la dernière version publiée, cpu-1.9.4, est encore touchée ; service facultatif, local, sans port publié) ; le Firefox 157.0 de l'image Playwright 1.64.0, jamais lancé (parcours Chromium seulement), retiré avec le passage à Playwright 1.65.0. Exception du 7 novembre : la zlib Alpine 1.3.2-r1 de `tailscale/tailscale:v1.104.4` (CVE-2026-4738, apparue ce jour-là dans la base), que `tailscaled`, binaire Go statique, ne charge jamais ; Tailscale ne publie pas encore d'image plus récente. Retirer la règle dès que l'image couverte change. Pour essayer une image avant une PR, Grype tourne aussi en local dans Docker (`anchore/grype:v0.122.1`, avec le certificat de [la section TLS](#autorité-https-supplémentaire-dans-docker) en `SSL_CERT_FILE`).

## Sources primaires

- [Node.js](https://nodejs.org/en/download), [registre npm](https://registry.npmjs.org/), [PyPI](https://pypi.org/).
- [TypeScript 7 et compatibilité avec l'API précédente](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/).
- [Versions Python](https://www.python.org/downloads/), [compatibilité Python/Django](https://docs.djangoproject.com/en/6.1/faq/install/), [Django stable](https://www.djangoproject.com/download/).
- [PostgreSQL](https://www.postgresql.org/support/versioning/), [image officielle PostGIS et volumes](https://github.com/postgis/docker-postgis).
- [Images Node officielles](https://github.com/docker-library/official-images/blob/master/library/node), [images Python officielles](https://github.com/docker-library/official-images/blob/master/library/python).
- [checkout](https://github.com/actions/checkout/releases), [setup-node](https://github.com/actions/setup-node/releases), [pnpm action-setup](https://github.com/pnpm/action-setup/releases), [setup-uv](https://github.com/astral-sh/setup-uv/releases).

## Outil satellite isolé — 11 octobre 2026

Rasterio 1.5.2 est utilisé uniquement par `scripts/acquire_reem_imagery.py`, dans un environnement local distinct. Ses dépendances sont fixées dans `scripts/imagery-requirements.txt` ; aucune modification des dépendances API/web, des compilateurs ou des images de service. Le transport lit des plages HTTPS vérifiées et borne les octets, le script ne télécharge pas le raster entier. [Version Rasterio sur PyPI](https://pypi.org/project/rasterio/1.5.2/). MapLibre 6 gère le texte RTL et les polices locales sans plugin distant : [API RTL](https://maplibre.org/maplibre-gl-js/docs/API/functions/setRTLTextPlugin/), [polices locales](https://maplibre.org/maplibre-gl-js/docs/examples/style-labels-with-local-fonts/).

## Lecture Parquet des lieux — 17 octobre 2026

[PyArrow 26.0.0](https://pypi.org/project/pyarrow/26.0.0/) est fixé uniquement dans `apps/ingestion/pyproject.toml` et `apps/ingestion/uv.lock`. Ses wheels CPython 3.14/Linux ont été vérifiées. Il lit les fragments régionaux Overture en flux, sans GeoPandas, DuckDB ni extension téléchargée au lancement. Les versions et dépendances de compatibilité web/API restent inchangées. L’image ingestion existante est réutilisée ; aucun nouveau conteneur permanent ou abonnement n’est ajouté.

## Indice d'activité satellite — 25 octobre 2026

[NumPy 2.5.4](https://pypi.org/project/numpy/2.5.4/) est fixé dans `apps/ingestion/pyproject.toml` et `apps/ingestion/uv.lock` pour l'arithmétique raster de B06 (`collectors/sentinel_activity.py`). C'est la version déjà retenue par `scripts/imagery-requirements.txt` ; wheel CPython 3.14 manylinux. Aucune dépendance API/web, aucun nouveau service. Méthode : [CONSTRUCTION_ACTIVITY.md](CONSTRUCTION_ACTIVITY.md).

[Rasterio 1.5.2](https://pypi.org/project/rasterio/1.5.2/) (même version que `scripts/imagery-requirements.txt`) est ajouté à l'ingestion seulement, avec ses dépendances `affine` 3.0.1 et `pyparsing` 3.3.3, pour lire les fenêtres COG des parcelles (`collectors/sentinel_windows.py`). Sa wheel manylinux CPython 3.14 embarque GDAL 3.12.2 : aucun paquet système ni service ajouté. GDAL ne fait aucun accès réseau lui-même : il lit un objet fichier Python qui demande des plages HTTPS bornées avec la vérification TLS du système. Une exception Python levée pendant une lecture GDAL arrête le processus : le lecteur garde l'erreur et la relève après le retour de GDAL. Alternatives écartées : GDAL `/vsicurl/` (réseau, mandataires et en-têtes hors du contrôle du collecteur), `rio-tiler` ou `stackstac` (dépendances plus lourdes pour cinq lectures de fenêtre).

## Modèle d'embeddings local — 27 octobre 2026

La recherche sémantique des preuves (E01) utilise **Text Embeddings Inference 1.9.3** de Hugging Face, image `ghcr.io/huggingface/text-embeddings-inference@sha256:ad950d30878eceb72aaf32024d26fa2b1d04a75304fa0b4776b49aa1941fea07` (étiquette `cpu-1.9.3`, publiée le 23 mars 2026 ; 1.9.4 plus récente non retenue), dans le service facultatif `embeddings` (profil `embeddings`, `infra/local/compose.embeddings.yaml`), sans port publié. Modèle **`intfloat/multilingual-e5-small`**, révision `614241f622f53c4eeff9890bdc4f31cfecc418b3`, licence MIT, 384 dimensions, une centaine de langues dont l'arabe, le chinois et le japonais. Les poids sont téléchargés une fois dans le volume `embeddings-data`. Aucun runtime web/API/ingestion n'embarque le modèle : l'API et l'ingestion l'appellent en HTTP et refusent un service qui annonce un autre modèle ou une autre révision.

Alternatives écartées : **pgvector** (absent de l'image `postgis/postgis` de la base partagée ; changer l'image de la base n'est pas justifié pour moins d'un millier de vecteurs, classés en mémoire), `sentence-transformers` dans l'image d'ingestion (PyTorch dans un runtime Python), modèles `base`/`large` (plus lourds sur CPU, gain non mesuré ici), services payants (exclus).

Sur le poste Karim, le téléchargement des poids dans le conteneur échoue sur l'interception HTTPS d'Avast (certificat non reconnu, voir la section précédente). Vérifié le 27 octobre en plaçant sur l'hôte les fichiers de la même révision dans un cache au format Hugging Face (`models--intfloat--multilingual-e5-small/snapshots/<révision>/`, plus `refs/<révision>`) monté sur `/data` avec `HF_HUB_OFFLINE=1` : `/info` annonce le modèle et la révision attendus. Voir [EVIDENCE_SEARCH.md](EVIDENCE_SEARCH.md).
