import { LanguageId } from '../types/browser';

export interface TranslationBundle {
  newTab: string;
  incognitoTab: string;
  searchOrUrl: string;
  back: string;
  forward: string;
  refresh: string;
  home: string;
  tabTree: string;
  aiChat: string;
  bookmarks: string;
  history: string;
  downloads: string;
  notes: string;
  privacy: string;
  settings: string;
  customize: string;
  incognitoActive: string;
  goodMorning: string;
  goodAfternoon: string;
  goodEvening: string;
  quickShortcuts: string;
  addShortcut: string;
  continueBrowsing: string;
  dailyBrief: string;
  gridLayout: string;
  listLayout: string;
  pageStyle: string;
  wallpaper: string;
  uploadBackground: string;
  save: string;
  cancel: string;
  clearAll: string;
  openInNewTab: string;
  siteSettings: string;
}

const TRANSLATIONS: Record<LanguageId, TranslationBundle> = {
  en: {
    newTab: 'New Tab',
    incognitoTab: 'Private Tab',
    searchOrUrl: 'Search with DuckDuckGo or enter URL',
    back: 'Back',
    forward: 'Forward',
    refresh: 'Refresh',
    home: 'Home',
    tabTree: 'Tab Tree',
    aiChat: 'AI Chat',
    bookmarks: 'Bookmarks',
    history: 'History',
    downloads: 'Downloads',
    notes: 'Notes',
    privacy: 'Privacy',
    settings: 'Settings',
    customize: 'Customize',
    incognitoActive: 'Private Mode',
    goodMorning: 'Good morning',
    goodAfternoon: 'Good afternoon',
    goodEvening: 'Good evening',
    quickShortcuts: 'Favorite Websites',
    addShortcut: 'Add Shortcut',
    continueBrowsing: 'Recent Activity',
    dailyBrief: 'Workspace Overview',
    gridLayout: 'Grid',
    listLayout: 'List',
    pageStyle: 'Page Style',
    wallpaper: 'Wallpaper',
    uploadBackground: 'Upload Background',
    save: 'Save',
    cancel: 'Cancel',
    clearAll: 'Clear All',
    openInNewTab: 'Open in New Tab',
    siteSettings: 'Site Settings',
  },
  es: {
    newTab: 'Nueva pestaña',
    incognitoTab: 'Pestaña privada',
    searchOrUrl: 'Buscar en la web o escribir URL',
    back: 'Atrás',
    forward: 'Adelante',
    refresh: 'Recargar',
    home: 'Inicio',
    tabTree: 'Árbol de pestañas',
    aiChat: 'Chat con IA',
    bookmarks: 'Marcadores',
    history: 'Historial',
    downloads: 'Descargas',
    notes: 'Notas',
    privacy: 'Privacidad',
    settings: 'Configuración',
    customize: 'Personalizar',
    incognitoActive: 'Modo Privado',
    goodMorning: 'Buenos días',
    goodAfternoon: 'Buenas tardes',
    goodEvening: 'Buenas noches',
    quickShortcuts: 'Sitios favoritos',
    addShortcut: 'Añadir acceso',
    continueBrowsing: 'Actividad reciente',
    dailyBrief: 'Resumen del espacio',
    gridLayout: 'Cuadrícula',
    listLayout: 'Lista',
    pageStyle: 'Estilo de página',
    wallpaper: 'Fondo de pantalla',
    uploadBackground: 'Subir fondo',
    save: 'Guardar',
    cancel: 'Cancelar',
    clearAll: 'Borrar todo',
    openInNewTab: 'Abrir en nueva pestaña',
    siteSettings: 'Ajustes del sitio',
  },
  fr: {
    newTab: 'Nouvel onglet',
    incognitoTab: 'Onglet privé',
    searchOrUrl: 'Rechercher ou saisir une URL',
    back: 'Précédent',
    forward: 'Suivant',
    refresh: 'Actualiser',
    home: 'Accueil',
    tabTree: 'Arborescence',
    aiChat: 'Chat IA',
    bookmarks: 'Favoris',
    history: 'Historique',
    downloads: 'Téléchargements',
    notes: 'Notes',
    privacy: 'Confidentialité',
    settings: 'Paramètres',
    customize: 'Personnaliser',
    incognitoActive: 'Navigation privée',
    goodMorning: 'Bonjour',
    goodAfternoon: 'Bon après-midi',
    goodEvening: 'Bonsoir',
    quickShortcuts: 'Sites favoris',
    addShortcut: 'Ajouter un raccourci',
    continueBrowsing: 'Activité récente',
    dailyBrief: 'Aperçu',
    gridLayout: 'Grille',
    listLayout: 'Liste',
    pageStyle: 'Style de page',
    wallpaper: 'Arrière-plan',
    uploadBackground: 'Importer une image',
    save: 'Enregistrer',
    cancel: 'Annuler',
    clearAll: 'Tout effacer',
    openInNewTab: 'Nouvel onglet',
    siteSettings: 'Paramètres du site',
  },
  de: {
    newTab: 'Neuer Tab',
    incognitoTab: 'Privater Tab',
    searchOrUrl: 'Suchen oder Webadresse eingeben',
    back: 'Zurück',
    forward: 'Vorwärts',
    refresh: 'Neu laden',
    home: 'Startseite',
    tabTree: 'Tab-Baum',
    aiChat: 'KI-Chat',
    bookmarks: 'Lesezeichen',
    history: 'Verlauf',
    downloads: 'Downloads',
    notes: 'Notizen',
    privacy: 'Datenschutz',
    settings: 'Einstellungen',
    customize: 'Anpassen',
    incognitoActive: 'Privatmodus',
    goodMorning: 'Guten Morgen',
    goodAfternoon: 'Guten Tag',
    goodEvening: 'Guten Abend',
    quickShortcuts: 'Favoriten',
    addShortcut: 'Verknüpfung hinzufügen',
    continueBrowsing: 'Letzte Aktivitäten',
    dailyBrief: 'Übersicht',
    gridLayout: 'Raster',
    listLayout: 'Liste',
    pageStyle: 'Seitenstil',
    wallpaper: 'Hintergrundbild',
    uploadBackground: 'Bild hochladen',
    save: 'Speichern',
    cancel: 'Abbrechen',
    clearAll: 'Alles löschen',
    openInNewTab: 'In neuem Tab öffnen',
    siteSettings: 'Website-Einstellungen',
  },
  ja: {
    newTab: '新しいタブ',
    incognitoTab: 'シークレットタブ',
    searchOrUrl: '検索または URL を入力',
    back: '戻る',
    forward: '進む',
    refresh: '再読み込み',
    home: 'ホーム',
    tabTree: 'タブツリー',
    aiChat: 'AI チャット',
    bookmarks: 'ブックマーク',
    history: '履歴',
    downloads: 'ダウンロード',
    notes: 'メモ',
    privacy: 'プライバシー',
    settings: '設定',
    customize: 'カスタマイズ',
    incognitoActive: 'プライベート',
    goodMorning: 'おはようございます',
    goodAfternoon: 'こんにちは',
    goodEvening: 'こんばんは',
    quickShortcuts: 'お気に入りサイト',
    addShortcut: 'ショートカット追加',
    continueBrowsing: '最近の履歴',
    dailyBrief: 'ワークスペース概要',
    gridLayout: 'グリッド',
    listLayout: 'リスト',
    pageStyle: 'ページスタイル',
    wallpaper: '壁紙',
    uploadBackground: '背景をアップロード',
    save: '保存',
    cancel: 'キャンセル',
    clearAll: 'すべて削除',
    openInNewTab: '新しいタブで開く',
    siteSettings: 'サイトの設定',
  },
};

export function getTranslations(lang: LanguageId): TranslationBundle {
  return TRANSLATIONS[lang] || TRANSLATIONS.en;
}
