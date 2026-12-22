// UI-Texte in fünf Sprachen + Anzeige-Labels für die Datensatz-Taxonomie.

export const LANGS = [
  { code: 'en', name: 'English', short: 'EN' },
  { code: 'de', name: 'Deutsch', short: 'DE' },
  { code: 'fr', name: 'Français', short: 'FR' },
  { code: 'pt', name: 'Português', short: 'PT' },
  { code: 'es', name: 'Español', short: 'ES' },
];

export const LANG_CODES = LANGS.map((l) => l.code);

const STRINGS = {
  en: {
    brand: 'Philosopher Quotes',
    shortBrand: 'PhiloQuotes',
    tagline: 'Timeless wisdom in five languages',
    nav: { home: 'Home', explore: 'Explore', authors: 'Authors', favorites: 'Favorites', about: 'About' },
    theme: { switch: 'Switch light/dark', toLight: 'Switch to light mode', toDark: 'Switch to dark mode' },
    language: { label: 'Quote language' },
    actions: {
      copy: 'Copy',
      copied: 'Copied!',
      copyFailed: 'Copy failed',
      favorite: 'Save to favorites',
      unfavorite: 'Remove from favorites',
      allLanguages: 'All languages',
      newQuote: 'Another thought',
      loadingShort: 'Thinking…',
    },
    common: {
      loading: 'Loading…',
      retry: 'Try again',
      loadError: 'Could not load the collection.',
    },
    home: {
      eyebrow: 'Quote of the moment',
      loadingQuote: 'Finding a thought…',
      browseAll: 'Browse collection',
      browseAllHint: 'Search by author, theme or phrase',
      discoverAuthors: 'Discover thinkers',
      discoverAuthorsHint: 'From antiquity to the twentieth century',
      themes: 'Explore by theme',
      statsQuotes: 'Quotes',
      statsAuthors: 'Thinkers',
      statsLangs: 'Languages',
      attribution: 'Public-domain quotations · Curation & translations: Sagius · CC-BY 4.0',
    },
    explore: {
      title: 'Explore the collection',
      subtitle: 'Search thousands of quotations across five languages.',
      searchPlaceholder: 'Search quotes or authors…',
      authorLabel: 'Author',
      schoolLabel: 'School',
      categoryLabel: 'Theme',
      allAuthors: 'All authors',
      allSchools: 'All schools',
      allCategories: 'All themes',
      reset: 'Reset filters',
      loading: 'Loading quotes…',
      loadMore: 'Load more',
      allLoaded: 'You have reached the end of the collection.',
      noResults: 'No quotations found',
      noResultsHint: 'Try a different search term or reset the filters.',
      showing: '{shown} of {total} quotations',
      error: 'The quotations could not be loaded.',
    },
    authors: {
      title: 'Authors',
      subtitle: '160 public-domain thinkers – choose one to read their quotations.',
      searchPlaceholder: 'Search authors…',
      quotesCount: '{count} {unit}',
      quotesUnitOne: 'quote',
      quotesUnitMany: 'quotes',
      noResults: 'No authors match your search.',
      deathPrefix: 'd.',
      bceSuffix: 'BCE',
    },
    favorites: {
      title: 'Favorites',
      subtitle: 'Your saved thoughts – stored only in this browser.',
      clearAll: 'Clear all',
      clearConfirm: 'Remove all favorites?',
      emptyTitle: 'Nothing saved yet',
      emptyHint: 'Tap the star on any quotation to keep it here.',
      emptyCta: 'Explore quotations',
      loading: 'Loading favorites…',
      error: 'Some favorites could not be loaded.',
    },
    about: {
      title: 'About this collection',
      subtitle: 'A quiet reading room for public-domain philosophy.',
      collectionTitle: 'The collection',
      collectionP1:
        'The dataset gathers 4,731 quotations from 160 philosophers whose works are in the public domain (died 1955 or earlier). Every quotation exists in five languages under the same ID.',
      collectionP2:
        'The English texts are the basis; German, French, Portuguese and Spanish are machine translations, partly corrected. When in doubt, compare the languages.',
      licenseTitle: 'Licence & attribution',
      licenseP1:
        'The quotations themselves are in the public domain. Curation, metadata and translations are released under CC-BY 4.0 – attribution: Sagius (sagius.app).',
      licenseP2:
        'This app fetches the dataset from the public repository gmalmeida/philosopher-quotes during installation and serves it entirely locally – no tracking, no cloud, no external scripts.',
      techTitle: 'Technology & privacy',
      techP1:
        'Backend: FastAPI (Python). Frontend: React + Vite. The container runs unprivileged as its own service user; favorites and settings stay in your browser’s localStorage.',
      techP2:
        'Status and dataset version are available at /health; the JSON API (/api/meta, /api/quotes, /api/random, /api/authors, /api/quote/{id}) is open and documented.',
      pwaTitle: 'PWA & HTTPS',
      pwaP1:
        'The interface is a PWA: web app manifest, 192/512/maskable and Apple-touch icons, service worker and offline shell. “Add to Home Screen” works on phones and desktops.',
      pwaP2:
        'Service workers and install prompts require a secure context (HTTPS or localhost). Over LAN http://<IP>:8783 the manifest, icons and iOS web clip work; for full PWA installability put an HTTPS reverse proxy in front.',
      datasetRepo: 'Dataset repository',
      attributionLink: 'Sagius',
      apiHealth: 'Health endpoint',
      version: 'Installed version',
    },
    modal: {
      title: 'The same thought in five languages',
      close: 'Close',
      loading: 'Loading translations…',
      error: 'The translations could not be loaded.',
      current: 'Current',
      machineNote: 'Translations are machine-generated and partly corrected.',
    },
  },
  de: {
    brand: 'Philosopher Quotes',
    shortBrand: 'PhiloQuotes',
    tagline: 'Zeitlose Weisheit in fünf Sprachen',
    nav: { home: 'Start', explore: 'Entdecken', authors: 'Autoren', favorites: 'Favoriten', about: 'Über' },
    theme: { switch: 'Hell/Dunkel umschalten', toLight: 'Zum hellen Modus wechseln', toDark: 'Zum dunklen Modus wechseln' },
    language: { label: 'Zitatsprache' },
    actions: {
      copy: 'Kopieren',
      copied: 'Kopiert!',
      copyFailed: 'Kopieren fehlgeschlagen',
      favorite: 'Zu Favoriten hinzufügen',
      unfavorite: 'Aus Favoriten entfernen',
      allLanguages: 'Alle Sprachen',
      newQuote: 'Neuer Gedanke',
      loadingShort: 'Denke nach…',
    },
    common: {
      loading: 'Lädt…',
      retry: 'Erneut versuchen',
      loadError: 'Die Sammlung konnte nicht geladen werden.',
    },
    home: {
      eyebrow: 'Zitat des Augenblicks',
      loadingQuote: 'Suche einen Gedanken…',
      browseAll: 'Sammlung durchsuchen',
      browseAllHint: 'Nach Autor, Thema oder Stichwort suchen',
      discoverAuthors: 'Denker entdecken',
      discoverAuthorsHint: 'Von der Antike bis ins 20. Jahrhundert',
      themes: 'Nach Thema stöbern',
      statsQuotes: 'Zitate',
      statsAuthors: 'Denker',
      statsLangs: 'Sprachen',
      attribution: 'Gemeinfreie Zitate · Kuratierung & Übersetzungen: Sagius · CC-BY 4.0',
    },
    explore: {
      title: 'Die Sammlung entdecken',
      subtitle: 'Tausende Zitate in fünf Sprachen durchsuchen.',
      searchPlaceholder: 'Zitate oder Autoren suchen…',
      authorLabel: 'Autor',
      schoolLabel: 'Schule',
      categoryLabel: 'Thema',
      allAuthors: 'Alle Autoren',
      allSchools: 'Alle Schulen',
      allCategories: 'Alle Themen',
      reset: 'Filter zurücksetzen',
      loading: 'Zitate werden geladen…',
      loadMore: 'Mehr laden',
      allLoaded: 'Du hast das Ende der Sammlung erreicht.',
      noResults: 'Keine Zitate gefunden',
      noResultsHint: 'Versuche einen anderen Suchbegriff oder setze die Filter zurück.',
      showing: '{shown} von {total} Zitaten',
      error: 'Die Zitate konnten nicht geladen werden.',
    },
    authors: {
      title: 'Autoren',
      subtitle: '160 gemeinfreie Denker – wähle einen, um seine Zitate zu lesen.',
      searchPlaceholder: 'Autoren suchen…',
      quotesCount: '{count} {unit}',
      quotesUnitOne: 'Zitat',
      quotesUnitMany: 'Zitate',
      noResults: 'Keine Autoren passen zur Suche.',
      deathPrefix: '†',
      bceSuffix: 'v. Chr.',
    },
    favorites: {
      title: 'Favoriten',
      subtitle: 'Deine gespeicherten Gedanken – nur in diesem Browser abgelegt.',
      clearAll: 'Alle entfernen',
      clearConfirm: 'Wirklich alle Favoriten entfernen?',
      emptyTitle: 'Noch nichts gespeichert',
      emptyHint: 'Tippe auf den Stern bei einem Zitat, um es hier zu behalten.',
      emptyCta: 'Zitate entdecken',
      loading: 'Favoriten werden geladen…',
      error: 'Einige Favoriten konnten nicht geladen werden.',
    },
    about: {
      title: 'Über diese Sammlung',
      subtitle: 'Ein ruhiger Lesesaal für gemeinfreie Philosophie.',
      collectionTitle: 'Die Sammlung',
      collectionP1:
        'Der Datensatz versammelt 4.731 Zitate von 160 Philosophen, deren Werke gemeinfrei sind (Todesjahr 1955 oder früher). Jedes Zitat existiert unter derselben ID in fünf Sprachen.',
      collectionP2:
        'Die englischen Texte sind die Ausgangsbasis; Deutsch, Französisch, Portugiesisch und Spanisch sind maschinell übersetzt und teilweise nachkorrigiert. Im Zweifel lohnt sich der Vergleich der Sprachen.',
      licenseTitle: 'Lizenz & Attribution',
      licenseP1:
        'Die Zitate selbst sind gemeinfrei. Kuratierung, Metadaten und Übersetzungen stehen unter CC-BY 4.0 – Attribution: Sagius (sagius.app).',
      licenseP2:
        'Diese App lädt den Datensatz bei der Installation aus dem öffentlichen Repository gmalmeida/philosopher-quotes und zeigt ihn rein lokal an – kein Tracking, keine Cloud, keine externen Skripte.',
      techTitle: 'Technik & Datenschutz',
      techP1:
        'Backend: FastAPI (Python). Frontend: React + Vite. Der Container läuft unprivilegiert als eigener Dienstbenutzer; Favoriten und Einstellungen bleiben im localStorage des Browsers.',
      techP2:
        'Status und Datensatz-Version stehen unter /health bereit; die JSON-API (/api/meta, /api/quotes, /api/random, /api/authors, /api/quote/{id}) ist offen und dokumentiert.',
      pwaTitle: 'PWA & HTTPS',
      pwaP1:
        'Die Oberfläche ist als PWA gebaut: Web-App-Manifest, Icons (192/512/maskable, Apple-Touch), Service Worker und Offline-Shell. „Zum Home-Bildschirm hinzufügen“ funktioniert auf Handy und Desktop.',
      pwaP2:
        'Service Worker und Installations-Prompt brauchen einen Secure Context (HTTPS oder localhost). Im LAN per http://<IP>:8783 funktionieren Manifest, Icons und der iOS-Web-Clip; für volle PWA-Installierbarkeit einen HTTPS-Reverse-Proxy davor setzen.',
      datasetRepo: 'Datensatz-Repository',
      attributionLink: 'Sagius',
      apiHealth: 'Health-Endpunkt',
      version: 'Installierte Version',
    },
    modal: {
      title: 'Derselbe Gedanke in fünf Sprachen',
      close: 'Schließen',
      loading: 'Übersetzungen werden geladen…',
      error: 'Die Übersetzungen konnten nicht geladen werden.',
      current: 'Aktuell',
      machineNote: 'Übersetzungen sind maschinell erzeugt und teilweise nachkorrigiert.',
    },
  },
  fr: {
    brand: 'Philosopher Quotes',
    shortBrand: 'PhiloQuotes',
    tagline: 'Sagesse intemporelle en cinq langues',
    nav: { home: 'Accueil', explore: 'Explorer', authors: 'Auteurs', favorites: 'Favoris', about: 'Infos' },
    theme: { switch: 'Basculer clair/sombre', toLight: 'Passer en mode clair', toDark: 'Passer en mode sombre' },
    language: { label: 'Langue des citations' },
    actions: {
      copy: 'Copier',
      copied: 'Copié !',
      copyFailed: 'Échec de la copie',
      favorite: 'Ajouter aux favoris',
      unfavorite: 'Retirer des favoris',
      allLanguages: 'Toutes les langues',
      newQuote: 'Nouvelle pensée',
      loadingShort: 'Réflexion…',
    },
    common: {
      loading: 'Chargement…',
      retry: 'Réessayer',
      loadError: 'Impossible de charger la collection.',
    },
    home: {
      eyebrow: 'Citation du moment',
      loadingQuote: 'Recherche d’une pensée…',
      browseAll: 'Parcourir la collection',
      browseAllHint: 'Rechercher par auteur, thème ou mot-clé',
      discoverAuthors: 'Découvrir les penseurs',
      discoverAuthorsHint: 'De l’Antiquité au XXe siècle',
      themes: 'Explorer par thème',
      statsQuotes: 'Citations',
      statsAuthors: 'Penseurs',
      statsLangs: 'Langues',
      attribution: 'Citations du domaine public · Curatelle et traductions : Sagius · CC-BY 4.0',
    },
    explore: {
      title: 'Explorer la collection',
      subtitle: 'Recherchez des milliers de citations en cinq langues.',
      searchPlaceholder: 'Rechercher des citations ou des auteurs…',
      authorLabel: 'Auteur',
      schoolLabel: 'École',
      categoryLabel: 'Thème',
      allAuthors: 'Tous les auteurs',
      allSchools: 'Toutes les écoles',
      allCategories: 'Tous les thèmes',
      reset: 'Réinitialiser les filtres',
      loading: 'Chargement des citations…',
      loadMore: 'Charger plus',
      allLoaded: 'Vous avez atteint la fin de la collection.',
      noResults: 'Aucune citation trouvée',
      noResultsHint: 'Essayez un autre terme ou réinitialisez les filtres.',
      showing: '{shown} sur {total} citations',
      error: 'Les citations n’ont pas pu être chargées.',
    },
    authors: {
      title: 'Auteurs',
      subtitle: '160 penseurs du domaine public – choisissez-en un pour lire ses citations.',
      searchPlaceholder: 'Rechercher un auteur…',
      quotesCount: '{count} {unit}',
      quotesUnitOne: 'citation',
      quotesUnitMany: 'citations',
      noResults: 'Aucun auteur ne correspond à la recherche.',
      deathPrefix: '†',
      bceSuffix: 'av. J.-C.',
    },
    favorites: {
      title: 'Favoris',
      subtitle: 'Vos pensées enregistrées – stockées uniquement dans ce navigateur.',
      clearAll: 'Tout effacer',
      clearConfirm: 'Supprimer tous les favoris ?',
      emptyTitle: 'Rien d’enregistré pour l’instant',
      emptyHint: 'Touchez l’étoile d’une citation pour la conserver ici.',
      emptyCta: 'Explorer les citations',
      loading: 'Chargement des favoris…',
      error: 'Certains favoris n’ont pas pu être chargés.',
    },
    about: {
      title: 'À propos de cette collection',
      subtitle: 'Une salle de lecture paisible pour la philosophie du domaine public.',
      collectionTitle: 'La collection',
      collectionP1:
        'Le jeu de données réunit 4 731 citations de 160 philosophes dont les œuvres sont dans le domaine public (décès en 1955 ou avant). Chaque citation existe en cinq langues sous le même identifiant.',
      collectionP2:
        'Les textes anglais servent de base ; l’allemand, le français, le portugais et l’espagnol sont des traductions automatiques, partiellement corrigées. En cas de doute, comparez les langues.',
      licenseTitle: 'Licence et attribution',
      licenseP1:
        'Les citations elles-mêmes sont dans le domaine public. La curation, les métadonnées et les traductions sont publiées sous CC-BY 4.0 – attribution : Sagius (sagius.app).',
      licenseP2:
        'Cette application récupère le jeu de données depuis le dépôt public gmalmeida/philosopher-quotes lors de l’installation et le sert entièrement en local – sans suivi, sans cloud, sans scripts externes.',
      techTitle: 'Technique et confidentialité',
      techP1:
        'Backend : FastAPI (Python). Frontend : React + Vite. Le conteneur s’exécute sans privilèges sous son propre utilisateur ; les favoris et réglages restent dans le localStorage du navigateur.',
      techP2:
        'L’état et la version du jeu de données sont disponibles sur /health ; l’API JSON (/api/meta, /api/quotes, /api/random, /api/authors, /api/quote/{id}) est ouverte et documentée.',
      pwaTitle: 'PWA et HTTPS',
      pwaP1:
        'L’interface est une PWA : manifeste web, icônes 192/512/maskable et Apple-touch, service worker et coque hors ligne. « Ajouter à l’écran d’accueil » fonctionne sur mobile et bureau.',
      pwaP2:
        'Les service workers et l’invite d’installation exigent un contexte sécurisé (HTTPS ou localhost). Sur le LAN en http://<IP>:8783, le manifeste, les icônes et le clip web iOS fonctionnent ; pour une installabilité PWA complète, placez un reverse proxy HTTPS devant.',
      datasetRepo: 'Dépôt du jeu de données',
      attributionLink: 'Sagius',
      apiHealth: 'Point de contrôle',
      version: 'Version installée',
    },
    modal: {
      title: 'La même pensée en cinq langues',
      close: 'Fermer',
      loading: 'Chargement des traductions…',
      error: 'Les traductions n’ont pas pu être chargées.',
      current: 'Actuelle',
      machineNote: 'Les traductions sont générées automatiquement et partiellement corrigées.',
    },
  },
  pt: {
    brand: 'Philosopher Quotes',
    shortBrand: 'PhiloQuotes',
    tagline: 'Sabedoria atemporal em cinco línguas',
    nav: { home: 'Início', explore: 'Explorar', authors: 'Autores', favorites: 'Favoritos', about: 'Sobre' },
    theme: { switch: 'Alternar claro/escuro', toLight: 'Mudar para modo claro', toDark: 'Mudar para modo escuro' },
    language: { label: 'Idioma das citações' },
    actions: {
      copy: 'Copiar',
      copied: 'Copiado!',
      copyFailed: 'Falha ao copiar',
      favorite: 'Adicionar aos favoritos',
      unfavorite: 'Remover dos favoritos',
      allLanguages: 'Todos os idiomas',
      newQuote: 'Novo pensamento',
      loadingShort: 'Pensando…',
    },
    common: {
      loading: 'Carregando…',
      retry: 'Tentar novamente',
      loadError: 'Não foi possível carregar a coleção.',
    },
    home: {
      eyebrow: 'Citação do momento',
      loadingQuote: 'Procurando um pensamento…',
      browseAll: 'Explorar a coleção',
      browseAllHint: 'Buscar por autor, tema ou frase',
      discoverAuthors: 'Conhecer os pensadores',
      discoverAuthorsHint: 'Da antiguidade ao século XX',
      themes: 'Explorar por tema',
      statsQuotes: 'Citações',
      statsAuthors: 'Pensadores',
      statsLangs: 'Idiomas',
      attribution: 'Citações em domínio público · Curadoria e traduções: Sagius · CC-BY 4.0',
    },
    explore: {
      title: 'Explorar a coleção',
      subtitle: 'Pesquise milhares de citações em cinco idiomas.',
      searchPlaceholder: 'Buscar citações ou autores…',
      authorLabel: 'Autor',
      schoolLabel: 'Escola',
      categoryLabel: 'Tema',
      allAuthors: 'Todos os autores',
      allSchools: 'Todas as escolas',
      allCategories: 'Todos os temas',
      reset: 'Limpar filtros',
      loading: 'Carregando citações…',
      loadMore: 'Carregar mais',
      allLoaded: 'Você chegou ao fim da coleção.',
      noResults: 'Nenhuma citação encontrada',
      noResultsHint: 'Tente outro termo ou limpe os filtros.',
      showing: '{shown} de {total} citações',
      error: 'Não foi possível carregar as citações.',
    },
    authors: {
      title: 'Autores',
      subtitle: '160 pensadores em domínio público – escolha um para ler suas citações.',
      searchPlaceholder: 'Buscar autores…',
      quotesCount: '{count} {unit}',
      quotesUnitOne: 'citação',
      quotesUnitMany: 'citações',
      noResults: 'Nenhum autor corresponde à busca.',
      deathPrefix: '†',
      bceSuffix: 'a.C.',
    },
    favorites: {
      title: 'Favoritos',
      subtitle: 'Seus pensamentos salvos – guardados apenas neste navegador.',
      clearAll: 'Limpar tudo',
      clearConfirm: 'Remover todos os favoritos?',
      emptyTitle: 'Nada salvo ainda',
      emptyHint: 'Toque na estrela de uma citação para guardá-la aqui.',
      emptyCta: 'Explorar citações',
      loading: 'Carregando favoritos…',
      error: 'Alguns favoritos não puderam ser carregados.',
    },
    about: {
      title: 'Sobre esta coleção',
      subtitle: 'Uma sala de leitura tranquila para filosofia em domínio público.',
      collectionTitle: 'A coleção',
      collectionP1:
        'O conjunto reúne 4.731 citações de 160 filósofos cujas obras estão em domínio público (falecidos em 1955 ou antes). Cada citação existe em cinco idiomas sob o mesmo ID.',
      collectionP2:
        'Os textos em inglês são a base; alemão, francês, português e espanhol são traduções automáticas, parcialmente corrigidas. Na dúvida, compare os idiomas.',
      licenseTitle: 'Licença e atribuição',
      licenseP1:
        'As citações em si estão em domínio público. Curadoria, metadados e traduções são publicados sob CC-BY 4.0 – atribuição: Sagius (sagius.app).',
      licenseP2:
        'Este aplicativo baixa o conjunto do repositório público gmalmeida/philosopher-quotes durante a instalação e o serve totalmente localmente – sem rastreamento, sem nuvem, sem scripts externos.',
      techTitle: 'Tecnologia e privacidade',
      techP1:
        'Backend: FastAPI (Python). Frontend: React + Vite. O contêiner roda sem privilégios como usuário próprio; favoritos e configurações ficam no localStorage do navegador.',
      techP2:
        'Status e versão do conjunto estão disponíveis em /health; a API JSON (/api/meta, /api/quotes, /api/random, /api/authors, /api/quote/{id}) é aberta e documentada.',
      pwaTitle: 'PWA e HTTPS',
      pwaP1:
        'A interface é uma PWA: manifesto web, ícones 192/512/maskable e Apple-touch, service worker e shell offline. “Adicionar à tela inicial” funciona em celulares e desktops.',
      pwaP2:
        'Service workers e o aviso de instalação exigem contexto seguro (HTTPS ou localhost). Na LAN via http://<IP>:8783, manifesto, ícones e o clipe web do iOS funcionam; para instalabilidade PWA completa, coloque um proxy reverso HTTPS na frente.',
      datasetRepo: 'Repositório do conjunto',
      attributionLink: 'Sagius',
      apiHealth: 'Endpoint de saúde',
      version: 'Versão instalada',
    },
    modal: {
      title: 'O mesmo pensamento em cinco idiomas',
      close: 'Fechar',
      loading: 'Carregando traduções…',
      error: 'Não foi possível carregar as traduções.',
      current: 'Atual',
      machineNote: 'As traduções são geradas automaticamente e parcialmente corrigidas.',
    },
  },
  es: {
    brand: 'Philosopher Quotes',
    shortBrand: 'PhiloQuotes',
    tagline: 'Sabiduría atemporal en cinco idiomas',
    nav: { home: 'Inicio', explore: 'Explorar', authors: 'Autores', favorites: 'Favoritos', about: 'Acerca' },
    theme: { switch: 'Cambiar claro/oscuro', toLight: 'Cambiar a modo claro', toDark: 'Cambiar a modo oscuro' },
    language: { label: 'Idioma de las citas' },
    actions: {
      copy: 'Copiar',
      copied: '¡Copiado!',
      copyFailed: 'Error al copiar',
      favorite: 'Añadir a favoritos',
      unfavorite: 'Quitar de favoritos',
      allLanguages: 'Todos los idiomas',
      newQuote: 'Otro pensamiento',
      loadingShort: 'Pensando…',
    },
    common: {
      loading: 'Cargando…',
      retry: 'Reintentar',
      loadError: 'No se pudo cargar la colección.',
    },
    home: {
      eyebrow: 'Cita del momento',
      loadingQuote: 'Buscando un pensamiento…',
      browseAll: 'Explorar la colección',
      browseAllHint: 'Buscar por autor, tema o frase',
      discoverAuthors: 'Descubrir pensadores',
      discoverAuthorsHint: 'De la antigüedad al siglo XX',
      themes: 'Explorar por tema',
      statsQuotes: 'Citas',
      statsAuthors: 'Pensadores',
      statsLangs: 'Idiomas',
      attribution: 'Citas de dominio público · Curaduría y traducciones: Sagius · CC-BY 4.0',
    },
    explore: {
      title: 'Explorar la colección',
      subtitle: 'Busca miles de citas en cinco idiomas.',
      searchPlaceholder: 'Buscar citas o autores…',
      authorLabel: 'Autor',
      schoolLabel: 'Escuela',
      categoryLabel: 'Tema',
      allAuthors: 'Todos los autores',
      allSchools: 'Todas las escuelas',
      allCategories: 'Todos los temas',
      reset: 'Restablecer filtros',
      loading: 'Cargando citas…',
      loadMore: 'Cargar más',
      allLoaded: 'Has llegado al final de la colección.',
      noResults: 'No se encontraron citas',
      noResultsHint: 'Prueba otro término o restablece los filtros.',
      showing: '{shown} de {total} citas',
      error: 'No se pudieron cargar las citas.',
    },
    authors: {
      title: 'Autores',
      subtitle: '160 pensadores de dominio público: elige uno para leer sus citas.',
      searchPlaceholder: 'Buscar autores…',
      quotesCount: '{count} {unit}',
      quotesUnitOne: 'cita',
      quotesUnitMany: 'citas',
      noResults: 'Ningún autor coincide con la búsqueda.',
      deathPrefix: '†',
      bceSuffix: 'a. C.',
    },
    favorites: {
      title: 'Favoritos',
      subtitle: 'Tus pensamientos guardados: solo en este navegador.',
      clearAll: 'Borrar todo',
      clearConfirm: '¿Quitar todos los favoritos?',
      emptyTitle: 'Aún no hay nada guardado',
      emptyHint: 'Toca la estrella de una cita para conservarla aquí.',
      emptyCta: 'Explorar citas',
      loading: 'Cargando favoritos…',
      error: 'Algunos favoritos no se pudieron cargar.',
    },
    about: {
      title: 'Acerca de esta colección',
      subtitle: 'Una sala de lectura tranquila para la filosofía de dominio público.',
      collectionTitle: 'La colección',
      collectionP1:
        'El conjunto reúne 4.731 citas de 160 filósofos cuyas obras son de dominio público (fallecidos en 1955 o antes). Cada cita existe en cinco idiomas con el mismo ID.',
      collectionP2:
        'Los textos en inglés son la base; alemán, francés, portugués y español son traducciones automáticas, corregidas en parte. En caso de duda, compara los idiomas.',
      licenseTitle: 'Licencia y atribución',
      licenseP1:
        'Las citas en sí son de dominio público. La curaduría, los metadatos y las traducciones se publican bajo CC-BY 4.0: atribución a Sagius (sagius.app).',
      licenseP2:
        'Esta aplicación descarga el conjunto del repositorio público gmalmeida/philosopher-quotes durante la instalación y lo sirve totalmente en local: sin rastreo, sin nube, sin scripts externos.',
      techTitle: 'Tecnología y privacidad',
      techP1:
        'Backend: FastAPI (Python). Frontend: React + Vite. El contenedor se ejecuta sin privilegios con su propio usuario; los favoritos y ajustes permanecen en el localStorage del navegador.',
      techP2:
        'El estado y la versión del conjunto están disponibles en /health; la API JSON (/api/meta, /api/quotes, /api/random, /api/authors, /api/quote/{id}) es abierta y está documentada.',
      pwaTitle: 'PWA y HTTPS',
      pwaP1:
        'La interfaz es una PWA: manifiesto web, iconos 192/512/maskable y Apple-touch, service worker y shell sin conexión. «Añadir a la pantalla de inicio» funciona en móviles y escritorio.',
      pwaP2:
        'Los service workers y el aviso de instalación requieren un contexto seguro (HTTPS o localhost). En la LAN por http://<IP>:8783 funcionan el manifiesto, los iconos y el clip web de iOS; para una instalabilidad PWA completa, coloca un proxy inverso HTTPS delante.',
      datasetRepo: 'Repositorio del conjunto',
      attributionLink: 'Sagius',
      apiHealth: 'Endpoint de salud',
      version: 'Versión instalada',
    },
    modal: {
      title: 'El mismo pensamiento en cinco idiomas',
      close: 'Cerrar',
      loading: 'Cargando traducciones…',
      error: 'No se pudieron cargar las traducciones.',
      current: 'Actual',
      machineNote: 'Las traducciones son generadas automáticamente y corregidas en parte.',
    },
  },
};

export function translate(lang, key, vars) {
  const table = STRINGS[lang] || STRINGS.en;
  const parts = key.split('.');
  let value = table;
  for (const part of parts) value = value && value[part];
  if (typeof value !== 'string') {
    let fallback = STRINGS.en;
    for (const part of parts) fallback = fallback && fallback[part];
    value = typeof fallback === 'string' ? fallback : key;
  }
  if (!vars) return value;
  return value.replace(/\{(\w+)\}/g, (_, name) => (vars[name] !== undefined ? String(vars[name]) : `{${name}}`));
}

// ── Taxonomie-Labels ────────────────────────────────────────────────────────
// Jede Zeile: [en, de, fr, pt, es]
const SCHOOL_LABELS = {
  absurdism: ['Absurdism', 'Absurdismus', 'Absurdisme', 'Absurdismo', 'Absurdismo'],
  aestheticism: ['Aestheticism', 'Ästhetizismus', 'Esthétisme', 'Esteticismo', 'Esteticismo'],
  analyticPhilosophy: ['Analytic philosophy', 'Analytische Philosophie', 'Philosophie analytique', 'Filosofia analítica', 'Filosofía analítica'],
  ancientGreek: ['Ancient Greek', 'Antike griechische Philosophie', 'Philosophie grecque antique', 'Filosofia grega antiga', 'Filosofía griega antigua'],
  christianThought: ['Christian thought', 'Christliches Denken', 'Pensée chrétienne', 'Pensamento cristão', 'Pensamiento cristiano'],
  confucianism: ['Confucianism', 'Konfuzianismus', 'Confucianisme', 'Confucionismo', 'Confucianismo'],
  empiricism: ['Empiricism', 'Empirismus', 'Empirisme', 'Empirismo', 'Empirismo'],
  enlightenment: ['Enlightenment', 'Aufklärung', 'Lumières', 'Iluminismo', 'Ilustración'],
  epicureanism: ['Epicureanism', 'Epikureismus', 'Épicurisme', 'Epicurismo', 'Epicureísmo'],
  existentialism: ['Existentialism', 'Existenzialismus', 'Existentialisme', 'Existencialismo', 'Existencialismo'],
  germanIdealism: ['German idealism', 'Deutscher Idealismus', 'Idéalisme allemand', 'Idealismo alemão', 'Idealismo alemán'],
  humanism: ['Humanism', 'Humanismus', 'Humanisme', 'Humanismo', 'Humanismo'],
  indianMysticism: ['Indian mysticism', 'Indische Mystik', 'Mysticisme indien', 'Misticismo indiano', 'Misticismo indio'],
  islamicPhilosophy: ['Islamic philosophy', 'Islamische Philosophie', 'Philosophie islamique', 'Filosofia islâmica', 'Filosofía islámica'],
  liquidModernity: ['Liquid modernity', 'Flüssige Moderne', 'Modernité liquide', 'Modernidade líquida', 'Modernidad líquida'],
  mahayanaBuddhism: ['Mahayana Buddhism', 'Mahayana-Buddhismus', 'Bouddhisme mahayana', 'Budismo mahayana', 'Budismo mahayana'],
  marxism: ['Marxism', 'Marxismus', 'Marxisme', 'Marxismo', 'Marxismo'],
  neoplatonism: ['Neoplatonism', 'Neuplatonismus', 'Néoplatonisme', 'Neoplatonismo', 'Neoplatonismo'],
  phenomenology: ['Phenomenology', 'Phänomenologie', 'Phénoménologie', 'Fenomenologia', 'Fenomenología'],
  philosophyOfScience: ['Philosophy of science', 'Wissenschaftsphilosophie', 'Philosophie des sciences', 'Filosofia da ciência', 'Filosofía de la ciencia'],
  politicalPhilosophy: ['Political philosophy', 'Politische Philosophie', 'Philosophie politique', 'Filosofia política', 'Filosofía política'],
  pragmatism: ['Pragmatism', 'Pragmatismus', 'Pragmatisme', 'Pragmatismo', 'Pragmatismo'],
  preSocratic: ['Pre-Socratic', 'Vorsokratiker', 'Présocratiques', 'Pré-socráticos', 'Presocráticos'],
  psychoanalysis: ['Psychoanalysis', 'Psychoanalyse', 'Psychanalyse', 'Psicanálise', 'Psicoanálisis'],
  rationalism: ['Rationalism', 'Rationalismus', 'Rationalisme', 'Racionalismo', 'Racionalismo'],
  rationalistPantheism: ['Rationalist pantheism', 'Rationalistischer Pantheismus', 'Panthéisme rationaliste', 'Panteísmo racionalista', 'Panteísmo racionalista'],
  scholasticism: ['Scholasticism', 'Scholastik', 'Scolastique', 'Escolástica', 'Escolástica'],
  stoicism: ['Stoicism', 'Stoizismus', 'Stoïcisme', 'Estoicismo', 'Estoicismo'],
  sufism: ['Sufism', 'Sufismus', 'Soufisme', 'Sufismo', 'Sufismo'],
  taoism: ['Taoism', 'Taoismus', 'Taoïsme', 'Taoísmo', 'Taoísmo'],
  transcendentalism: ['Transcendentalism', 'Transzendentalismus', 'Transcendantalisme', 'Transcendentalismo', 'Trascendentalismo'],
};

const CATEGORY_LABELS = {
  confidence: ['Confidence', 'Selbstvertrauen', 'Confiance', 'Confiança', 'Confianza'],
  courage: ['Courage', 'Mut', 'Courage', 'Coragem', 'Coraje'],
  dream: ['Dream', 'Traum', 'Rêve', 'Sonho', 'Sueño'],
  equality: ['Equality', 'Gleichheit', 'Égalité', 'Igualdade', 'Igualdad'],
  experience: ['Experience', 'Erfahrung', 'Expérience', 'Experiência', 'Experiencia'],
  inspiring: ['Inspiring', 'Inspirierend', 'Inspirant', 'Inspirador', 'Inspirador'],
  journey: ['Journey', 'Reise', 'Voyage', 'Jornada', 'Viaje'],
  leadership: ['Leadership', 'Führung', 'Leadership', 'Liderança', 'Liderazgo'],
  learning: ['Learning', 'Lernen', 'Apprentissage', 'Aprendizado', 'Aprendizaje'],
  opportunity: ['Opportunity', 'Gelegenheit', 'Opportunité', 'Oportunidade', 'Oportunidad'],
  parenting: ['Parenting', 'Elternschaft', 'Parentalité', 'Parentalidade', 'Crianza'],
  peace: ['Peace', 'Frieden', 'Paix', 'Paz', 'Paz'],
  positive: ['Positive', 'Positiv', 'Positif', 'Positivo', 'Positivo'],
  strength: ['Strength', 'Stärke', 'Force', 'Força', 'Fortaleza'],
  success: ['Success', 'Erfolg', 'Succès', 'Sucesso', 'Éxito'],
  uplifting: ['Uplifting', 'Erhebend', 'Édifiant', 'Edificante', 'Edificante'],
  women: ['Women', 'Frauen', 'Femmes', 'Mulheres', 'Mujeres'],
};

const LANG_INDEX = { en: 0, de: 1, fr: 2, pt: 3, es: 4 };

export function prettifyKey(key) {
  return String(key || '')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/^./, (c) => c.toUpperCase());
}

function taxonomyLabel(table, key, lang) {
  const row = table[key];
  if (row) {
    const idx = LANG_INDEX[lang] ?? 0;
    return row[idx] || row[0];
  }
  return prettifyKey(key);
}

export const schoolLabel = (key, lang) => taxonomyLabel(SCHOOL_LABELS, key, lang);
export const categoryLabel = (key, lang) => taxonomyLabel(CATEGORY_LABELS, key, lang);

export function quoteCountLabel(lang, count, t) {
  const one = translate(lang, 'authors.quotesUnitOne');
  const many = translate(lang, 'authors.quotesUnitMany');
  return t('authors.quotesCount', { count, unit: count === 1 ? one : many });
}

export function formatDeathYear(year, lang, t) {
  if (year === null || year === undefined || year === '') return '';
  const numeric = Number(year);
  if (!Number.isFinite(numeric)) return '';
  if (numeric < 0) {
    const abs = Math.abs(numeric);
    if (lang === 'de') return `${abs} v. Chr.`;
    return `${abs} ${t('authors.bceSuffix')}`;
  }
  return `${t('authors.deathPrefix')} ${numeric}`;
}

export function initials(name) {
  const parts = String(name || '')
    .replace(/[^\p{L}\p{N}\s.-]/gu, '')
    .split(/[\s.-]+/)
    .filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function detectLang() {
  try {
    const stored = window.localStorage.getItem('pq.lang');
    if (stored && LANG_CODES.includes(stored)) return stored;
  } catch {
    /* localStorage kann blockiert sein */
  }
  const candidates = [navigator.language, ...(navigator.languages || [])].filter(Boolean);
  for (const candidate of candidates) {
    const code = String(candidate).toLowerCase().split('-')[0];
    if (LANG_CODES.includes(code)) return code;
  }
  return 'en';
}

export function detectTheme() {
  try {
    const stored = window.localStorage.getItem('pq.theme');
    if (stored === 'light' || stored === 'dark') return stored;
  } catch {
    /* ignorieren */
  }
  return 'dark';
}
