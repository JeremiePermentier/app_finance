# Finances

Application de finances personnelles **100 % locale** : comptes, opérations, automatisations (salaire, loyer…), dettes et objectifs d'épargne.
Elle s'installe comme une appli native (plein écran, icône, hors ligne) sur téléphone et PC.

- **Aucun serveur, aucune base distante** : les données vivent dans le navigateur de chaque appareil (IndexedDB).
- **Pas de synchronisation** : le téléphone et le PC ont chacun leurs données. Pour passer de l'un à l'autre, exporter puis restaurer une sauvegarde (Réglages → Sauvegarde).
- **Aucun appel réseau** vers un service externe : polices, icônes et librairies sont dans le build.

## Démo en ligne

Une **version de démonstration** est publiée sur GitHub Pages : **https://jeremiepermentier.github.io/app_finance/**.
Elle affiche des données d'exemple que l'on peut parcourir (soldes, prévisions, automatisations, dettes, objectifs), mais **en lecture seule** : impossible d'ajouter, de modifier, de supprimer ou de restaurer des données.

- La démo est un build avec `VITE_DEMO=1` (voir `src/lib/demo.ts`). Les données d'exemple ne sont chargées que si l'appareil n'en a aucune : des données déjà présentes ne sont jamais effacées, elles deviennent simplement non modifiables.
- Elle est publiée automatiquement à chaque push sur `main` (`.github/workflows/deploy.yml` : types, lint, tests, build, puis déploiement). Pour l'activer sur un nouveau dépôt : **Settings → Pages → Build and deployment → Source : GitHub Actions**.
- Pour utiliser l'appli avec ses propres données, la servir depuis son ordinateur (`npm run serve`, ci-dessous) et l'installer depuis cette adresse : une fois installée, elle fonctionne hors ligne, sans l'ordinateur.

## Prérequis

- Node.js 20 ou plus récent
- [mkcert](https://github.com/FiloSottile/mkcert) pour le HTTPS local (indispensable depuis le téléphone)

## Installation

```bash
npm install
```

## Lancer

| Commande           | Rôle                                                                   |
| ------------------ | ---------------------------------------------------------------------- |
| `npm run dev`      | Développement (rechargement à chaud), sur le réseau local              |
| `npm run serve`    | Build de production + service sur le réseau local (port **4173**)      |
| `npm test`         | Tests de la logique métier, du stockage et des sauvegardes (Vitest)    |
| `npm run test:e2e` | Parcours complets en 375×812 et 1280×800, dont le démarrage hors ligne |
| `npm run check`    | Vérification des types (TypeScript strict + Svelte)                    |
| `npm run lint`     | ESLint + Prettier                                                      |
| `npm run certs`    | Génère le certificat HTTPS local                                       |
| `npm run icons`    | Régénère les icônes PNG                                                |

`npm run serve` équivaut à `npm run build && npm run preview -- --host`.

## HTTPS local (obligatoire pour le téléphone)

Le service worker et l'installation exigent un **contexte sécurisé**. `http://localhost` suffit sur le PC, mais **pas** `http://192.168.x.x` depuis le téléphone. On sert donc l'appli en HTTPS avec un certificat signé par une autorité locale (mkcert).

### 1. Sur le PC (une seule fois)

```bash
brew install mkcert
```

```bash
mkcert -install
```

`mkcert -install` crée une autorité de certification locale et l'ajoute au trousseau du Mac (mot de passe demandé).

### 2. Générer le certificat

```bash
npm run certs
```

Le certificat couvre `localhost`, le nom `.local` du Mac et ses adresses IP sur le réseau. Il est rangé dans `certs/` (ignoré par git). Vite l'utilise automatiquement dès qu'il existe. **Si l'adresse IP du PC change, relancer `npm run certs`.**

La commande affiche aussi le chemin du certificat racine à installer sur le téléphone (`rootCA.pem`, dans le dossier donné par `mkcert -CAROOT`).

### 3. Servir l'appli

```bash
npm run serve
```

Puis ouvrir `https://<ip-du-pc>:4173` (l'IP s'affiche dans le terminal, par exemple `https://192.168.1.20:4173`). Le PC et le téléphone doivent être sur le même Wi-Fi.

## Installer le certificat racine sur le téléphone

Le téléphone doit faire confiance à l'autorité mkcert, sinon Safari/Chrome refusent le site.

### iPhone / iPad

1. Envoyer `rootCA.pem` sur l'iPhone (AirDrop, mail à soi-même, Fichiers…).
2. L'ouvrir : iOS propose de télécharger un **profil**. Accepter.
3. **Réglages → Profil téléchargé → Installer** (code de l'iPhone demandé).
4. **Réglages → Général → Informations → Réglages des certificats** : activer la **confiance totale** pour le certificat « mkcert … ».

### Android

1. Copier `rootCA.pem` sur le téléphone.
2. **Paramètres → Sécurité (ou Sécurité et confidentialité) → Plus de paramètres → Chiffrement et identifiants → Installer un certificat → Certificat CA**.
3. Choisir le fichier et confirmer.

(Le chemin exact varie selon la marque ; chercher « certificat CA » dans les paramètres.)

## Installer l'application

### iPhone (Safari)

Ouvrir `https://<ip-du-pc>:4173` dans **Safari**, puis **Partager → Sur l'écran d'accueil → Ajouter**. L'appli s'ouvre ensuite en plein écran, sans barre Safari.

> Sur iOS, Safari efface les données des sites non visités depuis 7 jours. **Les applis ajoutées à l'écran d'accueil ne sont pas concernées** : installe-la, et exporte une sauvegarde de temps en temps.

### Android (Chrome)

Ouvrir l'adresse dans Chrome : un bouton **Installer** apparaît dans Réglages de l'appli (ou menu ⋮ → **Installer l'application**).

### PC (Chrome ou Edge)

Ouvrir `https://localhost:4173` (ou `http://localhost:4173` sans certificat) puis l'icône d'installation dans la barre d'adresse, ou Réglages → **Installer**. L'appli s'ouvre dans sa propre fenêtre, sans onglets ni barre d'adresse.

## Ensuite : plus besoin du PC

Une fois installée, l'appli est entièrement précachée par le service worker : elle **démarre et fonctionne hors ligne, même PC éteint**.
Le PC ne sert qu'à **recevoir une nouvelle version** : relancer `npm run serve`, ouvrir l'appli sur le même réseau, et un bandeau « Nouvelle version disponible — Mettre à jour » apparaît.

## Sauvegarde

Il n'y a pas de serveur : la sauvegarde est indispensable.

- **Exporter** (Réglages → Sauvegarde) : fichier JSON complet. Sur mobile, la feuille de partage s'ouvre (Fichiers, Drive, mail…) ; sur PC, le fichier est téléchargé.
- **Restaurer** : le fichier est vérifié (structure, valeurs, liens entre comptes, dettes, objectifs) et un aperçu est affiché avant de remplacer les données.
- Un rappel discret apparaît sur l'accueil si aucune sauvegarde n'a été faite depuis 30 jours.

## Fonctionnement

- **Automatisations** : il n'y a pas de tâche de nuit. Les échéances passées sont créées à chaque ouverture de l'appli et à chaque retour au premier plan. Après trois mois sans ouvrir l'appli, trois loyers sont créés (rattrapage). Les week-ends et les 11 jours fériés français sont gérés (jour ouvré suivant pour un prélèvement, précédent pour un salaire).
- **Montants** : toujours en centimes entiers, jamais en nombres à virgule.
- **Code PIN** (facultatif) : haché (PBKDF2-SHA-256 salé) et stocké localement.
- **Données de démo** : Réglages → Données → Charger les données de démo.

## Architecture

```
src/
  domain/   Logique métier pure, sans Svelte ni Dexie (portée du projet PHP, testée)
  data/     IndexedDB (Dexie) : schéma versionné, repository, sauvegarde, démo
  lib/      État de l'appli, routeur (hash), feuilles, toasts, PWA, thème, PIN
  forms/    Formulaires (bottom sheets sur mobile, fenêtres sur PC)
  screens/  Écrans
  ui/       Composants
tests/      Vitest (domaine, stockage, sauvegardes, migrations)
e2e/        Playwright
```

Le schéma IndexedDB est versionné (`src/data/db.ts`) : pour le faire évoluer, **ajouter** une version avec sa migration, ne jamais modifier une version existante.
