/* Clipia Stream — catalogue de sources légales et gratuites.
   type « audio » : lu directement dans l'appli. type « lien » : ouvre le lecteur officiel de la chaîne.
   Pour ajouter une source : une ligne { id, nom, cat, type, url, desc, couleur }. L'id doit rester stable (favoris). */
window.CATALOGUE = {
  categories: [
    { id: 'radio', nom: 'Radios en direct', icone: '📻' },
    { id: 'tv', nom: 'TV en direct', icone: '📺' },
    { id: 'replay', nom: 'Replay et vidéos', icone: '🎬' },
    { id: 'musique', nom: 'Musique', icone: '🎵' },
    { id: 'podcast', nom: 'Podcasts', icone: '🎙️' }
  ],
  sources: [
    { id: 'france-inter', nom: 'France Inter', cat: 'radio', type: 'audio', url: 'https://icecast.radiofrance.fr/franceinter-midfi.mp3', desc: 'Info, culture et humour', couleur: '#e2001a' },
    { id: 'franceinfo-radio', nom: 'franceinfo', cat: 'radio', type: 'audio', url: 'https://icecast.radiofrance.fr/franceinfo-midfi.mp3', desc: 'L\'info en continu', couleur: '#ffcc00' },
    { id: 'france-culture', nom: 'France Culture', cat: 'radio', type: 'audio', url: 'https://icecast.radiofrance.fr/franceculture-midfi.mp3', desc: 'Idées, savoirs, fictions', couleur: '#7b2a8c' },
    { id: 'france-musique', nom: 'France Musique', cat: 'radio', type: 'audio', url: 'https://icecast.radiofrance.fr/francemusique-midfi.mp3', desc: 'Classique, jazz, musiques de film', couleur: '#d2007a' },
    { id: 'fip', nom: 'FIP', cat: 'radio', type: 'audio', url: 'https://icecast.radiofrance.fr/fip-midfi.mp3', desc: 'L\'éclectisme musical', couleur: '#e6007e' },
    { id: 'mouv', nom: 'Mouv\'', cat: 'radio', type: 'audio', url: 'https://icecast.radiofrance.fr/mouv-midfi.mp3', desc: 'Rap et cultures urbaines', couleur: '#00b6e8' },
    { id: 'fip-jazz', nom: 'FIP Jazz', cat: 'musique', type: 'audio', url: 'https://icecast.radiofrance.fr/fipjazz-midfi.mp3', desc: 'Jazz sans interruption', couleur: '#3d5afe' },
    { id: 'fip-rock', nom: 'FIP Rock', cat: 'musique', type: 'audio', url: 'https://icecast.radiofrance.fr/fiprock-midfi.mp3', desc: 'Rock sans interruption', couleur: '#ff3b30' },
    { id: 'fip-electro', nom: 'FIP Electro', cat: 'musique', type: 'audio', url: 'https://icecast.radiofrance.fr/fipelectro-midfi.mp3', desc: 'Électro sans interruption', couleur: '#00c389' },
    { id: 'fip-groove', nom: 'FIP Groove', cat: 'musique', type: 'audio', url: 'https://icecast.radiofrance.fr/fipgroove-midfi.mp3', desc: 'Soul, funk, hip-hop', couleur: '#ff9500' },
    { id: 'france2', nom: 'France 2', cat: 'tv', type: 'lien', url: 'https://www.france.tv/france-2/direct.html', desc: 'Direct sur france.tv', couleur: '#e10600' },
    { id: 'france3', nom: 'France 3', cat: 'tv', type: 'lien', url: 'https://www.france.tv/france-3/direct.html', desc: 'Direct sur france.tv', couleur: '#0055a4' },
    { id: 'france5', nom: 'France 5', cat: 'tv', type: 'lien', url: 'https://www.france.tv/france-5/direct.html', desc: 'Direct sur france.tv', couleur: '#00a650' },
    { id: 'franceinfo-tv', nom: 'franceinfo TV', cat: 'tv', type: 'lien', url: 'https://www.france.tv/franceinfo/direct.html', desc: 'Info en continu', couleur: '#ffcc00' },
    { id: 'arte-direct', nom: 'Arte', cat: 'tv', type: 'lien', url: 'https://www.arte.tv/fr/direct/', desc: 'Direct sur arte.tv', couleur: '#fa481c' },
    { id: 'tf1', nom: 'TF1', cat: 'tv', type: 'lien', url: 'https://www.tf1.fr/tf1/direct', desc: 'Direct sur TF1+ (compte gratuit)', couleur: '#0a5adc' },
    { id: 'm6', nom: 'M6', cat: 'tv', type: 'lien', url: 'https://www.m6.fr/m6/direct', desc: 'Direct sur M6+ (compte gratuit)', couleur: '#5b2d90' },
    { id: 'francetv-replay', nom: 'france.tv', cat: 'replay', type: 'lien', url: 'https://www.france.tv/', desc: 'Replay, séries et films gratuits', couleur: '#1d1d58' },
    { id: 'arte-replay', nom: 'arte.tv', cat: 'replay', type: 'lien', url: 'https://www.arte.tv/fr/', desc: 'Films, documentaires, séries', couleur: '#fa481c' },
    { id: 'youtube', nom: 'YouTube', cat: 'replay', type: 'lien', url: 'https://www.youtube.com/', desc: 'Vidéos et chaînes', couleur: '#ff0000' },
    { id: 'dailymotion', nom: 'Dailymotion', cat: 'replay', type: 'lien', url: 'https://www.dailymotion.com/', desc: 'Vidéos et actualités', couleur: '#0d0d0d' },
    { id: 'ina', nom: 'INA', cat: 'replay', type: 'lien', url: 'https://www.ina.fr/', desc: 'Archives de la télé et de la radio', couleur: '#e4002b' },
    { id: 'radiofrance-podcasts', nom: 'Podcasts Radio France', cat: 'podcast', type: 'lien', url: 'https://www.radiofrance.fr/podcasts', desc: 'Toutes les émissions à réécouter', couleur: '#7b2a8c' },
    { id: 'arte-radio', nom: 'Arte Radio', cat: 'podcast', type: 'lien', url: 'https://www.arteradio.com/', desc: 'Documentaires et fictions sonores', couleur: '#fa481c' }
  ]
};
