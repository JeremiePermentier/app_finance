<script lang="ts">
  import { backupFileName, createBackup, parseBackup } from '../data/backup';
  import { loadDemo } from '../data/demo';
  import ImportPreview from '../forms/ImportPreview.svelte';
  import InstallHelp from '../forms/InstallHelp.svelte';
  import PinForm from '../forms/PinForm.svelte';
  import { DEMO } from '../lib/demo';
  import { formatTimestamp } from '../lib/format';
  import { haptic } from '../lib/haptics';
  import { pwa } from '../lib/pwa.svelte';
  import { sheets } from '../lib/sheet.svelte';
  import { app, repo, type Theme } from '../lib/store.svelte';
  import { toasts } from '../lib/toast.svelte';
  import DisplayInfo from '../ui/DisplayInfo.svelte';
  import Icon from '../ui/Icon.svelte';
  import PageHeader from '../ui/PageHeader.svelte';

  let fileInput = $state<HTMLInputElement>();
  const THEMES: Array<[Theme, string]> = [
    ['auto', 'Auto'],
    ['light', 'Clair'],
    ['dark', 'Sombre'],
  ];
  const size = (bytes: number): string =>
    new Intl.NumberFormat('fr-FR', {
      style: 'unit',
      unit: bytes > 1e6 ? 'megabyte' : 'kilobyte',
      maximumFractionDigits: 1,
    }).format(bytes > 1e6 ? bytes / 1e6 : bytes / 1e3);

  $effect(() => void pwa.refreshStorage());

  async function exportData(): Promise<void> {
    const backup = createBackup(await repo.loadAll(), __APP_VERSION__);
    const name = backupFileName(backup.exportedAt);
    const file = new File([JSON.stringify(backup, null, 2)], name, { type: 'application/json' });
    // Sur mobile : la feuille de partage (Fichiers, Drive, mail…) ; sinon, un téléchargement
    if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ files: [file], title: 'Sauvegarde Finances' });
      } catch (error) {
        if ((error as DOMException).name === 'AbortError') return;
        throw error;
      }
    } else {
      const url = URL.createObjectURL(file);
      const link = Object.assign(document.createElement('a'), { href: url, download: name });
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    await app.markBackedUp();
    haptic();
    toasts.show('Sauvegarde exportée.');
  }

  async function onFile(event: Event): Promise<void> {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const result = parseBackup(await file.text());
    if (!result.ok) {
      toasts.show(result.errors[0] ?? 'Fichier invalide.', { tone: 'error', duration: 6000 });
      console.warn('Import refusé', result.errors);
      return;
    }
    sheets.open('Restaurer une sauvegarde', ImportPreview, {
      backup: result.backup,
      preview: result.preview,
    });
  }

  async function reset(): Promise<void> {
    if (
      !confirm(
        'Effacer toutes les données de cet appareil (comptes, opérations, dettes, objectifs) ? C’est définitif : exporte une sauvegarde avant.',
      )
    )
      return;
    await app.mutate(() => repo.clearData());
    haptic([10, 40, 10]);
    toasts.show('Toutes les données ont été effacées.');
  }

  async function demo(): Promise<void> {
    if (app.data.accounts.length > 0 && !confirm('Remplacer tes données par les données de démonstration ?'))
      return;
    await app.mutate(() => loadDemo(repo, app.today));
    toasts.show('Données de démonstration chargées.');
  }

  async function install(): Promise<void> {
    if (pwa.installEvent) await pwa.install();
    else sheets.open('Installer sur iPhone', InstallHelp, {}, { readOnly: true });
  }

  async function persist(): Promise<void> {
    const granted = await pwa.requestPersistence();
    toasts.show(
      granted
        ? 'Stockage protégé.'
        : 'Le navigateur a refusé pour l’instant (il accepte souvent une fois l’appli installée).',
    );
  }
</script>

<PageHeader title="Réglages" />

{#if DEMO}
  <p class="notice settings-demo">
    <Icon name="eye" size={20} />
    <span>
      Version de démonstration : l'ajout, la modification et la restauration de données sont désactivés.
    </span>
  </p>
{/if}

<div class="stack settings">
  {#if pwa.canInstall}
    <section class="card install-card">
      <Icon name="install" size={28} />
      <div>
        <h2>Installer l'application</h2>
        <p class="help">Plein écran, icône sur l'écran d'accueil, démarrage hors connexion.</p>
      </div>
      <button type="button" class="btn btn-primary" onclick={install}>Installer</button>
    </section>
  {/if}

  <section class="card" aria-labelledby="appearance-title">
    <h2 id="appearance-title" class="kicker">Apparence</h2>
    <div class="segmented" role="radiogroup" aria-label="Thème">
      {#each THEMES as [value, label] (value)}
        <label class:is-active={app.theme === value}>
          <input
            type="radio"
            name="theme"
            {value}
            checked={app.theme === value}
            onchange={() => app.setTheme(value)}
          />
          {label}
        </label>
      {/each}
    </div>
    <label class="switch">
      <input type="checkbox" role="switch" checked={app.hidden} onchange={() => app.toggleHidden()} />
      <span>Masquer les montants</span>
    </label>
  </section>

  <section class="card" aria-labelledby="backup-title">
    <h2 id="backup-title" class="kicker">Sauvegarde</h2>
    <p class="help">
      Tes données ne vivent que sur cet appareil : il n'y a ni serveur ni synchronisation. Exporte-les
      régulièrement (fichier JSON) pour ne rien perdre et pour les retrouver sur un autre appareil.
    </p>
    <p class="help">
      {app.lastBackupAt
        ? `Dernière sauvegarde : ${formatTimestamp(app.lastBackupAt)}.`
        : 'Aucune sauvegarde pour l’instant.'}
    </p>
    <div class="button-row">
      <button type="button" class="btn btn-primary" onclick={exportData}>
        <Icon name="download" size={18} /> Exporter
      </button>
      {#if !DEMO}
        <button type="button" class="btn btn-secondary" onclick={() => fileInput?.click()}>
          <Icon name="upload" size={18} /> Restaurer
        </button>
      {/if}
      <input
        bind:this={fileInput}
        type="file"
        accept="application/json,.json"
        class="visually-hidden"
        tabindex="-1"
        aria-hidden="true"
        onchange={onFile}
        data-testid="import-file"
      />
    </div>
  </section>

  {#if !DEMO}
    <section class="card" aria-labelledby="security-title">
      <h2 id="security-title" class="kicker">Sécurité</h2>
      {#if app.pin}
        <p class="help">Un code PIN est demandé au lancement.</p>
        <button
          type="button"
          class="btn btn-secondary"
          onclick={async () => (await app.setPin(null), toasts.show('Code PIN désactivé.'))}
        >
          Désactiver le code PIN
        </button>
      {:else}
        <p class="help">Protège l'appli par un code à 4–6 chiffres, demandé au lancement.</p>
        <button type="button" class="btn btn-secondary" onclick={() => sheets.open('Code PIN', PinForm)}>
          <Icon name="lock" size={18} /> Activer un code PIN
        </button>
      {/if}
    </section>
  {/if}

  <section class="card" aria-labelledby="storage-title">
    <h2 id="storage-title" class="kicker">Stockage</h2>
    <p>
      {#if pwa.persisted === true}<span class="badge badge--success">Protégé</span> Le navigateur ne videra pas
        ces données de lui-même.
      {:else if pwa.persisted === false}<span class="badge badge--warning">Non protégé</span> Le navigateur peut
        effacer ces données s'il manque de place.
      {:else}État inconnu sur ce navigateur.{/if}
    </p>
    {#if pwa.usage}<p class="help">Espace utilisé : {size(pwa.usage.usage)}.</p>{/if}
    {#if pwa.persisted === false}<button type="button" class="btn btn-secondary" onclick={persist}>
        Protéger le stockage
      </button>{/if}
    {#if pwa.isIos}
      <p class="help">
        Sur iPhone, Safari efface les données des sites non visités depuis 7 jours, sauf pour les applis
        ajoutées à l'écran d'accueil.
      </p>
    {/if}
  </section>

  {#if !DEMO}
    <section class="card" aria-labelledby="data-title">
      <h2 id="data-title" class="kicker">Données</h2>
      <div class="button-row">
        <button type="button" class="btn btn-ghost" onclick={demo}>Charger les données de démo</button>
        <button type="button" class="btn btn-danger-ghost" onclick={reset}>
          <Icon name="trash" size={18} /> Tout effacer
        </button>
      </div>
    </section>
  {/if}

  <section class="card" aria-labelledby="about-title">
    <h2 id="about-title" class="kicker">À propos</h2>
    <p>
      Finances, version <strong data-testid="version">{__APP_VERSION__}</strong>{pwa.standalone
        ? ' · installée'
        : ''}{pwa.offlineReady ? ' · prête hors ligne' : ''}.
    </p>
    <p class="help">
      Une fois installée, l'appli n'a plus besoin du PC qui l'a servie : elle démarre et fonctionne hors
      ligne. Le PC ne sert qu'à recevoir une nouvelle version.
    </p>
    <p class="help">Raccourcis clavier sur PC : <kbd>n</kbd> nouvelle opération, <kbd>/</kbd> rechercher.</p>
    <DisplayInfo />
  </section>
</div>
