<script lang="ts">
  import Icon from '../ui/Icon.svelte';
</script>

<div class="install-help">
  <p>Sur iPhone et iPad, l'installation se fait depuis <strong>Safari</strong> :</p>
  <ol class="install-steps">
    <li>
      <span class="install-figure" aria-hidden="true"><Icon name="share" size={28} /></span>
      <span>Touche le bouton <strong>Partager</strong> en bas de l'écran (en haut sur iPad).</span>
    </li>
    <li>
      <span class="install-figure" aria-hidden="true"><Icon name="plus" size={28} /></span>
      <span>Fais défiler et choisis <strong>Sur l'écran d'accueil</strong>.</span>
    </li>
    <li>
      <span class="install-figure" aria-hidden="true"><Icon name="check" size={28} /></span>
      <span>
        Touche <strong>Ajouter</strong>. L'appli s'ouvre ensuite en plein écran, sans barre Safari, et marche
        hors connexion.
      </span>
    </li>
  </ol>
  <p class="help">
    Important sur iOS : Safari efface les données des sites non ouverts depuis 7 jours. Les applis ajoutées à
    l'écran d'accueil ne sont pas concernées : installe l'appli pour garder tes données, et exporte une
    sauvegarde de temps en temps.
  </p>
</div>
