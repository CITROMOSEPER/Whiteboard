/* Interface languages. WB.t(key, vars) returns the string for the active language
   (falling back to English); WB.setLang(code) switches it. */
(function () {
  'use strict';
  const WB = (window.WB = window.WB || {});

  /* [code, name in its own language, name in English] — sorted by the English name. */
  WB.LANGS = [
    ['ar', 'العربية', 'Arabic'],
    ['zh', '中文（普通话）', 'Chinese (Mandarin)'],
    ['en', 'English', 'English'],
    ['fr', 'Français', 'French'],
    ['de', 'Deutsch', 'German'],
    ['hi', 'हिन्दी', 'Hindi'],
    ['hu', 'Magyar', 'Hungarian'],
    ['it', 'Italiano', 'Italian'],
    ['ja', '日本語', 'Japanese'],
    ['pt', 'Português', 'Portuguese'],
    ['ru', 'Русский', 'Russian'],
    ['es', 'Español', 'Spanish'],
    ['tr', 'Türkçe', 'Turkish'],
    ['uk', 'Українська', 'Ukrainian'],
  ];

  const D = {};

  D.en = {
    untitled: 'Untitled',
    menu: 'Menu', boardName: 'Board name', undo: 'Undo', redo: 'Redo', zoom: 'Zoom', thickness: 'Thickness', opacity: 'Opacity',
    pen: 'Pen', eraser: 'Eraser', text: 'Text', select: 'Select', move: 'Move', customColor: 'Custom color',
    mNew: 'New board', mOpen: 'Open…', mSave: 'Save', mExport: 'Export…', mClear: 'Clear board', mSettings: 'Settings…',
    zIn: 'Zoom in', zOut: 'Zoom out', zActual: 'Actual size', zFit: 'Fit to content',
    settings: 'Settings', done: 'Done', appearance: 'Appearance', theme: 'Theme', light: 'Light', dark: 'Dark', system: 'System',
    canvasColor: 'Canvas color', custom: 'Custom',
    drawing: 'Drawing', smoothing: 'Stroke smoothing', off: 'Off', smoothingNote: 'Off keeps every stroke exactly as you drew it.',
    snap: 'Hold to snap shapes', snapNote: 'Pause at the end of a stroke and it becomes a clean shape.',
    snapDelay: 'Snap delay', snapDelayNote: 'Seconds to hold still before a stroke snaps.',
    finger: 'Draw with finger', fingerNote: 'Turn off to draw with a stylus only; one finger then moves the board.',
    canvas: 'Canvas', plain: 'Plain', dots: 'Dots', grid: 'Grid', language: 'Language',
    export: 'Export', cancel: 'Cancel', format: 'Format', resolution: 'Resolution', background: 'Background', board: 'Board', white: 'White', transparent: 'Transparent', exporting: 'Exporting…',
    nPng: 'Lossless. Keeps a transparent background.', nJpeg: 'Small files. No transparency.', nWebp: 'Smaller than PNG. Keeps a transparent background.',
    nBmp: 'Uncompressed. No transparency.', nSvg: 'Vector. Stays sharp at any size and remains editable.', nPdf: 'Vector. Best for printing and sharing.',
    selected: '{n} selected', delete: 'Delete', deleted: 'Deleted',
    sLine: 'Line', sPolyline: 'Polyline', sCurve: 'Curve', sTriangle: 'Triangle', sRectangle: 'Rectangle', sSquare: 'Square', sQuad: 'Quadrilateral', sPentagon: 'Pentagon', sHexagon: 'Hexagon', sCircle: 'Circle', sEllipse: 'Ellipse',
    tNoShape: 'No closed shape to fill there', tCleared: 'Board cleared', tOpened: 'Opened “{t}”', tSaved: 'Saved', tSavedDl: 'Saved to Downloads',
    tNothing: 'Nothing to export yet', tExported: 'Exported {t}', tLowRes: 'Exported at a lower resolution to fit', tExportFail: 'Export failed',
    eInvalid: 'This file is not valid WHTBD.', eNotBoard: 'This file is not a whiteboard.', eNewer: 'This board was made with a newer version.',
    fSans: 'Sans', fSerif: 'Serif', fMono: 'Mono', fRounded: 'Rounded', fHand: 'Handwritten',
    font: 'Font', smaller: 'Smaller text', larger: 'Larger text', textColor: 'Text color', pickColor: 'Pick a color from the board', colorFormat: 'Change color format',
  };

  D.hu = {
    untitled: 'Névtelen',
    menu: 'Menü', boardName: 'Tábla neve', undo: 'Visszavonás', redo: 'Újra', zoom: 'Nagyítás', thickness: 'Vastagság', opacity: 'Átlátszatlanság',
    pen: 'Toll', eraser: 'Radír', text: 'Szöveg', select: 'Kijelölés', move: 'Mozgatás', customColor: 'Egyéni szín',
    mNew: 'Új tábla', mOpen: 'Megnyitás…', mSave: 'Mentés', mExport: 'Exportálás…', mClear: 'Tábla törlése', mSettings: 'Beállítások…',
    zIn: 'Nagyítás', zOut: 'Kicsinyítés', zActual: 'Valódi méret', zFit: 'Tartalomhoz igazítás',
    settings: 'Beállítások', done: 'Kész', appearance: 'Megjelenés', theme: 'Téma', light: 'Világos', dark: 'Sötét', system: 'Rendszer',
    canvasColor: 'Vászon színe', custom: 'Egyéni',
    drawing: 'Rajzolás', smoothing: 'Vonalsimítás', off: 'Ki', smoothingNote: 'Kikapcsolva minden vonás pontosan úgy marad, ahogy rajzoltad.',
    snap: 'Alakzatigazítás tartással', snapNote: 'Állj meg a vonás végén, és szabályos alakzat lesz belőle.',
    snapDelay: 'Igazítás késleltetése', snapDelayNote: 'Ennyi másodpercig kell egy helyben tartani a tollat.',
    finger: 'Rajzolás ujjal', fingerNote: 'Kikapcsolva csak tollal lehet rajzolni; egy ujj ekkor a táblát mozgatja.',
    canvas: 'Vászon', plain: 'Sima', dots: 'Pontok', grid: 'Rács', language: 'Nyelv',
    export: 'Exportálás', cancel: 'Mégse', format: 'Formátum', resolution: 'Felbontás', background: 'Háttér', board: 'Tábla', white: 'Fehér', transparent: 'Átlátszó', exporting: 'Exportálás…',
    nPng: 'Veszteségmentes. Megtartja az átlátszó hátteret.', nJpeg: 'Kis fájlméret. Nincs átlátszóság.', nWebp: 'Kisebb, mint a PNG. Megtartja az átlátszó hátteret.',
    nBmp: 'Tömörítetlen. Nincs átlátszóság.', nSvg: 'Vektoros. Bármilyen méretben éles és szerkeszthető marad.', nPdf: 'Vektoros. Nyomtatáshoz és megosztáshoz a legjobb.',
    selected: '{n} kijelölve', delete: 'Törlés', deleted: 'Törölve',
    sLine: 'Vonal', sPolyline: 'Töröttvonal', sCurve: 'Görbe', sTriangle: 'Háromszög', sRectangle: 'Téglalap', sSquare: 'Négyzet', sQuad: 'Négyszög', sPentagon: 'Ötszög', sHexagon: 'Hatszög', sCircle: 'Kör', sEllipse: 'Ellipszis',
    tNoShape: 'Itt nincs kitölthető zárt alakzat', tCleared: 'Tábla törölve', tOpened: 'Megnyitva: „{t}”', tSaved: 'Mentve', tSavedDl: 'Mentve a Letöltések mappába',
    tNothing: 'Még nincs mit exportálni', tExported: 'Exportálva: {t}', tLowRes: 'Kisebb felbontásban exportálva, hogy elférjen', tExportFail: 'Az exportálás nem sikerült',
    eInvalid: 'Ez a fájl nem érvényes WHTBD.', eNotBoard: 'Ez a fájl nem tábla.', eNewer: 'Ez a tábla újabb verzióval készült.',
    fSans: 'Talpatlan', fSerif: 'Talpas', fMono: 'Írógép', fRounded: 'Lekerekített', fHand: 'Kézírásos',
    font: 'Betűtípus', smaller: 'Kisebb szöveg', larger: 'Nagyobb szöveg', textColor: 'Szöveg színe', pickColor: 'Szín felvétele a tábláról', colorFormat: 'Színformátum váltása',
  };

  D.de = {
    untitled: 'Unbenannt',
    menu: 'Menü', boardName: 'Name der Tafel', undo: 'Rückgängig', redo: 'Wiederholen', zoom: 'Zoom', thickness: 'Stärke', opacity: 'Deckkraft',
    pen: 'Stift', eraser: 'Radierer', text: 'Text', select: 'Auswählen', move: 'Bewegen', customColor: 'Eigene Farbe',
    mNew: 'Neue Tafel', mOpen: 'Öffnen…', mSave: 'Speichern', mExport: 'Exportieren…', mClear: 'Tafel leeren', mSettings: 'Einstellungen…',
    zIn: 'Vergrößern', zOut: 'Verkleinern', zActual: 'Originalgröße', zFit: 'An Inhalt anpassen',
    settings: 'Einstellungen', done: 'Fertig', appearance: 'Darstellung', theme: 'Design', light: 'Hell', dark: 'Dunkel', system: 'System',
    canvasColor: 'Farbe der Fläche', custom: 'Eigene',
    drawing: 'Zeichnen', smoothing: 'Strichglättung', off: 'Aus', smoothingNote: 'Aus: Jeder Strich bleibt genau so, wie du ihn gezeichnet hast.',
    snap: 'Formen durch Halten einrasten', snapNote: 'Halte am Ende eines Strichs inne und er wird zu einer sauberen Form.',
    snapDelay: 'Einrastverzögerung', snapDelayNote: 'Sekunden, die der Stift still gehalten werden muss.',
    finger: 'Mit dem Finger zeichnen', fingerNote: 'Aus: Es wird nur mit dem Stift gezeichnet; ein Finger bewegt dann die Tafel.',
    canvas: 'Fläche', plain: 'Leer', dots: 'Punkte', grid: 'Raster', language: 'Sprache',
    export: 'Exportieren', cancel: 'Abbrechen', format: 'Format', resolution: 'Auflösung', background: 'Hintergrund', board: 'Tafel', white: 'Weiß', transparent: 'Transparent', exporting: 'Exportiere…',
    nPng: 'Verlustfrei. Behält einen transparenten Hintergrund.', nJpeg: 'Kleine Dateien. Keine Transparenz.', nWebp: 'Kleiner als PNG. Behält einen transparenten Hintergrund.',
    nBmp: 'Unkomprimiert. Keine Transparenz.', nSvg: 'Vektor. Bleibt in jeder Größe scharf und bearbeitbar.', nPdf: 'Vektor. Am besten zum Drucken und Teilen.',
    selected: '{n} ausgewählt', delete: 'Löschen', deleted: 'Gelöscht',
    sLine: 'Linie', sPolyline: 'Linienzug', sCurve: 'Kurve', sTriangle: 'Dreieck', sRectangle: 'Rechteck', sSquare: 'Quadrat', sQuad: 'Viereck', sPentagon: 'Fünfeck', sHexagon: 'Sechseck', sCircle: 'Kreis', sEllipse: 'Ellipse',
    tNoShape: 'Hier ist keine geschlossene Form zum Füllen', tCleared: 'Tafel geleert', tOpened: '„{t}“ geöffnet', tSaved: 'Gespeichert', tSavedDl: 'In „Downloads“ gespeichert',
    tNothing: 'Noch nichts zu exportieren', tExported: '{t} exportiert', tLowRes: 'Mit geringerer Auflösung exportiert, damit es passt', tExportFail: 'Export fehlgeschlagen',
    eInvalid: 'Diese Datei ist kein gültiges WHTBD.', eNotBoard: 'Diese Datei ist keine Tafel.', eNewer: 'Diese Tafel wurde mit einer neueren Version erstellt.',
    fSans: 'Serifenlos', fSerif: 'Serif', fMono: 'Mono', fRounded: 'Rund', fHand: 'Handschrift',
    font: 'Schrift', smaller: 'Text kleiner', larger: 'Text größer', textColor: 'Textfarbe', pickColor: 'Farbe von der Tafel aufnehmen', colorFormat: 'Farbformat wechseln',
  };

  D.fr = {
    untitled: 'Sans titre',
    menu: 'Menu', boardName: 'Nom du tableau', undo: 'Annuler', redo: 'Rétablir', zoom: 'Zoom', thickness: 'Épaisseur', opacity: 'Opacité',
    pen: 'Stylo', eraser: 'Gomme', text: 'Texte', select: 'Sélection', move: 'Déplacer', customColor: 'Couleur personnalisée',
    mNew: 'Nouveau tableau', mOpen: 'Ouvrir…', mSave: 'Enregistrer', mExport: 'Exporter…', mClear: 'Effacer le tableau', mSettings: 'Réglages…',
    zIn: 'Zoom avant', zOut: 'Zoom arrière', zActual: 'Taille réelle', zFit: 'Ajuster au contenu',
    settings: 'Réglages', done: 'OK', appearance: 'Apparence', theme: 'Thème', light: 'Clair', dark: 'Sombre', system: 'Système',
    canvasColor: 'Couleur du fond', custom: 'Personnalisée',
    drawing: 'Dessin', smoothing: 'Lissage du trait', off: 'Désactivé', smoothingNote: 'Désactivé : chaque trait reste exactement tel que vous l’avez tracé.',
    snap: 'Maintenir pour ajuster les formes', snapNote: 'Faites une pause à la fin d’un trait et il devient une forme nette.',
    snapDelay: 'Délai d’ajustement', snapDelayNote: 'Secondes d’immobilité avant l’ajustement du trait.',
    finger: 'Dessiner au doigt', fingerNote: 'Désactivé : seul le stylet dessine ; un doigt déplace alors le tableau.',
    canvas: 'Fond', plain: 'Uni', dots: 'Points', grid: 'Grille', language: 'Langue',
    export: 'Exporter', cancel: 'Annuler', format: 'Format', resolution: 'Résolution', background: 'Arrière-plan', board: 'Tableau', white: 'Blanc', transparent: 'Transparent', exporting: 'Exportation…',
    nPng: 'Sans perte. Conserve un fond transparent.', nJpeg: 'Fichiers légers. Pas de transparence.', nWebp: 'Plus léger que le PNG. Conserve un fond transparent.',
    nBmp: 'Non compressé. Pas de transparence.', nSvg: 'Vectoriel. Reste net à toute taille et modifiable.', nPdf: 'Vectoriel. Idéal pour imprimer et partager.',
    selected: '{n} sélectionné(s)', delete: 'Supprimer', deleted: 'Supprimé',
    sLine: 'Ligne', sPolyline: 'Ligne brisée', sCurve: 'Courbe', sTriangle: 'Triangle', sRectangle: 'Rectangle', sSquare: 'Carré', sQuad: 'Quadrilatère', sPentagon: 'Pentagone', sHexagon: 'Hexagone', sCircle: 'Cercle', sEllipse: 'Ellipse',
    tNoShape: 'Aucune forme fermée à remplir ici', tCleared: 'Tableau effacé', tOpened: '« {t} » ouvert', tSaved: 'Enregistré', tSavedDl: 'Enregistré dans Téléchargements',
    tNothing: 'Rien à exporter pour l’instant', tExported: '{t} exporté', tLowRes: 'Exporté à une résolution réduite pour tenir', tExportFail: 'Échec de l’exportation',
    eInvalid: 'Ce fichier n’est pas un WHTBD valide.', eNotBoard: 'Ce fichier n’est pas un tableau.', eNewer: 'Ce tableau a été créé avec une version plus récente.',
    fSans: 'Sans empattement', fSerif: 'Empattement', fMono: 'Mono', fRounded: 'Arrondie', fHand: 'Manuscrite',
    font: 'Police', smaller: 'Texte plus petit', larger: 'Texte plus grand', textColor: 'Couleur du texte', pickColor: 'Prélever une couleur sur le tableau', colorFormat: 'Changer de format de couleur',
  };

  D.it = {
    untitled: 'Senza titolo',
    menu: 'Menu', boardName: 'Nome della lavagna', undo: 'Annulla', redo: 'Ripristina', zoom: 'Zoom', thickness: 'Spessore', opacity: 'Opacità',
    pen: 'Penna', eraser: 'Gomma', text: 'Testo', select: 'Selezione', move: 'Sposta', customColor: 'Colore personalizzato',
    mNew: 'Nuova lavagna', mOpen: 'Apri…', mSave: 'Salva', mExport: 'Esporta…', mClear: 'Cancella lavagna', mSettings: 'Impostazioni…',
    zIn: 'Ingrandisci', zOut: 'Riduci', zActual: 'Dimensione reale', zFit: 'Adatta al contenuto',
    settings: 'Impostazioni', done: 'Fine', appearance: 'Aspetto', theme: 'Tema', light: 'Chiaro', dark: 'Scuro', system: 'Sistema',
    canvasColor: 'Colore dello sfondo', custom: 'Personalizzato',
    drawing: 'Disegno', smoothing: 'Levigatura del tratto', off: 'No', smoothingNote: 'Disattivata: ogni tratto resta esattamente come l’hai disegnato.',
    snap: 'Tieni fermo per regolare le forme', snapNote: 'Fermati alla fine di un tratto e diventerà una forma pulita.',
    snapDelay: 'Ritardo di regolazione', snapDelayNote: 'Secondi di immobilità prima che il tratto si regoli.',
    finger: 'Disegna con il dito', fingerNote: 'Disattivato: si disegna solo con lo stilo; un dito sposta la lavagna.',
    canvas: 'Sfondo', plain: 'Semplice', dots: 'Punti', grid: 'Griglia', language: 'Lingua',
    export: 'Esporta', cancel: 'Annulla', format: 'Formato', resolution: 'Risoluzione', background: 'Sfondo', board: 'Lavagna', white: 'Bianco', transparent: 'Trasparente', exporting: 'Esportazione…',
    nPng: 'Senza perdita. Mantiene lo sfondo trasparente.', nJpeg: 'File piccoli. Nessuna trasparenza.', nWebp: 'Più piccolo del PNG. Mantiene lo sfondo trasparente.',
    nBmp: 'Non compresso. Nessuna trasparenza.', nSvg: 'Vettoriale. Nitido a ogni dimensione e modificabile.', nPdf: 'Vettoriale. Ideale per stampare e condividere.',
    selected: '{n} selezionati', delete: 'Elimina', deleted: 'Eliminato',
    sLine: 'Linea', sPolyline: 'Spezzata', sCurve: 'Curva', sTriangle: 'Triangolo', sRectangle: 'Rettangolo', sSquare: 'Quadrato', sQuad: 'Quadrilatero', sPentagon: 'Pentagono', sHexagon: 'Esagono', sCircle: 'Cerchio', sEllipse: 'Ellisse',
    tNoShape: 'Qui non c’è una forma chiusa da riempire', tCleared: 'Lavagna cancellata', tOpened: '“{t}” aperta', tSaved: 'Salvato', tSavedDl: 'Salvato in Download',
    tNothing: 'Ancora niente da esportare', tExported: '{t} esportato', tLowRes: 'Esportato a risoluzione inferiore per rientrare nei limiti', tExportFail: 'Esportazione non riuscita',
    eInvalid: 'Questo file non è un WHTBD valido.', eNotBoard: 'Questo file non è una lavagna.', eNewer: 'Questa lavagna è stata creata con una versione più recente.',
    fSans: 'Senza grazie', fSerif: 'Con grazie', fMono: 'Mono', fRounded: 'Arrotondato', fHand: 'Manoscritto',
    font: 'Carattere', smaller: 'Testo più piccolo', larger: 'Testo più grande', textColor: 'Colore del testo', pickColor: 'Preleva un colore dalla lavagna', colorFormat: 'Cambia formato colore',
  };

  D.es = {
    untitled: 'Sin título',
    menu: 'Menú', boardName: 'Nombre de la pizarra', undo: 'Deshacer', redo: 'Rehacer', zoom: 'Zoom', thickness: 'Grosor', opacity: 'Opacidad',
    pen: 'Lápiz', eraser: 'Borrador', text: 'Texto', select: 'Seleccionar', move: 'Mover', customColor: 'Color personalizado',
    mNew: 'Nueva pizarra', mOpen: 'Abrir…', mSave: 'Guardar', mExport: 'Exportar…', mClear: 'Borrar pizarra', mSettings: 'Ajustes…',
    zIn: 'Acercar', zOut: 'Alejar', zActual: 'Tamaño real', zFit: 'Ajustar al contenido',
    settings: 'Ajustes', done: 'Listo', appearance: 'Apariencia', theme: 'Tema', light: 'Claro', dark: 'Oscuro', system: 'Sistema',
    canvasColor: 'Color del lienzo', custom: 'Personalizado',
    drawing: 'Dibujo', smoothing: 'Suavizado del trazo', off: 'No', smoothingNote: 'Desactivado: cada trazo queda exactamente como lo dibujaste.',
    snap: 'Mantener para ajustar formas', snapNote: 'Haz una pausa al final de un trazo y se convertirá en una forma limpia.',
    snapDelay: 'Retardo de ajuste', snapDelayNote: 'Segundos sin moverse antes de que el trazo se ajuste.',
    finger: 'Dibujar con el dedo', fingerNote: 'Desactivado: solo se dibuja con el lápiz óptico; un dedo mueve la pizarra.',
    canvas: 'Lienzo', plain: 'Liso', dots: 'Puntos', grid: 'Cuadrícula', language: 'Idioma',
    export: 'Exportar', cancel: 'Cancelar', format: 'Formato', resolution: 'Resolución', background: 'Fondo', board: 'Pizarra', white: 'Blanco', transparent: 'Transparente', exporting: 'Exportando…',
    nPng: 'Sin pérdida. Conserva el fondo transparente.', nJpeg: 'Archivos pequeños. Sin transparencia.', nWebp: 'Más pequeño que PNG. Conserva el fondo transparente.',
    nBmp: 'Sin comprimir. Sin transparencia.', nSvg: 'Vectorial. Nítido a cualquier tamaño y editable.', nPdf: 'Vectorial. Ideal para imprimir y compartir.',
    selected: '{n} seleccionados', delete: 'Eliminar', deleted: 'Eliminado',
    sLine: 'Línea', sPolyline: 'Línea quebrada', sCurve: 'Curva', sTriangle: 'Triángulo', sRectangle: 'Rectángulo', sSquare: 'Cuadrado', sQuad: 'Cuadrilátero', sPentagon: 'Pentágono', sHexagon: 'Hexágono', sCircle: 'Círculo', sEllipse: 'Elipse',
    tNoShape: 'Aquí no hay una forma cerrada que rellenar', tCleared: 'Pizarra borrada', tOpened: 'Se abrió «{t}»', tSaved: 'Guardado', tSavedDl: 'Guardado en Descargas',
    tNothing: 'Todavía no hay nada que exportar', tExported: '{t} exportado', tLowRes: 'Exportado a menor resolución para que quepa', tExportFail: 'Error al exportar',
    eInvalid: 'Este archivo no es un WHTBD válido.', eNotBoard: 'Este archivo no es una pizarra.', eNewer: 'Esta pizarra se creó con una versión más reciente.',
    fSans: 'Sin serifa', fSerif: 'Con serifa', fMono: 'Mono', fRounded: 'Redondeada', fHand: 'Manuscrita',
    font: 'Tipo de letra', smaller: 'Texto más pequeño', larger: 'Texto más grande', textColor: 'Color del texto', pickColor: 'Tomar un color de la pizarra', colorFormat: 'Cambiar formato de color',
  };

  D.pt = {
    untitled: 'Sem título',
    menu: 'Menu', boardName: 'Nome do quadro', undo: 'Desfazer', redo: 'Refazer', zoom: 'Zoom', thickness: 'Espessura', opacity: 'Opacidade',
    pen: 'Caneta', eraser: 'Borracha', text: 'Texto', select: 'Selecionar', move: 'Mover', customColor: 'Cor personalizada',
    mNew: 'Novo quadro', mOpen: 'Abrir…', mSave: 'Salvar', mExport: 'Exportar…', mClear: 'Limpar quadro', mSettings: 'Ajustes…',
    zIn: 'Ampliar', zOut: 'Reduzir', zActual: 'Tamanho real', zFit: 'Ajustar ao conteúdo',
    settings: 'Ajustes', done: 'Concluído', appearance: 'Aparência', theme: 'Tema', light: 'Claro', dark: 'Escuro', system: 'Sistema',
    canvasColor: 'Cor da tela', custom: 'Personalizada',
    drawing: 'Desenho', smoothing: 'Suavização do traço', off: 'Não', smoothingNote: 'Desativada: cada traço fica exatamente como você desenhou.',
    snap: 'Segurar para ajustar formas', snapNote: 'Faça uma pausa no fim de um traço e ele vira uma forma limpa.',
    snapDelay: 'Atraso do ajuste', snapDelayNote: 'Segundos parado antes de o traço se ajustar.',
    finger: 'Desenhar com o dedo', fingerNote: 'Desativado: só a caneta desenha; um dedo move o quadro.',
    canvas: 'Tela', plain: 'Lisa', dots: 'Pontos', grid: 'Grade', language: 'Idioma',
    export: 'Exportar', cancel: 'Cancelar', format: 'Formato', resolution: 'Resolução', background: 'Fundo', board: 'Quadro', white: 'Branco', transparent: 'Transparente', exporting: 'Exportando…',
    nPng: 'Sem perdas. Mantém o fundo transparente.', nJpeg: 'Arquivos pequenos. Sem transparência.', nWebp: 'Menor que PNG. Mantém o fundo transparente.',
    nBmp: 'Sem compressão. Sem transparência.', nSvg: 'Vetorial. Nítido em qualquer tamanho e editável.', nPdf: 'Vetorial. Ideal para imprimir e compartilhar.',
    selected: '{n} selecionados', delete: 'Apagar', deleted: 'Apagado',
    sLine: 'Linha', sPolyline: 'Linha quebrada', sCurve: 'Curva', sTriangle: 'Triângulo', sRectangle: 'Retângulo', sSquare: 'Quadrado', sQuad: 'Quadrilátero', sPentagon: 'Pentágono', sHexagon: 'Hexágono', sCircle: 'Círculo', sEllipse: 'Elipse',
    tNoShape: 'Não há forma fechada para preencher aqui', tCleared: 'Quadro limpo', tOpened: '“{t}” aberto', tSaved: 'Salvo', tSavedDl: 'Salvo em Downloads',
    tNothing: 'Ainda não há nada para exportar', tExported: '{t} exportado', tLowRes: 'Exportado em resolução menor para caber', tExportFail: 'Falha ao exportar',
    eInvalid: 'Este arquivo não é um WHTBD válido.', eNotBoard: 'Este arquivo não é um quadro.', eNewer: 'Este quadro foi criado com uma versão mais recente.',
    fSans: 'Sem serifa', fSerif: 'Com serifa', fMono: 'Mono', fRounded: 'Arredondada', fHand: 'Manuscrita',
    font: 'Fonte', smaller: 'Texto menor', larger: 'Texto maior', textColor: 'Cor do texto', pickColor: 'Capturar uma cor do quadro', colorFormat: 'Mudar formato da cor',
  };

  D.ru = {
    untitled: 'Без названия',
    menu: 'Меню', boardName: 'Название доски', undo: 'Отменить', redo: 'Повторить', zoom: 'Масштаб', thickness: 'Толщина', opacity: 'Непрозрачность',
    pen: 'Перо', eraser: 'Ластик', text: 'Текст', select: 'Выделение', move: 'Перемещение', customColor: 'Свой цвет',
    mNew: 'Новая доска', mOpen: 'Открыть…', mSave: 'Сохранить', mExport: 'Экспорт…', mClear: 'Очистить доску', mSettings: 'Настройки…',
    zIn: 'Увеличить', zOut: 'Уменьшить', zActual: 'Реальный размер', zFit: 'По содержимому',
    settings: 'Настройки', done: 'Готово', appearance: 'Оформление', theme: 'Тема', light: 'Светлая', dark: 'Тёмная', system: 'Системная',
    canvasColor: 'Цвет холста', custom: 'Свой',
    drawing: 'Рисование', smoothing: 'Сглаживание штриха', off: 'Выкл.', smoothingNote: 'Выкл.: каждый штрих остаётся точно таким, как вы его нарисовали.',
    snap: 'Удержание для выравнивания фигур', snapNote: 'Задержитесь в конце штриха, и он станет ровной фигурой.',
    snapDelay: 'Задержка выравнивания', snapDelayNote: 'Сколько секунд держать перо неподвижно.',
    finger: 'Рисовать пальцем', fingerNote: 'Выкл.: рисует только стилус, а один палец двигает доску.',
    canvas: 'Холст', plain: 'Чистый', dots: 'Точки', grid: 'Сетка', language: 'Язык',
    export: 'Экспорт', cancel: 'Отмена', format: 'Формат', resolution: 'Разрешение', background: 'Фон', board: 'Как на доске', white: 'Белый', transparent: 'Прозрачный', exporting: 'Экспорт…',
    nPng: 'Без потерь. Сохраняет прозрачный фон.', nJpeg: 'Небольшие файлы. Без прозрачности.', nWebp: 'Меньше, чем PNG. Сохраняет прозрачный фон.',
    nBmp: 'Без сжатия. Без прозрачности.', nSvg: 'Вектор. Чёткий при любом размере, можно редактировать.', nPdf: 'Вектор. Лучше всего для печати и отправки.',
    selected: 'Выбрано: {n}', delete: 'Удалить', deleted: 'Удалено',
    sLine: 'Линия', sPolyline: 'Ломаная', sCurve: 'Кривая', sTriangle: 'Треугольник', sRectangle: 'Прямоугольник', sSquare: 'Квадрат', sQuad: 'Четырёхугольник', sPentagon: 'Пятиугольник', sHexagon: 'Шестиугольник', sCircle: 'Круг', sEllipse: 'Эллипс',
    tNoShape: 'Здесь нет замкнутой фигуры для заливки', tCleared: 'Доска очищена', tOpened: 'Открыто: «{t}»', tSaved: 'Сохранено', tSavedDl: 'Сохранено в «Загрузки»',
    tNothing: 'Пока нечего экспортировать', tExported: 'Экспортировано: {t}', tLowRes: 'Экспортировано в меньшем разрешении, чтобы уместилось', tExportFail: 'Не удалось экспортировать',
    eInvalid: 'Этот файл не является корректным WHTBD.', eNotBoard: 'Этот файл не является доской.', eNewer: 'Эта доска создана в более новой версии.',
    fSans: 'Без засечек', fSerif: 'С засечками', fMono: 'Моноширинный', fRounded: 'Скруглённый', fHand: 'Рукописный',
    font: 'Шрифт', smaller: 'Уменьшить текст', larger: 'Увеличить текст', textColor: 'Цвет текста', pickColor: 'Взять цвет с доски', colorFormat: 'Сменить формат цвета',
  };

  D.uk = {
    untitled: 'Без назви',
    menu: 'Меню', boardName: 'Назва дошки', undo: 'Скасувати', redo: 'Повторити', zoom: 'Масштаб', thickness: 'Товщина', opacity: 'Непрозорість',
    pen: 'Перо', eraser: 'Гумка', text: 'Текст', select: 'Виділення', move: 'Переміщення', customColor: 'Власний колір',
    mNew: 'Нова дошка', mOpen: 'Відкрити…', mSave: 'Зберегти', mExport: 'Експорт…', mClear: 'Очистити дошку', mSettings: 'Налаштування…',
    zIn: 'Збільшити', zOut: 'Зменшити', zActual: 'Справжній розмір', zFit: 'За вмістом',
    settings: 'Налаштування', done: 'Готово', appearance: 'Вигляд', theme: 'Тема', light: 'Світла', dark: 'Темна', system: 'Системна',
    canvasColor: 'Колір полотна', custom: 'Власний',
    drawing: 'Малювання', smoothing: 'Згладжування штриха', off: 'Вимк.', smoothingNote: 'Вимк.: кожен штрих лишається точно таким, як ви його намалювали.',
    snap: 'Утримання для вирівнювання фігур', snapNote: 'Затримайтеся в кінці штриха, і він стане рівною фігурою.',
    snapDelay: 'Затримка вирівнювання', snapDelayNote: 'Скільки секунд тримати перо нерухомо.',
    finger: 'Малювати пальцем', fingerNote: 'Вимк.: малює лише стилус, а один палець рухає дошку.',
    canvas: 'Полотно', plain: 'Чисте', dots: 'Крапки', grid: 'Сітка', language: 'Мова',
    export: 'Експорт', cancel: 'Скасувати', format: 'Формат', resolution: 'Роздільність', background: 'Тло', board: 'Як на дошці', white: 'Біле', transparent: 'Прозоре', exporting: 'Експорт…',
    nPng: 'Без втрат. Зберігає прозоре тло.', nJpeg: 'Невеликі файли. Без прозорості.', nWebp: 'Менший за PNG. Зберігає прозоре тло.',
    nBmp: 'Без стиснення. Без прозорості.', nSvg: 'Вектор. Чіткий за будь-якого розміру, можна редагувати.', nPdf: 'Вектор. Найкраще для друку й надсилання.',
    selected: 'Вибрано: {n}', delete: 'Видалити', deleted: 'Видалено',
    sLine: 'Лінія', sPolyline: 'Ламана', sCurve: 'Крива', sTriangle: 'Трикутник', sRectangle: 'Прямокутник', sSquare: 'Квадрат', sQuad: 'Чотирикутник', sPentagon: 'П’ятикутник', sHexagon: 'Шестикутник', sCircle: 'Коло', sEllipse: 'Еліпс',
    tNoShape: 'Тут немає замкненої фігури для заливки', tCleared: 'Дошку очищено', tOpened: 'Відкрито: «{t}»', tSaved: 'Збережено', tSavedDl: 'Збережено в «Завантаження»',
    tNothing: 'Поки що нема чого експортувати', tExported: 'Експортовано: {t}', tLowRes: 'Експортовано з меншою роздільністю, щоб умістилося', tExportFail: 'Не вдалося експортувати',
    eInvalid: 'Цей файл не є коректним WHTBD.', eNotBoard: 'Цей файл не є дошкою.', eNewer: 'Цю дошку створено в новішій версії.',
    fSans: 'Без засічок', fSerif: 'Із засічками', fMono: 'Моноширинний', fRounded: 'Заокруглений', fHand: 'Рукописний',
    font: 'Шрифт', smaller: 'Зменшити текст', larger: 'Збільшити текст', textColor: 'Колір тексту', pickColor: 'Взяти колір із дошки', colorFormat: 'Змінити формат кольору',
  };

  D.tr = {
    untitled: 'Adsız',
    menu: 'Menü', boardName: 'Tahta adı', undo: 'Geri al', redo: 'Yinele', zoom: 'Yakınlaştırma', thickness: 'Kalınlık', opacity: 'Opaklık',
    pen: 'Kalem', eraser: 'Silgi', text: 'Metin', select: 'Seç', move: 'Taşı', customColor: 'Özel renk',
    mNew: 'Yeni tahta', mOpen: 'Aç…', mSave: 'Kaydet', mExport: 'Dışa aktar…', mClear: 'Tahtayı temizle', mSettings: 'Ayarlar…',
    zIn: 'Yakınlaştır', zOut: 'Uzaklaştır', zActual: 'Gerçek boyut', zFit: 'İçeriğe sığdır',
    settings: 'Ayarlar', done: 'Bitti', appearance: 'Görünüm', theme: 'Tema', light: 'Açık', dark: 'Koyu', system: 'Sistem',
    canvasColor: 'Tuval rengi', custom: 'Özel',
    drawing: 'Çizim', smoothing: 'Çizgi yumuşatma', off: 'Kapalı', smoothingNote: 'Kapalıyken her çizgi tam çizdiğiniz gibi kalır.',
    snap: 'Şekil düzeltmek için basılı tut', snapNote: 'Çizginin sonunda durun; düzgün bir şekle dönüşür.',
    snapDelay: 'Düzeltme gecikmesi', snapDelayNote: 'Kalemin sabit tutulması gereken saniye.',
    finger: 'Parmakla çiz', fingerNote: 'Kapalıyken yalnızca kalemle çizilir; tek parmak tahtayı kaydırır.',
    canvas: 'Tuval', plain: 'Düz', dots: 'Noktalı', grid: 'Kareli', language: 'Dil',
    export: 'Dışa aktar', cancel: 'Vazgeç', format: 'Biçim', resolution: 'Çözünürlük', background: 'Arka plan', board: 'Tahta', white: 'Beyaz', transparent: 'Saydam', exporting: 'Dışa aktarılıyor…',
    nPng: 'Kayıpsız. Saydam arka planı korur.', nJpeg: 'Küçük dosyalar. Saydamlık yok.', nWebp: 'PNG’den küçük. Saydam arka planı korur.',
    nBmp: 'Sıkıştırılmamış. Saydamlık yok.', nSvg: 'Vektör. Her boyutta net kalır ve düzenlenebilir.', nPdf: 'Vektör. Yazdırma ve paylaşma için en iyisi.',
    selected: '{n} seçili', delete: 'Sil', deleted: 'Silindi',
    sLine: 'Çizgi', sPolyline: 'Kırık çizgi', sCurve: 'Eğri', sTriangle: 'Üçgen', sRectangle: 'Dikdörtgen', sSquare: 'Kare', sQuad: 'Dörtgen', sPentagon: 'Beşgen', sHexagon: 'Altıgen', sCircle: 'Daire', sEllipse: 'Elips',
    tNoShape: 'Burada doldurulacak kapalı bir şekil yok', tCleared: 'Tahta temizlendi', tOpened: '“{t}” açıldı', tSaved: 'Kaydedildi', tSavedDl: 'İndirilenler’e kaydedildi',
    tNothing: 'Henüz dışa aktarılacak bir şey yok', tExported: '{t} dışa aktarıldı', tLowRes: 'Sığması için daha düşük çözünürlükte dışa aktarıldı', tExportFail: 'Dışa aktarılamadı',
    eInvalid: 'Bu dosya geçerli bir WHTBD değil.', eNotBoard: 'Bu dosya bir tahta değil.', eNewer: 'Bu tahta daha yeni bir sürümle oluşturulmuş.',
    fSans: 'Serifsiz', fSerif: 'Serifli', fMono: 'Eş aralıklı', fRounded: 'Yuvarlak', fHand: 'El yazısı',
    font: 'Yazı tipi', smaller: 'Metni küçült', larger: 'Metni büyüt', textColor: 'Metin rengi', pickColor: 'Tahtadan renk al', colorFormat: 'Renk biçimini değiştir',
  };

  D.zh = {
    untitled: '未命名',
    menu: '菜单', boardName: '白板名称', undo: '撤销', redo: '重做', zoom: '缩放', thickness: '粗细', opacity: '不透明度',
    pen: '画笔', eraser: '橡皮擦', text: '文字', select: '选择', move: '移动', customColor: '自定颜色',
    mNew: '新建白板', mOpen: '打开…', mSave: '保存', mExport: '导出…', mClear: '清空白板', mSettings: '设置…',
    zIn: '放大', zOut: '缩小', zActual: '实际大小', zFit: '适合内容',
    settings: '设置', done: '完成', appearance: '外观', theme: '主题', light: '浅色', dark: '深色', system: '跟随系统',
    canvasColor: '画布颜色', custom: '自定',
    drawing: '绘画', smoothing: '笔画平滑', off: '关', smoothingNote: '关闭时，每一笔都保持你画下的原样。',
    snap: '停住以规整形状', snapNote: '在一笔结束时停顿，它会变成规整的形状。',
    snapDelay: '规整延迟', snapDelayNote: '需要保持不动的秒数。',
    finger: '用手指绘画', fingerNote: '关闭后只能用触控笔绘画，单指用来移动白板。',
    canvas: '画布', plain: '空白', dots: '点阵', grid: '网格', language: '语言',
    export: '导出', cancel: '取消', format: '格式', resolution: '分辨率', background: '背景', board: '白板', white: '白色', transparent: '透明', exporting: '正在导出…',
    nPng: '无损，保留透明背景。', nJpeg: '文件小，不支持透明。', nWebp: '比 PNG 更小，保留透明背景。',
    nBmp: '未压缩，不支持透明。', nSvg: '矢量，任意大小都清晰，且可编辑。', nPdf: '矢量，最适合打印和分享。',
    selected: '已选择 {n} 项', delete: '删除', deleted: '已删除',
    sLine: '直线', sPolyline: '折线', sCurve: '曲线', sTriangle: '三角形', sRectangle: '矩形', sSquare: '正方形', sQuad: '四边形', sPentagon: '五边形', sHexagon: '六边形', sCircle: '圆', sEllipse: '椭圆',
    tNoShape: '这里没有可填充的封闭形状', tCleared: '白板已清空', tOpened: '已打开“{t}”', tSaved: '已保存', tSavedDl: '已保存到“下载”',
    tNothing: '还没有可导出的内容', tExported: '已导出 {t}', tLowRes: '为适应限制，已用较低分辨率导出', tExportFail: '导出失败',
    eInvalid: '此文件不是有效的 WHTBD。', eNotBoard: '此文件不是白板。', eNewer: '此白板由更新的版本创建。',
    fSans: '无衬线', fSerif: '衬线', fMono: '等宽', fRounded: '圆体', fHand: '手写体',
    font: '字体', smaller: '缩小文字', larger: '放大文字', textColor: '文字颜色', pickColor: '从白板取色', colorFormat: '切换颜色格式',
  };

  D.ja = {
    untitled: '名称未設定',
    menu: 'メニュー', boardName: 'ボード名', undo: '取り消す', redo: 'やり直す', zoom: 'ズーム', thickness: '太さ', opacity: '不透明度',
    pen: 'ペン', eraser: '消しゴム', text: 'テキスト', select: '選択', move: '移動', customColor: 'カスタムカラー',
    mNew: '新規ボード', mOpen: '開く…', mSave: '保存', mExport: '書き出す…', mClear: 'ボードを消去', mSettings: '設定…',
    zIn: '拡大', zOut: '縮小', zActual: '実際のサイズ', zFit: '内容に合わせる',
    settings: '設定', done: '完了', appearance: '外観', theme: 'テーマ', light: 'ライト', dark: 'ダーク', system: 'システム',
    canvasColor: 'キャンバスの色', custom: 'カスタム',
    drawing: '描画', smoothing: '線の補正', off: 'オフ', smoothingNote: 'オフでは、線は描いたとおりに残ります。',
    snap: '長押しで図形を整える', snapNote: '線の終わりで止めると、きれいな図形になります。',
    snapDelay: '整えるまでの時間', snapDelayNote: 'ペンを止めておく秒数。',
    finger: '指で描く', fingerNote: 'オフにするとスタイラスだけで描き、1本指でボードを動かします。',
    canvas: 'キャンバス', plain: '無地', dots: 'ドット', grid: 'グリッド', language: '言語',
    export: '書き出す', cancel: 'キャンセル', format: 'フォーマット', resolution: '解像度', background: '背景', board: 'ボード', white: '白', transparent: '透明', exporting: '書き出し中…',
    nPng: '劣化なし。透明な背景を保持します。', nJpeg: 'ファイルが小さい。透明は使えません。', nWebp: 'PNG より小さい。透明な背景を保持します。',
    nBmp: '非圧縮。透明は使えません。', nSvg: 'ベクター。どのサイズでも鮮明で、編集できます。', nPdf: 'ベクター。印刷や共有に最適です。',
    selected: '{n} 個を選択中', delete: '削除', deleted: '削除しました',
    sLine: '直線', sPolyline: '折れ線', sCurve: '曲線', sTriangle: '三角形', sRectangle: '長方形', sSquare: '正方形', sQuad: '四角形', sPentagon: '五角形', sHexagon: '六角形', sCircle: '円', sEllipse: '楕円',
    tNoShape: 'ここには塗りつぶせる閉じた図形がありません', tCleared: 'ボードを消去しました', tOpened: '「{t}」を開きました', tSaved: '保存しました', tSavedDl: '「ダウンロード」に保存しました',
    tNothing: 'まだ書き出すものがありません', tExported: '{t} を書き出しました', tLowRes: '収まるように低い解像度で書き出しました', tExportFail: '書き出せませんでした',
    eInvalid: 'このファイルは有効な WHTBD ではありません。', eNotBoard: 'このファイルはボードではありません。', eNewer: 'このボードは新しいバージョンで作成されています。',
    fSans: 'ゴシック', fSerif: '明朝', fMono: '等幅', fRounded: '丸ゴシック', fHand: '手書き風',
    font: 'フォント', smaller: '文字を小さく', larger: '文字を大きく', textColor: '文字の色', pickColor: 'ボードから色を取る', colorFormat: 'カラー形式を切り替える',
  };

  D.ar = {
    untitled: 'بدون عنوان',
    menu: 'القائمة', boardName: 'اسم اللوح', undo: 'تراجع', redo: 'إعادة', zoom: 'التكبير', thickness: 'السُّمك', opacity: 'العتامة',
    pen: 'قلم', eraser: 'ممحاة', text: 'نص', select: 'تحديد', move: 'تحريك', customColor: 'لون مخصص',
    mNew: 'لوح جديد', mOpen: 'فتح…', mSave: 'حفظ', mExport: 'تصدير…', mClear: 'مسح اللوح', mSettings: 'الإعدادات…',
    zIn: 'تكبير', zOut: 'تصغير', zActual: 'الحجم الفعلي', zFit: 'ملاءمة المحتوى',
    settings: 'الإعدادات', done: 'تم', appearance: 'المظهر', theme: 'السمة', light: 'فاتح', dark: 'داكن', system: 'النظام',
    canvasColor: 'لون اللوحة', custom: 'مخصص',
    drawing: 'الرسم', smoothing: 'تنعيم الخط', off: 'إيقاف', smoothingNote: 'عند الإيقاف يبقى كل خط كما رسمته تمامًا.',
    snap: 'الثبات لضبط الأشكال', snapNote: 'توقف في نهاية الخط ليصبح شكلًا منتظمًا.',
    snapDelay: 'مهلة الضبط', snapDelayNote: 'عدد الثواني التي يجب تثبيت القلم فيها.',
    finger: 'الرسم بالإصبع', fingerNote: 'عند الإيقاف يرسم القلم فقط، ويحرّك الإصبع الواحد اللوح.',
    canvas: 'اللوحة', plain: 'فارغة', dots: 'نقاط', grid: 'شبكة', language: 'اللغة',
    export: 'تصدير', cancel: 'إلغاء', format: 'الصيغة', resolution: 'الدقة', background: 'الخلفية', board: 'اللوح', white: 'أبيض', transparent: 'شفاف', exporting: 'جارٍ التصدير…',
    nPng: 'بلا فقدان. يحافظ على الخلفية الشفافة.', nJpeg: 'ملفات صغيرة. بلا شفافية.', nWebp: 'أصغر من PNG. يحافظ على الخلفية الشفافة.',
    nBmp: 'غير مضغوط. بلا شفافية.', nSvg: 'متجهي. يبقى واضحًا بأي حجم وقابلًا للتعديل.', nPdf: 'متجهي. الأفضل للطباعة والمشاركة.',
    selected: 'المحدد: {n}', delete: 'حذف', deleted: 'تم الحذف',
    sLine: 'خط', sPolyline: 'خط منكسر', sCurve: 'منحنى', sTriangle: 'مثلث', sRectangle: 'مستطيل', sSquare: 'مربع', sQuad: 'رباعي الأضلاع', sPentagon: 'خماسي', sHexagon: 'سداسي', sCircle: 'دائرة', sEllipse: 'قطع ناقص',
    tNoShape: 'لا يوجد هنا شكل مغلق لتعبئته', tCleared: 'تم مسح اللوح', tOpened: 'تم فتح «{t}»', tSaved: 'تم الحفظ', tSavedDl: 'تم الحفظ في التنزيلات',
    tNothing: 'لا يوجد ما يمكن تصديره بعد', tExported: 'تم تصدير {t}', tLowRes: 'تم التصدير بدقة أقل ليناسب الحدود', tExportFail: 'تعذّر التصدير',
    eInvalid: 'هذا الملف ليس WHTBD صالحًا.', eNotBoard: 'هذا الملف ليس لوحًا.', eNewer: 'أُنشئ هذا اللوح بإصدار أحدث.',
    fSans: 'بلا زوائد', fSerif: 'بزوائد', fMono: 'ثابت العرض', fRounded: 'مدوّر', fHand: 'خط يد',
    font: 'الخط', smaller: 'تصغير النص', larger: 'تكبير النص', textColor: 'لون النص', pickColor: 'التقاط لون من اللوح', colorFormat: 'تغيير صيغة اللون',
  };

  D.hi = {
    untitled: 'शीर्षकहीन',
    menu: 'मेनू', boardName: 'बोर्ड का नाम', undo: 'पूर्ववत करें', redo: 'फिर से करें', zoom: 'ज़ूम', thickness: 'मोटाई', opacity: 'अपारदर्शिता',
    pen: 'पेन', eraser: 'रबर', text: 'टेक्स्ट', select: 'चुनें', move: 'खिसकाएँ', customColor: 'कस्टम रंग',
    mNew: 'नया बोर्ड', mOpen: 'खोलें…', mSave: 'सहेजें', mExport: 'निर्यात करें…', mClear: 'बोर्ड साफ़ करें', mSettings: 'सेटिंग्स…',
    zIn: 'ज़ूम इन', zOut: 'ज़ूम आउट', zActual: 'वास्तविक आकार', zFit: 'सामग्री के अनुसार',
    settings: 'सेटिंग्स', done: 'हो गया', appearance: 'दिखावट', theme: 'थीम', light: 'हल्की', dark: 'गहरी', system: 'सिस्टम',
    canvasColor: 'कैनवास का रंग', custom: 'कस्टम',
    drawing: 'ड्रॉइंग', smoothing: 'रेखा स्मूदिंग', off: 'बंद', smoothingNote: 'बंद होने पर हर रेखा ठीक वैसी रहती है जैसी आपने खींची।',
    snap: 'आकृति ठीक करने के लिए रोककर रखें', snapNote: 'रेखा के अंत में रुकें, वह साफ़ आकृति बन जाएगी।',
    snapDelay: 'आकृति ठीक होने की देरी', snapDelayNote: 'पेन को कितने सेकंड स्थिर रखना है।',
    finger: 'उँगली से बनाएँ', fingerNote: 'बंद करने पर केवल स्टाइलस से बनेगा; एक उँगली बोर्ड को खिसकाएगी।',
    canvas: 'कैनवास', plain: 'सादा', dots: 'बिंदु', grid: 'ग्रिड', language: 'भाषा',
    export: 'निर्यात करें', cancel: 'रद्द करें', format: 'फ़ॉर्मैट', resolution: 'रिज़ॉल्यूशन', background: 'पृष्ठभूमि', board: 'बोर्ड', white: 'सफ़ेद', transparent: 'पारदर्शी', exporting: 'निर्यात हो रहा है…',
    nPng: 'बिना गुणवत्ता खोए। पारदर्शी पृष्ठभूमि बनी रहती है।', nJpeg: 'छोटी फ़ाइलें। पारदर्शिता नहीं।', nWebp: 'PNG से छोटी। पारदर्शी पृष्ठभूमि बनी रहती है।',
    nBmp: 'बिना संपीड़न। पारदर्शिता नहीं।', nSvg: 'वेक्टर। हर आकार में साफ़ और संपादन योग्य।', nPdf: 'वेक्टर। छापने और साझा करने के लिए सबसे अच्छा।',
    selected: '{n} चयनित', delete: 'हटाएँ', deleted: 'हटाया गया',
    sLine: 'रेखा', sPolyline: 'टूटी रेखा', sCurve: 'वक्र', sTriangle: 'त्रिभुज', sRectangle: 'आयत', sSquare: 'वर्ग', sQuad: 'चतुर्भुज', sPentagon: 'पंचभुज', sHexagon: 'षट्भुज', sCircle: 'वृत्त', sEllipse: 'दीर्घवृत्त',
    tNoShape: 'यहाँ भरने के लिए कोई बंद आकृति नहीं है', tCleared: 'बोर्ड साफ़ किया गया', tOpened: '“{t}” खोला गया', tSaved: 'सहेजा गया', tSavedDl: 'डाउनलोड में सहेजा गया',
    tNothing: 'अभी निर्यात करने के लिए कुछ नहीं है', tExported: '{t} निर्यात किया गया', tLowRes: 'सीमा में रखने के लिए कम रिज़ॉल्यूशन पर निर्यात किया गया', tExportFail: 'निर्यात नहीं हो सका',
    eInvalid: 'यह फ़ाइल मान्य WHTBD नहीं है।', eNotBoard: 'यह फ़ाइल बोर्ड नहीं है।', eNewer: 'यह बोर्ड नए संस्करण से बनाया गया है।',
    fSans: 'सैन्स', fSerif: 'सेरिफ़', fMono: 'मोनो', fRounded: 'गोल', fHand: 'हस्तलिखित',
    font: 'फ़ॉन्ट', smaller: 'टेक्स्ट छोटा करें', larger: 'टेक्स्ट बड़ा करें', textColor: 'टेक्स्ट का रंग', pickColor: 'बोर्ड से रंग लें', colorFormat: 'रंग फ़ॉर्मैट बदलें',
  };

  /* Gallery and file menu. */
  Object.assign(D.en, {
    mGallery: 'Gallery', mSaveGallery: 'Save to gallery', mSaveTo: 'Save as…', mOpenFrom: 'Open from…',
    gNewFolder: 'New folder', gEmpty: 'Nothing here yet', gOpen: 'Open', gRename: 'Rename', gDuplicate: 'Duplicate', gMove: 'Move…', gMoveHere: 'Move here',
    gMoving: 'Choose where to move “{t}”', gDeleteAsk: 'Delete “{t}”? This cannot be undone.', gCopy: '{t} copy',
    gSetup: 'Choose where your gallery lives. A folder named “Whiteboard gallery” is created there. Your Documents folder is a good place.',
    gChoose: 'Choose folder…', gPrivate: 'Keep it in this browser', gAllow: 'The gallery folder needs your permission again.', gAllowBtn: 'Allow',
    gBrowserNote: 'Stored inside this browser on this device.', gChange: 'Change folder…', gError: 'Could not reach the gallery folder',
    tSavedGallery: 'Saved to gallery', tSaveFail: 'Could not save the file',
  });
  Object.assign(D.hu, {
    mGallery: 'Galéria', mSaveGallery: 'Mentés a galériába', mSaveTo: 'Mentés másként…', mOpenFrom: 'Megnyitás innen…',
    gNewFolder: 'Új mappa', gEmpty: 'Itt még nincs semmi', gOpen: 'Megnyitás', gRename: 'Átnevezés', gDuplicate: 'Másolat készítése', gMove: 'Áthelyezés…', gMoveHere: 'Áthelyezés ide',
    gMoving: 'Válaszd ki, hová kerüljön: „{t}”', gDeleteAsk: 'Törlöd ezt: „{t}”? Ez nem vonható vissza.', gCopy: '{t} másolata',
    gSetup: 'Válaszd ki, hol legyen a galériád. Ott létrejön egy „Whiteboard gallery” nevű mappa. A Dokumentumok mappa jó választás.',
    gChoose: 'Mappa kiválasztása…', gPrivate: 'Maradjon ebben a böngészőben', gAllow: 'A galéria mappájához újra engedély kell.', gAllowBtn: 'Engedélyezés',
    gBrowserNote: 'Ebben a böngészőben, ezen az eszközön tárolva.', gChange: 'Másik mappa…', gError: 'A galéria mappája nem érhető el',
    tSavedGallery: 'Mentve a galériába', tSaveFail: 'A fájlt nem sikerült menteni',
  });
  Object.assign(D.de, {
    mGallery: 'Galerie', mSaveGallery: 'In Galerie speichern', mSaveTo: 'Speichern unter…', mOpenFrom: 'Öffnen von…',
    gNewFolder: 'Neuer Ordner', gEmpty: 'Hier ist noch nichts', gOpen: 'Öffnen', gRename: 'Umbenennen', gDuplicate: 'Duplizieren', gMove: 'Bewegen…', gMoveHere: 'Hierher bewegen',
    gMoving: 'Wähle, wohin „{t}“ bewegt werden soll', gDeleteAsk: '„{t}“ löschen? Das kann nicht rückgängig gemacht werden.', gCopy: '{t} Kopie',
    gSetup: 'Wähle, wo deine Galerie liegen soll. Dort wird ein Ordner „Whiteboard gallery“ angelegt. Der Ordner „Dokumente“ ist ein guter Ort.',
    gChoose: 'Ordner wählen…', gPrivate: 'In diesem Browser behalten', gAllow: 'Der Galerieordner braucht erneut deine Erlaubnis.', gAllowBtn: 'Erlauben',
    gBrowserNote: 'In diesem Browser auf diesem Gerät gespeichert.', gChange: 'Ordner ändern…', gError: 'Der Galerieordner ist nicht erreichbar',
    tSavedGallery: 'In der Galerie gespeichert', tSaveFail: 'Die Datei konnte nicht gespeichert werden',
  });
  Object.assign(D.fr, {
    mGallery: 'Galerie', mSaveGallery: 'Enregistrer dans la galerie', mSaveTo: 'Enregistrer sous…', mOpenFrom: 'Ouvrir depuis…',
    gNewFolder: 'Nouveau dossier', gEmpty: 'Rien ici pour l’instant', gOpen: 'Ouvrir', gRename: 'Renommer', gDuplicate: 'Dupliquer', gMove: 'Déplacer…', gMoveHere: 'Déplacer ici',
    gMoving: 'Choisissez où déplacer « {t} »', gDeleteAsk: 'Supprimer « {t} » ? Cette action est irréversible.', gCopy: '{t} copie',
    gSetup: 'Choisissez l’emplacement de votre galerie. Un dossier « Whiteboard gallery » y sera créé. Le dossier Documents est un bon choix.',
    gChoose: 'Choisir un dossier…', gPrivate: 'La garder dans ce navigateur', gAllow: 'Le dossier de la galerie a de nouveau besoin de votre autorisation.', gAllowBtn: 'Autoriser',
    gBrowserNote: 'Stockée dans ce navigateur, sur cet appareil.', gChange: 'Changer de dossier…', gError: 'Impossible d’accéder au dossier de la galerie',
    tSavedGallery: 'Enregistré dans la galerie', tSaveFail: 'Impossible d’enregistrer le fichier',
  });
  Object.assign(D.it, {
    mGallery: 'Galleria', mSaveGallery: 'Salva nella galleria', mSaveTo: 'Salva con nome…', mOpenFrom: 'Apri da…',
    gNewFolder: 'Nuova cartella', gEmpty: 'Qui non c’è ancora niente', gOpen: 'Apri', gRename: 'Rinomina', gDuplicate: 'Duplica', gMove: 'Sposta…', gMoveHere: 'Sposta qui',
    gMoving: 'Scegli dove spostare “{t}”', gDeleteAsk: 'Eliminare “{t}”? L’operazione non può essere annullata.', gCopy: '{t} copia',
    gSetup: 'Scegli dove tenere la galleria. Lì verrà creata una cartella “Whiteboard gallery”. La cartella Documenti è una buona scelta.',
    gChoose: 'Scegli cartella…', gPrivate: 'Tienila in questo browser', gAllow: 'La cartella della galleria richiede di nuovo il tuo permesso.', gAllowBtn: 'Consenti',
    gBrowserNote: 'Salvata in questo browser, su questo dispositivo.', gChange: 'Cambia cartella…', gError: 'Impossibile raggiungere la cartella della galleria',
    tSavedGallery: 'Salvato nella galleria', tSaveFail: 'Impossibile salvare il file',
  });
  Object.assign(D.es, {
    mGallery: 'Galería', mSaveGallery: 'Guardar en la galería', mSaveTo: 'Guardar como…', mOpenFrom: 'Abrir desde…',
    gNewFolder: 'Nueva carpeta', gEmpty: 'Aquí todavía no hay nada', gOpen: 'Abrir', gRename: 'Renombrar', gDuplicate: 'Duplicar', gMove: 'Mover…', gMoveHere: 'Mover aquí',
    gMoving: 'Elige adónde mover «{t}»', gDeleteAsk: '¿Eliminar «{t}»? Esto no se puede deshacer.', gCopy: '{t} copia',
    gSetup: 'Elige dónde estará tu galería. Allí se creará una carpeta «Whiteboard gallery». La carpeta Documentos es un buen lugar.',
    gChoose: 'Elegir carpeta…', gPrivate: 'Mantenerla en este navegador', gAllow: 'La carpeta de la galería necesita tu permiso de nuevo.', gAllowBtn: 'Permitir',
    gBrowserNote: 'Guardada en este navegador, en este dispositivo.', gChange: 'Cambiar carpeta…', gError: 'No se pudo acceder a la carpeta de la galería',
    tSavedGallery: 'Guardado en la galería', tSaveFail: 'No se pudo guardar el archivo',
  });
  Object.assign(D.pt, {
    mGallery: 'Galeria', mSaveGallery: 'Salvar na galeria', mSaveTo: 'Salvar como…', mOpenFrom: 'Abrir de…',
    gNewFolder: 'Nova pasta', gEmpty: 'Ainda não há nada aqui', gOpen: 'Abrir', gRename: 'Renomear', gDuplicate: 'Duplicar', gMove: 'Mover…', gMoveHere: 'Mover para cá',
    gMoving: 'Escolha para onde mover “{t}”', gDeleteAsk: 'Apagar “{t}”? Isso não pode ser desfeito.', gCopy: '{t} cópia',
    gSetup: 'Escolha onde a galeria vai ficar. Uma pasta “Whiteboard gallery” será criada lá. A pasta Documentos é um bom lugar.',
    gChoose: 'Escolher pasta…', gPrivate: 'Manter neste navegador', gAllow: 'A pasta da galeria precisa da sua permissão novamente.', gAllowBtn: 'Permitir',
    gBrowserNote: 'Guardada neste navegador, neste dispositivo.', gChange: 'Trocar pasta…', gError: 'Não foi possível acessar a pasta da galeria',
    tSavedGallery: 'Salvo na galeria', tSaveFail: 'Não foi possível salvar o arquivo',
  });
  Object.assign(D.ru, {
    mGallery: 'Галерея', mSaveGallery: 'Сохранить в галерею', mSaveTo: 'Сохранить как…', mOpenFrom: 'Открыть из…',
    gNewFolder: 'Новая папка', gEmpty: 'Здесь пока ничего нет', gOpen: 'Открыть', gRename: 'Переименовать', gDuplicate: 'Дублировать', gMove: 'Переместить…', gMoveHere: 'Переместить сюда',
    gMoving: 'Выберите, куда переместить «{t}»', gDeleteAsk: 'Удалить «{t}»? Это действие нельзя отменить.', gCopy: '{t} — копия',
    gSetup: 'Выберите, где будет находиться галерея. Там будет создана папка «Whiteboard gallery». Папка «Документы» — хорошее место.',
    gChoose: 'Выбрать папку…', gPrivate: 'Хранить в этом браузере', gAllow: 'Папке галереи снова нужно ваше разрешение.', gAllowBtn: 'Разрешить',
    gBrowserNote: 'Хранится в этом браузере на этом устройстве.', gChange: 'Сменить папку…', gError: 'Не удалось открыть папку галереи',
    tSavedGallery: 'Сохранено в галерею', tSaveFail: 'Не удалось сохранить файл',
  });
  Object.assign(D.uk, {
    mGallery: 'Галерея', mSaveGallery: 'Зберегти в галерею', mSaveTo: 'Зберегти як…', mOpenFrom: 'Відкрити з…',
    gNewFolder: 'Нова папка', gEmpty: 'Тут поки що нічого немає', gOpen: 'Відкрити', gRename: 'Перейменувати', gDuplicate: 'Дублювати', gMove: 'Перемістити…', gMoveHere: 'Перемістити сюди',
    gMoving: 'Виберіть, куди перемістити «{t}»', gDeleteAsk: 'Видалити «{t}»? Цю дію не можна скасувати.', gCopy: '{t} — копія',
    gSetup: 'Виберіть, де буде ваша галерея. Там буде створено папку «Whiteboard gallery». Папка «Документи» — гарне місце.',
    gChoose: 'Вибрати папку…', gPrivate: 'Зберігати в цьому браузері', gAllow: 'Папці галереї знову потрібен ваш дозвіл.', gAllowBtn: 'Дозволити',
    gBrowserNote: 'Зберігається в цьому браузері на цьому пристрої.', gChange: 'Змінити папку…', gError: 'Не вдалося відкрити папку галереї',
    tSavedGallery: 'Збережено в галерею', tSaveFail: 'Не вдалося зберегти файл',
  });
  Object.assign(D.tr, {
    mGallery: 'Galeri', mSaveGallery: 'Galeriye kaydet', mSaveTo: 'Farklı kaydet…', mOpenFrom: 'Şuradan aç…',
    gNewFolder: 'Yeni klasör', gEmpty: 'Burada henüz bir şey yok', gOpen: 'Aç', gRename: 'Yeniden adlandır', gDuplicate: 'Çoğalt', gMove: 'Taşı…', gMoveHere: 'Buraya taşı',
    gMoving: '“{t}” nereye taşınsın?', gDeleteAsk: '“{t}” silinsin mi? Bu işlem geri alınamaz.', gCopy: '{t} kopyası',
    gSetup: 'Galerinizin nerede duracağını seçin. Orada “Whiteboard gallery” adlı bir klasör oluşturulur. Belgeler klasörü iyi bir yerdir.',
    gChoose: 'Klasör seç…', gPrivate: 'Bu tarayıcıda tut', gAllow: 'Galeri klasörü için yeniden izniniz gerekiyor.', gAllowBtn: 'İzin ver',
    gBrowserNote: 'Bu cihazda, bu tarayıcının içinde saklanır.', gChange: 'Klasörü değiştir…', gError: 'Galeri klasörüne ulaşılamadı',
    tSavedGallery: 'Galeriye kaydedildi', tSaveFail: 'Dosya kaydedilemedi',
  });
  Object.assign(D.zh, {
    mGallery: '图库', mSaveGallery: '保存到图库', mSaveTo: '另存为…', mOpenFrom: '从…打开',
    gNewFolder: '新建文件夹', gEmpty: '这里还没有内容', gOpen: '打开', gRename: '重命名', gDuplicate: '复制', gMove: '移动…', gMoveHere: '移到这里',
    gMoving: '选择要把“{t}”移到哪里', gDeleteAsk: '删除“{t}”？此操作无法撤销。', gCopy: '{t} 副本',
    gSetup: '选择图库存放的位置。那里会创建一个名为“Whiteboard gallery”的文件夹。“文档”文件夹是个不错的位置。',
    gChoose: '选择文件夹…', gPrivate: '保存在此浏览器中', gAllow: '需要再次获得访问图库文件夹的许可。', gAllowBtn: '允许',
    gBrowserNote: '存放在此设备的此浏览器中。', gChange: '更改文件夹…', gError: '无法访问图库文件夹',
    tSavedGallery: '已保存到图库', tSaveFail: '无法保存文件',
  });
  Object.assign(D.ja, {
    mGallery: 'ギャラリー', mSaveGallery: 'ギャラリーに保存', mSaveTo: '名前を付けて保存…', mOpenFrom: '場所を選んで開く…',
    gNewFolder: '新規フォルダ', gEmpty: 'まだ何もありません', gOpen: '開く', gRename: '名前を変更', gDuplicate: '複製', gMove: '移動…', gMoveHere: 'ここに移動',
    gMoving: '「{t}」の移動先を選んでください', gDeleteAsk: '「{t}」を削除しますか？この操作は取り消せません。', gCopy: '{t} のコピー',
    gSetup: 'ギャラリーの保存場所を選んでください。そこに「Whiteboard gallery」というフォルダが作られます。「ドキュメント」フォルダがおすすめです。',
    gChoose: 'フォルダを選ぶ…', gPrivate: 'このブラウザ内に保存', gAllow: 'ギャラリーフォルダへのアクセス許可がもう一度必要です。', gAllowBtn: '許可',
    gBrowserNote: 'このデバイスのこのブラウザ内に保存されています。', gChange: 'フォルダを変更…', gError: 'ギャラリーフォルダにアクセスできません',
    tSavedGallery: 'ギャラリーに保存しました', tSaveFail: 'ファイルを保存できませんでした',
  });
  Object.assign(D.ar, {
    mGallery: 'المعرض', mSaveGallery: 'حفظ في المعرض', mSaveTo: 'حفظ باسم…', mOpenFrom: 'فتح من…',
    gNewFolder: 'مجلد جديد', gEmpty: 'لا يوجد شيء هنا بعد', gOpen: 'فتح', gRename: 'إعادة تسمية', gDuplicate: 'تكرار', gMove: 'نقل…', gMoveHere: 'نقل إلى هنا',
    gMoving: 'اختر المكان الذي تريد نقل «{t}» إليه', gDeleteAsk: 'حذف «{t}»؟ لا يمكن التراجع عن هذا.', gCopy: 'نسخة من {t}',
    gSetup: 'اختر مكان المعرض. سيُنشأ هناك مجلد باسم «Whiteboard gallery». مجلد المستندات مكان مناسب.',
    gChoose: 'اختيار مجلد…', gPrivate: 'الاحتفاظ به في هذا المتصفح', gAllow: 'مجلد المعرض يحتاج إلى إذنك مرة أخرى.', gAllowBtn: 'السماح',
    gBrowserNote: 'مخزَّن داخل هذا المتصفح على هذا الجهاز.', gChange: 'تغيير المجلد…', gError: 'تعذّر الوصول إلى مجلد المعرض',
    tSavedGallery: 'تم الحفظ في المعرض', tSaveFail: 'تعذّر حفظ الملف',
  });
  Object.assign(D.hi, {
    mGallery: 'गैलरी', mSaveGallery: 'गैलरी में सहेजें', mSaveTo: 'इस रूप में सहेजें…', mOpenFrom: 'यहाँ से खोलें…',
    gNewFolder: 'नया फ़ोल्डर', gEmpty: 'यहाँ अभी कुछ नहीं है', gOpen: 'खोलें', gRename: 'नाम बदलें', gDuplicate: 'प्रतिलिपि बनाएँ', gMove: 'ले जाएँ…', gMoveHere: 'यहाँ ले जाएँ',
    gMoving: 'चुनें कि “{t}” को कहाँ ले जाना है', gDeleteAsk: '“{t}” हटाएँ? इसे पूर्ववत नहीं किया जा सकता।', gCopy: '{t} की प्रति',
    gSetup: 'चुनें कि आपकी गैलरी कहाँ रहेगी। वहाँ “Whiteboard gallery” नाम का फ़ोल्डर बनेगा। दस्तावेज़ फ़ोल्डर एक अच्छी जगह है।',
    gChoose: 'फ़ोल्डर चुनें…', gPrivate: 'इसी ब्राउज़र में रखें', gAllow: 'गैलरी फ़ोल्डर के लिए फिर से आपकी अनुमति चाहिए।', gAllowBtn: 'अनुमति दें',
    gBrowserNote: 'इस डिवाइस पर इसी ब्राउज़र के अंदर संग्रहीत।', gChange: 'फ़ोल्डर बदलें…', gError: 'गैलरी फ़ोल्डर तक नहीं पहुँचा जा सका',
    tSavedGallery: 'गैलरी में सहेजा गया', tSaveFail: 'फ़ाइल सहेजी नहीं जा सकी',
  });

  /* Gallery setup instructions. Browsers refuse the Documents folder itself, so the text says to pick a folder inside it. */
  D.en.gSetup = 'Choose where your gallery lives. Browsers do not allow selecting Documents itself: open Documents, create a new folder there (for example “Whiteboard gallery”) and select that folder.';
  D.hu.gSetup = 'Válaszd ki, hol legyen a galériád. A böngészők magát a Dokumentumok mappát nem engedik kiválasztani: nyisd meg a Dokumentumokat, hozz létre benne egy új mappát (például „Whiteboard gallery”), és azt válaszd ki.';
  D.de.gSetup = 'Wähle, wo deine Galerie liegen soll. Browser erlauben nicht, den Ordner „Dokumente“ selbst auszuwählen: Öffne „Dokumente“, lege dort einen neuen Ordner an (zum Beispiel „Whiteboard gallery“) und wähle diesen aus.';
  D.fr.gSetup = 'Choisissez l’emplacement de votre galerie. Les navigateurs n’autorisent pas la sélection du dossier Documents lui-même : ouvrez Documents, créez-y un nouveau dossier (par exemple « Whiteboard gallery ») et sélectionnez-le.';
  D.it.gSetup = 'Scegli dove tenere la galleria. I browser non permettono di selezionare la cartella Documenti stessa: apri Documenti, crea lì una nuova cartella (per esempio “Whiteboard gallery”) e seleziona quella.';
  D.es.gSetup = 'Elige dónde estará tu galería. Los navegadores no permiten seleccionar la propia carpeta Documentos: abre Documentos, crea allí una carpeta nueva (por ejemplo «Whiteboard gallery») y selecciónala.';
  D.pt.gSetup = 'Escolha onde a galeria vai ficar. Os navegadores não permitem selecionar a própria pasta Documentos: abra Documentos, crie uma nova pasta lá (por exemplo “Whiteboard gallery”) e selecione essa pasta.';
  D.ru.gSetup = 'Выберите, где будет находиться галерея. Браузеры не позволяют выбрать саму папку «Документы»: откройте «Документы», создайте там новую папку (например, «Whiteboard gallery») и выберите её.';
  D.uk.gSetup = 'Виберіть, де буде ваша галерея. Браузери не дозволяють вибрати саму папку «Документи»: відкрийте «Документи», створіть там нову папку (наприклад, «Whiteboard gallery») і виберіть її.';
  D.tr.gSetup = 'Galerinizin nerede duracağını seçin. Tarayıcılar Belgeler klasörünün kendisinin seçilmesine izin vermez: Belgeler’i açın, içinde yeni bir klasör oluşturun (örneğin “Whiteboard gallery”) ve o klasörü seçin.';
  D.zh.gSetup = '选择图库存放的位置。浏览器不允许直接选择“文档”文件夹本身：请打开“文档”，在其中新建一个文件夹（例如“Whiteboard gallery”），然后选择该文件夹。';
  D.ja.gSetup = 'ギャラリーの保存場所を選んでください。ブラウザでは「ドキュメント」フォルダそのものは選べません。「ドキュメント」を開き、その中に新しいフォルダ（例：「Whiteboard gallery」）を作って、そのフォルダを選んでください。';
  D.ar.gSetup = 'اختر مكان المعرض. لا تسمح المتصفحات باختيار مجلد المستندات نفسه: افتح المستندات، وأنشئ داخله مجلدًا جديدًا (مثل «Whiteboard gallery») ثم اختره.';
  D.hi.gSetup = 'चुनें कि आपकी गैलरी कहाँ रहेगी। ब्राउज़र स्वयं दस्तावेज़ फ़ोल्डर चुनने नहीं देते: दस्तावेज़ खोलें, उसमें एक नया फ़ोल्डर बनाएँ (जैसे “Whiteboard gallery”) और उसी फ़ोल्डर को चुनें।';

  /* Saving back into the board's own file: [menu item, done, refused]. */
  const SAVEFILE = {
    en: ['Save to “{t}”', 'Saved to “{t}”', 'Not saved: the browser did not allow changing “{t}”.'],
    hu: ['Mentés ide: „{t}”', 'Mentve ide: „{t}”', 'Nincs mentve: a böngésző nem engedte módosítani ezt: „{t}”.'],
    de: ['In „{t}“ speichern', 'In „{t}“ gespeichert', 'Nicht gespeichert: Der Browser hat das Ändern von „{t}“ nicht erlaubt.'],
    fr: ['Enregistrer dans « {t} »', 'Enregistré dans « {t} »', 'Non enregistré : le navigateur n’a pas autorisé la modification de « {t} ».'],
    it: ['Salva in “{t}”', 'Salvato in “{t}”', 'Non salvato: il browser non ha permesso di modificare “{t}”.'],
    es: ['Guardar en «{t}»', 'Guardado en «{t}»', 'No se guardó: el navegador no permitió modificar «{t}».'],
    pt: ['Salvar em “{t}”', 'Salvo em “{t}”', 'Não foi salvo: o navegador não permitiu alterar “{t}”.'],
    ru: ['Сохранить в «{t}»', 'Сохранено в «{t}»', 'Не сохранено: браузер не разрешил изменить «{t}».'],
    uk: ['Зберегти в «{t}»', 'Збережено в «{t}»', 'Не збережено: браузер не дозволив змінити «{t}».'],
    tr: ['“{t}” dosyasına kaydet', '“{t}” dosyasına kaydedildi', 'Kaydedilmedi: tarayıcı “{t}” dosyasının değiştirilmesine izin vermedi.'],
    zh: ['保存到“{t}”', '已保存到“{t}”', '未保存：浏览器不允许修改“{t}”。'],
    ja: ['「{t}」に保存', '「{t}」に保存しました', '保存されませんでした：ブラウザが「{t}」の変更を許可しませんでした。'],
    ar: ['حفظ في «{t}»', 'تم الحفظ في «{t}»', 'لم يتم الحفظ: لم يسمح المتصفح بتعديل «{t}».'],
    hi: ['“{t}” में सहेजें', '“{t}” में सहेजा गया', 'सहेजा नहीं गया: ब्राउज़र ने “{t}” बदलने की अनुमति नहीं दी।'],
  };
  for (const l in SAVEFILE) if (D[l]) [D[l].mSaveFile, D[l].tSavedFile, D[l].tSaveDenied] = SAVEFILE[l];

  /* When the browser's own dialogs cancel by themselves (some systems do, even after a choice):
     [open fallback, save-as cancelled, gallery hint, gallery footer hint, gallery folder dialog cancelled]. */
  const NODIALOG = {
    en: ['Nothing was opened. If you chose a file, try the simple file chooser, or drag the file onto the board:',
      'Not saved. If you chose an existing file to replace, the browser may have refused: choose a new name instead.',
      'You can also drag a folder here from File Explorer: the gallery is kept in that folder.',
      'Drag a folder here from File Explorer to keep the gallery there.',
      'No folder was chosen. If you did choose one and still see this, your browser cancelled the folder dialog by itself: drag the folder from File Explorer onto this window instead.'],
    hu: ['Semmi sem nyílt meg. Ha választottál fájlt, próbáld az egyszerű fájlválasztót, vagy húzd a fájlt a táblára:',
      'Nincs mentve. Ha egy meglévő fájlt választottál felülírásra, lehet, hogy a böngésző nem engedte: adj inkább új nevet.',
      'Mappát is ide húzhatsz a Fájlkezelőből: a galéria abban a mappában lesz.',
      'Húzz ide egy mappát a Fájlkezelőből, hogy a galéria ott legyen.',
      'Nem lett mappa kiválasztva. Ha mégis választottál, és ezt látod, a böngésző magától bezárta a mappaválasztót: húzd inkább a mappát a Fájlkezelőből erre az ablakra.'],
    de: ['Nichts wurde geöffnet. Wenn du eine Datei gewählt hast, versuche die einfache Dateiauswahl oder ziehe die Datei auf die Tafel:',
      'Nicht gespeichert. Wenn du eine vorhandene Datei zum Ersetzen gewählt hast, hat der Browser das evtl. abgelehnt: wähle stattdessen einen neuen Namen.',
      'Du kannst auch einen Ordner aus dem Explorer hierher ziehen: Die Galerie liegt dann in diesem Ordner.',
      'Ziehe einen Ordner aus dem Explorer hierher, um die Galerie dort zu speichern.',
      'Kein Ordner gewählt. Wenn du einen gewählt hast und dies trotzdem siehst, hat der Browser den Ordnerdialog von selbst abgebrochen: Ziehe den Ordner stattdessen aus dem Explorer auf dieses Fenster.'],
    fr: ['Rien n’a été ouvert. Si vous avez choisi un fichier, essayez le sélecteur simple, ou faites glisser le fichier sur le tableau :',
      'Non enregistré. Si vous avez choisi un fichier existant à remplacer, le navigateur a pu refuser : choisissez plutôt un nouveau nom.',
      'Vous pouvez aussi faire glisser un dossier ici depuis l’Explorateur : la galerie sera gardée dans ce dossier.',
      'Faites glisser un dossier ici depuis l’Explorateur pour y garder la galerie.',
      'Aucun dossier choisi. Si vous en avez choisi un et voyez quand même ceci, le navigateur a annulé la fenêtre de lui-même : faites plutôt glisser le dossier depuis l’Explorateur sur cette fenêtre.'],
    it: ['Non è stato aperto nulla. Se hai scelto un file, prova il selettore semplice o trascina il file sulla lavagna:',
      'Non salvato. Se hai scelto un file esistente da sostituire, il browser potrebbe averlo rifiutato: scegli invece un nuovo nome.',
      'Puoi anche trascinare qui una cartella da Esplora file: la galleria sarà tenuta in quella cartella.',
      'Trascina qui una cartella da Esplora file per tenerci la galleria.',
      'Nessuna cartella scelta. Se ne hai scelta una e vedi comunque questo, il browser ha annullato da solo la finestra: trascina invece la cartella da Esplora file su questa finestra.'],
    es: ['No se abrió nada. Si elegiste un archivo, prueba el selector simple o arrastra el archivo a la pizarra:',
      'No se guardó. Si elegiste un archivo existente para reemplazarlo, puede que el navegador lo rechazara: elige un nombre nuevo.',
      'También puedes arrastrar aquí una carpeta desde el Explorador: la galería se guardará en esa carpeta.',
      'Arrastra aquí una carpeta desde el Explorador para guardar la galería en ella.',
      'No se eligió ninguna carpeta. Si elegiste una y aun así ves esto, el navegador canceló el diálogo por sí solo: arrastra la carpeta desde el Explorador a esta ventana.'],
    pt: ['Nada foi aberto. Se você escolheu um arquivo, tente o seletor simples ou arraste o arquivo para o quadro:',
      'Não foi salvo. Se você escolheu um arquivo existente para substituir, o navegador pode ter recusado: escolha um novo nome.',
      'Você também pode arrastar uma pasta do Explorador para cá: a galeria ficará nessa pasta.',
      'Arraste uma pasta do Explorador para cá para manter a galeria nela.',
      'Nenhuma pasta escolhida. Se você escolheu uma e ainda vê isto, o navegador cancelou a janela sozinho: arraste a pasta do Explorador para esta janela.'],
    ru: ['Ничего не открыто. Если вы выбрали файл, попробуйте простой выбор файла или перетащите файл на доску:',
      'Не сохранено. Если вы выбрали существующий файл для замены, браузер мог отказать: выберите новое имя.',
      'Можно также перетащить сюда папку из Проводника: галерея будет храниться в ней.',
      'Перетащите сюда папку из Проводника, чтобы хранить галерею в ней.',
      'Папка не выбрана. Если вы её выбрали, но видите это, браузер сам закрыл окно выбора: перетащите папку из Проводника в это окно.'],
    uk: ['Нічого не відкрито. Якщо ви вибрали файл, спробуйте простий вибір файлу або перетягніть файл на дошку:',
      'Не збережено. Якщо ви вибрали наявний файл для заміни, браузер міг відмовити: виберіть нову назву.',
      'Можна також перетягнути сюди папку з Провідника: галерея зберігатиметься в ній.',
      'Перетягніть сюди папку з Провідника, щоб зберігати галерею в ній.',
      'Папку не вибрано. Якщо ви її вибрали, але бачите це, браузер сам закрив вікно вибору: перетягніть папку з Провідника в це вікно.'],
    tr: ['Hiçbir şey açılmadı. Bir dosya seçtiyseniz basit dosya seçiciyi deneyin veya dosyayı tahtaya sürükleyin:',
      'Kaydedilmedi. Değiştirmek için var olan bir dosya seçtiyseniz tarayıcı reddetmiş olabilir: bunun yerine yeni bir ad seçin.',
      'Dosya Gezgini’nden buraya bir klasör de sürükleyebilirsiniz: galeri o klasörde tutulur.',
      'Galeriyi orada tutmak için Dosya Gezgini’nden buraya bir klasör sürükleyin.',
      'Klasör seçilmedi. Bir klasör seçtiyseniz ve yine de bunu görüyorsanız tarayıcı pencereyi kendiliğinden kapattı: klasörü Dosya Gezgini’nden bu pencereye sürükleyin.'],
    zh: ['未打开任何文件。如果你选了文件，请试试简单文件选择器，或把文件拖到白板上：',
      '未保存。如果你选择了要替换的已有文件，浏览器可能拒绝了：请改用新名称。',
      '也可以从文件资源管理器把文件夹拖到这里：图库将保存在该文件夹中。',
      '从文件资源管理器把文件夹拖到这里，即可把图库放在那里。',
      '未选择文件夹。如果你已选择却仍看到此提示，说明浏览器自行取消了对话框：请从文件资源管理器把文件夹拖到此窗口。'],
    ja: ['何も開かれませんでした。ファイルを選んだ場合は、簡易ファイル選択を試すか、ファイルをボードにドラッグしてください：',
      '保存されませんでした。既存のファイルを置き換えようとした場合、ブラウザが拒否した可能性があります。新しい名前を選んでください。',
      'エクスプローラーからフォルダをここにドラッグすることもできます。ギャラリーはそのフォルダに保存されます。',
      'エクスプローラーからフォルダをここにドラッグすると、ギャラリーをそこに保存できます。',
      'フォルダが選ばれていません。選んだのにこれが表示される場合、ブラウザがダイアログを自動的に取り消しています。エクスプローラーからフォルダをこのウィンドウにドラッグしてください。'],
    ar: ['لم يُفتح شيء. إذا اخترت ملفًا فجرّب أداة الاختيار البسيطة، أو اسحب الملف إلى اللوح:',
      'لم يتم الحفظ. إذا اخترت ملفًا موجودًا لاستبداله فربما رفض المتصفح ذلك: اختر اسمًا جديدًا بدلًا منه.',
      'يمكنك أيضًا سحب مجلد إلى هنا من مستكشف الملفات: سيُحفظ المعرض في ذلك المجلد.',
      'اسحب مجلدًا إلى هنا من مستكشف الملفات لحفظ المعرض فيه.',
      'لم يتم اختيار مجلد. إذا اخترت مجلدًا وما زلت ترى هذا، فقد ألغى المتصفح النافذة من تلقاء نفسه: اسحب المجلد من مستكشف الملفات إلى هذه النافذة.'],
    hi: ['कुछ नहीं खुला। अगर आपने फ़ाइल चुनी थी, तो साधारण फ़ाइल चयनकर्ता आज़माएँ या फ़ाइल को बोर्ड पर खींचें:',
      'सहेजा नहीं गया। अगर आपने बदलने के लिए कोई मौजूदा फ़ाइल चुनी थी, तो ब्राउज़र ने मना किया होगा: इसके बजाय नया नाम चुनें।',
      'आप File Explorer से कोई फ़ोल्डर यहाँ खींच भी सकते हैं: गैलरी उसी फ़ोल्डर में रहेगी।',
      'गैलरी को वहाँ रखने के लिए File Explorer से कोई फ़ोल्डर यहाँ खींचें।',
      'कोई फ़ोल्डर नहीं चुना गया। अगर आपने चुना था और फिर भी यह दिख रहा है, तो ब्राउज़र ने डायलॉग अपने-आप रद्द कर दिया: इसके बजाय File Explorer से फ़ोल्डर को इस विंडो पर खींचें।'],
  };
  /* Import: [menu item, picture placed, unreadable file, PDF from another program]. */
  const IMPORT = {
    en: ['Import…', 'Picture added', 'This file could not be imported.', 'Only PDFs exported from Whiteboard can be imported. For other PDFs, import a PNG or JPEG of the page.'],
    hu: ['Importálás…', 'Kép hozzáadva', 'Ezt a fájlt nem sikerült importálni.', 'Csak a Whiteboardból exportált PDF-ek importálhatók. Más PDF-ből az oldal PNG vagy JPEG képét importáld.'],
    de: ['Importieren…', 'Bild hinzugefügt', 'Diese Datei konnte nicht importiert werden.', 'Nur aus Whiteboard exportierte PDFs lassen sich importieren. Importiere bei anderen PDFs ein PNG- oder JPEG-Bild der Seite.'],
    fr: ['Importer…', 'Image ajoutée', 'Ce fichier n’a pas pu être importé.', 'Seuls les PDF exportés depuis Whiteboard peuvent être importés. Pour les autres PDF, importez une image PNG ou JPEG de la page.'],
    it: ['Importa…', 'Immagine aggiunta', 'Impossibile importare questo file.', 'Si possono importare solo i PDF esportati da Whiteboard. Per gli altri PDF importa un’immagine PNG o JPEG della pagina.'],
    es: ['Importar…', 'Imagen añadida', 'No se pudo importar este archivo.', 'Solo se pueden importar los PDF exportados desde Whiteboard. Para otros PDF, importa una imagen PNG o JPEG de la página.'],
    pt: ['Importar…', 'Imagem adicionada', 'Não foi possível importar este arquivo.', 'Só é possível importar PDFs exportados do Whiteboard. Para outros PDFs, importe uma imagem PNG ou JPEG da página.'],
    ru: ['Импорт…', 'Изображение добавлено', 'Не удалось импортировать этот файл.', 'Импортировать можно только PDF, экспортированные из Whiteboard. Для других PDF импортируйте PNG- или JPEG-изображение страницы.'],
    uk: ['Імпорт…', 'Зображення додано', 'Не вдалося імпортувати цей файл.', 'Імпортувати можна лише PDF, експортовані з Whiteboard. Для інших PDF імпортуйте PNG- або JPEG-зображення сторінки.'],
    tr: ['İçe aktar…', 'Resim eklendi', 'Bu dosya içe aktarılamadı.', 'Yalnızca Whiteboard’dan dışa aktarılan PDF’ler içe aktarılabilir. Diğer PDF’ler için sayfanın PNG veya JPEG görüntüsünü içe aktarın.'],
    zh: ['导入…', '已添加图片', '无法导入此文件。', '只能导入从 Whiteboard 导出的 PDF。其他 PDF 请导入页面的 PNG 或 JPEG 图片。'],
    ja: ['インポート…', '画像を追加しました', 'このファイルはインポートできませんでした。', 'インポートできるのは Whiteboard から書き出した PDF だけです。その他の PDF は、ページの PNG または JPEG 画像をインポートしてください。'],
    ar: ['استيراد…', 'تمت إضافة الصورة', 'تعذّر استيراد هذا الملف.', 'يمكن استيراد ملفات PDF المصدَّرة من Whiteboard فقط. لملفات PDF الأخرى، استورد صورة PNG أو JPEG للصفحة.'],
    hi: ['इम्पोर्ट…', 'चित्र जोड़ा गया', 'यह फ़ाइल इम्पोर्ट नहीं हो सकी।', 'केवल Whiteboard से एक्सपोर्ट की गई PDF इम्पोर्ट की जा सकती हैं। दूसरी PDF के लिए पेज की PNG या JPEG इमेज इम्पोर्ट करें।'],
  };
  /* Gallery backups: [back up, restore, share, backed up to {t}, downloaded {t}, ready to share,
     cancelled, restored {n}, kept {n} beside, not a backup, choose a gallery first]. */
  const BACKUP = {
    en: ['Back up…', 'Restore…', 'Share', 'Gallery backed up to “{t}”', 'Gallery backup “{t}” saved to Downloads', 'The backup is ready.', 'Backup cancelled', 'Restored {n} boards.', '{n} with a name already in use were kept beside the existing ones.', 'This is not a Whiteboard gallery backup.', 'Choose where the gallery lives first, then restore the backup.'],
    hu: ['Biztonsági mentés…', 'Visszaállítás…', 'Megosztás', 'A galéria mentve ide: „{t}”', 'A „{t}” galériamentés a Letöltések mappába került', 'A biztonsági mentés elkészült.', 'Biztonsági mentés megszakítva', '{n} tábla visszaállítva.', '{n} már foglalt nevű tábla a meglévők mellé került.', 'Ez nem Whiteboard galéria-mentés.', 'Előbb válaszd ki, hol legyen a galéria, aztán állítsd vissza a mentést.'],
    de: ['Sichern…', 'Wiederherstellen…', 'Teilen', 'Galerie gesichert in „{t}“', 'Galeriesicherung „{t}“ in Downloads gespeichert', 'Die Sicherung ist bereit.', 'Sicherung abgebrochen', '{n} Tafeln wiederhergestellt.', '{n} mit bereits vergebenem Namen wurden neben den vorhandenen abgelegt.', 'Das ist keine Whiteboard-Galeriesicherung.', 'Wähle zuerst, wo die Galerie liegen soll, und stelle dann die Sicherung wieder her.'],
    fr: ['Sauvegarder…', 'Restaurer…', 'Partager', 'Galerie sauvegardée dans « {t} »', 'Sauvegarde « {t} » enregistrée dans Téléchargements', 'La sauvegarde est prête.', 'Sauvegarde annulée', '{n} tableaux restaurés.', '{n} dont le nom était déjà pris ont été gardés à côté des existants.', 'Ce n’est pas une sauvegarde de galerie Whiteboard.', 'Choisissez d’abord l’emplacement de la galerie, puis restaurez la sauvegarde.'],
    it: ['Backup…', 'Ripristina…', 'Condividi', 'Galleria salvata in “{t}”', 'Backup “{t}” salvato in Download', 'Il backup è pronto.', 'Backup annullato', '{n} lavagne ripristinate.', '{n} con un nome già usato sono state tenute accanto a quelle esistenti.', 'Questo non è un backup della galleria di Whiteboard.', 'Scegli prima dove tenere la galleria, poi ripristina il backup.'],
    es: ['Copia de seguridad…', 'Restaurar…', 'Compartir', 'Galería guardada en «{t}»', 'Copia «{t}» guardada en Descargas', 'La copia de seguridad está lista.', 'Copia de seguridad cancelada', '{n} pizarras restauradas.', '{n} con un nombre ya usado se guardaron junto a las existentes.', 'Esto no es una copia de seguridad de la galería de Whiteboard.', 'Elige primero dónde estará la galería y luego restaura la copia.'],
    pt: ['Fazer backup…', 'Restaurar…', 'Compartilhar', 'Galeria salva em “{t}”', 'Backup “{t}” salvo em Downloads', 'O backup está pronto.', 'Backup cancelado', '{n} quadros restaurados.', '{n} com nome já usado foram mantidos ao lado dos existentes.', 'Isto não é um backup de galeria do Whiteboard.', 'Escolha primeiro onde a galeria vai ficar e depois restaure o backup.'],
    ru: ['Резервная копия…', 'Восстановить…', 'Поделиться', 'Галерея сохранена в «{t}»', 'Копия «{t}» сохранена в «Загрузки»', 'Резервная копия готова.', 'Резервное копирование отменено', 'Восстановлено досок: {n}.', '{n} с уже занятым именем сохранены рядом с существующими.', 'Это не резервная копия галереи Whiteboard.', 'Сначала выберите, где будет галерея, затем восстановите копию.'],
    uk: ['Резервна копія…', 'Відновити…', 'Поділитися', 'Галерею збережено в «{t}»', 'Копію «{t}» збережено в «Завантаження»', 'Резервна копія готова.', 'Резервне копіювання скасовано', 'Відновлено дошок: {n}.', '{n} з уже зайнятою назвою збережено поруч з наявними.', 'Це не резервна копія галереї Whiteboard.', 'Спершу виберіть, де буде галерея, потім відновіть копію.'],
    tr: ['Yedekle…', 'Geri yükle…', 'Paylaş', 'Galeri “{t}” dosyasına yedeklendi', '“{t}” yedeği İndirilenler’e kaydedildi', 'Yedek hazır.', 'Yedekleme iptal edildi', '{n} tahta geri yüklendi.', 'Adı zaten kullanılan {n} tahta mevcutların yanına konuldu.', 'Bu bir Whiteboard galeri yedeği değil.', 'Önce galerinin nerede duracağını seçin, sonra yedeği geri yükleyin.'],
    zh: ['备份…', '恢复…', '共享', '图库已备份到“{t}”', '图库备份“{t}”已保存到“下载”', '备份已准备好。', '已取消备份', '已恢复 {n} 个白板。', '有 {n} 个名称已被占用，已放在现有白板旁边。', '这不是 Whiteboard 图库备份。', '请先选择图库的位置，再恢复备份。'],
    ja: ['バックアップ…', '復元…', '共有', 'ギャラリーを「{t}」にバックアップしました', 'バックアップ「{t}」を「ダウンロード」に保存しました', 'バックアップの準備ができました。', 'バックアップを取り消しました', '{n} 個のボードを復元しました。', '名前が重複した {n} 個は既存のものの隣に保存しました。', 'これは Whiteboard のギャラリーのバックアップではありません。', '先にギャラリーの場所を選んでから、バックアップを復元してください。'],
    ar: ['نسخ احتياطي…', 'استعادة…', 'مشاركة', 'تم نسخ المعرض احتياطيًا إلى «{t}»', 'حُفظت النسخة «{t}» في التنزيلات', 'النسخة الاحتياطية جاهزة.', 'أُلغي النسخ الاحتياطي', 'تمت استعادة {n} من الألواح.', 'تم الاحتفاظ بـ {n} ذات أسماء مستخدمة بجانب الموجودة.', 'هذه ليست نسخة احتياطية لمعرض Whiteboard.', 'اختر مكان المعرض أولًا، ثم استعد النسخة الاحتياطية.'],
    hi: ['बैकअप…', 'पुनर्स्थापित करें…', 'साझा करें', 'गैलरी का बैकअप “{t}” में लिया गया', 'गैलरी बैकअप “{t}” डाउनलोड में सहेजा गया', 'बैकअप तैयार है।', 'बैकअप रद्द किया गया', '{n} बोर्ड पुनर्स्थापित किए गए।', 'पहले से इस्तेमाल नाम वाले {n} बोर्ड मौजूदा बोर्ड के बगल में रखे गए।', 'यह Whiteboard गैलरी बैकअप नहीं है।', 'पहले चुनें कि गैलरी कहाँ रहेगी, फिर बैकअप पुनर्स्थापित करें।'],
  };
  for (const l in BACKUP) if (D[l]) [D[l].gBackup, D[l].gRestore, D[l].gShare, D[l].tBackedUp, D[l].tBackedUpDl, D[l].tBackupReady, D[l].tBackupCancel, D[l].tRestored, D[l].tRestoredKept, D[l].tRestoreBad, D[l].tRestoreFirst] = BACKUP[l];
  /* Counts as "label: n", which reads right for any number in every language: [restored, kept beside, nothing new]. */
  const RESTORED = {
    en: ['Boards restored: {n}.', 'Kept beside a board of the same name: {n}.', 'Everything in this backup is already in the gallery.'],
    hu: ['Visszaállított táblák: {n}.', 'Azonos nevű tábla mellé került: {n}.', 'A mentés minden eleme már megvan a galériában.'],
    de: ['Wiederhergestellte Tafeln: {n}.', 'Neben gleichnamige Tafel gelegt: {n}.', 'Alles aus dieser Sicherung ist schon in der Galerie.'],
    fr: ['Tableaux restaurés : {n}.', 'Gardés à côté d’un tableau du même nom : {n}.', 'Tout le contenu de cette sauvegarde est déjà dans la galerie.'],
    it: ['Lavagne ripristinate: {n}.', 'Tenute accanto a una lavagna con lo stesso nome: {n}.', 'Tutto il contenuto del backup è già nella galleria.'],
    es: ['Pizarras restauradas: {n}.', 'Guardadas junto a una pizarra del mismo nombre: {n}.', 'Todo lo de esta copia ya está en la galería.'],
    pt: ['Quadros restaurados: {n}.', 'Mantidos ao lado de um quadro com o mesmo nome: {n}.', 'Tudo deste backup já está na galeria.'],
    ru: ['Восстановлено досок: {n}.', 'Сохранено рядом с доской того же имени: {n}.', 'Всё из этой копии уже есть в галерее.'],
    uk: ['Відновлено дошок: {n}.', 'Збережено поруч із дошкою з такою ж назвою: {n}.', 'Усе з цієї копії вже є в галереї.'],
    tr: ['Geri yüklenen tahta: {n}.', 'Aynı adlı tahtanın yanına konulan: {n}.', 'Bu yedekteki her şey zaten galeride.'],
    zh: ['已恢复的白板：{n}。', '放在同名白板旁边：{n}。', '此备份中的内容已全部在图库中。'],
    ja: ['復元したボード：{n}。', '同じ名前のボードの隣に保存：{n}。', 'このバックアップの内容はすべてギャラリーにあります。'],
    ar: ['الألواح المستعادة: {n}.', 'حُفظت بجانب لوح بالاسم نفسه: {n}.', 'كل ما في هذه النسخة موجود بالفعل في المعرض.'],
    hi: ['पुनर्स्थापित बोर्ड: {n}।', 'समान नाम वाले बोर्ड के बगल में रखे गए: {n}।', 'इस बैकअप की हर चीज़ पहले से गैलरी में है।'],
  };
  for (const l in RESTORED) if (D[l]) [D[l].tRestored, D[l].tRestoredKept, D[l].tRestoredNone] = RESTORED[l];
  for (const l in IMPORT) if (D[l]) [D[l].mImport, D[l].tImported, D[l].tImportFail, D[l].tImportPdf] = IMPORT[l];
  for (const l in NODIALOG) if (D[l]) [D[l].tOpenFallback, D[l].tSaveAsAbort, D[l].gDrop, D[l].gDropShort, D[l].gPickAbort] = NODIALOG[l];

  /* Limits of running from a local file (file://): no folder access, and existing files cannot be replaced. */
  const LOCAL = {
    en: ['Stored inside this browser. A page opened from a local file is not allowed to use folders; open the app from its web address or install it to keep the gallery in a real folder.',
      'Not saved. Opened from a local file, the app may create new files but the browser does not let it replace existing ones. Choose a new name, or use the installed app.'],
    hu: ['Ebben a böngészőben tárolva. Helyi fájlból megnyitva az oldal nem használhat mappákat; nyisd meg az alkalmazást a webcíméről vagy telepítsd, ha valódi mappában szeretnéd tartani a galériát.',
      'Nincs elmentve. Helyi fájlból megnyitva az alkalmazás létrehozhat új fájlokat, de a böngésző nem engedi a meglévők felülírását. Adj új nevet, vagy használd a telepített alkalmazást.'],
    de: ['In diesem Browser gespeichert. Eine aus einer lokalen Datei geöffnete Seite darf keine Ordner verwenden; öffne die App über ihre Webadresse oder installiere sie, um die Galerie in einem echten Ordner zu halten.',
      'Nicht gespeichert. Aus einer lokalen Datei geöffnet darf die App neue Dateien anlegen, aber der Browser lässt sie keine vorhandenen ersetzen. Wähle einen neuen Namen oder nutze die installierte App.'],
    fr: ['Stockée dans ce navigateur. Une page ouverte depuis un fichier local n’a pas le droit d’utiliser des dossiers ; ouvrez l’app depuis son adresse web ou installez-la pour garder la galerie dans un vrai dossier.',
      'Non enregistré. Ouverte depuis un fichier local, l’app peut créer de nouveaux fichiers, mais le navigateur ne la laisse pas remplacer ceux qui existent. Choisissez un nouveau nom ou utilisez l’app installée.'],
    it: ['Salvata in questo browser. Una pagina aperta da un file locale non può usare le cartelle; apri l’app dal suo indirizzo web o installala per tenere la galleria in una vera cartella.',
      'Non salvato. Aperta da un file locale, l’app può creare nuovi file ma il browser non le permette di sostituire quelli esistenti. Scegli un nuovo nome o usa l’app installata.'],
    es: ['Guardada en este navegador. Una página abierta desde un archivo local no puede usar carpetas; abre la app desde su dirección web o instálala para tener la galería en una carpeta real.',
      'No se guardó. Abierta desde un archivo local, la app puede crear archivos nuevos, pero el navegador no le permite reemplazar los existentes. Elige un nombre nuevo o usa la app instalada.'],
    pt: ['Guardada neste navegador. Uma página aberta de um arquivo local não pode usar pastas; abra o app pelo endereço web ou instale-o para manter a galeria em uma pasta real.',
      'Não foi salvo. Aberto de um arquivo local, o app pode criar arquivos novos, mas o navegador não deixa substituir os existentes. Escolha um novo nome ou use o app instalado.'],
    ru: ['Хранится в этом браузере. Странице, открытой из локального файла, нельзя работать с папками; откройте приложение по веб-адресу или установите его, чтобы галерея лежала в настоящей папке.',
      'Не сохранено. Приложение, открытое из локального файла, может создавать новые файлы, но браузер не позволяет заменять существующие. Выберите новое имя или используйте установленное приложение.'],
    uk: ['Зберігається в цьому браузері. Сторінці, відкритій з локального файлу, не можна працювати з папками; відкрийте застосунок за веб-адресою або встановіть його, щоб галерея була у справжній папці.',
      'Не збережено. Застосунок, відкритий з локального файлу, може створювати нові файли, але браузер не дозволяє замінювати наявні. Виберіть нову назву або скористайтеся встановленим застосунком.'],
    tr: ['Bu tarayıcıda saklanır. Yerel bir dosyadan açılan sayfanın klasör kullanmasına izin verilmez; galeriyi gerçek bir klasörde tutmak için uygulamayı web adresinden açın veya yükleyin.',
      'Kaydedilmedi. Yerel bir dosyadan açıldığında uygulama yeni dosya oluşturabilir, ancak tarayıcı var olanların değiştirilmesine izin vermez. Yeni bir ad seçin veya yüklü uygulamayı kullanın.'],
    zh: ['存放在此浏览器中。从本地文件打开的页面不能使用文件夹；请从网址打开应用或安装应用，才能把图库放在真正的文件夹里。',
      '未保存。从本地文件打开时，应用可以新建文件，但浏览器不允许它替换已有文件。请换一个名称，或使用已安装的应用。'],
    ja: ['このブラウザ内に保存されています。ローカルファイルから開いたページはフォルダを使えません。ギャラリーを実際のフォルダに置くには、Web アドレスからアプリを開くか、インストールしてください。',
      '保存されませんでした。ローカルファイルから開いた場合、アプリは新しいファイルを作成できますが、ブラウザは既存のファイルの置き換えを許可しません。別の名前を選ぶか、インストールしたアプリを使ってください。'],
    ar: ['مخزَّن داخل هذا المتصفح. الصفحة المفتوحة من ملف محلي لا يُسمح لها باستخدام المجلدات؛ افتح التطبيق من عنوانه على الويب أو ثبّته ليكون المعرض في مجلد حقيقي.',
      'لم يتم الحفظ. عند فتح التطبيق من ملف محلي يمكنه إنشاء ملفات جديدة، لكن المتصفح لا يسمح له باستبدال الملفات الموجودة. اختر اسمًا جديدًا أو استخدم التطبيق المثبَّت.'],
    hi: ['इसी ब्राउज़र में संग्रहीत। स्थानीय फ़ाइल से खोले गए पेज को फ़ोल्डर इस्तेमाल करने की अनुमति नहीं होती; गैलरी को असली फ़ोल्डर में रखने के लिए ऐप को उसके वेब पते से खोलें या इंस्टॉल करें।',
      'सहेजा नहीं गया। स्थानीय फ़ाइल से खोलने पर ऐप नई फ़ाइलें बना सकता है, पर ब्राउज़र मौजूदा फ़ाइलें बदलने नहीं देता। नया नाम चुनें या इंस्टॉल किया हुआ ऐप इस्तेमाल करें।'],
  };
  for (const code in LOCAL) { D[code].gLocalNote = LOCAL[code][0]; D[code].tLocalSave = LOCAL[code][1]; }

  /* Choosing the folder for a board saved to the gallery for the first time: [question, button]. */
  const SAVE_HERE = {
    en: ['Choose where to save “{t}”', 'Save here'], hu: ['Válaszd ki, hová mentsük: „{t}”', 'Mentés ide'],
    de: ['Wähle, wo „{t}“ gespeichert werden soll', 'Hier speichern'], fr: ['Choisissez où enregistrer « {t} »', 'Enregistrer ici'],
    it: ['Scegli dove salvare “{t}”', 'Salva qui'], es: ['Elige dónde guardar «{t}»', 'Guardar aquí'],
    pt: ['Escolha onde salvar “{t}”', 'Salvar aqui'], ru: ['Выберите, куда сохранить «{t}»', 'Сохранить здесь'],
    uk: ['Виберіть, куди зберегти «{t}»', 'Зберегти тут'], tr: ['“{t}” nereye kaydedilsin?', 'Buraya kaydet'],
    zh: ['选择“{t}”的保存位置', '保存到这里'], ja: ['「{t}」の保存先を選んでください', 'ここに保存'],
    ar: ['اختر مكان حفظ «{t}»', 'حفظ هنا'], hi: ['चुनें कि “{t}” कहाँ सहेजना है', 'यहाँ सहेजें'],
  };
  for (const code in SAVE_HERE) { D[code].gSaving = SAVE_HERE[code][0]; D[code].gSaveHere = SAVE_HERE[code][1]; }

  /* Grouping the selection, on its style bar. */
  const GROUPS = {
    en: ['Group', 'Ungroup'], hu: ['Csoportosítás', 'Csoport bontása'], de: ['Gruppieren', 'Gruppierung aufheben'],
    fr: ['Grouper', 'Dissocier'], it: ['Raggruppa', 'Separa'], es: ['Agrupar', 'Desagrupar'], pt: ['Agrupar', 'Desagrupar'],
    ru: ['Сгруппировать', 'Разгруппировать'], uk: ['Згрупувати', 'Розгрупувати'], tr: ['Grupla', 'Grubu çöz'],
    zh: ['组合', '取消组合'], ja: ['グループ化', 'グループ解除'], ar: ['تجميع', 'فك التجميع'], hi: ['समूह बनाएँ', 'समूह तोड़ें'],
  };
  for (const code in GROUPS) { D[code].group = GROUPS[code][0]; D[code].ungroup = GROUPS[code][1]; }

  /* Line types, the selection's style bar, duplicate and stickers. Keys in order:
     lineType, dash_solid, dash_dotted, dash_dashed, dash_long, dash_dashdot, thinner, thicker,
     duplicate, saveSticker, addSticker, mStickers, mStickersMenu, sticker, sSetup, sSaving,
     tStickerSaved, tStickerAdded, tDuplicated, tRestoreBadStickers */
  const EXTRA_KEYS = ['lineType', 'dash_solid', 'dash_dotted', 'dash_dashed', 'dash_long', 'dash_dashdot', 'thinner', 'thicker',
    'duplicate', 'saveSticker', 'addSticker', 'mStickers', 'mStickersMenu', 'sticker', 'sSetup', 'sSaving',
    'tStickerSaved', 'tStickerAdded', 'tDuplicated', 'tRestoreBadStickers'];
  const EXTRA = {
    en: ['Line type', 'Solid', 'Dotted', 'Dashed', 'Long dashes', 'Dash and dot', 'Thinner', 'Thicker',
      'Duplicate', 'Save as sticker', 'Add sticker', 'Stickers', 'Stickers…', 'Sticker',
      'Choose where your stickers live. A folder named “Whiteboard stickers” is created there. Browsers do not allow selecting Documents itself: open it and choose or create a folder inside.',
      'Choose a folder for the sticker', 'Sticker saved. Type its name.', 'Sticker added', 'Duplicated', 'This is not a Whiteboard sticker backup.'],
    hu: ['Vonaltípus', 'Folytonos', 'Pontozott', 'Szaggatott', 'Hosszú szaggatott', 'Pont-vonal', 'Vékonyabb', 'Vastagabb',
      'Duplikálás', 'Mentés matricaként', 'Matrica hozzáadása', 'Matricák', 'Matricák…', 'Matrica',
      'Válaszd ki, hol legyenek a matricáid. Ott létrejön egy „Whiteboard stickers” nevű mappa. A böngészők magát a Dokumentumok mappát nem engedik kiválasztani: nyisd meg, és válassz vagy hozz létre benne egy mappát.',
      'Válassz mappát a matricának', 'Matrica mentve. Írd be a nevét.', 'Matrica hozzáadva', 'Duplikálva', 'Ez nem Whiteboard matrica-mentés.'],
    de: ['Linienart', 'Durchgezogen', 'Gepunktet', 'Gestrichelt', 'Lange Striche', 'Strich-Punkt', 'Dünner', 'Dicker',
      'Duplizieren', 'Als Sticker speichern', 'Sticker hinzufügen', 'Sticker', 'Sticker…', 'Sticker',
      'Wähle, wo deine Sticker liegen sollen. Dort wird ein Ordner „Whiteboard stickers“ angelegt. Browser erlauben nicht, „Dokumente“ selbst zu wählen: Öffne es und wähle oder erstelle einen Ordner darin.',
      'Wähle einen Ordner für den Sticker', 'Sticker gespeichert. Gib ihm einen Namen.', 'Sticker hinzugefügt', 'Dupliziert', 'Das ist keine Whiteboard-Stickersicherung.'],
    fr: ['Type de ligne', 'Continue', 'Pointillée', 'Tiretée', 'Longs tirets', 'Tiret-point', 'Plus fin', 'Plus épais',
      'Dupliquer', 'Enregistrer comme autocollant', 'Ajouter un autocollant', 'Autocollants', 'Autocollants…', 'Autocollant',
      'Choisissez l’emplacement de vos autocollants. Un dossier « Whiteboard stickers » y sera créé. Les navigateurs n’autorisent pas la sélection du dossier Documents lui-même : ouvrez-le et choisissez ou créez un dossier dedans.',
      'Choisissez un dossier pour l’autocollant', 'Autocollant enregistré. Saisissez son nom.', 'Autocollant ajouté', 'Dupliqué', 'Ce n’est pas une sauvegarde d’autocollants Whiteboard.'],
    it: ['Tipo di linea', 'Continua', 'Punteggiata', 'Tratteggiata', 'Trattini lunghi', 'Tratto e punto', 'Più sottile', 'Più spessa',
      'Duplica', 'Salva come adesivo', 'Aggiungi adesivo', 'Adesivi', 'Adesivi…', 'Adesivo',
      'Scegli dove tenere i tuoi adesivi. Lì verrà creata una cartella “Whiteboard stickers”. I browser non permettono di selezionare la cartella Documenti stessa: aprila e scegli o crea una cartella al suo interno.',
      'Scegli una cartella per l’adesivo', 'Adesivo salvato. Scrivi il suo nome.', 'Adesivo aggiunto', 'Duplicato', 'Questo non è un backup di adesivi di Whiteboard.'],
    es: ['Tipo de línea', 'Continua', 'Punteada', 'Discontinua', 'Guiones largos', 'Raya y punto', 'Más fina', 'Más gruesa',
      'Duplicar', 'Guardar como pegatina', 'Añadir pegatina', 'Pegatinas', 'Pegatinas…', 'Pegatina',
      'Elige dónde estarán tus pegatinas. Allí se creará una carpeta «Whiteboard stickers». Los navegadores no permiten seleccionar la propia carpeta Documentos: ábrela y elige o crea una carpeta dentro.',
      'Elige una carpeta para la pegatina', 'Pegatina guardada. Escribe su nombre.', 'Pegatina añadida', 'Duplicado', 'Esto no es una copia de seguridad de pegatinas de Whiteboard.'],
    pt: ['Tipo de linha', 'Contínua', 'Pontilhada', 'Tracejada', 'Traços longos', 'Traço e ponto', 'Mais fina', 'Mais grossa',
      'Duplicar', 'Salvar como adesivo', 'Adicionar adesivo', 'Adesivos', 'Adesivos…', 'Adesivo',
      'Escolha onde ficam seus adesivos. Uma pasta “Whiteboard stickers” será criada lá. Os navegadores não permitem selecionar a própria pasta Documentos: abra-a e escolha ou crie uma pasta dentro.',
      'Escolha uma pasta para o adesivo', 'Adesivo salvo. Digite o nome.', 'Adesivo adicionado', 'Duplicado', 'Isto não é um backup de adesivos do Whiteboard.'],
    ru: ['Тип линии', 'Сплошная', 'Точечная', 'Штриховая', 'Длинные штрихи', 'Штрихпунктир', 'Тоньше', 'Толще',
      'Дублировать', 'Сохранить как стикер', 'Добавить стикер', 'Стикеры', 'Стикеры…', 'Стикер',
      'Выберите, где будут храниться стикеры. Там будет создана папка «Whiteboard stickers». Браузеры не позволяют выбрать саму папку «Документы»: откройте её и выберите или создайте папку внутри.',
      'Выберите папку для стикера', 'Стикер сохранён. Введите его имя.', 'Стикер добавлен', 'Продублировано', 'Это не резервная копия стикеров Whiteboard.'],
    uk: ['Тип лінії', 'Суцільна', 'Крапкова', 'Штрихова', 'Довгі штрихи', 'Штрихпунктир', 'Тонша', 'Товща',
      'Дублювати', 'Зберегти як стікер', 'Додати стікер', 'Стікери', 'Стікери…', 'Стікер',
      'Виберіть, де будуть стікери. Там буде створено папку «Whiteboard stickers». Браузери не дозволяють вибрати саму папку «Документи»: відкрийте її та виберіть або створіть папку всередині.',
      'Виберіть папку для стікера', 'Стікер збережено. Введіть його назву.', 'Стікер додано', 'Продубльовано', 'Це не резервна копія стікерів Whiteboard.'],
    tr: ['Çizgi türü', 'Düz', 'Noktalı', 'Kesikli', 'Uzun kesikli', 'Çizgi-nokta', 'Daha ince', 'Daha kalın',
      'Çoğalt', 'Çıkartma olarak kaydet', 'Çıkartma ekle', 'Çıkartmalar', 'Çıkartmalar…', 'Çıkartma',
      'Çıkartmalarınızın nerede duracağını seçin. Orada “Whiteboard stickers” adlı bir klasör oluşturulur. Tarayıcılar Belgeler klasörünün kendisinin seçilmesine izin vermez: açın ve içinde bir klasör seçin veya oluşturun.',
      'Çıkartma için bir klasör seçin', 'Çıkartma kaydedildi. Adını yazın.', 'Çıkartma eklendi', 'Çoğaltıldı', 'Bu bir Whiteboard çıkartma yedeği değil.'],
    zh: ['线条类型', '实线', '点线', '虚线', '长虚线', '点划线', '更细', '更粗',
      '复制', '存为贴纸', '添加贴纸', '贴纸', '贴纸…', '贴纸',
      '选择贴纸的存放位置。那里会创建一个名为“Whiteboard stickers”的文件夹。浏览器不允许直接选择“文档”文件夹本身：请打开它，并在其中选择或新建一个文件夹。',
      '为贴纸选择文件夹', '贴纸已保存。请输入名称。', '已添加贴纸', '已复制', '这不是 Whiteboard 贴纸备份。'],
    ja: ['線の種類', '実線', '点線', '破線', '長い破線', '一点鎖線', '細く', '太く',
      '複製', 'ステッカーとして保存', 'ステッカーを追加', 'ステッカー', 'ステッカー…', 'ステッカー',
      'ステッカーの保存場所を選んでください。そこに「Whiteboard stickers」というフォルダが作られます。ブラウザでは「ドキュメント」フォルダそのものは選べません。開いて、その中のフォルダを選ぶか作成してください。',
      'ステッカーのフォルダを選んでください', 'ステッカーを保存しました。名前を入力してください。', 'ステッカーを追加しました', '複製しました', 'これは Whiteboard のステッカーのバックアップではありません。'],
    ar: ['نوع الخط', 'متصل', 'منقّط', 'متقطع', 'شرطات طويلة', 'شرطة ونقطة', 'أرفع', 'أعرض',
      'تكرار', 'حفظ كملصق', 'إضافة ملصق', 'الملصقات', 'الملصقات…', 'ملصق',
      'اختر مكان ملصقاتك. سيُنشأ هناك مجلد باسم «Whiteboard stickers». لا تسمح المتصفحات باختيار مجلد المستندات نفسه: افتحه واختر أو أنشئ مجلدًا بداخله.',
      'اختر مجلدًا للملصق', 'تم حفظ الملصق. اكتب اسمه.', 'تمت إضافة الملصق', 'تم التكرار', 'هذه ليست نسخة احتياطية لملصقات Whiteboard.'],
    hi: ['रेखा का प्रकार', 'ठोस', 'बिंदुदार', 'डैश वाली', 'लंबे डैश', 'डैश और बिंदु', 'पतली', 'मोटी',
      'डुप्लिकेट', 'स्टिकर के रूप में सहेजें', 'स्टिकर जोड़ें', 'स्टिकर', 'स्टिकर…', 'स्टिकर',
      'चुनें कि आपके स्टिकर कहाँ रहेंगे। वहाँ “Whiteboard stickers” नाम का फ़ोल्डर बनेगा। ब्राउज़र स्वयं दस्तावेज़ फ़ोल्डर चुनने नहीं देते: उसे खोलें और उसके अंदर कोई फ़ोल्डर चुनें या बनाएँ।',
      'स्टिकर के लिए फ़ोल्डर चुनें', 'स्टिकर सहेजा गया। उसका नाम लिखें।', 'स्टिकर जोड़ा गया', 'डुप्लिकेट किया गया', 'यह Whiteboard स्टिकर बैकअप नहीं है।'],
  };
  for (const l in EXTRA) if (D[l]) EXTRA_KEYS.forEach((k, i) => { D[l][k] = EXTRA[l][i]; });

  /* Scratching out: [setting, its note, done]. */
  const SCRATCH = {
    en: ['Scratch out to delete', 'Quickly scribble back and forth over something to delete it, like crossing out on paper.', 'Scratched out'],
    hu: ['Áthúzással törlés', 'Gyorsan firkálj át oda-vissza valamin a törléséhez, mint amikor papíron kihúzol valamit.', 'Kihúzva'],
    de: ['Durchkritzeln zum Löschen', 'Kritzle schnell hin und her über etwas, um es zu löschen, wie beim Durchstreichen auf Papier.', 'Durchgestrichen'],
    fr: ['Gribouiller pour supprimer', 'Gribouillez rapidement par-dessus un élément pour le supprimer, comme une rature sur papier.', 'Raturé'],
    it: ['Scarabocchia per eliminare', 'Scarabocchia velocemente avanti e indietro su qualcosa per eliminarlo, come cancellare su carta.', 'Cancellato'],
    es: ['Tachar para borrar', 'Garabatea rápido de un lado a otro sobre algo para borrarlo, como al tachar en papel.', 'Tachado'],
    pt: ['Rabiscar para apagar', 'Rabisque rapidamente de um lado para o outro sobre algo para apagá-lo, como riscar no papel.', 'Riscado'],
    ru: ['Зачеркнуть для удаления', 'Быстро почеркайте туда-сюда поверх объекта, чтобы удалить его, как зачёркивают на бумаге.', 'Зачёркнуто'],
    uk: ['Закреслити для видалення', 'Швидко почеркайте туди-сюди поверх об’єкта, щоб видалити його, як закреслюють на папері.', 'Закреслено'],
    tr: ['Karalayarak sil', 'Bir şeyi silmek için üzerine hızla ileri geri karalayın, kâğıtta üstünü çizer gibi.', 'Karalandı'],
    zh: ['涂抹删除', '在对象上快速来回涂抹即可删除，就像在纸上划掉一样。', '已划掉'],
    ja: ['塗りつぶして削除', '紙の上で線を引いて消すように、対象の上を素早く往復して描くと削除されます。', '消しました'],
    ar: ['الشطب للحذف', 'اخربش بسرعة ذهابًا وإيابًا فوق شيء لحذفه، كما تشطب على الورق.', 'تم الشطب'],
    hi: ['काटकर हटाएँ', 'किसी चीज़ पर तेज़ी से आगे-पीछे घसीटें ताकि वह हट जाए, जैसे कागज़ पर काटते हैं।', 'काट दिया गया'],
  };
  for (const l in SCRATCH) if (D[l]) [D[l].scratch, D[l].scratchNote, D[l].tScratched] = SCRATCH[l];

  /* Highlighter, laser, pressure, sheets, PDFs, share links. Keys in NEW_KEYS order. */
  const NEW_KEYS = ['highlighter', 'laser', 'mNewSheet', 'mShare', 'pressure', 'pressureNote',
    'sheetTitle', 'sheetNote', 'orientation', 'portrait', 'landscape', 'catA', 'catB', 'catUS', 'catScreen',
    'szLetter', 'szLegal', 'szTabloid', 'szExecutive', 'szHalfLetter', 'szIndex', 'szSlide169', 'szSlide43', 'szSquare', 'tNewSheet',
    'tPdfReading', 'tPdfFail', 'confirmPdf', 'openPdf', 'tImportedPdf',
    'shareTitle', 'shareNote', 'shareLinkLabel', 'shareCopy', 'shareSend', 'shareChars', 'shareLong', 'shareNoPics', 'shareNoPdf',
    'tCopied', 'tSharedOpened', 'tShareBad', 'tShareFail'];
  const NEW = {
    en: ['Highlighter', 'Laser pointer', 'New sheet…', 'Share link…', 'Pressure sensitivity', 'Press harder with a stylus for thicker lines. When off, every line keeps the same thickness.',
      'New sheet', 'A board with a fixed paper size. Exports keep only what is on the sheet; you can still draw around it.', 'Orientation', 'Portrait', 'Landscape', 'A sizes (ISO)', 'B sizes (ISO)', 'North American', 'Screens and slides',
      'Letter', 'Legal', 'Tabloid', 'Executive', 'Half Letter', 'Index card', 'Slide 16:9', 'Slide 4:3', 'Square', 'New sheet: {t}',
      'Reading the PDF… page {n} of {t}', 'Could not read this PDF', 'Open this PDF as a new sheet? It replaces the current board (you can undo it).', 'Open PDF', 'Imported {n} pages',
      'Share link', 'Anyone with this link can open a copy of the board. The board travels inside the link itself; it is not uploaded anywhere.', 'Link', 'Copy link', 'Share…', '{n} characters',
      'This is a long link. Copying and pasting it works, but some apps and emails cut long links short.', 'Pictures aren’t included in share links ({n} left out).', 'The PDF pages aren’t included, only what was drawn on them.',
      'Link copied', 'Opened a shared board', 'This share link is damaged or incomplete', 'Could not make the link'],
    hu: ['Szövegkiemelő', 'Lézermutató', 'Új lap…', 'Megosztási link…', 'Nyomásérzékenység', 'Erősebben nyomva a tollat vastagabb a vonal. Kikapcsolva minden vonal egyforma vastag.',
      'Új lap', 'Rögzített papírméretű tábla. Az exportálás csak azt tartja meg, ami a lapon van; körülötte is rajzolhatsz.', 'Tájolás', 'Álló', 'Fekvő', 'A méretek (ISO)', 'B méretek (ISO)', 'Észak-amerikai', 'Képernyők és diák',
      'Letter', 'Legal', 'Tabloid', 'Executive', 'Fél Letter', 'Kartoték', 'Dia 16:9', 'Dia 4:3', 'Négyzet', 'Új lap: {t}',
      'PDF beolvasása… {n}. oldal / {t}', 'Ez a PDF nem olvasható be', 'Megnyitod ezt a PDF-et új lapként? A jelenlegi tábla helyére kerül (visszavonható).', 'PDF megnyitása', '{n} oldal importálva',
      'Megosztási link', 'Aki megkapja ezt a linket, megnyithatja a tábla egy másolatát. A tábla magában a linkben utazik, sehová nem töltődik fel.', 'Link', 'Link másolása', 'Megosztás…', '{n} karakter',
      'Ez egy hosszú link. Másolva és beillesztve működik, de egyes alkalmazások és levelezők levágják a hosszú linkeket.', 'A képek nem kerülnek bele a megosztási linkbe ({n} kimaradt).', 'A PDF oldalai nem kerülnek bele, csak az, amit rájuk rajzoltál.',
      'Link másolva', 'Megosztott tábla megnyitva', 'Ez a megosztási link sérült vagy hiányos', 'Nem sikerült elkészíteni a linket'],
    de: ['Textmarker', 'Laserpointer', 'Neues Blatt…', 'Link teilen…', 'Druckempfindlichkeit', 'Mit dem Stift fester drücken ergibt dickere Linien. Aus: Jede Linie bleibt gleich dick.',
      'Neues Blatt', 'Eine Tafel mit fester Papiergröße. Exporte enthalten nur, was auf dem Blatt ist; daneben kannst du trotzdem zeichnen.', 'Ausrichtung', 'Hochformat', 'Querformat', 'A-Formate (ISO)', 'B-Formate (ISO)', 'Nordamerikanisch', 'Bildschirme und Folien',
      'Letter', 'Legal', 'Tabloid', 'Executive', 'Half Letter', 'Karteikarte', 'Folie 16:9', 'Folie 4:3', 'Quadrat', 'Neues Blatt: {t}',
      'PDF wird gelesen… Seite {n} von {t}', 'Dieses PDF konnte nicht gelesen werden', 'Dieses PDF als neues Blatt öffnen? Es ersetzt die aktuelle Tafel (rückgängig machbar).', 'PDF öffnen', '{n} Seiten importiert',
      'Link teilen', 'Wer diesen Link hat, kann eine Kopie der Tafel öffnen. Die Tafel steckt im Link selbst und wird nirgends hochgeladen.', 'Link', 'Link kopieren', 'Teilen…', '{n} Zeichen',
      'Das ist ein langer Link. Kopieren und Einfügen funktioniert, aber manche Apps und E-Mail-Programme kürzen lange Links.', 'Bilder sind in Links nicht enthalten ({n} ausgelassen).', 'Die PDF-Seiten sind nicht enthalten, nur was darauf gezeichnet wurde.',
      'Link kopiert', 'Geteilte Tafel geöffnet', 'Dieser Link ist beschädigt oder unvollständig', 'Der Link konnte nicht erstellt werden'],
    fr: ['Surligneur', 'Pointeur laser', 'Nouvelle feuille…', 'Lien de partage…', 'Sensibilité à la pression', 'Appuyez plus fort avec un stylet pour des traits plus épais. Désactivé, chaque trait garde la même épaisseur.',
      'Nouvelle feuille', 'Un tableau au format papier fixe. Les exports ne gardent que ce qui est sur la feuille ; vous pouvez quand même dessiner autour.', 'Orientation', 'Portrait', 'Paysage', 'Formats A (ISO)', 'Formats B (ISO)', 'Amérique du Nord', 'Écrans et diapositives',
      'Letter', 'Legal', 'Tabloïd', 'Executive', 'Demi-Letter', 'Fiche bristol', 'Diapo 16:9', 'Diapo 4:3', 'Carré', 'Nouvelle feuille : {t}',
      'Lecture du PDF… page {n} sur {t}', 'Impossible de lire ce PDF', 'Ouvrir ce PDF comme nouvelle feuille ? Il remplace le tableau actuel (annulable).', 'Ouvrir le PDF', '{n} pages importées',
      'Lien de partage', 'Toute personne ayant ce lien peut ouvrir une copie du tableau. Le tableau voyage dans le lien lui-même ; il n’est envoyé nulle part.', 'Lien', 'Copier le lien', 'Partager…', '{n} caractères',
      'Ce lien est long. Le copier-coller fonctionne, mais certaines applis et messageries coupent les liens longs.', 'Les images ne sont pas incluses dans les liens ({n} omises).', 'Les pages du PDF ne sont pas incluses, seulement ce qui a été dessiné dessus.',
      'Lien copié', 'Tableau partagé ouvert', 'Ce lien de partage est abîmé ou incomplet', 'Impossible de créer le lien'],
    it: ['Evidenziatore', 'Puntatore laser', 'Nuovo foglio…', 'Link di condivisione…', 'Sensibilità alla pressione', 'Premi di più con la penna per linee più spesse. Se disattivata, ogni linea ha lo stesso spessore.',
      'Nuovo foglio', 'Una lavagna di formato fisso. Le esportazioni tengono solo ciò che è sul foglio; puoi comunque disegnare intorno.', 'Orientamento', 'Verticale', 'Orizzontale', 'Formati A (ISO)', 'Formati B (ISO)', 'Nordamericani', 'Schermi e diapositive',
      'Letter', 'Legal', 'Tabloid', 'Executive', 'Mezzo Letter', 'Scheda', 'Diapositiva 16:9', 'Diapositiva 4:3', 'Quadrato', 'Nuovo foglio: {t}',
      'Lettura del PDF… pagina {n} di {t}', 'Impossibile leggere questo PDF', 'Aprire questo PDF come nuovo foglio? Sostituisce la lavagna attuale (puoi annullare).', 'Apri PDF', '{n} pagine importate',
      'Link di condivisione', 'Chiunque abbia questo link può aprire una copia della lavagna. La lavagna viaggia dentro il link; non viene caricata da nessuna parte.', 'Link', 'Copia link', 'Condividi…', '{n} caratteri',
      'Questo link è lungo. Copiarlo e incollarlo funziona, ma alcune app ed email accorciano i link lunghi.', 'Le immagini non sono incluse nei link ({n} escluse).', 'Le pagine del PDF non sono incluse, solo ciò che vi è stato disegnato sopra.',
      'Link copiato', 'Lavagna condivisa aperta', 'Questo link è danneggiato o incompleto', 'Impossibile creare il link'],
    es: ['Resaltador', 'Puntero láser', 'Nueva hoja…', 'Enlace para compartir…', 'Sensibilidad a la presión', 'Presiona más con el lápiz para trazos más gruesos. Desactivada, todos los trazos tienen el mismo grosor.',
      'Nueva hoja', 'Una pizarra de tamaño de papel fijo. Las exportaciones solo incluyen lo que está en la hoja; puedes dibujar alrededor igualmente.', 'Orientación', 'Vertical', 'Horizontal', 'Tamaños A (ISO)', 'Tamaños B (ISO)', 'Norteamericanos', 'Pantallas y diapositivas',
      'Carta', 'Oficio', 'Tabloide', 'Ejecutivo', 'Media carta', 'Ficha', 'Diapositiva 16:9', 'Diapositiva 4:3', 'Cuadrado', 'Nueva hoja: {t}',
      'Leyendo el PDF… página {n} de {t}', 'No se pudo leer este PDF', '¿Abrir este PDF como hoja nueva? Sustituye la pizarra actual (se puede deshacer).', 'Abrir PDF', '{n} páginas importadas',
      'Enlace para compartir', 'Cualquiera con este enlace puede abrir una copia de la pizarra. La pizarra viaja dentro del propio enlace; no se sube a ningún sitio.', 'Enlace', 'Copiar enlace', 'Compartir…', '{n} caracteres',
      'Es un enlace largo. Copiar y pegar funciona, pero algunas apps y correos recortan los enlaces largos.', 'Las imágenes no se incluyen en los enlaces ({n} omitidas).', 'Las páginas del PDF no se incluyen, solo lo que se dibujó sobre ellas.',
      'Enlace copiado', 'Pizarra compartida abierta', 'Este enlace está dañado o incompleto', 'No se pudo crear el enlace'],
    pt: ['Marca-texto', 'Ponteiro laser', 'Nova folha…', 'Link de partilha…', 'Sensibilidade à pressão', 'Pressione mais com a caneta para traços mais grossos. Desligada, todos os traços têm a mesma espessura.',
      'Nova folha', 'Um quadro com tamanho de papel fixo. As exportações só incluem o que está na folha; pode desenhar à volta na mesma.', 'Orientação', 'Retrato', 'Paisagem', 'Tamanhos A (ISO)', 'Tamanhos B (ISO)', 'Norte-americanos', 'Ecrãs e diapositivos',
      'Carta', 'Ofício', 'Tabloide', 'Executivo', 'Meia carta', 'Ficha', 'Diapositivo 16:9', 'Diapositivo 4:3', 'Quadrado', 'Nova folha: {t}',
      'A ler o PDF… página {n} de {t}', 'Não foi possível ler este PDF', 'Abrir este PDF como nova folha? Substitui o quadro atual (pode desfazer).', 'Abrir PDF', '{n} páginas importadas',
      'Link de partilha', 'Quem tiver este link pode abrir uma cópia do quadro. O quadro viaja dentro do próprio link; não é enviado para lado nenhum.', 'Link', 'Copiar link', 'Partilhar…', '{n} caracteres',
      'Este link é longo. Copiar e colar funciona, mas algumas apps e emails cortam links longos.', 'As imagens não são incluídas nos links ({n} deixadas de fora).', 'As páginas do PDF não são incluídas, só o que foi desenhado sobre elas.',
      'Link copiado', 'Quadro partilhado aberto', 'Este link está danificado ou incompleto', 'Não foi possível criar o link'],
    ru: ['Маркер', 'Лазерная указка', 'Новый лист…', 'Ссылка для отправки…', 'Чувствительность к нажиму', 'Сильнее нажимайте стилусом, чтобы линия была толще. Если выключено, все линии одной толщины.',
      'Новый лист', 'Доска фиксированного формата бумаги. В экспорт попадает только то, что на листе; рисовать вокруг всё равно можно.', 'Ориентация', 'Книжная', 'Альбомная', 'Форматы A (ISO)', 'Форматы B (ISO)', 'Североамериканские', 'Экраны и слайды',
      'Letter', 'Legal', 'Tabloid', 'Executive', 'Half Letter', 'Карточка', 'Слайд 16:9', 'Слайд 4:3', 'Квадрат', 'Новый лист: {t}',
      'Чтение PDF… страница {n} из {t}', 'Не удалось прочитать этот PDF', 'Открыть этот PDF как новый лист? Он заменит текущую доску (можно отменить).', 'Открыть PDF', 'Импортировано страниц: {n}',
      'Ссылка для отправки', 'Любой, у кого есть ссылка, может открыть копию доски. Доска хранится в самой ссылке и никуда не загружается.', 'Ссылка', 'Копировать ссылку', 'Поделиться…', 'Символов: {n}',
      'Это длинная ссылка. Копирование и вставка работают, но некоторые приложения и почта обрезают длинные ссылки.', 'Изображения не входят в ссылку (пропущено: {n}).', 'Страницы PDF не входят в ссылку, только нарисованное поверх них.',
      'Ссылка скопирована', 'Открыта присланная доска', 'Эта ссылка повреждена или неполная', 'Не удалось создать ссылку'],
    uk: ['Маркер', 'Лазерна указка', 'Новий аркуш…', 'Посилання для надсилання…', 'Чутливість до натиску', 'Сильніше натискайте стилусом, щоб лінія була товща. Якщо вимкнено, усі лінії однакової товщини.',
      'Новий аркуш', 'Дошка фіксованого формату паперу. В експорт потрапляє лише те, що на аркуші; малювати навколо все одно можна.', 'Орієнтація', 'Книжкова', 'Альбомна', 'Формати A (ISO)', 'Формати B (ISO)', 'Північноамериканські', 'Екрани та слайди',
      'Letter', 'Legal', 'Tabloid', 'Executive', 'Half Letter', 'Картка', 'Слайд 16:9', 'Слайд 4:3', 'Квадрат', 'Новий аркуш: {t}',
      'Читання PDF… сторінка {n} з {t}', 'Не вдалося прочитати цей PDF', 'Відкрити цей PDF як новий аркуш? Він замінить поточну дошку (можна скасувати).', 'Відкрити PDF', 'Імпортовано сторінок: {n}',
      'Посилання для надсилання', 'Будь-хто з цим посиланням може відкрити копію дошки. Дошка зберігається в самому посиланні й нікуди не завантажується.', 'Посилання', 'Копіювати посилання', 'Поділитися…', 'Символів: {n}',
      'Це довге посилання. Копіювання й вставлення працюють, але деякі застосунки та пошта обрізають довгі посилання.', 'Зображення не входять у посилання (пропущено: {n}).', 'Сторінки PDF не входять у посилання, лише намальоване поверх них.',
      'Посилання скопійовано', 'Відкрито надіслану дошку', 'Це посилання пошкоджене або неповне', 'Не вдалося створити посилання'],
    tr: ['Fosforlu kalem', 'Lazer işaretçi', 'Yeni sayfa…', 'Paylaşım bağlantısı…', 'Basınç hassasiyeti', 'Kalemle daha sert bastırınca çizgi kalınlaşır. Kapalıyken her çizgi aynı kalınlıktadır.',
      'Yeni sayfa', 'Sabit kâğıt boyutunda bir tahta. Dışa aktarma yalnızca sayfadakileri içerir; çevresine yine de çizebilirsiniz.', 'Yön', 'Dikey', 'Yatay', 'A boyutları (ISO)', 'B boyutları (ISO)', 'Kuzey Amerika', 'Ekranlar ve slaytlar',
      'Letter', 'Legal', 'Tabloid', 'Executive', 'Yarım Letter', 'Fiş kartı', 'Slayt 16:9', 'Slayt 4:3', 'Kare', 'Yeni sayfa: {t}',
      'PDF okunuyor… sayfa {n}/{t}', 'Bu PDF okunamadı', 'Bu PDF yeni sayfa olarak açılsın mı? Geçerli tahtanın yerini alır (geri alınabilir).', 'PDF’yi aç', '{n} sayfa içe aktarıldı',
      'Paylaşım bağlantısı', 'Bu bağlantıya sahip herkes tahtanın bir kopyasını açabilir. Tahta bağlantının içinde taşınır; hiçbir yere yüklenmez.', 'Bağlantı', 'Bağlantıyı kopyala', 'Paylaş…', '{n} karakter',
      'Bu uzun bir bağlantı. Kopyalayıp yapıştırmak işe yarar, ancak bazı uygulamalar ve e-postalar uzun bağlantıları kısaltır.', 'Resimler bağlantıya dahil edilmez ({n} tanesi çıkarıldı).', 'PDF sayfaları dahil edilmez, yalnızca üzerlerine çizilenler.',
      'Bağlantı kopyalandı', 'Paylaşılan tahta açıldı', 'Bu paylaşım bağlantısı bozuk veya eksik', 'Bağlantı oluşturulamadı'],
    zh: ['荧光笔', '激光笔', '新建纸张…', '分享链接…', '压感', '用触控笔用力按压可画出更粗的线条。关闭时，每条线粗细相同。',
      '新建纸张', '固定纸张尺寸的白板。导出时只保留纸张上的内容；你仍可在纸张周围绘制。', '方向', '纵向', '横向', 'A 系列（ISO）', 'B 系列（ISO）', '北美', '屏幕和幻灯片',
      'Letter', 'Legal', 'Tabloid', 'Executive', '半 Letter', '索引卡', '幻灯片 16:9', '幻灯片 4:3', '正方形', '新建纸张：{t}',
      '正在读取 PDF… 第 {n} 页，共 {t} 页', '无法读取此 PDF', '将此 PDF 作为新纸张打开？它会替换当前白板（可以撤销）。', '打开 PDF', '已导入 {n} 页',
      '分享链接', '任何拥有此链接的人都能打开白板的副本。白板就保存在链接本身中，不会上传到任何地方。', '链接', '复制链接', '分享…', '{n} 个字符',
      '这是一个很长的链接。复制粘贴可以使用，但有些应用和邮件会截断长链接。', '分享链接不包含图片（已省略 {n} 张）。', '不包含 PDF 页面，只包含在其上绘制的内容。',
      '链接已复制', '已打开分享的白板', '此分享链接已损坏或不完整', '无法生成链接'],
    ja: ['蛍光ペン', 'レーザーポインター', '新しい用紙…', '共有リンク…', '筆圧', 'スタイラスを強く押すほど線が太くなります。オフにすると、すべての線が同じ太さになります。',
      '新しい用紙', '用紙サイズが決まったボードです。書き出しには用紙上の内容だけが含まれます。用紙の外にも描けます。', '向き', '縦', '横', 'A 判（ISO）', 'B 判（ISO）', '北米', '画面とスライド',
      'レター', 'リーガル', 'タブロイド', 'エグゼクティブ', 'ハーフレター', '情報カード', 'スライド 16:9', 'スライド 4:3', '正方形', '新しい用紙：{t}',
      'PDF を読み込み中… {n} / {t} ページ', 'この PDF を読み込めませんでした', 'この PDF を新しい用紙として開きますか？今のボードと置き換わります（取り消せます）。', 'PDF を開く', '{n} ページを読み込みました',
      '共有リンク', 'このリンクを持っている人は誰でもボードのコピーを開けます。ボードはリンクそのものに含まれ、どこにもアップロードされません。', 'リンク', 'リンクをコピー', '共有…', '{n} 文字',
      '長いリンクです。コピーして貼り付ければ使えますが、アプリやメールによっては長いリンクが途中で切れます。', '画像は共有リンクに含まれません（{n} 枚を省略）。', 'PDF のページは含まれず、その上に描いた内容だけが含まれます。',
      'リンクをコピーしました', '共有されたボードを開きました', 'この共有リンクは壊れているか不完全です', 'リンクを作成できませんでした'],
    ar: ['قلم تمييز', 'مؤشر ليزر', 'ورقة جديدة…', 'رابط مشاركة…', 'الحساسية للضغط', 'اضغط بالقلم بقوة أكبر لخطوط أعرض. عند الإيقاف يبقى سُمك كل الخطوط واحدًا.',
      'ورقة جديدة', 'لوحة بحجم ورق ثابت. لا يشمل التصدير إلا ما على الورقة؛ ويمكنك الرسم حولها مع ذلك.', 'الاتجاه', 'طولي', 'عرضي', 'مقاسات A ‏(ISO)', 'مقاسات B ‏(ISO)', 'أمريكا الشمالية', 'الشاشات والشرائح',
      'Letter', 'Legal', 'Tabloid', 'Executive', 'نصف Letter', 'بطاقة فهرسة', 'شريحة 16:9', 'شريحة 4:3', 'مربع', 'ورقة جديدة: {t}',
      'جارٍ قراءة PDF… الصفحة {n} من {t}', 'تعذّرت قراءة ملف PDF هذا', 'فتح ملف PDF هذا كورقة جديدة؟ سيحل محل اللوحة الحالية (يمكنك التراجع).', 'فتح PDF', 'تم استيراد {n} صفحات',
      'رابط مشاركة', 'يمكن لأي شخص لديه هذا الرابط فتح نسخة من اللوحة. اللوحة محفوظة داخل الرابط نفسه ولا تُرفع إلى أي مكان.', 'الرابط', 'نسخ الرابط', 'مشاركة…', '{n} حرفًا',
      'هذا رابط طويل. النسخ واللصق يعملان، لكن بعض التطبيقات والبريد الإلكتروني تقطع الروابط الطويلة.', 'لا تُضمَّن الصور في روابط المشاركة (استُبعد {n}).', 'لا تُضمَّن صفحات PDF، بل ما رُسم فوقها فقط.',
      'تم نسخ الرابط', 'تم فتح لوحة مشتركة', 'رابط المشاركة هذا تالف أو غير مكتمل', 'تعذّر إنشاء الرابط'],
    hi: ['हाइलाइटर', 'लेज़र पॉइंटर', 'नई शीट…', 'शेयर लिंक…', 'दबाव संवेदनशीलता', 'स्टाइलस से ज़्यादा दबाएँ तो रेखा मोटी होगी। बंद होने पर हर रेखा एक जैसी मोटी रहती है।',
      'नई शीट', 'तय काग़ज़ आकार वाला बोर्ड। एक्सपोर्ट में केवल शीट पर का हिस्सा आता है; आप उसके आसपास भी बना सकते हैं।', 'दिशा', 'खड़ा', 'आड़ा', 'A आकार (ISO)', 'B आकार (ISO)', 'उत्तर अमेरिकी', 'स्क्रीन और स्लाइड',
      'Letter', 'Legal', 'Tabloid', 'Executive', 'आधा Letter', 'इंडेक्स कार्ड', 'स्लाइड 16:9', 'स्लाइड 4:3', 'वर्ग', 'नई शीट: {t}',
      'PDF पढ़ा जा रहा है… पृष्ठ {n} / {t}', 'यह PDF पढ़ा नहीं जा सका', 'इस PDF को नई शीट के रूप में खोलें? यह मौजूदा बोर्ड की जगह लेगा (पूर्ववत किया जा सकता है)।', 'PDF खोलें', '{n} पृष्ठ इम्पोर्ट किए गए',
      'शेयर लिंक', 'जिसके पास भी यह लिंक है, वह बोर्ड की एक प्रति खोल सकता है। बोर्ड लिंक के अंदर ही रहता है; कहीं अपलोड नहीं होता।', 'लिंक', 'लिंक कॉपी करें', 'शेयर करें…', '{n} वर्ण',
      'यह लंबा लिंक है। कॉपी-पेस्ट काम करता है, पर कुछ ऐप और ईमेल लंबे लिंक काट देते हैं।', 'शेयर लिंक में चित्र शामिल नहीं होते ({n} छोड़े गए)।', 'PDF के पृष्ठ शामिल नहीं हैं, केवल उन पर बनाया गया हिस्सा।',
      'लिंक कॉपी हो गया', 'साझा किया गया बोर्ड खोला गया', 'यह शेयर लिंक ख़राब या अधूरा है', 'लिंक नहीं बन सका'],
  };
  for (const l in NEW) if (D[l]) NEW_KEYS.forEach((k, i) => { D[l][k] = NEW[l][i]; });

  /* Adding pages to a sheet: [above, below, done]. */
  const PAGES = {
    en: ['Add a page above', 'Add a page below', 'Page added'],
    hu: ['Új oldal fölé', 'Új oldal alá', 'Oldal hozzáadva'],
    de: ['Seite oberhalb hinzufügen', 'Seite unterhalb hinzufügen', 'Seite hinzugefügt'],
    fr: ['Ajouter une page au-dessus', 'Ajouter une page en dessous', 'Page ajoutée'],
    it: ['Aggiungi una pagina sopra', 'Aggiungi una pagina sotto', 'Pagina aggiunta'],
    es: ['Añadir una página arriba', 'Añadir una página abajo', 'Página añadida'],
    pt: ['Adicionar uma página acima', 'Adicionar uma página abaixo', 'Página adicionada'],
    ru: ['Добавить страницу сверху', 'Добавить страницу снизу', 'Страница добавлена'],
    uk: ['Додати сторінку зверху', 'Додати сторінку знизу', 'Сторінку додано'],
    tr: ['Üste sayfa ekle', 'Alta sayfa ekle', 'Sayfa eklendi'],
    zh: ['在上方添加一页', '在下方添加一页', '已添加页面'],
    ja: ['上にページを追加', '下にページを追加', 'ページを追加しました'],
    ar: ['إضافة صفحة في الأعلى', 'إضافة صفحة في الأسفل', 'تمت إضافة صفحة'],
    hi: ['ऊपर पृष्ठ जोड़ें', 'नीचे पृष्ठ जोड़ें', 'पृष्ठ जोड़ा गया'],
  };
  for (const l in PAGES) if (D[l]) [D[l].addPageAbove, D[l].addPageBelow, D[l].tPageAdded] = PAGES[l];

  /* Lined canvas; keeping the gallery safe on iPhone and iPad; smarter backups. Keys in KEEP_KEYS order. */
  const KEEP_KEYS = ['lined', 'tHomeTip', 'gotIt', 'gBackupChanges', 'tBackupNudge', 'gBackupNow', 'tNoChanges',
    'filesCopy', 'filesCopyNote', 'tCopyReady', 'gAddBoards', 'tAddedBoards', 'tExportReady'];
  const KEEP = {
    en: ['Lined', 'Tip: add Whiteboard to your Home Screen (Share → Add to Home Screen). iPhone and iPad keep a Home Screen app’s gallery far more safely than a browser tab’s.', 'Got it',
      'Back up changes ({n})…', '{n} boards aren’t in a backup yet. Back them up now?', 'Back up', 'Nothing has changed since the last backup',
      'Save a copy to Files', 'Every Save to gallery also opens the share sheet, so you can keep the board in Files, for example with a Shortcut that saves into one folder.', 'Your copy for Files is ready', 'Add boards…', 'Added {n} boards', 'Your export is ready'],
    hu: ['Vonalas', 'Tipp: tedd a Whiteboardot a Főképernyőre (Megosztás → Főképernyőhöz adás). Az iPhone és az iPad a Főképernyőről indított alkalmazás galériáját sokkal biztonságosabban őrzi, mint egy böngészőlapét.', 'Értem',
      'Változások mentése ({n})…', '{n} tábla még nincs biztonsági mentésben. Mented most?', 'Mentés', 'Az utolsó mentés óta semmi sem változott',
      'Másolat a Fájlokba', 'Minden galériába mentés megnyitja a megosztási lapot is, így a táblát a Fájlokban is megtarthatod, például egy olyan Paranccsal, amely egy mappába ment.', 'A Fájlokba szánt másolat kész', 'Táblák hozzáadása…', '{n} tábla hozzáadva', 'Az export elkészült'],
    de: ['Liniert', 'Tipp: Leg Whiteboard auf den Home-Bildschirm (Teilen → Zum Home-Bildschirm). iPhone und iPad bewahren die Galerie einer Home-Bildschirm-App viel sicherer auf als die eines Browser-Tabs.', 'Verstanden',
      'Änderungen sichern ({n})…', '{n} Tafeln sind noch in keiner Sicherung. Jetzt sichern?', 'Sichern', 'Seit der letzten Sicherung hat sich nichts geändert',
      'Kopie in Dateien sichern', 'Jedes Sichern in der Galerie öffnet auch das Teilen-Menü, damit du die Tafel in Dateien behalten kannst, etwa mit einem Kurzbefehl, der in einen Ordner sichert.', 'Deine Kopie für Dateien ist bereit', 'Tafeln hinzufügen…', '{n} Tafeln hinzugefügt', 'Dein Export ist bereit'],
    fr: ['Ligné', 'Astuce : ajoutez Whiteboard à l’écran d’accueil (Partager → Sur l’écran d’accueil). L’iPhone et l’iPad conservent la galerie d’une app de l’écran d’accueil bien plus sûrement que celle d’un onglet.', 'Compris',
      'Sauvegarder les changements ({n})…', '{n} tableaux ne sont dans aucune sauvegarde. Les sauvegarder maintenant ?', 'Sauvegarder', 'Rien n’a changé depuis la dernière sauvegarde',
      'Copie dans Fichiers', 'Chaque enregistrement dans la galerie ouvre aussi le menu de partage, pour garder le tableau dans Fichiers, par exemple avec un raccourci qui enregistre dans un dossier.', 'Votre copie pour Fichiers est prête', 'Ajouter des tableaux…', '{n} tableaux ajoutés', 'Votre export est prêt'],
    it: ['A righe', 'Suggerimento: aggiungi Whiteboard alla schermata Home (Condividi → Aggiungi alla schermata Home). iPhone e iPad conservano la galleria di un’app della schermata Home molto più al sicuro di quella di una scheda.', 'Ho capito',
      'Backup delle modifiche ({n})…', '{n} lavagne non sono ancora in un backup. Farlo ora?', 'Backup', 'Nulla è cambiato dall’ultimo backup',
      'Copia in File', 'Ogni salvataggio nella galleria apre anche il foglio di condivisione, così puoi tenere la lavagna in File, ad esempio con un comando rapido che salva in una cartella.', 'La copia per File è pronta', 'Aggiungi lavagne…', '{n} lavagne aggiunte', 'L’esportazione è pronta'],
    es: ['Rayado', 'Consejo: añade Whiteboard a la pantalla de inicio (Compartir → Añadir a pantalla de inicio). El iPhone y el iPad conservan la galería de una app de la pantalla de inicio mucho mejor que la de una pestaña.', 'Entendido',
      'Copiar cambios ({n})…', '{n} pizarras aún no están en ninguna copia. ¿Hacer la copia ahora?', 'Hacer copia', 'Nada ha cambiado desde la última copia',
      'Guardar copia en Archivos', 'Cada vez que guardas en la galería se abre también la hoja de compartir, para conservar la pizarra en Archivos, por ejemplo con un atajo que guarda en una carpeta.', 'Tu copia para Archivos está lista', 'Añadir pizarras…', '{n} pizarras añadidas', 'Tu exportación está lista'],
    pt: ['Pautado', 'Dica: adicione o Whiteboard ao ecrã principal (Partilhar → Adicionar ao ecrã principal). O iPhone e o iPad guardam a galeria de uma app do ecrã principal com muito mais segurança do que a de um separador.', 'Entendi',
      'Copiar alterações ({n})…', '{n} quadros ainda não estão em nenhuma cópia. Fazer a cópia agora?', 'Fazer cópia', 'Nada mudou desde a última cópia',
      'Guardar cópia em Ficheiros', 'Cada gravação na galeria abre também a folha de partilha, para manter o quadro em Ficheiros, por exemplo com um atalho que guarda numa pasta.', 'A sua cópia para Ficheiros está pronta', 'Adicionar quadros…', '{n} quadros adicionados', 'A sua exportação está pronta'],
    ru: ['Линейка', 'Совет: добавьте Whiteboard на экран «Домой» (Поделиться → На экран «Домой»). iPhone и iPad хранят галерею приложения с экрана «Домой» гораздо надёжнее, чем галерею вкладки браузера.', 'Понятно',
      'Сохранить изменения ({n})…', 'Досок без резервной копии: {n}. Сохранить сейчас?', 'Сохранить', 'С последней резервной копии ничего не изменилось',
      'Копия в «Файлы»', 'Каждое сохранение в галерею открывает и меню «Поделиться», чтобы сохранить доску в «Файлы», например быстрой командой, которая сохраняет в одну папку.', 'Копия для «Файлов» готова', 'Добавить доски…', 'Добавлено досок: {n}', 'Экспорт готов'],
    uk: ['Лінійка', 'Порада: додайте Whiteboard на початковий екран (Поширити → На початковий екран). iPhone та iPad зберігають галерею застосунку з початкового екрана набагато надійніше, ніж галерею вкладки браузера.', 'Зрозуміло',
      'Зберегти зміни ({n})…', 'Дошок без резервної копії: {n}. Зберегти зараз?', 'Зберегти', 'Від останньої резервної копії нічого не змінилося',
      'Копія у «Файли»', 'Кожне збереження в галерею відкриває й меню «Поширити», щоб зберегти дошку у «Файли», наприклад швидкою командою, яка зберігає в одну папку.', 'Копія для «Файлів» готова', 'Додати дошки…', 'Додано дошок: {n}', 'Експорт готовий'],
    tr: ['Çizgili', 'İpucu: Whiteboard’u Ana Ekran’a ekleyin (Paylaş → Ana Ekrana Ekle). iPhone ve iPad, Ana Ekran uygulamasının galerisini tarayıcı sekmesininkinden çok daha güvenli saklar.', 'Anladım',
      'Değişiklikleri yedekle ({n})…', '{n} tahta henüz hiçbir yedekte yok. Şimdi yedeklensin mi?', 'Yedekle', 'Son yedekten beri hiçbir şey değişmedi',
      'Dosyalar’a kopya kaydet', 'Galeriye her kayıt paylaşım sayfasını da açar; böylece tahtayı Dosyalar’da tutabilirsiniz, örneğin tek bir klasöre kaydeden bir Kestirme ile.', 'Dosyalar için kopyanız hazır', 'Tahta ekle…', '{n} tahta eklendi', 'Dışa aktarma hazır'],
    zh: ['横线', '提示：将 Whiteboard 添加到主屏幕（分享 → 添加到主屏幕）。iPhone 和 iPad 保存主屏幕应用的图库要比保存浏览器标签页的可靠得多。', '知道了',
      '备份更改（{n}）…', '有 {n} 个白板还没有备份。现在备份吗？', '备份', '自上次备份以来没有任何更改',
      '在“文件”中保存副本', '每次保存到图库时也会打开分享面板，以便把白板保存到“文件”，例如使用一个保存到固定文件夹的快捷指令。', '用于“文件”的副本已准备好', '添加白板…', '已添加 {n} 个白板', '导出已准备好'],
    ja: ['罫線', 'ヒント：Whiteboard をホーム画面に追加しましょう（共有 → ホーム画面に追加）。iPhone と iPad は、ブラウザのタブよりホーム画面のアプリのギャラリーをはるかに確実に保存します。', 'OK',
      '変更をバックアップ（{n}）…', 'バックアップされていないボードが {n} 個あります。今バックアップしますか？', 'バックアップ', '前回のバックアップから変更はありません',
      '「ファイル」にコピーを保存', 'ギャラリーに保存するたびに共有シートも開くので、ボードを「ファイル」に残せます。たとえば 1 つのフォルダに保存するショートカットを使えます。', '「ファイル」用のコピーの準備ができました', 'ボードを追加…', '{n} 個のボードを追加しました', '書き出しの準備ができました'],
    ar: ['مسطّر', 'نصيحة: أضف Whiteboard إلى الشاشة الرئيسية (مشاركة ← إضافة إلى الشاشة الرئيسية). يحفظ iPhone وiPad معرض تطبيق الشاشة الرئيسية بأمان أكبر بكثير من معرض علامة تبويب المتصفح.', 'حسنًا',
      'نسخ التغييرات احتياطيًا ({n})…', 'لم تُنسخ {n} لوحات احتياطيًا بعد. هل تنسخها الآن؟', 'نسخ احتياطي', 'لم يتغير شيء منذ آخر نسخة احتياطية',
      'حفظ نسخة في الملفات', 'كل حفظ في المعرض يفتح أيضًا ورقة المشاركة، لتحتفظ باللوحة في تطبيق الملفات، مثلًا باختصار يحفظ في مجلد واحد.', 'نسختك للملفات جاهزة', 'إضافة لوحات…', 'تمت إضافة {n} لوحات', 'التصدير جاهز'],
    hi: ['रेखांकित', 'सुझाव: Whiteboard को होम स्क्रीन पर जोड़ें (शेयर → होम स्क्रीन में जोड़ें)। iPhone और iPad होम स्क्रीन ऐप की गैलरी को ब्राउज़र टैब की तुलना में कहीं ज़्यादा सुरक्षित रखते हैं।', 'समझ गया',
      'बदलावों का बैकअप ({n})…', '{n} बोर्ड अभी किसी बैकअप में नहीं हैं। अभी बैकअप लें?', 'बैकअप लें', 'पिछले बैकअप के बाद कुछ नहीं बदला',
      'Files में कॉपी सहेजें', 'गैलरी में हर बार सहेजने पर शेयर शीट भी खुलती है, ताकि आप बोर्ड को Files में रख सकें, जैसे किसी एक फ़ोल्डर में सहेजने वाले शॉर्टकट से।', 'Files के लिए आपकी कॉपी तैयार है', 'बोर्ड जोड़ें…', '{n} बोर्ड जोड़े गए', 'आपका एक्सपोर्ट तैयार है'],
  };
  for (const l in KEEP) if (D[l]) KEEP_KEYS.forEach((k, i) => { D[l][k] = KEEP[l][i]; });
  const ADDED_NONE = {
    en: 'Those boards are already in the gallery',
    hu: 'Ezek a táblák már a galériában vannak',
    de: 'Diese Tafeln sind schon in der Galerie',
    fr: 'Ces tableaux sont déjà dans la galerie',
    it: 'Queste lavagne sono già nella galleria',
    es: 'Esas pizarras ya están en la galería',
    pt: 'Esses quadros já estão na galeria',
    ru: 'Эти доски уже есть в галерее',
    uk: 'Ці дошки вже є в галереї',
    tr: 'Bu tahtalar zaten galeride',
    zh: '这些白板已在图库中',
    ja: 'これらのボードはすでにギャラリーにあります',
    ar: 'هذه اللوحات موجودة في المعرض بالفعل',
    hi: 'ये बोर्ड पहले से गैलरी में हैं',
  };
  for (const l in ADDED_NONE) if (D[l]) D[l].tAddedNone = ADDED_NONE[l];

  /* Canvas pattern in exports; deleting an empty page: [title, note, delete, done]. */
  const PATTERN = {
    en: ['Canvas pattern', 'Include the dots, lines or grid of the canvas', 'Delete this empty page', 'Page deleted'],
    hu: ['Vászon mintája', 'A vászon pontjai, vonalai vagy rácsa is kerüljön bele', 'Üres oldal törlése', 'Oldal törölve'],
    de: ['Muster der Fläche', 'Punkte, Linien oder Raster der Fläche mit exportieren', 'Diese leere Seite löschen', 'Seite gelöscht'],
    fr: ['Motif du fond', 'Inclure les points, les lignes ou la grille du fond', 'Supprimer cette page vide', 'Page supprimée'],
    it: ['Motivo dello sfondo', 'Includi i punti, le righe o la griglia dello sfondo', 'Elimina questa pagina vuota', 'Pagina eliminata'],
    es: ['Patrón del lienzo', 'Incluir los puntos, las líneas o la cuadrícula del lienzo', 'Eliminar esta página vacía', 'Página eliminada'],
    pt: ['Padrão da tela', 'Incluir os pontos, as linhas ou a grelha da tela', 'Eliminar esta página vazia', 'Página eliminada'],
    ru: ['Узор фона', 'Добавить точки, линейку или сетку фона', 'Удалить эту пустую страницу', 'Страница удалена'],
    uk: ['Візерунок тла', 'Додати крапки, лінійку або сітку тла', 'Видалити цю порожню сторінку', 'Сторінку видалено'],
    tr: ['Tuval deseni', 'Tuvalin noktalarını, çizgilerini veya ızgarasını ekle', 'Bu boş sayfayı sil', 'Sayfa silindi'],
    zh: ['画布图案', '包含画布的点、横线或网格', '删除此空白页', '已删除页面'],
    ja: ['キャンバスの模様', 'キャンバスの点、罫線、方眼を含める', 'この空のページを削除', 'ページを削除しました'],
    ar: ['نقش اللوحة', 'تضمين نقاط اللوحة أو خطوطها أو شبكتها', 'حذف هذه الصفحة الفارغة', 'تم حذف الصفحة'],
    hi: ['कैनवास पैटर्न', 'कैनवास के बिंदु, रेखाएँ या ग्रिड शामिल करें', 'यह ख़ाली पृष्ठ हटाएँ', 'पृष्ठ हटाया गया'],
  };
  for (const l in PATTERN) if (D[l]) [D[l].exportPattern, D[l].exportPatternNote, D[l].deletePage, D[l].tPageDeleted] = PATTERN[l];

  /* Contrast edge on black and white ink in a transparent export: [title, note]. */
  const HALO = {
    en: ['Contrast edge', 'A thin edge of the opposite colour round black and white ink, so it shows on light and dark backgrounds alike'],
    hu: ['Kontrasztos szegély', 'Vékony, ellentétes színű szegély a fekete és fehér tinta körül, hogy világos és sötét háttéren is látszódjon'],
    de: ['Kontrastrand', 'Ein feiner Rand in der Gegenfarbe um schwarze und weiße Tinte, damit sie auf hellem und dunklem Hintergrund sichtbar ist'],
    fr: ['Bord contrasté', 'Un fin contour de la couleur opposée autour de l’encre noire et blanche, visible sur fond clair comme sombre'],
    it: ['Bordo a contrasto', 'Un sottile bordo del colore opposto attorno all’inchiostro nero e bianco, visibile su sfondi chiari e scuri'],
    es: ['Borde de contraste', 'Un borde fino del color opuesto alrededor de la tinta negra y blanca, para que se vea en fondos claros y oscuros'],
    pt: ['Contorno de contraste', 'Um contorno fino da cor oposta à volta da tinta preta e branca, para se ver em fundos claros e escuros'],
    ru: ['Контрастная кайма', 'Тонкая кайма противоположного цвета вокруг чёрных и белых линий, чтобы их было видно на светлом и тёмном фоне'],
    uk: ['Контрастна облямівка', 'Тонка облямівка протилежного кольору навколо чорних і білих ліній, щоб їх було видно на світлому й темному тлі'],
    tr: ['Kontrast kenarı', 'Siyah ve beyaz mürekkebin çevresinde karşıt renkte ince bir kenar; açık ve koyu arka planda görünür'],
    zh: ['对比描边', '在黑色和白色笔迹周围加一圈相反颜色的细边，使其在浅色和深色背景上都清晰可见'],
    ja: ['コントラストの縁', '黒と白のインクの周りに反対色の細い縁を付け、明るい背景でも暗い背景でも見えるようにします'],
    ar: ['حافة تباين', 'حافة رفيعة باللون المعاكس حول الحبر الأسود والأبيض، ليظهر على الخلفيات الفاتحة والداكنة'],
    hi: ['कंट्रास्ट किनारा', 'काली और सफ़ेद स्याही के चारों ओर उलटे रंग का पतला किनारा, ताकि वह हल्की और गहरी दोनों पृष्ठभूमि पर दिखे'],
  };
  for (const l in HALO) if (D[l]) [D[l].expHalo, D[l].expHaloNote] = HALO[l];

  /* Invite others (Settings): [link and title, note, copy button, copied]. */
  const INVITE = {
    en: ['Invite others', 'Scan it with a phone camera to open Whiteboard. It’s free, and works in any browser.', 'Copy link', 'Link copied'],
    hu: ['Hívj meg másokat', 'Olvasd be telefonos kamerával a Whiteboard megnyitásához. Ingyenes, és bármilyen böngészőben működik.', 'Link másolása', 'Link kimásolva'],
    de: ['Andere einladen', 'Mit der Handykamera scannen, um Whiteboard zu öffnen. Kostenlos und in jedem Browser.', 'Link kopieren', 'Link kopiert'],
    fr: ['Inviter d’autres personnes', 'Scannez-le avec l’appareil photo d’un téléphone pour ouvrir Whiteboard. C’est gratuit et fonctionne dans tout navigateur.', 'Copier le lien', 'Lien copié'],
    it: ['Invita altri', 'Inquadralo con la fotocamera del telefono per aprire Whiteboard. È gratis e funziona in ogni browser.', 'Copia link', 'Link copiato'],
    es: ['Invitar a otros', 'Escanéalo con la cámara del móvil para abrir Whiteboard. Es gratis y funciona en cualquier navegador.', 'Copiar enlace', 'Enlace copiado'],
    pt: ['Convidar outras pessoas', 'Leia-o com a câmara do telemóvel para abrir o Whiteboard. É grátis e funciona em qualquer navegador.', 'Copiar ligação', 'Ligação copiada'],
    ru: ['Пригласить других', 'Отсканируйте камерой телефона, чтобы открыть Whiteboard. Бесплатно, работает в любом браузере.', 'Копировать ссылку', 'Ссылка скопирована'],
    uk: ['Запросити інших', 'Відскануйте камерою телефона, щоб відкрити Whiteboard. Безкоштовно, працює в будь-якому браузері.', 'Копіювати посилання', 'Посилання скопійовано'],
    tr: ['Başkalarını davet et', 'Whiteboard’u açmak için telefon kamerasıyla tarayın. Ücretsizdir ve her tarayıcıda çalışır.', 'Bağlantıyı kopyala', 'Bağlantı kopyalandı'],
    zh: ['邀请他人', '用手机相机扫描即可打开 Whiteboard。免费，任何浏览器都能用。', '复制链接', '已复制链接'],
    ja: ['ほかの人を招待', 'スマートフォンのカメラで読み取ると Whiteboard が開きます。無料で、どのブラウザでも使えます。', 'リンクをコピー', 'リンクをコピーしました'],
    ar: ['ادعُ الآخرين', 'امسحه بكاميرا الهاتف لفتح Whiteboard. مجاني ويعمل في أي متصفح.', 'نسخ الرابط', 'تم نسخ الرابط'],
    hi: ['दूसरों को आमंत्रित करें', 'Whiteboard खोलने के लिए फ़ोन के कैमरे से स्कैन करें। यह मुफ़्त है और किसी भी ब्राउज़र में चलता है।', 'लिंक कॉपी करें', 'लिंक कॉपी हुआ'],
  };
  for (const l in INVITE) if (D[l]) [D[l].invite, D[l].inviteNote, D[l].inviteCopy, D[l].tInviteCopied] = INVITE[l];

  /* Other apps (Settings): [link and title, note, what Circuit Lab is]. */
  const APPS = {
    en: ['Other apps', 'Free, and they work in any browser.', 'Build and simulate electronic circuits: transistors, op-amps, logic gates, an oscilloscope and animated current flow.'],
    hu: ['További appok', 'Ingyenesek, és bármilyen böngészőben működnek.', 'Építs és szimulálj elektronikus áramköröket: tranzisztorok, műveleti erősítők, logikai kapuk, oszcilloszkóp és animált áramfolyás.'],
    de: ['Weitere Apps', 'Kostenlos und in jedem Browser.', 'Elektronische Schaltungen bauen und simulieren: Transistoren, Operationsverstärker, Logikgatter, ein Oszilloskop und animierter Stromfluss.'],
    fr: ['Autres applis', 'Gratuites, et fonctionnent dans tout navigateur.', 'Construisez et simulez des circuits électroniques : transistors, amplis op, portes logiques, un oscilloscope et le courant animé.'],
    it: ['Altre app', 'Gratis, e funzionano in ogni browser.', 'Costruisci e simula circuiti elettronici: transistor, amplificatori operazionali, porte logiche, un oscilloscopio e la corrente animata.'],
    es: ['Otras apps', 'Gratis, y funcionan en cualquier navegador.', 'Construye y simula circuitos electrónicos: transistores, amplificadores operacionales, puertas lógicas, un osciloscopio y la corriente animada.'],
    pt: ['Outras apps', 'Grátis, e funcionam em qualquer navegador.', 'Construa e simule circuitos eletrónicos: transístores, amplificadores operacionais, portas lógicas, um osciloscópio e a corrente animada.'],
    ru: ['Другие приложения', 'Бесплатные, работают в любом браузере.', 'Собирайте и моделируйте электронные схемы: транзисторы, операционные усилители, логические элементы, осциллограф и анимация тока.'],
    uk: ['Інші застосунки', 'Безкоштовні, працюють у будь-якому браузері.', 'Збирайте й моделюйте електронні схеми: транзистори, операційні підсилювачі, логічні елементи, осцилограф і анімація струму.'],
    tr: ['Diğer uygulamalar', 'Ücretsizdir ve her tarayıcıda çalışır.', 'Elektronik devreler kurun ve simüle edin: transistörler, op-amp’ler, mantık kapıları, osiloskop ve hareketli akım.'],
    zh: ['其他应用', '免费，任何浏览器都能用。', '搭建并仿真电子电路：晶体管、运算放大器、逻辑门、示波器，以及动态电流显示。'],
    ja: ['ほかのアプリ', '無料で、どのブラウザでも使えます。', '電子回路を組み立ててシミュレーション：トランジスタ、オペアンプ、論理ゲート、オシロスコープ、電流のアニメーション。'],
    ar: ['تطبيقات أخرى', 'مجانية، وتعمل في أي متصفح.', 'ابنِ الدوائر الإلكترونية وحاكِها: ترانزستورات ومضخّمات عمليات وبوابات منطقية وراسم إشارة وتيار متحرك.'],
    hi: ['अन्य ऐप्स', 'मुफ़्त हैं, और किसी भी ब्राउज़र में चलते हैं।', 'इलेक्ट्रॉनिक सर्किट बनाएँ और सिम्युलेट करें: ट्रांज़िस्टर, ऑप-एम्प, लॉजिक गेट, ऑसिलोस्कोप और चलती धारा।'],
  };
  for (const l in APPS) if (D[l]) [D[l].otherApps, D[l].appsNote, D[l].appCircuitLab] = APPS[l];
  /* Physics Lab beside it. */
  const PHYSICS = {
    en: 'Build mechanisms and watch them move: bars, gears, springs, sand and water, with real physics.',
    hu: 'Szerkezetek építése, amelyek meg is mozdulnak: rudak, fogaskerekek, rugók, homok és víz, valódi fizikával.',
    de: 'Mechanismen bauen und in Bewegung sehen: Stangen, Zahnräder, Federn, Sand und Wasser, mit echter Physik.',
    fr: 'Construisez des mécanismes et regardez-les bouger : barres, engrenages, ressorts, sable et eau, avec une vraie physique.',
    it: 'Costruisci meccanismi e guardali muoversi: aste, ingranaggi, molle, sabbia e acqua, con una fisica reale.',
    es: 'Construye mecanismos y míralos moverse: barras, engranajes, muelles, arena y agua, con física real.',
    pt: 'Construa mecanismos e veja-os se mover: barras, engrenagens, molas, areia e água, com física de verdade.',
    ru: 'Собирайте механизмы и смотрите, как они движутся: стержни, шестерни, пружины, песок и вода, с настоящей физикой.',
    uk: 'Складайте механізми й дивіться, як вони рухаються: стрижні, шестерні, пружини, пісок і вода, зі справжньою фізикою.',
    tr: 'Mekanizmalar kurun ve hareketlerini izleyin: çubuklar, dişliler, yaylar, kum ve su, gerçek fizikle.',
    zh: '搭建机构并看它们动起来：杆、齿轮、弹簧、沙子和水，都遵循真实的物理规律。',
    ja: '機構を組み立てて動きを見よう：棒、歯車、ばね、砂、水が本物の物理で動きます。',
    ar: 'ابنِ آليات وشاهدها تتحرك: قضبان وتروس ونوابض ورمل وماء، بفيزياء حقيقية.',
    hi: 'यंत्र बनाएँ और उन्हें चलते देखें: छड़ें, गियर, स्प्रिंग, रेत और पानी, असली भौतिकी के साथ।',
  };
  for (const l in PHYSICS) if (D[l]) D[l].appPhysicsLab = PHYSICS[l];
  const CHEMISTRY = {
    en: 'Pour, heat, titrate and electrolyze real substances on a chemistry bench, with their colors, pH and heat worked out.',
    hu: 'Önts, melegíts, titrálj és elektrolizálj valódi anyagokat egy kémiai asztalon, kiszámított színekkel, pH-val és hővel.',
    de: 'Gieße, erhitze, titriere und elektrolysiere echte Stoffe auf einem Labortisch, mit berechneten Farben, pH und Wärme.',
    fr: 'Versez, chauffez, titrez et électrolysez de vraies substances sur une paillasse, avec couleurs, pH et chaleur calculés.',
    it: 'Versa, scalda, titola ed elettrolizza sostanze reali su un banco di chimica, con colori, pH e calore calcolati.',
    es: 'Vierte, calienta, valora y electroliza sustancias reales en un laboratorio, con colores, pH y calor calculados.',
    pt: 'Despeje, aqueça, titule e eletrolise substâncias reais numa bancada de química, com cores, pH e calor calculados.',
    ru: 'Переливайте, нагревайте, титруйте и разлагайте током настоящие вещества на химическом столе: цвет, pH и тепло рассчитываются.',
    uk: 'Переливайте, нагрівайте, титруйте й розкладайте струмом справжні речовини на хімічному столі: колір, pH і тепло розраховуються.',
    tr: 'Bir kimya tezgâhında gerçek maddeleri dökün, ısıtın, titre edin ve elektroliz edin; renk, pH ve ısı hesaplanır.',
    zh: '在化学实验台上倾倒、加热、滴定和电解真实物质，颜色、pH 和热量都经过计算。',
    ja: '化学の実験台で本物の物質を注ぎ、加熱し、滴定し、電気分解。色も pH も熱も計算されます。',
    ar: 'صُب وسخّن وعاير وحلّل بالكهرباء مواد حقيقية على طاولة كيمياء، بألوان وpH وحرارة محسوبة.',
    hi: 'रसायन की मेज़ पर असली पदार्थ उड़ेलें, गर्म करें, अनुमापन और विद्युत अपघटन करें; रंग, pH और ऊष्मा की गणना होती है।',
  };
  for (const l in CHEMISTRY) if (D[l]) D[l].appChemistryLab = CHEMISTRY[l];

  /* Opening a pasted share link; asking before a link replaces unsaved work. */
  const LINK_KEYS = ['mOpenLink', 'openLinkTitle', 'openLinkNote', 'openLinkGo', 'confirmShared', 'openSharedBtn', 'tLinkBad'];
  const LINK = {
    en: ['Open share link…', 'Open a share link', 'Paste a link someone shared with you. It opens as a copy of their board.', 'Open', 'Open the shared board? It replaces the current board, which has unsaved changes (you can undo it).', 'Open board', 'That isn’t a Whiteboard share link'],
    hu: ['Megosztási link megnyitása…', 'Megosztási link megnyitása', 'Illeszd be a veled megosztott linket. A tábla másolataként nyílik meg.', 'Megnyitás', 'Megnyitod a megosztott táblát? A jelenlegi, nem mentett változásokat tartalmazó tábla helyére kerül (visszavonható).', 'Tábla megnyitása', 'Ez nem Whiteboard megosztási link'],
    de: ['Geteilten Link öffnen…', 'Geteilten Link öffnen', 'Füge einen Link ein, den jemand mit dir geteilt hat. Er öffnet sich als Kopie der Tafel.', 'Öffnen', 'Die geteilte Tafel öffnen? Sie ersetzt die aktuelle Tafel mit ungesicherten Änderungen (rückgängig machbar).', 'Tafel öffnen', 'Das ist kein Whiteboard-Link'],
    fr: ['Ouvrir un lien partagé…', 'Ouvrir un lien partagé', 'Collez un lien qu’on vous a envoyé. Il s’ouvre comme une copie du tableau.', 'Ouvrir', 'Ouvrir le tableau partagé ? Il remplace le tableau actuel, qui a des modifications non enregistrées (annulable).', 'Ouvrir le tableau', 'Ce n’est pas un lien de partage Whiteboard'],
    it: ['Apri link condiviso…', 'Apri un link condiviso', 'Incolla un link che qualcuno ti ha mandato. Si apre come copia della lavagna.', 'Apri', 'Aprire la lavagna condivisa? Sostituisce la lavagna attuale, che ha modifiche non salvate (puoi annullare).', 'Apri lavagna', 'Questo non è un link di Whiteboard'],
    es: ['Abrir enlace compartido…', 'Abrir un enlace compartido', 'Pega un enlace que alguien te haya enviado. Se abre como una copia de la pizarra.', 'Abrir', '¿Abrir la pizarra compartida? Sustituye la pizarra actual, que tiene cambios sin guardar (se puede deshacer).', 'Abrir pizarra', 'Eso no es un enlace de Whiteboard'],
    pt: ['Abrir link partilhado…', 'Abrir um link partilhado', 'Cole um link que alguém partilhou consigo. Abre como uma cópia do quadro.', 'Abrir', 'Abrir o quadro partilhado? Substitui o quadro atual, que tem alterações por guardar (pode desfazer).', 'Abrir quadro', 'Isso não é um link do Whiteboard'],
    ru: ['Открыть ссылку…', 'Открыть присланную ссылку', 'Вставьте ссылку, которую вам прислали. Доска откроется как копия.', 'Открыть', 'Открыть присланную доску? Она заменит текущую доску с несохранёнными изменениями (можно отменить).', 'Открыть доску', 'Это не ссылка Whiteboard'],
    uk: ['Відкрити посилання…', 'Відкрити надіслане посилання', 'Вставте посилання, яке вам надіслали. Дошка відкриється як копія.', 'Відкрити', 'Відкрити надіслану дошку? Вона замінить поточну дошку з незбереженими змінами (можна скасувати).', 'Відкрити дошку', 'Це не посилання Whiteboard'],
    tr: ['Paylaşım bağlantısı aç…', 'Paylaşım bağlantısı aç', 'Sizinle paylaşılan bir bağlantıyı yapıştırın. Tahtanın bir kopyası olarak açılır.', 'Aç', 'Paylaşılan tahta açılsın mı? Kaydedilmemiş değişiklikleri olan geçerli tahtanın yerini alır (geri alınabilir).', 'Tahtayı aç', 'Bu bir Whiteboard paylaşım bağlantısı değil'],
    zh: ['打开分享链接…', '打开分享链接', '粘贴别人分享给你的链接。它会以白板副本的形式打开。', '打开', '打开分享的白板？它会替换当前有未保存更改的白板（可以撤销）。', '打开白板', '这不是 Whiteboard 分享链接'],
    ja: ['共有リンクを開く…', '共有リンクを開く', '共有されたリンクを貼り付けてください。ボードのコピーとして開きます。', '開く', '共有されたボードを開きますか？保存されていない変更がある今のボードと置き換わります（取り消せます）。', 'ボードを開く', 'Whiteboard の共有リンクではありません'],
    ar: ['فتح رابط مشاركة…', 'فتح رابط مشاركة', 'الصق رابطًا شاركه أحدهم معك. يُفتح كنسخة من لوحته.', 'فتح', 'فتح اللوحة المشتركة؟ ستحل محل اللوحة الحالية التي فيها تغييرات غير محفوظة (يمكنك التراجع).', 'فتح اللوحة', 'هذا ليس رابط مشاركة من Whiteboard'],
    hi: ['शेयर लिंक खोलें…', 'शेयर लिंक खोलें', 'किसी का भेजा लिंक चिपकाएँ। बोर्ड एक कॉपी के रूप में खुलेगा।', 'खोलें', 'साझा बोर्ड खोलें? यह मौजूदा बोर्ड की जगह लेगा, जिसमें बिना सहेजे बदलाव हैं (पूर्ववत किया जा सकता है)।', 'बोर्ड खोलें', 'यह Whiteboard शेयर लिंक नहीं है'],
  };
  for (const l in LINK) if (D[l]) LINK_KEYS.forEach((k, i) => { D[l][k] = LINK[l][i]; });

  /* Autosave refused (storage full); a share link over an opened PDF. */
  const STORE = {
    en: ['The browser’s storage for this app is full, so this board couldn’t be kept here. Save it to a file or the gallery so it isn’t lost.', 'Open the shared board? It replaces the PDF you have open (you can undo it).'],
    hu: ['A böngésző tárhelye megtelt ennél az alkalmazásnál, ezért ez a tábla nem tárolható itt. Mentsd fájlba vagy a galériába, hogy ne vesszen el.', 'Megnyitod a megosztott táblát? A megnyitott PDF helyére kerül (visszavonható).'],
    de: ['Der Browser-Speicher dieser App ist voll, daher konnte die Tafel hier nicht gespeichert werden. Sichere sie in einer Datei oder der Galerie, damit sie nicht verloren geht.', 'Die geteilte Tafel öffnen? Sie ersetzt das geöffnete PDF (rückgängig machbar).'],
    fr: ['Le stockage du navigateur pour cette app est plein : ce tableau n’a pas pu être conservé ici. Enregistrez-le dans un fichier ou la galerie pour ne pas le perdre.', 'Ouvrir le tableau partagé ? Il remplace le PDF ouvert (annulable).'],
    it: ['Lo spazio del browser per questa app è pieno, quindi la lavagna non è stata conservata qui. Salvala in un file o nella galleria per non perderla.', 'Aprire la lavagna condivisa? Sostituisce il PDF aperto (puoi annullare).'],
    es: ['El almacenamiento del navegador para esta app está lleno, así que la pizarra no se pudo guardar aquí. Guárdala en un archivo o en la galería para no perderla.', '¿Abrir la pizarra compartida? Sustituye el PDF abierto (se puede deshacer).'],
    pt: ['O armazenamento do navegador para esta app está cheio, por isso o quadro não pôde ser guardado aqui. Guarde-o num ficheiro ou na galeria para não o perder.', 'Abrir o quadro partilhado? Substitui o PDF aberto (pode desfazer).'],
    ru: ['Хранилище браузера для этого приложения заполнено, поэтому доску не удалось сохранить здесь. Сохраните её в файл или галерею, чтобы не потерять.', 'Открыть присланную доску? Она заменит открытый PDF (можно отменить).'],
    uk: ['Сховище браузера для цього застосунку заповнене, тож дошку не вдалося зберегти тут. Збережіть її у файл або галерею, щоб не втратити.', 'Відкрити надіслану дошку? Вона замінить відкритий PDF (можна скасувати).'],
    tr: ['Tarayıcının bu uygulama için depolama alanı dolu, bu yüzden tahta burada saklanamadı. Kaybolmaması için bir dosyaya veya galeriye kaydedin.', 'Paylaşılan tahta açılsın mı? Açık olan PDF’nin yerini alır (geri alınabilir).'],
    zh: ['浏览器为此应用提供的存储空间已满，因此无法在此保存这个白板。请将它保存到文件或图库，以免丢失。', '打开分享的白板？它会替换当前打开的 PDF（可以撤销）。'],
    ja: ['このアプリ用のブラウザのストレージがいっぱいのため、このボードをここに保存できませんでした。失わないよう、ファイルかギャラリーに保存してください。', '共有されたボードを開きますか？開いている PDF と置き換わります（取り消せます）。'],
    ar: ['امتلأت مساحة تخزين المتصفح لهذا التطبيق، لذا تعذّر حفظ هذه اللوحة هنا. احفظها في ملف أو في المعرض حتى لا تضيع.', 'فتح اللوحة المشتركة؟ ستحل محل ملف PDF المفتوح (يمكنك التراجع).'],
    hi: ['इस ऐप के लिए ब्राउज़र का स्टोरेज भर गया है, इसलिए यह बोर्ड यहाँ नहीं रखा जा सका। इसे खोने से बचाने के लिए फ़ाइल या गैलरी में सहेजें।', 'साझा बोर्ड खोलें? यह खुले हुए PDF की जगह लेगा (पूर्ववत किया जा सकता है)।'],
  };
  for (const l in STORE) if (D[l]) [D[l].tStorageFull, D[l].confirmSharedPdf] = STORE[l];

  /* Shown when the board is touched while the last board is still being brought back. */
  const OPENING = {
    en: 'Opening your board…',
    hu: 'A tábla megnyitása…',
    de: 'Deine Tafel wird geöffnet…',
    fr: 'Ouverture de votre tableau…',
    it: 'Apertura della lavagna…',
    es: 'Abriendo tu pizarra…',
    pt: 'A abrir o seu quadro…',
    ru: 'Открываем вашу доску…',
    uk: 'Відкриваємо вашу дошку…',
    tr: 'Tahtanız açılıyor…',
    zh: '正在打开你的白板…',
    ja: 'ボードを開いています…',
    ar: 'جارٍ فتح لوحتك…',
    hi: 'आपका बोर्ड खुल रहा है…',
  };
  for (const l in OPENING) if (D[l]) D[l].tOpening = OPENING[l];

  /* The link to the landing site, under the credits in Settings. */
  const WEBSITE = { en: 'Website', hu: 'Weboldal', de: 'Website', fr: 'Site web', it: 'Sito web', es: 'Sitio web', pt: 'Site', ru: 'Сайт', uk: 'Сайт', tr: 'Web sitesi', zh: '网站', ja: 'ウェブサイト', ar: 'الموقع', hi: 'वेबसाइट' };
  for (const l in WEBSITE) if (D[l]) D[l].website = WEBSITE[l];
  /* …and to its privacy policy. */
  const PRIVACY = { en: 'Privacy', hu: 'Adatvédelem', de: 'Datenschutz', fr: 'Confidentialité', it: 'Privacy', es: 'Privacidad', pt: 'Privacidade', ru: 'Конфиденциальность', uk: 'Конфіденційність', tr: 'Gizlilik', zh: '隐私', ja: 'プライバシー', ar: 'الخصوصية', hi: 'गोपनीयता' };
  for (const l in PRIVACY) if (D[l]) D[l].privacy = PRIVACY[l];
  WB.I18N = D;
  let lang = 'en';

  /* AI actions on a selection (bring your own key) and graphs. Other languages fall back to English. */
  Object.assign(D.en, {
    aiActions: 'AI actions', aiShort: 'AI', aiTidy: 'Tidy up handwriting', aiSolve: 'Solve, showing the steps', aiPlot: 'Plot as a graph', aiSettingsMenu: 'AI settings…',
    plotHome: 'Back to the start view', plotEdit: 'Functions', plotExplore: 'Explore', plotEditNote: 'One per line, e.g. f(x) = sin(x) or y = x^2 − 1. While exploring, drag to move around and scroll or pinch to zoom.',
    aiTitle: 'AI (your own key)', aiProvider: 'Provider', aiOther: 'Other', aiBaseUrl: 'Server address (OpenAI-compatible)', aiKey: 'API key', aiGetKey: 'Get a key ↗',
    aiModel: 'Model', aiListModels: 'Show available',
    aiPrivacy: 'Your key is kept only in this browser, on this device. There is no Whiteboard server: when you use an AI action, your browser sends a picture of the selected part of the board straight to the provider you chose. Your key is never put in boards, files or share links.',
    aiCost: 'The provider may bill your key for each use. Gemini has a free tier. Graphs and answer checks are worked out on your device.',
    aiForget: 'Remove keys',
    tAiReading: 'Reading the handwriting…', tAiNoKey: 'Add an API key in Settings → AI first', tAiNothing: 'Select some handwriting first',
    tAiFailed: 'AI request failed: {e}', tAiKeyBad: 'The provider did not accept the API key', tAiQuota: 'The provider says the limit is reached. Try again later', tAiNetwork: 'Could not reach the provider',
    tAiTidied: 'Handwriting tidied up', tAiSolved: 'Solved', tAiChecked: 'Solved, and the answer checks out', tAiCheckFailed: 'Solved, but the answer did not check out: look over the steps',
    tAiPlotted: 'Graph added. Double-click or double-tap it to explore', tAiNoFn: 'No function of x was found to plot', tAiEmpty: 'No writing was found',
    tAiModels: '{n} models available', tAiForgot: 'API keys removed', aiCheckFail: 'check: this answer does not satisfy the problem',
  });
  Object.assign(D.hu, {
    aiActions: 'MI-műveletek', aiShort: 'MI', aiTidy: 'Kézírás letisztázása', aiSolve: 'Megoldás lépésekkel', aiPlot: 'Ábrázolás grafikonon', aiSettingsMenu: 'MI-beállítások…',
    plotHome: 'Vissza a kezdő nézetre', plotEdit: 'Függvények', plotExplore: 'Felfedezés', plotEditNote: 'Soronként egy, pl. f(x) = sin(x) vagy y = x^2 − 1. Felfedezés közben húzással mozoghatsz, görgetéssel vagy csippentéssel nagyíthatsz.',
    aiTitle: 'MI (saját kulccsal)', aiProvider: 'Szolgáltató', aiOther: 'Egyéb', aiBaseUrl: 'Szerver címe (OpenAI-kompatibilis)', aiKey: 'API-kulcs', aiGetKey: 'Kulcs kérése ↗',
    aiModel: 'Modell', aiListModels: 'Elérhetők',
    aiPrivacy: 'A kulcsod csak ebben a böngészőben, ezen az eszközön marad. Nincs Whiteboard-szerver: egy MI-művelet használatakor a böngésződ a tábla kijelölt részéről készült képet közvetlenül a választott szolgáltatónak küldi. A kulcs soha nem kerül táblába, fájlba vagy megosztott linkbe.',
    aiCost: 'A szolgáltató minden használatért díjat számolhat fel a kulcsodra. A Geminihez van ingyenes keret. A grafikonok és a válaszok ellenőrzése a saját eszközödön készül.',
    aiForget: 'Kulcsok törlése',
    tAiReading: 'A kézírás olvasása…', tAiNoKey: 'Előbb adj meg egy API-kulcsot: Beállítások → MI', tAiNothing: 'Előbb jelölj ki kézírást',
    tAiFailed: 'Az MI-kérés nem sikerült: {e}', tAiKeyBad: 'A szolgáltató nem fogadta el az API-kulcsot', tAiQuota: 'A szolgáltató szerint elérted a korlátot. Próbáld később', tAiNetwork: 'A szolgáltató nem érhető el',
    tAiTidied: 'Kézírás letisztázva', tAiSolved: 'Megoldva', tAiChecked: 'Megoldva, és a válasz ellenőrizve helyes', tAiCheckFailed: 'Megoldva, de a válasz nem stimmel: nézd át a lépéseket',
    tAiPlotted: 'Grafikon hozzáadva. Dupla kattintással vagy koppintással fedezheted fel', tAiNoFn: 'Nem található ábrázolható x-függvény', tAiEmpty: 'Nem található írás',
    tAiModels: '{n} modell érhető el', tAiForgot: 'API-kulcsok törölve', aiCheckFail: 'ellenőrzés: ez a válasz nem elégíti ki a feladatot',
  });

  /* Built-in stickers (a fixed folder in the sticker gallery). Other languages fall back to English. */
  Object.assign(D.en, {
    sBuiltIn: 'Built-in stickers', sBuiltInNote: 'Part of the app: always here, made to suit your canvas colour.', sBuiltInNoSave: 'Stickers can’t be saved into the built-in folder. Pick another folder.',
    bGraphs: 'Graphs', bAxes: 'Coordinate systems', bVenn: 'Venn diagrams', bKarnaugh: 'Karnaugh maps', bVeitch: 'Veitch maps', bTruth: 'Truth tables',
    bGraphEmpty: 'Empty graph', bGraphOf: 'Graph of {f}', bAllQuadrants: 'All four quadrants', bQuadrant: 'Quadrant {q}', bQuadrants: 'Quadrants {q}',
    bVennTwo: 'Two sets', bVennThree: 'Three sets', bVennFour: 'Four sets', bVennTwoU: 'Two sets in a universe', bVennThreeU: 'Three sets in a universe',
    bVennSubset: 'Subset', bVennDisjoint: 'Disjoint sets', bDisj: 'disjunctive', bConj: 'conjunctive', bTruthVars: '{n} variables',
  });
  Object.assign(D.hu, {
    sBuiltIn: 'Beépített matricák', sBuiltInNote: 'Az app része: mindig itt van, és a vászon színéhez igazodik.', sBuiltInNoSave: 'A beépített mappába nem lehet matricát menteni. Válassz másik mappát.',
    bGraphs: 'Grafikonok', bAxes: 'Koordináta-rendszerek', bVenn: 'Venn-diagramok', bKarnaugh: 'Karnaugh-táblák', bVeitch: 'Veitch-táblák', bTruth: 'Igazságtáblák',
    bGraphEmpty: 'Üres grafikon', bGraphOf: '{f} grafikonja', bAllQuadrants: 'Mind a négy síknegyed', bQuadrant: '{q}. síknegyed', bQuadrants: '{q}. síknegyed',
    bVennTwo: 'Két halmaz', bVennThree: 'Három halmaz', bVennFour: 'Négy halmaz', bVennTwoU: 'Két halmaz alaphalmazban', bVennThreeU: 'Három halmaz alaphalmazban',
    bVennSubset: 'Részhalmaz', bVennDisjoint: 'Diszjunkt halmazok', bDisj: 'diszjunktív', bConj: 'konjunktív', bTruthVars: '{n} változó',
  });
  /* Vector lines, and the Bode, Nyquist and Smith built-ins. Other languages fall back to English. */
  Object.assign(D.en, {
    vectorize: 'Vectorize', unvectorize: 'Unvectorize', deletePoint: 'Delete point',
    bBode: 'Bode plots', bNyquist: 'Nyquist plots', bSmith: 'Smith charts',
    bBodeGain: '{f}: gain', bBodePhase: '{f}: phase', bBodeEmptyGain: 'Empty gain (roll-off) plot', bBodeEmptyPhase: 'Empty phase shift plot',
    bNyqEmpty: 'Empty Nyquist plane', bSmithZ: 'Impedance (Z) chart', bSmithY: 'Admittance (Y) chart', bSmithZY: 'Combined Z and Y chart',
  });
  Object.assign(D.hu, {
    vectorize: 'Vektorizálás', unvectorize: 'Vektor megszüntetése', deletePoint: 'Pont törlése',
    bBode: 'Bode-diagramok', bNyquist: 'Nyquist-diagramok', bSmith: 'Smith-diagramok',
    bBodeGain: '{f}: erősítés', bBodePhase: '{f}: fázis', bBodeEmptyGain: 'Üres erősítés (letörés) diagram', bBodeEmptyPhase: 'Üres fázistolás diagram',
    bNyqEmpty: 'Üres Nyquist-sík', bSmithZ: 'Impedancia (Z) diagram', bSmithY: 'Admittancia (Y) diagram', bSmithZY: 'Kombinált Z és Y diagram',
  });
  /* Press and hold to select. */
  const HOLDSEL = {
    en: ['Press and hold to select', 'With the pen or highlighter, press and keep still: a lasso starts, so you can select without switching tools.', 'Select delay', 'Seconds to keep still before the lasso starts.'],
    hu: ['Kijelölés nyomva tartással', 'Tollal vagy kiemelővel nyomd le és tartsd egy helyben: lasszó indul, így eszközváltás nélkül jelölhetsz ki.', 'Kijelölés késleltetése', 'Ennyi másodpercig kell egy helyben tartani, mielőtt a lasszó elindul.'],
    de: ['Gedrückt halten zum Auswählen', 'Mit Stift oder Textmarker drücken und still halten: Ein Lasso beginnt, so wählst du aus, ohne das Werkzeug zu wechseln.', 'Auswahlverzögerung', 'Sekunden, die still gehalten werden müssen, bis das Lasso beginnt.'],
    fr: ['Appui long pour sélectionner', 'Avec le stylo ou le surligneur, appuyez sans bouger : un lasso démarre, pour sélectionner sans changer d’outil.', 'Délai de sélection', 'Secondes d’immobilité avant que le lasso démarre.'],
    it: ['Tieni premuto per selezionare', 'Con la penna o l’evidenziatore, premi e resta fermo: parte un lazo, così selezioni senza cambiare strumento.', 'Ritardo di selezione', 'Secondi di immobilità prima che parta il lazo.'],
    es: ['Mantén pulsado para seleccionar', 'Con el bolígrafo o el resaltador, pulsa y quédate quieto: empieza un lazo, para seleccionar sin cambiar de herramienta.', 'Retardo de selección', 'Segundos sin moverse antes de que empiece el lazo.'],
    pt: ['Manter premido para selecionar', 'Com a caneta ou o marcador, prima e fique parado: começa um laço, para selecionar sem trocar de ferramenta.', 'Atraso da seleção', 'Segundos parado antes de o laço começar.'],
    ru: ['Выделение удержанием', 'Пером или маркером нажмите и не двигайте: начнётся лассо, и можно выделять, не меняя инструмент.', 'Задержка выделения', 'Сколько секунд держать неподвижно до начала лассо.'],
    uk: ['Виділення утриманням', 'Пером або маркером натисніть і не рухайте: почнеться ласо, і можна виділяти, не змінюючи інструмент.', 'Затримка виділення', 'Скільки секунд тримати нерухомо до початку ласо.'],
    tr: ['Seçmek için basılı tut', 'Kalem ya da vurgulayıcıyla basıp sabit tutun: bir kement başlar, araç değiştirmeden seçebilirsiniz.', 'Seçim gecikmesi', 'Kement başlamadan önce sabit tutulacak saniye.'],
    zh: ['长按选择', '用笔或荧光笔按住不动：会开始套索选择，无需切换工具。', '选择延迟', '套索开始前需要保持不动的秒数。'],
    ja: ['長押しで選択', 'ペンや蛍光ペンで押したまま止めると投げ縄が始まり、ツールを切り替えずに選択できます。', '選択までの時間', '投げ縄が始まるまで止めておく秒数。'],
    ar: ['اضغط مطولًا للتحديد', 'بالقلم أو قلم التمييز، اضغط وابقَ ثابتًا: يبدأ تحديد حر، فتحدد دون تبديل الأداة.', 'مهلة التحديد', 'عدد الثواني التي يجب البقاء فيها ثابتًا قبل بدء التحديد الحر.'],
    hi: ['दबाकर रखें और चुनें', 'पेन या हाइलाइटर से दबाकर स्थिर रखें: लैसो शुरू हो जाता है, टूल बदले बिना चुनें।', 'चयन की देरी', 'लैसो शुरू होने से पहले कितने सेकंड स्थिर रखना है।'],
  };
  for (const l in HOLDSEL) { const [a, b, c, d] = HOLDSEL[l]; Object.assign(D[l], { holdSelect: a, holdSelectNote: b, selectDelay: c, selectDelayNote: d }); }
  /* Double-tap to select. */
  const DBLSEL = {
    en: ['Double-tap to select', 'With the pen or highlighter, double-tap something to select it. The dot the first tap left is removed.'],
    hu: ['Kijelölés dupla koppintással', 'Tollal vagy kiemelővel koppints duplán valamire a kijelöléséhez. Az első koppintás pöttye eltűnik.'],
    de: ['Doppeltippen zum Auswählen', 'Mit Stift oder Textmarker doppelt auf etwas tippen, um es auszuwählen. Der Punkt vom ersten Tippen verschwindet.'],
    fr: ['Toucher deux fois pour sélectionner', 'Avec le stylo ou le surligneur, touchez deux fois un élément pour le sélectionner. Le point laissé par le premier toucher est retiré.'],
    it: ['Doppio tocco per selezionare', 'Con la penna o l’evidenziatore, tocca due volte un elemento per selezionarlo. Il punto lasciato dal primo tocco viene rimosso.'],
    es: ['Doble toque para seleccionar', 'Con el bolígrafo o el resaltador, toca dos veces algo para seleccionarlo. El punto que dejó el primer toque se quita.'],
    pt: ['Toque duplo para selecionar', 'Com a caneta ou o marcador, toque duas vezes em algo para o selecionar. O ponto deixado pelo primeiro toque é removido.'],
    ru: ['Выделение двойным касанием', 'Пером или маркером дважды коснитесь объекта, чтобы выделить его. Точка от первого касания удаляется.'],
    uk: ['Виділення подвійним дотиком', 'Пером або маркером двічі торкніться об’єкта, щоб виділити його. Крапка від першого дотику зникає.'],
    tr: ['Seçmek için çift dokun', 'Kalem ya da vurgulayıcıyla bir şeye çift dokunarak seçin. İlk dokunuşun bıraktığı nokta silinir.'],
    zh: ['双击选择', '用笔或荧光笔双击对象即可选中。第一次点击留下的点会被删除。'],
    ja: ['ダブルタップで選択', 'ペンや蛍光ペンで対象をダブルタップすると選択されます。1回目のタップで付いた点は消えます。'],
    ar: ['انقر مرتين للتحديد', 'بالقلم أو قلم التمييز، انقر مرتين على عنصر لتحديده. تُزال النقطة التي تركتها النقرة الأولى.'],
    hi: ['दो बार टैप करके चुनें', 'पेन या हाइलाइटर से किसी चीज़ पर दो बार टैप करके उसे चुनें। पहले टैप से बना बिंदु हट जाता है।'],
  };
  for (const l in DBLSEL) { const [a, b] = DBLSEL[l]; Object.assign(D[l], { doubleSelect: a, doubleSelectNote: b }); }
  const ZLOCK = { en: 'Lock zoom', hu: 'Nagyítás rögzítése', de: 'Zoom sperren', fr: 'Verrouiller le zoom', it: 'Blocca lo zoom', es: 'Bloquear el zoom',
    pt: 'Bloquear o zoom', ru: 'Зафиксировать масштаб', uk: 'Зафіксувати масштаб', tr: 'Yakınlaştırmayı kilitle', zh: '锁定缩放', ja: 'ズームを固定',
    ar: 'قفل التكبير', hi: 'ज़ूम लॉक करें' };
  for (const l in ZLOCK) if (D[l]) D[l].zLock = ZLOCK[l];
  Object.assign(D.en, { plotEditNote: 'One per line, e.g. f(x) = sin(x) or y = x^2 − 1. While exploring, drag to move around and scroll or pinch to zoom. Tap a dot on a curve to see its coordinates.' });
  Object.assign(D.hu, { plotEditNote: 'Soronként egy, pl. f(x) = sin(x) vagy y = x^2 − 1. Felfedezés közben húzással mozoghatsz, görgetéssel vagy csippentéssel nagyíthatsz. Egy görbe pontjára koppintva látod a koordinátáit.' });

  /* Live boards (share links people draw on together) and the TURN setting. Other languages fall back to English. */
  Object.assign(D.en, {
    shareNoteLive: 'Anyone with this link gets a copy of the board, and while the board is open here, they draw on it live with you. The copy travels inside the link; live changes go straight between your browsers. Nothing is uploaded or stored anywhere.',
    liveNote: 'Others can draw while this board is open here, and each person’s laser pointer shows in their own colour (red is yours if you started it). When everyone has closed it, each keeps their own copy.',
    liveStop: 'Stop', livePill: 'Live', liveConnected: 'Live: {n} more here', liveConnecting: 'Connecting…',
    liveWaiting: 'Live: waiting for others to open the link',
    liveBlocked: 'Couldn’t connect directly. Try another network, add a TURN server in Settings, or the link still opens a copy.',
    liveNoTrackers: 'Can’t reach the meeting points for live boards. Check the internet connection.',
    shareNoPicsLive: 'Pictures and PDF pages aren’t in the link itself; they reach the others over the live connection.',
    tLiveJoined: 'Someone joined the board', tLiveLeft: 'Someone left the board', tLiveLeftBoard: 'Left the live board; the others keep it',
    tLiveStopped: 'Live sharing stopped. The board stays here.', tLiveUnsupported: 'This browser can’t share boards live. The link opens a copy.',
    tLiveFail: 'Couldn’t start the live board',
    liveSettings: 'Live boards', turnUrl: 'TURN server (optional)', turnUser: 'TURN username', turnPass: 'TURN password',
    turnNote: 'Only needed on networks that block direct connections (some schools, universities and mobile networks). Use your own TURN server; it is used only for live boards and stays on this device.',
  });
  Object.assign(D.hu, {
    shareNoteLive: 'Aki megkapja ezt a linket, megkapja a tábla másolatát, és amíg a tábla itt nyitva van, élőben rajzolhat rá veled. A másolat magában a linkben utazik, az élő változások pedig közvetlenül a böngészőitek között. Semmi nem töltődik fel és nem tárolódik sehol.',
    liveNote: 'Mások rajzolhatnak, amíg a tábla itt nyitva van, és mindenki lézermutatója a saját színében látszik (a piros a tiéd, ha te indítottad). Ha mindenki bezárta, mindenkinél megmarad a saját példánya.',
    liveStop: 'Leállítás', livePill: 'Élő', liveConnected: 'Élő: még {n} fő van itt', liveConnecting: 'Kapcsolódás…',
    liveWaiting: 'Élő: várakozás, hogy mások megnyissák a linket',
    liveBlocked: 'Nem sikerült közvetlenül kapcsolódni. Próbálj másik hálózatot, adj meg TURN szervert a Beállításokban, vagy a link így is megnyit egy másolatot.',
    liveNoTrackers: 'Nem érhetők el az élő táblák találkozási pontjai. Ellenőrizd az internetkapcsolatot.',
    shareNoPicsLive: 'A képek és a PDF-oldalak nincsenek benne magában a linkben; az élő kapcsolaton jutnak el a többiekhez.',
    tLiveJoined: 'Valaki csatlakozott a táblához', tLiveLeft: 'Valaki kilépett a tábláról', tLiveLeftBoard: 'Kiléptél az élő tábláról; a többieknél megmarad',
    tLiveStopped: 'Az élő megosztás leállt. A tábla itt marad.', tLiveUnsupported: 'Ez a böngésző nem tud élőben megosztani. A link egy másolatot nyit meg.',
    tLiveFail: 'Nem sikerült elindítani az élő táblát',
    liveSettings: 'Élő táblák', turnUrl: 'TURN szerver (nem kötelező)', turnUser: 'TURN felhasználónév', turnPass: 'TURN jelszó',
    turnNote: 'Csak olyan hálózatokon kell, amelyek tiltják a közvetlen kapcsolatot (egyes iskolák, egyetemek, mobilhálózatok). Saját TURN szervert adj meg; csak az élő táblákhoz használjuk, és ezen az eszközön marad.',
  });

  /* The same added strings in the other languages. */
  Object.assign(D.de, {"aiActions": "KI-Aktionen", "aiShort": "KI", "aiTidy": "Handschrift aufräumen", "aiSolve": "Lösen, mit Rechenweg", "aiPlot": "Als Graph zeichnen", "aiSettingsMenu": "KI-Einstellungen…", "plotHome": "Zurück zur Startansicht", "plotEdit": "Funktionen", "plotExplore": "Erkunden", "plotEditNote": "Eine pro Zeile, z. B. f(x) = sin(x) oder y = x^2 − 1. Beim Erkunden ziehen, um dich zu bewegen, und scrollen oder mit zwei Fingern zoomen. Tippe auf einen Punkt einer Kurve, um seine Koordinaten zu sehen.", "aiTitle": "KI (eigener Schlüssel)", "aiProvider": "Anbieter", "aiOther": "Andere", "aiBaseUrl": "Serveradresse (OpenAI-kompatibel)", "aiKey": "API-Schlüssel", "aiGetKey": "Schlüssel holen ↗", "aiModel": "Modell", "aiListModels": "Verfügbare zeigen", "aiPrivacy": "Dein Schlüssel bleibt nur in diesem Browser auf diesem Gerät. Es gibt keinen Whiteboard-Server: Bei einer KI-Aktion schickt dein Browser ein Bild des ausgewählten Teils der Tafel direkt an den gewählten Anbieter. Dein Schlüssel landet nie in Tafeln, Dateien oder Freigabelinks.", "aiCost": "Der Anbieter kann jede Nutzung über deinen Schlüssel abrechnen. Gemini hat ein kostenloses Kontingent. Graphen und Ergebnisprüfungen werden auf deinem Gerät berechnet.", "aiForget": "Schlüssel entfernen", "tAiReading": "Handschrift wird gelesen…", "tAiNoKey": "Füge zuerst unter Einstellungen → KI einen API-Schlüssel hinzu", "tAiNothing": "Wähle zuerst etwas Handschrift aus", "tAiFailed": "KI-Anfrage fehlgeschlagen: {e}", "tAiKeyBad": "Der Anbieter hat den API-Schlüssel nicht akzeptiert", "tAiQuota": "Der Anbieter meldet, dass das Limit erreicht ist. Versuche es später erneut", "tAiNetwork": "Anbieter nicht erreichbar", "tAiTidied": "Handschrift aufgeräumt", "tAiSolved": "Gelöst", "tAiChecked": "Gelöst, und das Ergebnis stimmt", "tAiCheckFailed": "Gelöst, aber das Ergebnis stimmt nicht: prüfe die Schritte", "tAiPlotted": "Graph hinzugefügt. Doppelklicke oder tippe zweimal darauf, um ihn zu erkunden", "tAiNoFn": "Keine Funktion von x zum Zeichnen gefunden", "tAiEmpty": "Keine Schrift gefunden", "tAiModels": "{n} Modelle verfügbar", "tAiForgot": "API-Schlüssel entfernt", "aiCheckFail": "Probe: dieses Ergebnis erfüllt die Aufgabe nicht", "sBuiltIn": "Eingebaute Sticker", "sBuiltInNote": "Teil der App: immer da, passend zur Farbe deiner Arbeitsfläche.", "sBuiltInNoSave": "In den eingebauten Ordner können keine Sticker gespeichert werden. Wähle einen anderen Ordner.", "bGraphs": "Graphen", "bAxes": "Koordinatensysteme", "bVenn": "Venn-Diagramme", "bKarnaugh": "Karnaugh-Diagramme", "bVeitch": "Veitch-Diagramme", "bTruth": "Wahrheitstabellen", "bGraphEmpty": "Leerer Graph", "bGraphOf": "Graph von {f}", "bAllQuadrants": "Alle vier Quadranten", "bQuadrant": "Quadrant {q}", "bQuadrants": "Quadranten {q}", "bVennTwo": "Zwei Mengen", "bVennThree": "Drei Mengen", "bVennFour": "Vier Mengen", "bVennTwoU": "Zwei Mengen in einer Grundmenge", "bVennThreeU": "Drei Mengen in einer Grundmenge", "bVennSubset": "Teilmenge", "bVennDisjoint": "Disjunkte Mengen", "bDisj": "disjunktiv", "bConj": "konjunktiv", "bTruthVars": "{n} Variablen", "shareNoteLive": "Wer diesen Link hat, bekommt eine Kopie der Tafel, und solange die Tafel hier geöffnet ist, zeichnet er live mit dir darauf. Die Kopie steckt im Link selbst; Live-Änderungen gehen direkt zwischen euren Browsern hin und her. Nichts wird hochgeladen oder irgendwo gespeichert.", "liveNote": "Andere können zeichnen, solange diese Tafel hier geöffnet ist, und der Laserpointer jeder Person erscheint in ihrer eigenen Farbe (Rot ist deiner, wenn du sie gestartet hast). Wenn alle sie geschlossen haben, behält jeder seine eigene Kopie.", "liveStop": "Beenden", "livePill": "Live", "liveConnected": "Live: {n} weitere hier", "liveConnecting": "Verbinden…", "liveWaiting": "Live: warte, bis andere den Link öffnen", "liveBlocked": "Keine direkte Verbindung möglich. Versuche ein anderes Netz, trage in den Einstellungen einen TURN-Server ein, oder nutze den Link einfach als Kopie.", "liveNoTrackers": "Die Treffpunkte für Live-Tafeln sind nicht erreichbar. Prüfe die Internetverbindung.", "shareNoPicsLive": "Bilder und PDF-Seiten stecken nicht im Link selbst; sie erreichen die anderen über die Live-Verbindung.", "tLiveJoined": "Jemand ist der Tafel beigetreten", "tLiveLeft": "Jemand hat die Tafel verlassen", "tLiveLeftBoard": "Live-Tafel verlassen; die anderen behalten sie", "tLiveStopped": "Live-Freigabe beendet. Die Tafel bleibt hier.", "tLiveUnsupported": "Dieser Browser kann Tafeln nicht live teilen. Der Link öffnet eine Kopie.", "tLiveFail": "Die Live-Tafel konnte nicht gestartet werden", "liveSettings": "Live-Tafeln", "turnUrl": "TURN-Server (optional)", "turnUser": "TURN-Benutzername", "turnPass": "TURN-Passwort", "turnNote": "Nur in Netzen nötig, die direkte Verbindungen sperren (manche Schulen, Universitäten und Mobilfunknetze). Nutze deinen eigenen TURN-Server; er wird nur für Live-Tafeln verwendet und bleibt auf diesem Gerät."});
  Object.assign(D.fr, {"aiActions": "Actions IA", "aiShort": "IA", "aiTidy": "Mettre au propre l’écriture", "aiSolve": "Résoudre, étape par étape", "aiPlot": "Tracer un graphique", "aiSettingsMenu": "Réglages IA…", "plotHome": "Revenir à la vue de départ", "plotEdit": "Fonctions", "plotExplore": "Explorer", "plotEditNote": "Une par ligne, p. ex. f(x) = sin(x) ou y = x^2 − 1. En exploration, faites glisser pour vous déplacer et faites défiler ou pincez pour zoomer. Touchez un point d’une courbe pour voir ses coordonnées.", "aiTitle": "IA (votre propre clé)", "aiProvider": "Fournisseur", "aiOther": "Autre", "aiBaseUrl": "Adresse du serveur (compatible OpenAI)", "aiKey": "Clé API", "aiGetKey": "Obtenir une clé ↗", "aiModel": "Modèle", "aiListModels": "Voir les disponibles", "aiPrivacy": "Votre clé reste uniquement dans ce navigateur, sur cet appareil. Il n’y a pas de serveur Whiteboard : lors d’une action IA, votre navigateur envoie une image de la partie sélectionnée du tableau directement au fournisseur choisi. Votre clé n’est jamais placée dans les tableaux, fichiers ou liens de partage.", "aiCost": "Le fournisseur peut facturer chaque utilisation sur votre clé. Gemini propose une offre gratuite. Les graphiques et la vérification des réponses sont calculés sur votre appareil.", "aiForget": "Supprimer les clés", "tAiReading": "Lecture de l’écriture…", "tAiNoKey": "Ajoutez d’abord une clé API dans Réglages → IA", "tAiNothing": "Sélectionnez d’abord de l’écriture", "tAiFailed": "La requête IA a échoué : {e}", "tAiKeyBad": "Le fournisseur n’a pas accepté la clé API", "tAiQuota": "Le fournisseur indique que la limite est atteinte. Réessayez plus tard", "tAiNetwork": "Impossible de joindre le fournisseur", "tAiTidied": "Écriture mise au propre", "tAiSolved": "Résolu", "tAiChecked": "Résolu, et la réponse est vérifiée", "tAiCheckFailed": "Résolu, mais la réponse ne se vérifie pas : relisez les étapes", "tAiPlotted": "Graphique ajouté. Double-cliquez ou touchez-le deux fois pour l’explorer", "tAiNoFn": "Aucune fonction de x à tracer n’a été trouvée", "tAiEmpty": "Aucune écriture trouvée", "tAiModels": "{n} modèles disponibles", "tAiForgot": "Clés API supprimées", "aiCheckFail": "vérification : cette réponse ne satisfait pas le problème", "sBuiltIn": "Autocollants intégrés", "sBuiltInNote": "Fait partie de l’app : toujours là, adapté à la couleur de votre fond.", "sBuiltInNoSave": "Impossible d’enregistrer des autocollants dans le dossier intégré. Choisissez un autre dossier.", "bGraphs": "Graphiques", "bAxes": "Repères", "bVenn": "Diagrammes de Venn", "bKarnaugh": "Tableaux de Karnaugh", "bVeitch": "Diagrammes de Veitch", "bTruth": "Tables de vérité", "bGraphEmpty": "Graphique vide", "bGraphOf": "Graphique de {f}", "bAllQuadrants": "Les quatre quadrants", "bQuadrant": "Quadrant {q}", "bQuadrants": "Quadrants {q}", "bVennTwo": "Deux ensembles", "bVennThree": "Trois ensembles", "bVennFour": "Quatre ensembles", "bVennTwoU": "Deux ensembles dans un univers", "bVennThreeU": "Trois ensembles dans un univers", "bVennSubset": "Sous-ensemble", "bVennDisjoint": "Ensembles disjoints", "bDisj": "disjonctif", "bConj": "conjonctif", "bTruthVars": "{n} variables", "shareNoteLive": "Toute personne ayant ce lien reçoit une copie du tableau et, tant que le tableau est ouvert ici, dessine dessus en direct avec vous. La copie voyage dans le lien lui-même ; les changements en direct passent directement entre vos navigateurs. Rien n’est envoyé ni stocké nulle part.", "liveNote": "Les autres peuvent dessiner tant que ce tableau est ouvert ici, et le pointeur laser de chacun s’affiche dans sa propre couleur (le rouge est le vôtre si vous l’avez lancé). Quand tout le monde l’a fermé, chacun garde sa propre copie.", "liveStop": "Arrêter", "livePill": "En direct", "liveConnected": "En direct : {n} autre(s) ici", "liveConnecting": "Connexion…", "liveWaiting": "En direct : en attente que d’autres ouvrent le lien", "liveBlocked": "Connexion directe impossible. Essayez un autre réseau, ajoutez un serveur TURN dans les Réglages, ou le lien ouvre quand même une copie.", "liveNoTrackers": "Impossible de joindre les points de rencontre des tableaux en direct. Vérifiez la connexion Internet.", "shareNoPicsLive": "Les images et les pages PDF ne sont pas dans le lien lui-même ; elles parviennent aux autres par la connexion en direct.", "tLiveJoined": "Quelqu’un a rejoint le tableau", "tLiveLeft": "Quelqu’un a quitté le tableau", "tLiveLeftBoard": "Vous avez quitté le tableau en direct ; les autres le gardent", "tLiveStopped": "Partage en direct arrêté. Le tableau reste ici.", "tLiveUnsupported": "Ce navigateur ne peut pas partager de tableaux en direct. Le lien ouvre une copie.", "tLiveFail": "Impossible de lancer le tableau en direct", "liveSettings": "Tableaux en direct", "turnUrl": "Serveur TURN (facultatif)", "turnUser": "Nom d’utilisateur TURN", "turnPass": "Mot de passe TURN", "turnNote": "Utile seulement sur les réseaux qui bloquent les connexions directes (certaines écoles, universités et réseaux mobiles). Utilisez votre propre serveur TURN ; il ne sert qu’aux tableaux en direct et reste sur cet appareil."});
  Object.assign(D.it, {"aiActions": "Azioni IA", "aiShort": "IA", "aiTidy": "Riordina la scrittura", "aiSolve": "Risolvi, mostrando i passaggi", "aiPlot": "Traccia come grafico", "aiSettingsMenu": "Impostazioni IA…", "plotHome": "Torna alla vista iniziale", "plotEdit": "Funzioni", "plotExplore": "Esplora", "plotEditNote": "Una per riga, ad es. f(x) = sin(x) o y = x^2 − 1. Durante l’esplorazione trascina per spostarti e scorri o pizzica per lo zoom. Tocca un punto su una curva per vederne le coordinate.", "aiTitle": "IA (la tua chiave)", "aiProvider": "Fornitore", "aiOther": "Altro", "aiBaseUrl": "Indirizzo del server (compatibile OpenAI)", "aiKey": "Chiave API", "aiGetKey": "Ottieni una chiave ↗", "aiModel": "Modello", "aiListModels": "Mostra disponibili", "aiPrivacy": "La tua chiave resta solo in questo browser, su questo dispositivo. Non esiste un server di Whiteboard: quando usi un’azione IA, il browser invia un’immagine della parte selezionata della lavagna direttamente al fornitore scelto. La chiave non finisce mai in lavagne, file o link di condivisione.", "aiCost": "Il fornitore può addebitare ogni uso alla tua chiave. Gemini ha un piano gratuito. Grafici e verifiche delle risposte vengono calcolati sul tuo dispositivo.", "aiForget": "Rimuovi le chiavi", "tAiReading": "Lettura della scrittura…", "tAiNoKey": "Aggiungi prima una chiave API in Impostazioni → IA", "tAiNothing": "Seleziona prima un po’ di scrittura", "tAiFailed": "Richiesta IA non riuscita: {e}", "tAiKeyBad": "Il fornitore non ha accettato la chiave API", "tAiQuota": "Il fornitore dice che il limite è stato raggiunto. Riprova più tardi", "tAiNetwork": "Impossibile raggiungere il fornitore", "tAiTidied": "Scrittura riordinata", "tAiSolved": "Risolto", "tAiChecked": "Risolto, e la risposta è verificata", "tAiCheckFailed": "Risolto, ma la risposta non torna: ricontrolla i passaggi", "tAiPlotted": "Grafico aggiunto. Fai doppio clic o doppio tocco per esplorarlo", "tAiNoFn": "Nessuna funzione di x da tracciare", "tAiEmpty": "Nessuna scrittura trovata", "tAiModels": "{n} modelli disponibili", "tAiForgot": "Chiavi API rimosse", "aiCheckFail": "verifica: questa risposta non soddisfa il problema", "sBuiltIn": "Adesivi integrati", "sBuiltInNote": "Parte dell’app: sempre qui, adatti al colore della tua area di disegno.", "sBuiltInNoSave": "Non si possono salvare adesivi nella cartella integrata. Scegli un’altra cartella.", "bGraphs": "Grafici", "bAxes": "Sistemi di coordinate", "bVenn": "Diagrammi di Venn", "bKarnaugh": "Mappe di Karnaugh", "bVeitch": "Mappe di Veitch", "bTruth": "Tabelle di verità", "bGraphEmpty": "Grafico vuoto", "bGraphOf": "Grafico di {f}", "bAllQuadrants": "Tutti e quattro i quadranti", "bQuadrant": "Quadrante {q}", "bQuadrants": "Quadranti {q}", "bVennTwo": "Due insiemi", "bVennThree": "Tre insiemi", "bVennFour": "Quattro insiemi", "bVennTwoU": "Due insiemi in un universo", "bVennThreeU": "Tre insiemi in un universo", "bVennSubset": "Sottoinsieme", "bVennDisjoint": "Insiemi disgiunti", "bDisj": "disgiuntiva", "bConj": "congiuntiva", "bTruthVars": "{n} variabili", "shareNoteLive": "Chi ha questo link riceve una copia della lavagna e, finché la lavagna è aperta qui, ci disegna in diretta con te. La copia viaggia dentro il link; le modifiche in diretta passano direttamente tra i vostri browser. Niente viene caricato o salvato da nessuna parte.", "liveNote": "Gli altri possono disegnare finché questa lavagna è aperta qui, e il puntatore laser di ognuno appare nel suo colore (il rosso è il tuo se l’hai avviata tu). Quando tutti l’hanno chiusa, ognuno tiene la propria copia.", "liveStop": "Ferma", "livePill": "Live", "liveConnected": "Live: altri {n} qui", "liveConnecting": "Connessione…", "liveWaiting": "Live: in attesa che altri aprano il link", "liveBlocked": "Impossibile collegarsi direttamente. Prova un’altra rete, aggiungi un server TURN nelle Impostazioni, oppure il link apre comunque una copia.", "liveNoTrackers": "Impossibile raggiungere i punti d’incontro delle lavagne live. Controlla la connessione a Internet.", "shareNoPicsLive": "Immagini e pagine PDF non sono nel link stesso; arrivano agli altri tramite la connessione in diretta.", "tLiveJoined": "Qualcuno si è unito alla lavagna", "tLiveLeft": "Qualcuno ha lasciato la lavagna", "tLiveLeftBoard": "Hai lasciato la lavagna live; gli altri la tengono", "tLiveStopped": "Condivisione live interrotta. La lavagna resta qui.", "tLiveUnsupported": "Questo browser non può condividere lavagne in diretta. Il link apre una copia.", "tLiveFail": "Impossibile avviare la lavagna live", "liveSettings": "Lavagne live", "turnUrl": "Server TURN (facoltativo)", "turnUser": "Nome utente TURN", "turnPass": "Password TURN", "turnNote": "Serve solo sulle reti che bloccano le connessioni dirette (alcune scuole, università e reti mobili). Usa un tuo server TURN; viene usato solo per le lavagne live e resta su questo dispositivo."});
  Object.assign(D.es, {"aiActions": "Acciones de IA", "aiShort": "IA", "aiTidy": "Pasar a limpio la escritura", "aiSolve": "Resolver, mostrando los pasos", "aiPlot": "Dibujar como gráfica", "aiSettingsMenu": "Ajustes de IA…", "plotHome": "Volver a la vista inicial", "plotEdit": "Funciones", "plotExplore": "Explorar", "plotEditNote": "Una por línea, p. ej. f(x) = sin(x) o y = x^2 − 1. Al explorar, arrastra para moverte y desplázate o pellizca para hacer zoom. Toca un punto de una curva para ver sus coordenadas.", "aiTitle": "IA (tu propia clave)", "aiProvider": "Proveedor", "aiOther": "Otro", "aiBaseUrl": "Dirección del servidor (compatible con OpenAI)", "aiKey": "Clave de API", "aiGetKey": "Obtener una clave ↗", "aiModel": "Modelo", "aiListModels": "Ver disponibles", "aiPrivacy": "Tu clave se guarda solo en este navegador, en este dispositivo. No hay servidor de Whiteboard: al usar una acción de IA, tu navegador envía una imagen de la parte seleccionada de la pizarra directamente al proveedor elegido. Tu clave nunca se incluye en pizarras, archivos ni enlaces compartidos.", "aiCost": "El proveedor puede cobrar cada uso a tu clave. Gemini tiene un nivel gratuito. Las gráficas y la comprobación de respuestas se calculan en tu dispositivo.", "aiForget": "Quitar claves", "tAiReading": "Leyendo la escritura…", "tAiNoKey": "Primero añade una clave de API en Ajustes → IA", "tAiNothing": "Primero selecciona algo escrito a mano", "tAiFailed": "Falló la solicitud de IA: {e}", "tAiKeyBad": "El proveedor no aceptó la clave de API", "tAiQuota": "El proveedor indica que se alcanzó el límite. Inténtalo más tarde", "tAiNetwork": "No se pudo contactar con el proveedor", "tAiTidied": "Escritura pasada a limpio", "tAiSolved": "Resuelto", "tAiChecked": "Resuelto, y la respuesta es correcta", "tAiCheckFailed": "Resuelto, pero la respuesta no cuadra: revisa los pasos", "tAiPlotted": "Gráfica añadida. Haz doble clic o toca dos veces para explorarla", "tAiNoFn": "No se encontró ninguna función de x para dibujar", "tAiEmpty": "No se encontró escritura", "tAiModels": "{n} modelos disponibles", "tAiForgot": "Claves de API eliminadas", "aiCheckFail": "comprobación: esta respuesta no cumple el problema", "sBuiltIn": "Pegatinas integradas", "sBuiltInNote": "Parte de la app: siempre aquí, adaptadas al color de tu lienzo.", "sBuiltInNoSave": "No se pueden guardar pegatinas en la carpeta integrada. Elige otra carpeta.", "bGraphs": "Gráficas", "bAxes": "Sistemas de coordenadas", "bVenn": "Diagramas de Venn", "bKarnaugh": "Mapas de Karnaugh", "bVeitch": "Mapas de Veitch", "bTruth": "Tablas de verdad", "bGraphEmpty": "Gráfica vacía", "bGraphOf": "Gráfica de {f}", "bAllQuadrants": "Los cuatro cuadrantes", "bQuadrant": "Cuadrante {q}", "bQuadrants": "Cuadrantes {q}", "bVennTwo": "Dos conjuntos", "bVennThree": "Tres conjuntos", "bVennFour": "Cuatro conjuntos", "bVennTwoU": "Dos conjuntos en un universo", "bVennThreeU": "Tres conjuntos en un universo", "bVennSubset": "Subconjunto", "bVennDisjoint": "Conjuntos disjuntos", "bDisj": "disyuntiva", "bConj": "conjuntiva", "bTruthVars": "{n} variables", "shareNoteLive": "Quien tenga este enlace recibe una copia de la pizarra y, mientras la pizarra esté abierta aquí, dibuja en ella en directo contigo. La copia viaja dentro del propio enlace; los cambios en directo van directamente entre vuestros navegadores. Nada se sube ni se guarda en ningún sitio.", "liveNote": "Los demás pueden dibujar mientras esta pizarra esté abierta aquí, y el puntero láser de cada persona se ve en su propio color (el rojo es el tuyo si la iniciaste tú). Cuando todos la hayan cerrado, cada uno conserva su copia.", "liveStop": "Detener", "livePill": "En directo", "liveConnected": "En directo: {n} más aquí", "liveConnecting": "Conectando…", "liveWaiting": "En directo: esperando a que otros abran el enlace", "liveBlocked": "No se pudo conectar directamente. Prueba otra red, añade un servidor TURN en Ajustes, o el enlace igualmente abre una copia.", "liveNoTrackers": "No se puede contactar con los puntos de encuentro de las pizarras en directo. Comprueba la conexión a Internet.", "shareNoPicsLive": "Las imágenes y las páginas PDF no van en el propio enlace; llegan a los demás por la conexión en directo.", "tLiveJoined": "Alguien se unió a la pizarra", "tLiveLeft": "Alguien salió de la pizarra", "tLiveLeftBoard": "Saliste de la pizarra en directo; los demás la conservan", "tLiveStopped": "Se detuvo el uso compartido en directo. La pizarra se queda aquí.", "tLiveUnsupported": "Este navegador no puede compartir pizarras en directo. El enlace abre una copia.", "tLiveFail": "No se pudo iniciar la pizarra en directo", "liveSettings": "Pizarras en directo", "turnUrl": "Servidor TURN (opcional)", "turnUser": "Usuario TURN", "turnPass": "Contraseña TURN", "turnNote": "Solo hace falta en redes que bloquean las conexiones directas (algunas escuelas, universidades y redes móviles). Usa tu propio servidor TURN; solo se usa para las pizarras en directo y se queda en este dispositivo."});
  Object.assign(D.pt, {"aiActions": "Ações de IA", "aiShort": "IA", "aiTidy": "Passar a limpo a escrita", "aiSolve": "Resolver, mostrando os passos", "aiPlot": "Traçar como gráfico", "aiSettingsMenu": "Ajustes de IA…", "plotHome": "Voltar à vista inicial", "plotEdit": "Funções", "plotExplore": "Explorar", "plotEditNote": "Uma por linha, p. ex. f(x) = sin(x) ou y = x^2 − 1. Ao explorar, arraste para se mover e role ou belisque para ampliar. Toque num ponto de uma curva para ver as coordenadas.", "aiTitle": "IA (sua própria chave)", "aiProvider": "Fornecedor", "aiOther": "Outro", "aiBaseUrl": "Endereço do servidor (compatível com OpenAI)", "aiKey": "Chave de API", "aiGetKey": "Obter uma chave ↗", "aiModel": "Modelo", "aiListModels": "Mostrar disponíveis", "aiPrivacy": "Sua chave fica apenas neste navegador, neste dispositivo. Não existe servidor do Whiteboard: ao usar uma ação de IA, o navegador envia uma imagem da parte selecionada do quadro diretamente ao fornecedor escolhido. A chave nunca é colocada em quadros, arquivos ou links de compartilhamento.", "aiCost": "O fornecedor pode cobrar cada utilização na sua chave. O Gemini tem um nível gratuito. Os gráficos e a verificação das respostas são calculados no seu dispositivo.", "aiForget": "Remover chaves", "tAiReading": "Lendo a escrita…", "tAiNoKey": "Primeiro adicione uma chave de API em Ajustes → IA", "tAiNothing": "Selecione alguma escrita primeiro", "tAiFailed": "O pedido de IA falhou: {e}", "tAiKeyBad": "O fornecedor não aceitou a chave de API", "tAiQuota": "O fornecedor diz que o limite foi atingido. Tente de novo mais tarde", "tAiNetwork": "Não foi possível contactar o fornecedor", "tAiTidied": "Escrita passada a limpo", "tAiSolved": "Resolvido", "tAiChecked": "Resolvido, e a resposta confere", "tAiCheckFailed": "Resolvido, mas a resposta não confere: reveja os passos", "tAiPlotted": "Gráfico adicionado. Clique ou toque duas vezes para explorá-lo", "tAiNoFn": "Não foi encontrada nenhuma função de x para traçar", "tAiEmpty": "Não foi encontrada escrita", "tAiModels": "{n} modelos disponíveis", "tAiForgot": "Chaves de API removidas", "aiCheckFail": "verificação: esta resposta não satisfaz o problema", "sBuiltIn": "Adesivos integrados", "sBuiltInNote": "Parte da app: sempre aqui, combinando com a cor da sua tela.", "sBuiltInNoSave": "Não é possível guardar adesivos na pasta incorporada. Escolha outra pasta.", "bGraphs": "Gráficos", "bAxes": "Sistemas de coordenadas", "bVenn": "Diagramas de Venn", "bKarnaugh": "Mapas de Karnaugh", "bVeitch": "Mapas de Veitch", "bTruth": "Tabelas de verdade", "bGraphEmpty": "Gráfico vazio", "bGraphOf": "Gráfico de {f}", "bAllQuadrants": "Os quatro quadrantes", "bQuadrant": "Quadrante {q}", "bQuadrants": "Quadrantes {q}", "bVennTwo": "Dois conjuntos", "bVennThree": "Três conjuntos", "bVennFour": "Quatro conjuntos", "bVennTwoU": "Dois conjuntos num universo", "bVennThreeU": "Três conjuntos num universo", "bVennSubset": "Subconjunto", "bVennDisjoint": "Conjuntos disjuntos", "bDisj": "disjuntiva", "bConj": "conjuntiva", "bTruthVars": "{n} variáveis", "shareNoteLive": "Quem tiver este link recebe uma cópia do quadro e, enquanto o quadro estiver aberto aqui, desenha nele ao vivo consigo. A cópia viaja dentro do próprio link; as alterações ao vivo passam diretamente entre os vossos navegadores. Nada é enviado nem guardado em lugar nenhum.", "liveNote": "Os outros podem desenhar enquanto este quadro estiver aberto aqui, e o ponteiro laser de cada pessoa aparece na sua própria cor (o vermelho é o seu, se foi você quem o iniciou). Quando todos o fecharem, cada um fica com sua cópia.", "liveStop": "Parar", "livePill": "Ao vivo", "liveConnected": "Ao vivo: mais {n} aqui", "liveConnecting": "Conectando…", "liveWaiting": "Ao vivo: esperando outros abrirem o link", "liveBlocked": "Não foi possível conectar diretamente. Tente outra rede, adicione um servidor TURN nas Ajustes, ou o link abre na mesma uma cópia.", "liveNoTrackers": "Não é possível contactar os pontos de encontro dos quadros ao vivo. Verifique a conexão com a internet.", "shareNoPicsLive": "As imagens e as páginas PDF não vão no próprio link; chegam aos outros pela conexão ao vivo.", "tLiveJoined": "Alguém entrou no quadro", "tLiveLeft": "Alguém saiu do quadro", "tLiveLeftBoard": "Você saiu do quadro ao vivo; os outros ficam com ele", "tLiveStopped": "Compartilhamento ao vivo parado. O quadro fica aqui.", "tLiveUnsupported": "Este navegador não consegue compartilhar quadros ao vivo. O link abre uma cópia.", "tLiveFail": "Não foi possível iniciar o quadro ao vivo", "liveSettings": "Quadros ao vivo", "turnUrl": "Servidor TURN (opcional)", "turnUser": "Usuário TURN", "turnPass": "Senha TURN", "turnNote": "Só é preciso em redes que bloqueiam conexões diretas (algumas escolas, universidades e redes móveis). Use seu próprio servidor TURN; só é usado para quadros ao vivo e fica neste dispositivo."});
  Object.assign(D.ru, {"aiActions": "Действия ИИ", "aiShort": "ИИ", "aiTidy": "Привести почерк в порядок", "aiSolve": "Решить с ходом решения", "aiPlot": "Построить график", "aiSettingsMenu": "Настройки ИИ…", "plotHome": "Вернуться к начальному виду", "plotEdit": "Функции", "plotExplore": "Исследовать", "plotEditNote": "По одной в строке, например f(x) = sin(x) или y = x^2 − 1. При исследовании перетаскивайте, чтобы двигаться, и прокручивайте или сводите пальцы для масштаба. Коснитесь точки на кривой, чтобы увидеть её координаты.", "aiTitle": "ИИ (ваш собственный ключ)", "aiProvider": "Поставщик", "aiOther": "Другой", "aiBaseUrl": "Адрес сервера (совместимый с OpenAI)", "aiKey": "API-ключ", "aiGetKey": "Получить ключ ↗", "aiModel": "Модель", "aiListModels": "Показать доступные", "aiPrivacy": "Ключ хранится только в этом браузере на этом устройстве. Сервера Whiteboard нет: при действии ИИ браузер отправляет изображение выбранной части доски напрямую выбранному поставщику. Ключ никогда не попадает в доски, файлы или ссылки.", "aiCost": "Поставщик может взимать плату за каждое использование ключа. У Gemini есть бесплатный уровень. Графики и проверка ответов вычисляются на вашем устройстве.", "aiForget": "Удалить ключи", "tAiReading": "Распознаю почерк…", "tAiNoKey": "Сначала добавьте API-ключ в Настройки → ИИ", "tAiNothing": "Сначала выделите рукописный текст", "tAiFailed": "Запрос к ИИ не удался: {e}", "tAiKeyBad": "Поставщик не принял API-ключ", "tAiQuota": "Поставщик сообщает, что лимит исчерпан. Попробуйте позже", "tAiNetwork": "Не удалось связаться с поставщиком", "tAiTidied": "Почерк приведён в порядок", "tAiSolved": "Решено", "tAiChecked": "Решено, ответ проверен", "tAiCheckFailed": "Решено, но ответ не сходится: проверьте шаги", "tAiPlotted": "График добавлен. Дважды щёлкните или коснитесь, чтобы исследовать его", "tAiNoFn": "Не найдена функция от x для построения", "tAiEmpty": "Текст не найден", "tAiModels": "Доступно моделей: {n}", "tAiForgot": "API-ключи удалены", "aiCheckFail": "проверка: этот ответ не удовлетворяет условию", "sBuiltIn": "Встроенные стикеры", "sBuiltInNote": "Часть приложения: всегда здесь и подходят к цвету холста.", "sBuiltInNoSave": "Во встроенную папку нельзя сохранять стикеры. Выберите другую папку.", "bGraphs": "Графики", "bAxes": "Системы координат", "bVenn": "Диаграммы Венна", "bKarnaugh": "Карты Карно", "bVeitch": "Диаграммы Вейча", "bTruth": "Таблицы истинности", "bGraphEmpty": "Пустой график", "bGraphOf": "График {f}", "bAllQuadrants": "Все четыре четверти", "bQuadrant": "Четверть {q}", "bQuadrants": "Четверти {q}", "bVennTwo": "Два множества", "bVennThree": "Три множества", "bVennFour": "Четыре множества", "bVennTwoU": "Два множества в универсуме", "bVennThreeU": "Три множества в универсуме", "bVennSubset": "Подмножество", "bVennDisjoint": "Непересекающиеся множества", "bDisj": "дизъюнктивная", "bConj": "конъюнктивная", "bTruthVars": "Переменных: {n}", "shareNoteLive": "Каждый, у кого есть эта ссылка, получает копию доски и, пока доска открыта здесь, рисует на ней вместе с вами в реальном времени. Копия передаётся в самой ссылке, а изменения идут напрямую между вашими браузерами. Ничего никуда не загружается и нигде не хранится.", "liveNote": "Другие могут рисовать, пока эта доска открыта здесь, а лазерная указка каждого видна в его собственном цвете (красная — ваша, если доску запустили вы). Когда все её закроют, у каждого останется своя копия.", "liveStop": "Остановить", "livePill": "Live", "liveConnected": "Live: здесь ещё {n}", "liveConnecting": "Подключение…", "liveWaiting": "Live: ждём, пока другие откроют ссылку", "liveBlocked": "Не удалось подключиться напрямую. Попробуйте другую сеть, добавьте TURN-сервер в Настройках, или ссылка всё равно откроет копию.", "liveNoTrackers": "Нет связи с точками встречи для совместных досок. Проверьте подключение к интернету.", "shareNoPicsLive": "Изображений и страниц PDF нет в самой ссылке; они доходят до остальных через живое соединение.", "tLiveJoined": "Кто-то присоединился к доске", "tLiveLeft": "Кто-то покинул доску", "tLiveLeftBoard": "Вы покинули совместную доску; у остальных она осталась", "tLiveStopped": "Совместный доступ остановлен. Доска остаётся здесь.", "tLiveUnsupported": "Этот браузер не поддерживает совместные доски. Ссылка откроет копию.", "tLiveFail": "Не удалось запустить совместную доску", "liveSettings": "Совместные доски", "turnUrl": "TURN-сервер (необязательно)", "turnUser": "Имя пользователя TURN", "turnPass": "Пароль TURN", "turnNote": "Нужен только в сетях, блокирующих прямые соединения (некоторые школы, университеты и мобильные сети). Укажите свой TURN-сервер; он используется только для совместных досок и остаётся на этом устройстве."});
  Object.assign(D.uk, {"aiActions": "Дії ШІ", "aiShort": "ШІ", "aiTidy": "Охайно переписати почерк", "aiSolve": "Розв’язати з поясненням", "aiPlot": "Побудувати графік", "aiSettingsMenu": "Налаштування ШІ…", "plotHome": "Повернутися до початкового вигляду", "plotEdit": "Функції", "plotExplore": "Досліджувати", "plotEditNote": "По одній у рядку, напр. f(x) = sin(x) або y = x^2 − 1. Під час дослідження перетягуйте, щоб рухатися, і прокручуйте або зводьте пальці для масштабу. Торкніться точки на кривій, щоб побачити її координати.", "aiTitle": "ШІ (власний ключ)", "aiProvider": "Постачальник", "aiOther": "Інший", "aiBaseUrl": "Адреса сервера (сумісна з OpenAI)", "aiKey": "API-ключ", "aiGetKey": "Отримати ключ ↗", "aiModel": "Модель", "aiListModels": "Показати доступні", "aiPrivacy": "Ключ зберігається лише в цьому браузері на цьому пристрої. Сервера Whiteboard немає: під час дії ШІ браузер надсилає зображення вибраної частини дошки безпосередньо обраному постачальнику. Ключ ніколи не потрапляє в дошки, файли чи посилання.", "aiCost": "Постачальник може стягувати плату за кожне використання ключа. Gemini має безкоштовний рівень. Графіки й перевірка відповідей обчислюються на вашому пристрої.", "aiForget": "Видалити ключі", "tAiReading": "Розпізнаю почерк…", "tAiNoKey": "Спершу додайте API-ключ у Налаштування → ШІ", "tAiNothing": "Спершу виділіть рукописний текст", "tAiFailed": "Запит до ШІ не вдався: {e}", "tAiKeyBad": "Постачальник не прийняв API-ключ", "tAiQuota": "Постачальник повідомляє, що ліміт вичерпано. Спробуйте пізніше", "tAiNetwork": "Не вдалося зв’язатися з постачальником", "tAiTidied": "Почерк охайно переписано", "tAiSolved": "Розв’язано", "tAiChecked": "Розв’язано, відповідь перевірено", "tAiCheckFailed": "Розв’язано, але відповідь не сходиться: перевірте кроки", "tAiPlotted": "Графік додано. Двічі клацніть або торкніться, щоб дослідити його", "tAiNoFn": "Не знайдено функції від x для побудови", "tAiEmpty": "Текст не знайдено", "tAiModels": "Доступно моделей: {n}", "tAiForgot": "API-ключі видалено", "aiCheckFail": "перевірка: ця відповідь не задовольняє умову", "sBuiltIn": "Вбудовані наліпки", "sBuiltInNote": "Частина застосунку: завжди тут і пасують до кольору полотна.", "sBuiltInNoSave": "У вбудовану теку не можна зберігати наліпки. Виберіть іншу теку.", "bGraphs": "Графіки", "bAxes": "Системи координат", "bVenn": "Діаграми Венна", "bKarnaugh": "Карти Карно", "bVeitch": "Діаграми Вейча", "bTruth": "Таблиці істинності", "bGraphEmpty": "Порожній графік", "bGraphOf": "Графік {f}", "bAllQuadrants": "Усі чотири чверті", "bQuadrant": "Чверть {q}", "bQuadrants": "Чверті {q}", "bVennTwo": "Дві множини", "bVennThree": "Три множини", "bVennFour": "Чотири множини", "bVennTwoU": "Дві множини в універсумі", "bVennThreeU": "Три множини в універсумі", "bVennSubset": "Підмножина", "bVennDisjoint": "Множини, що не перетинаються", "bDisj": "диз’юнктивна", "bConj": "кон’юнктивна", "bTruthVars": "Змінних: {n}", "shareNoteLive": "Кожен, хто має це посилання, отримує копію дошки і, поки дошка відкрита тут, малює на ній разом із вами наживо. Копія передається в самому посиланні, а зміни йдуть безпосередньо між вашими браузерами. Нічого нікуди не завантажується і ніде не зберігається.", "liveNote": "Інші можуть малювати, поки ця дошка відкрита тут, а лазерна указка кожного видна в його власному кольорі (червона — ваша, якщо дошку запустили ви). Коли всі її закриють, у кожного залишиться своя копія.", "liveStop": "Зупинити", "livePill": "Наживо", "liveConnected": "Наживо: тут ще {n}", "liveConnecting": "Підключення…", "liveWaiting": "Наживо: чекаємо, поки інші відкриють посилання", "liveBlocked": "Не вдалося підключитися напряму. Спробуйте іншу мережу, додайте TURN-сервер у Налаштуваннях, або посилання все одно відкриє копію.", "liveNoTrackers": "Немає зв’язку з точками зустрічі для спільних дошок. Перевірте підключення до інтернету.", "shareNoPicsLive": "Зображень і сторінок PDF немає в самому посиланні; вони доходять до інших через живе з’єднання.", "tLiveJoined": "Хтось приєднався до дошки", "tLiveLeft": "Хтось покинув дошку", "tLiveLeftBoard": "Ви покинули спільну дошку; в інших вона залишилася", "tLiveStopped": "Спільний доступ зупинено. Дошка залишається тут.", "tLiveUnsupported": "Цей браузер не підтримує спільні дошки. Посилання відкриє копію.", "tLiveFail": "Не вдалося запустити спільну дошку", "liveSettings": "Спільні дошки", "turnUrl": "TURN-сервер (необов’язково)", "turnUser": "Ім’я користувача TURN", "turnPass": "Пароль TURN", "turnNote": "Потрібен лише в мережах, що блокують прямі з’єднання (деякі школи, університети й мобільні мережі). Вкажіть власний TURN-сервер; він використовується лише для спільних дощок і залишається на цьому пристрої."});
  Object.assign(D.tr, {"aiActions": "Yapay zekâ işlemleri", "aiShort": "YZ", "aiTidy": "El yazısını temize çek", "aiSolve": "Adımlarıyla çöz", "aiPlot": "Grafik olarak çiz", "aiSettingsMenu": "Yapay zekâ ayarları…", "plotHome": "Başlangıç görünümüne dön", "plotEdit": "Fonksiyonlar", "plotExplore": "Keşfet", "plotEditNote": "Her satıra bir tane, ör. f(x) = sin(x) veya y = x^2 − 1. Keşfederken sürükleyerek gezin, kaydırarak veya iki parmakla yakınlaştırın. Koordinatlarını görmek için eğri üzerindeki bir noktaya dokunun.", "aiTitle": "Yapay zekâ (kendi anahtarınız)", "aiProvider": "Sağlayıcı", "aiOther": "Diğer", "aiBaseUrl": "Sunucu adresi (OpenAI uyumlu)", "aiKey": "API anahtarı", "aiGetKey": "Anahtar al ↗", "aiModel": "Model", "aiListModels": "Mevcut olanları göster", "aiPrivacy": "Anahtarınız yalnızca bu tarayıcıda, bu cihazda tutulur. Whiteboard sunucusu yoktur: bir yapay zekâ işlemi kullandığınızda tarayıcınız tahtanın seçili kısmının görüntüsünü doğrudan seçtiğiniz sağlayıcıya gönderir. Anahtarınız hiçbir zaman tahtalara, dosyalara veya paylaşım bağlantılarına konmaz.", "aiCost": "Sağlayıcı her kullanımı anahtarınıza faturalayabilir. Gemini’nin ücretsiz katmanı vardır. Grafikler ve cevap kontrolleri cihazınızda hesaplanır.", "aiForget": "Anahtarları kaldır", "tAiReading": "El yazısı okunuyor…", "tAiNoKey": "Önce Ayarlar → Yapay zekâ bölümüne bir API anahtarı ekleyin", "tAiNothing": "Önce biraz el yazısı seçin", "tAiFailed": "Yapay zekâ isteği başarısız: {e}", "tAiKeyBad": "Sağlayıcı API anahtarını kabul etmedi", "tAiQuota": "Sağlayıcı sınıra ulaşıldığını söylüyor. Daha sonra tekrar deneyin", "tAiNetwork": "Sağlayıcıya ulaşılamadı", "tAiTidied": "El yazısı temize çekildi", "tAiSolved": "Çözüldü", "tAiChecked": "Çözüldü ve cevap doğrulandı", "tAiCheckFailed": "Çözüldü, ancak cevap tutmuyor: adımları gözden geçirin", "tAiPlotted": "Grafik eklendi. Keşfetmek için çift tıklayın veya çift dokunun", "tAiNoFn": "Çizilecek bir x fonksiyonu bulunamadı", "tAiEmpty": "Yazı bulunamadı", "tAiModels": "{n} model mevcut", "tAiForgot": "API anahtarları kaldırıldı", "aiCheckFail": "kontrol: bu cevap problemi sağlamıyor", "sBuiltIn": "Yerleşik çıkartmalar", "sBuiltInNote": "Uygulamanın parçası: hep burada, tuval renginize uygun.", "sBuiltInNoSave": "Yerleşik klasöre çıkartma kaydedilemez. Başka bir klasör seçin.", "bGraphs": "Grafikler", "bAxes": "Koordinat sistemleri", "bVenn": "Venn şemaları", "bKarnaugh": "Karnaugh haritaları", "bVeitch": "Veitch haritaları", "bTruth": "Doğruluk tabloları", "bGraphEmpty": "Boş grafik", "bGraphOf": "{f} grafiği", "bAllQuadrants": "Dört bölgenin tümü", "bQuadrant": "{q}. bölge", "bQuadrants": "{q}. bölgeler", "bVennTwo": "İki küme", "bVennThree": "Üç küme", "bVennFour": "Dört küme", "bVennTwoU": "Evrensel kümede iki küme", "bVennThreeU": "Evrensel kümede üç küme", "bVennSubset": "Alt küme", "bVennDisjoint": "Ayrık kümeler", "bDisj": "ayrık (VEYA)", "bConj": "birleşik (VE)", "bTruthVars": "{n} değişken", "shareNoteLive": "Bu bağlantıya sahip olan herkes tahtanın bir kopyasını alır ve tahta burada açık olduğu sürece sizinle birlikte canlı olarak üzerine çizer. Kopya bağlantının içinde taşınır; canlı değişiklikler doğrudan tarayıcılarınız arasında gider. Hiçbir şey yüklenmez ya da bir yerde saklanmaz.", "liveNote": "Bu tahta burada açık olduğu sürece başkaları çizebilir ve herkesin lazer işaretçisi kendi renginde görünür (tahtayı siz başlattıysanız kırmızı sizindir). Herkes kapattığında, herkes kendi kopyasını saklar.", "liveStop": "Durdur", "livePill": "Canlı", "liveConnected": "Canlı: burada {n} kişi daha", "liveConnecting": "Bağlanıyor…", "liveWaiting": "Canlı: başkalarının bağlantıyı açması bekleniyor", "liveBlocked": "Doğrudan bağlanılamadı. Başka bir ağ deneyin, Ayarlar’a bir TURN sunucusu ekleyin ya da bağlantı yine de bir kopya açar.", "liveNoTrackers": "Canlı tahtaların buluşma noktalarına ulaşılamıyor. İnternet bağlantısını kontrol edin.", "shareNoPicsLive": "Resimler ve PDF sayfaları bağlantının içinde değildir; diğerlerine canlı bağlantı üzerinden ulaşır.", "tLiveJoined": "Biri tahtaya katıldı", "tLiveLeft": "Biri tahtadan ayrıldı", "tLiveLeftBoard": "Canlı tahtadan ayrıldınız; diğerlerinde kalıyor", "tLiveStopped": "Canlı paylaşım durduruldu. Tahta burada kalıyor.", "tLiveUnsupported": "Bu tarayıcı tahtaları canlı paylaşamıyor. Bağlantı bir kopya açar.", "tLiveFail": "Canlı tahta başlatılamadı", "liveSettings": "Canlı tahtalar", "turnUrl": "TURN sunucusu (isteğe bağlı)", "turnUser": "TURN kullanıcı adı", "turnPass": "TURN parolası", "turnNote": "Yalnızca doğrudan bağlantıları engelleyen ağlarda gerekir (bazı okullar, üniversiteler ve mobil ağlar). Kendi TURN sunucunuzu kullanın; yalnızca canlı tahtalar için kullanılır ve bu cihazda kalır."});
  Object.assign(D.zh, {"aiActions": "AI 操作", "aiShort": "AI", "aiTidy": "整理手写", "aiSolve": "求解并显示步骤", "aiPlot": "绘制为函数图像", "aiSettingsMenu": "AI 设置…", "plotHome": "回到初始视图", "plotEdit": "函数", "plotExplore": "探索", "plotEditNote": "每行一个，例如 f(x) = sin(x) 或 y = x^2 − 1。探索时拖动可移动，滚动或双指捏合可缩放。点按曲线上的点可查看其坐标。", "aiTitle": "AI（使用你自己的密钥）", "aiProvider": "提供商", "aiOther": "其他", "aiBaseUrl": "服务器地址（兼容 OpenAI）", "aiKey": "API 密钥", "aiGetKey": "获取密钥 ↗", "aiModel": "模型", "aiListModels": "显示可用模型", "aiPrivacy": "你的密钥只保存在本设备的这个浏览器中。Whiteboard 没有服务器：使用 AI 操作时，浏览器会把白板所选部分的图片直接发送给你选择的提供商。密钥绝不会写入白板、文件或分享链接。", "aiCost": "提供商可能按每次使用向你的密钥计费。Gemini 有免费额度。函数图像和答案验算都在你的设备上完成。", "aiForget": "删除密钥", "tAiReading": "正在识别手写…", "tAiNoKey": "请先在 设置 → AI 中添加 API 密钥", "tAiNothing": "请先选择一些手写内容", "tAiFailed": "AI 请求失败：{e}", "tAiKeyBad": "提供商不接受此 API 密钥", "tAiQuota": "提供商表示已达到限额，请稍后再试", "tAiNetwork": "无法连接到提供商", "tAiTidied": "手写已整理", "tAiSolved": "已求解", "tAiChecked": "已求解，答案经验算正确", "tAiCheckFailed": "已求解，但答案验算不通过：请检查步骤", "tAiPlotted": "已添加函数图像。双击或轻点两下即可探索", "tAiNoFn": "未找到可绘制的 x 的函数", "tAiEmpty": "未找到书写内容", "tAiModels": "有 {n} 个可用模型", "tAiForgot": "API 密钥已删除", "aiCheckFail": "验算：此答案不满足题目", "sBuiltIn": "内置贴纸", "sBuiltInNote": "应用的一部分：始终存在，并与画布颜色相配。", "sBuiltInNoSave": "无法将贴纸保存到内置文件夹，请选择其他文件夹。", "bGraphs": "函数图像", "bAxes": "坐标系", "bVenn": "韦恩图", "bKarnaugh": "卡诺图", "bVeitch": "维奇图", "bTruth": "真值表", "bGraphEmpty": "空白函数图像", "bGraphOf": "{f} 的图像", "bAllQuadrants": "全部四个象限", "bQuadrant": "第 {q} 象限", "bQuadrants": "第 {q} 象限", "bVennTwo": "两个集合", "bVennThree": "三个集合", "bVennFour": "四个集合", "bVennTwoU": "全集中的两个集合", "bVennThreeU": "全集中的三个集合", "bVennSubset": "子集", "bVennDisjoint": "不相交集合", "bDisj": "析取", "bConj": "合取", "bTruthVars": "{n} 个变量", "shareNoteLive": "拿到此链接的人会得到白板的副本；只要白板在这里开着，他们就能和你实时一起在上面画。副本就在链接里，实时更改直接在你们的浏览器之间传送。不会上传或存储到任何地方。", "liveNote": "只要白板在这里开着，其他人就能一起画，每个人的激光笔都以自己的颜色显示（如果是你发起的，红色就是你的）。所有人都关闭后，每人各自保留一份副本。", "liveStop": "停止", "livePill": "实时", "liveConnected": "实时：另有 {n} 人在此", "liveConnecting": "正在连接…", "liveWaiting": "实时：等待其他人打开链接", "liveBlocked": "无法直接连接。请换个网络，或在设置中添加 TURN 服务器；链接仍可打开副本。", "liveNoTrackers": "无法连接实时白板的会合点。请检查网络连接。", "shareNoPicsLive": "图片和 PDF 页面不在链接里，而是通过实时连接传给其他人。", "tLiveJoined": "有人加入了白板", "tLiveLeft": "有人离开了白板", "tLiveLeftBoard": "已离开实时白板，其他人仍保留它", "tLiveStopped": "已停止实时共享。白板保留在这里。", "tLiveUnsupported": "此浏览器无法实时共享白板。链接会打开一份副本。", "tLiveFail": "无法启动实时白板", "liveSettings": "实时白板", "turnUrl": "TURN 服务器（可选）", "turnUser": "TURN 用户名", "turnPass": "TURN 密码", "turnNote": "仅在阻止直接连接的网络中需要（部分学校、大学和移动网络）。请使用你自己的 TURN 服务器；它只用于实时白板，并保存在本设备上。"});
  Object.assign(D.ja, {"aiActions": "AI アクション", "aiShort": "AI", "aiTidy": "手書きを清書", "aiSolve": "途中式つきで解く", "aiPlot": "グラフにする", "aiSettingsMenu": "AI の設定…", "plotHome": "最初の表示に戻る", "plotEdit": "関数", "plotExplore": "探索", "plotEditNote": "1 行に 1 つ、例: f(x) = sin(x) や y = x^2 − 1。探索中はドラッグで移動、スクロールやピンチで拡大縮小できます。曲線上の点をタップすると座標が表示されます。", "aiTitle": "AI（自分のキー）", "aiProvider": "プロバイダー", "aiOther": "その他", "aiBaseUrl": "サーバーのアドレス（OpenAI 互換）", "aiKey": "API キー", "aiGetKey": "キーを取得 ↗", "aiModel": "モデル", "aiListModels": "利用可能なものを表示", "aiPrivacy": "キーはこのデバイスのこのブラウザーにだけ保存されます。Whiteboard のサーバーはありません。AI アクションを使うと、ブラウザーがボードの選択部分の画像を、選んだプロバイダーへ直接送ります。キーがボード、ファイル、共有リンクに入ることはありません。", "aiCost": "プロバイダーが利用ごとにキーへ課金する場合があります。Gemini には無料枠があります。グラフと答えの検算はデバイス上で計算されます。", "aiForget": "キーを削除", "tAiReading": "手書きを読み取り中…", "tAiNoKey": "先に 設定 → AI で API キーを追加してください", "tAiNothing": "先に手書きを選択してください", "tAiFailed": "AI リクエストに失敗しました: {e}", "tAiKeyBad": "プロバイダーが API キーを受け付けませんでした", "tAiQuota": "上限に達したとプロバイダーが応答しました。後でもう一度お試しください", "tAiNetwork": "プロバイダーに接続できません", "tAiTidied": "手書きを清書しました", "tAiSolved": "解きました", "tAiChecked": "解きました。答えは検算で確認済みです", "tAiCheckFailed": "解きましたが、答えが検算で合いません。途中式を確認してください", "tAiPlotted": "グラフを追加しました。ダブルクリックまたはダブルタップで探索できます", "tAiNoFn": "グラフにできる x の関数が見つかりません", "tAiEmpty": "文字が見つかりません", "tAiModels": "{n} 個のモデルが利用可能", "tAiForgot": "API キーを削除しました", "aiCheckFail": "検算: この答えは問題を満たしません", "sBuiltIn": "組み込みステッカー", "sBuiltInNote": "アプリの一部: いつでもここにあり、キャンバスの色に合わせて描かれます。", "sBuiltInNoSave": "組み込みフォルダーにはステッカーを保存できません。別のフォルダーを選んでください。", "bGraphs": "グラフ", "bAxes": "座標系", "bVenn": "ベン図", "bKarnaugh": "カルノー図", "bVeitch": "ファイチ図", "bTruth": "真理値表", "bGraphEmpty": "空のグラフ", "bGraphOf": "{f} のグラフ", "bAllQuadrants": "4 つの象限すべて", "bQuadrant": "第 {q} 象限", "bQuadrants": "第 {q} 象限", "bVennTwo": "2 つの集合", "bVennThree": "3 つの集合", "bVennFour": "4 つの集合", "bVennTwoU": "全体集合の中の 2 つの集合", "bVennThreeU": "全体集合の中の 3 つの集合", "bVennSubset": "部分集合", "bVennDisjoint": "互いに素な集合", "bDisj": "加法標準形", "bConj": "乗法標準形", "bTruthVars": "{n} 変数", "shareNoteLive": "このリンクを持つ人はボードのコピーを受け取り、ここでボードが開いている間は、あなたと一緒にライブで描けます。コピーはリンク自体に入っていて、ライブの変更はブラウザー同士で直接やり取りされます。どこにもアップロードも保存もされません。", "liveNote": "このボードがここで開いている間は他の人も描けます。各人のレーザーポインターはその人の色で表示されます（あなたが始めた場合は赤があなたの色）。全員が閉じると、各自が自分のコピーを持ち続けます。", "liveStop": "停止", "livePill": "ライブ", "liveConnected": "ライブ: ほかに {n} 人", "liveConnecting": "接続中…", "liveWaiting": "ライブ: ほかの人がリンクを開くのを待っています", "liveBlocked": "直接接続できませんでした。別のネットワークを試すか、設定で TURN サーバーを追加してください。リンクからはコピーを開けます。", "liveNoTrackers": "ライブボードの待ち合わせ場所に接続できません。インターネット接続を確認してください。", "shareNoPicsLive": "画像と PDF ページはリンク自体には入りません。ライブ接続で他の人に届きます。", "tLiveJoined": "誰かがボードに参加しました", "tLiveLeft": "誰かがボードを離れました", "tLiveLeftBoard": "ライブボードを離れました。他の人の手元には残ります", "tLiveStopped": "ライブ共有を停止しました。ボードはここに残ります。", "tLiveUnsupported": "このブラウザーはボードのライブ共有に対応していません。リンクはコピーを開きます。", "tLiveFail": "ライブボードを開始できませんでした", "liveSettings": "ライブボード", "turnUrl": "TURN サーバー（任意）", "turnUser": "TURN ユーザー名", "turnPass": "TURN パスワード", "turnNote": "直接接続をブロックするネットワーク（一部の学校、大学、モバイル回線）でのみ必要です。自分の TURN サーバーを使ってください。ライブボードにだけ使われ、このデバイスに保存されます。"});
  Object.assign(D.ar, {"aiActions": "إجراءات الذكاء الاصطناعي", "aiShort": "ذكاء", "aiTidy": "ترتيب الكتابة اليدوية", "aiSolve": "الحل مع عرض الخطوات", "aiPlot": "رسم كمنحنى بياني", "aiSettingsMenu": "إعدادات الذكاء الاصطناعي…", "plotHome": "العودة إلى العرض الأول", "plotEdit": "الدوال", "plotExplore": "استكشاف", "plotEditNote": "دالة في كل سطر، مثل f(x) = sin(x) أو y = x^2 − 1. أثناء الاستكشاف اسحب للتنقل، ومرّر أو اقرص للتكبير. المس نقطة على المنحنى لترى إحداثياتها.", "aiTitle": "الذكاء الاصطناعي (مفتاحك الخاص)", "aiProvider": "المزوّد", "aiOther": "آخر", "aiBaseUrl": "عنوان الخادم (متوافق مع OpenAI)", "aiKey": "مفتاح API", "aiGetKey": "احصل على مفتاح ↗", "aiModel": "النموذج", "aiListModels": "عرض المتاح", "aiPrivacy": "يُحفظ مفتاحك في هذا المتصفح على هذا الجهاز فقط. لا يوجد خادم لـ Whiteboard: عند استخدام إجراء ذكاء اصطناعي يرسل متصفحك صورة للجزء المحدد من اللوح مباشرةً إلى المزوّد الذي اخترته. لا يُوضع مفتاحك أبدًا في الألواح أو الملفات أو روابط المشاركة.", "aiCost": "قد يحاسب المزوّد مفتاحك على كل استخدام. لدى Gemini فئة مجانية. تُحسب المنحنيات والتحقق من الإجابات على جهازك.", "aiForget": "إزالة المفاتيح", "tAiReading": "جارٍ قراءة الكتابة اليدوية…", "tAiNoKey": "أضف أولًا مفتاح API في الإعدادات ← الذكاء الاصطناعي", "tAiNothing": "حدّد بعض الكتابة اليدوية أولًا", "tAiFailed": "فشل طلب الذكاء الاصطناعي: {e}", "tAiKeyBad": "لم يقبل المزوّد مفتاح API", "tAiQuota": "يقول المزوّد إن الحد قد بُلغ. حاول لاحقًا", "tAiNetwork": "تعذّر الوصول إلى المزوّد", "tAiTidied": "تم ترتيب الكتابة اليدوية", "tAiSolved": "تم الحل", "tAiChecked": "تم الحل، والإجابة صحيحة عند التحقق", "tAiCheckFailed": "تم الحل، لكن الإجابة لم تصح عند التحقق: راجع الخطوات", "tAiPlotted": "أُضيف المنحنى. انقر أو المس مرتين لاستكشافه", "tAiNoFn": "لم يُعثر على دالة في x لرسمها", "tAiEmpty": "لم يُعثر على كتابة", "tAiModels": "{n} نماذج متاحة", "tAiForgot": "أُزيلت مفاتيح API", "aiCheckFail": "تحقق: هذه الإجابة لا تحقق المسألة", "sBuiltIn": "ملصقات مدمجة", "sBuiltInNote": "جزء من التطبيق: موجودة دائمًا وتناسب لون لوحتك.", "sBuiltInNoSave": "لا يمكن حفظ ملصقات في المجلد المدمج. اختر مجلدًا آخر.", "bGraphs": "منحنيات بيانية", "bAxes": "أنظمة إحداثيات", "bVenn": "مخططات فن", "bKarnaugh": "خرائط كارنو", "bVeitch": "خرائط فايتش", "bTruth": "جداول الحقيقة", "bGraphEmpty": "منحنى فارغ", "bGraphOf": "منحنى {f}", "bAllQuadrants": "الأرباع الأربعة كلها", "bQuadrant": "الربع {q}", "bQuadrants": "الأرباع {q}", "bVennTwo": "مجموعتان", "bVennThree": "ثلاث مجموعات", "bVennFour": "أربع مجموعات", "bVennTwoU": "مجموعتان داخل مجموعة شاملة", "bVennThreeU": "ثلاث مجموعات داخل مجموعة شاملة", "bVennSubset": "مجموعة جزئية", "bVennDisjoint": "مجموعات منفصلة", "bDisj": "فصلي", "bConj": "وصلي", "bTruthVars": "{n} متغيرات", "shareNoteLive": "يحصل كل من لديه هذا الرابط على نسخة من اللوح، وما دام اللوح مفتوحًا هنا يرسم عليه معك مباشرةً. تنتقل النسخة داخل الرابط نفسه، وتنتقل التغييرات المباشرة بين متصفحاتكم مباشرةً. لا يُرفع شيء ولا يُخزَّن في أي مكان.", "liveNote": "يمكن للآخرين الرسم ما دام هذا اللوح مفتوحًا هنا، ويظهر مؤشر الليزر لكل شخص بلونه الخاص (الأحمر لك إن كنت من بدأه). عندما يغلقه الجميع، يحتفظ كل واحد بنسخته.", "liveStop": "إيقاف", "livePill": "مباشر", "liveConnected": "مباشر: {n} آخرون هنا", "liveConnecting": "جارٍ الاتصال…", "liveWaiting": "مباشر: بانتظار أن يفتح الآخرون الرابط", "liveBlocked": "تعذّر الاتصال المباشر. جرّب شبكة أخرى، أو أضف خادم TURN في الإعدادات، أو سيفتح الرابط نسخة على أي حال.", "liveNoTrackers": "تعذّر الوصول إلى نقاط الالتقاء للألواح المباشرة. تحقق من الاتصال بالإنترنت.", "shareNoPicsLive": "الصور وصفحات PDF ليست في الرابط نفسه؛ تصل إلى الآخرين عبر الاتصال المباشر.", "tLiveJoined": "انضم شخص إلى اللوح", "tLiveLeft": "غادر شخص اللوح", "tLiveLeftBoard": "غادرت اللوح المباشر؛ يبقى لدى الآخرين", "tLiveStopped": "توقفت المشاركة المباشرة. يبقى اللوح هنا.", "tLiveUnsupported": "لا يستطيع هذا المتصفح مشاركة الألواح مباشرةً. يفتح الرابط نسخة.", "tLiveFail": "تعذّر بدء اللوح المباشر", "liveSettings": "الألواح المباشرة", "turnUrl": "خادم TURN (اختياري)", "turnUser": "اسم مستخدم TURN", "turnPass": "كلمة مرور TURN", "turnNote": "لا يلزم إلا على الشبكات التي تحجب الاتصالات المباشرة (بعض المدارس والجامعات وشبكات الجوال). استخدم خادم TURN الخاص بك؛ يُستخدم للألواح المباشرة فقط ويبقى على هذا الجهاز."});
  Object.assign(D.hi, {"aiActions": "AI क्रियाएँ", "aiShort": "AI", "aiTidy": "लिखावट को साफ़ करें", "aiSolve": "चरणों के साथ हल करें", "aiPlot": "ग्राफ़ के रूप में बनाएँ", "aiSettingsMenu": "AI सेटिंग्स…", "plotHome": "शुरुआती दृश्य पर लौटें", "plotEdit": "फलन", "plotExplore": "खोजें", "plotEditNote": "हर पंक्ति में एक, जैसे f(x) = sin(x) या y = x^2 − 1। खोजते समय घूमने के लिए खींचें, और ज़ूम के लिए स्क्रॉल या पिंच करें। निर्देशांक देखने के लिए वक्र पर किसी बिंदु को टैप करें।", "aiTitle": "AI (आपकी अपनी कुंजी)", "aiProvider": "प्रदाता", "aiOther": "अन्य", "aiBaseUrl": "सर्वर का पता (OpenAI-संगत)", "aiKey": "API कुंजी", "aiGetKey": "कुंजी पाएँ ↗", "aiModel": "मॉडल", "aiListModels": "उपलब्ध दिखाएँ", "aiPrivacy": "आपकी कुंजी केवल इसी डिवाइस के इसी ब्राउज़र में रहती है। Whiteboard का कोई सर्वर नहीं है: AI क्रिया उपयोग करने पर आपका ब्राउज़र बोर्ड के चुने हुए हिस्से की तस्वीर सीधे आपके चुने प्रदाता को भेजता है। आपकी कुंजी कभी बोर्ड, फ़ाइलों या शेयर लिंक में नहीं डाली जाती।", "aiCost": "प्रदाता हर उपयोग का शुल्क आपकी कुंजी पर ले सकता है। Gemini का मुफ़्त स्तर है। ग्राफ़ और उत्तर की जाँच आपके डिवाइस पर ही की जाती है।", "aiForget": "कुंजियाँ हटाएँ", "tAiReading": "लिखावट पढ़ी जा रही है…", "tAiNoKey": "पहले सेटिंग्स → AI में API कुंजी जोड़ें", "tAiNothing": "पहले कुछ लिखावट चुनें", "tAiFailed": "AI अनुरोध विफल: {e}", "tAiKeyBad": "प्रदाता ने API कुंजी स्वीकार नहीं की", "tAiQuota": "प्रदाता के अनुसार सीमा पूरी हो गई है। बाद में फिर कोशिश करें", "tAiNetwork": "प्रदाता तक नहीं पहुँच सके", "tAiTidied": "लिखावट साफ़ कर दी गई", "tAiSolved": "हल हो गया", "tAiChecked": "हल हो गया, और उत्तर जाँच में सही है", "tAiCheckFailed": "हल हो गया, पर उत्तर जाँच में सही नहीं निकला: चरण देखें", "tAiPlotted": "ग्राफ़ जोड़ा गया। खोजने के लिए डबल-क्लिक या डबल-टैप करें", "tAiNoFn": "बनाने के लिए x का कोई फलन नहीं मिला", "tAiEmpty": "कोई लिखावट नहीं मिली", "tAiModels": "{n} मॉडल उपलब्ध", "tAiForgot": "API कुंजियाँ हटा दी गईं", "aiCheckFail": "जाँच: यह उत्तर प्रश्न को संतुष्ट नहीं करता", "sBuiltIn": "अंतर्निहित स्टिकर", "sBuiltInNote": "ऐप का हिस्सा: हमेशा यहाँ, आपके कैनवास के रंग के अनुसार।", "sBuiltInNoSave": "अंतर्निहित फ़ोल्डर में स्टिकर सहेजे नहीं जा सकते। कोई दूसरा फ़ोल्डर चुनें।", "bGraphs": "ग्राफ़", "bAxes": "निर्देशांक पद्धतियाँ", "bVenn": "वेन आरेख", "bKarnaugh": "कार्नो मानचित्र", "bVeitch": "वाइच मानचित्र", "bTruth": "सत्य सारणियाँ", "bGraphEmpty": "खाली ग्राफ़", "bGraphOf": "{f} का ग्राफ़", "bAllQuadrants": "चारों चतुर्थांश", "bQuadrant": "चतुर्थांश {q}", "bQuadrants": "चतुर्थांश {q}", "bVennTwo": "दो समुच्चय", "bVennThree": "तीन समुच्चय", "bVennFour": "चार समुच्चय", "bVennTwoU": "सार्वत्रिक समुच्चय में दो समुच्चय", "bVennThreeU": "सार्वत्रिक समुच्चय में तीन समुच्चय", "bVennSubset": "उपसमुच्चय", "bVennDisjoint": "असंयुक्त समुच्चय", "bDisj": "वियोजक", "bConj": "संयोजक", "bTruthVars": "{n} चर", "shareNoteLive": "इस लिंक वाला हर व्यक्ति बोर्ड की एक प्रति पाता है, और जब तक बोर्ड यहाँ खुला है, वह आपके साथ लाइव उस पर बना सकता है। प्रति लिंक के अंदर ही जाती है; लाइव बदलाव सीधे आपके ब्राउज़रों के बीच जाते हैं। कुछ भी कहीं अपलोड या संग्रहीत नहीं होता।", "liveNote": "जब तक यह बोर्ड यहाँ खुला है, दूसरे भी बना सकते हैं, और हर व्यक्ति का लेज़र पॉइंटर उसके अपने रंग में दिखता है (अगर आपने शुरू किया तो लाल आपका है)। सबके बंद करने पर हर किसी के पास अपनी प्रति रहती है।", "liveStop": "रोकें", "livePill": "लाइव", "liveConnected": "लाइव: यहाँ {n} और", "liveConnecting": "जुड़ रहा है…", "liveWaiting": "लाइव: दूसरों के लिंक खोलने की प्रतीक्षा", "liveBlocked": "सीधे नहीं जुड़ सके। दूसरा नेटवर्क आज़माएँ, सेटिंग्स में TURN सर्वर जोड़ें, या लिंक फिर भी एक प्रति खोलेगा।", "liveNoTrackers": "लाइव बोर्ड के मिलन-बिंदुओं तक नहीं पहुँच सके। इंटरनेट कनेक्शन जाँचें।", "shareNoPicsLive": "चित्र और PDF पेज लिंक में नहीं होते; वे लाइव कनेक्शन से दूसरों तक पहुँचते हैं।", "tLiveJoined": "कोई बोर्ड से जुड़ा", "tLiveLeft": "कोई बोर्ड छोड़ गया", "tLiveLeftBoard": "आपने लाइव बोर्ड छोड़ दिया; दूसरों के पास यह बना रहेगा", "tLiveStopped": "लाइव साझा करना रुका। बोर्ड यहीं रहेगा।", "tLiveUnsupported": "यह ब्राउज़र बोर्ड लाइव साझा नहीं कर सकता। लिंक एक प्रति खोलता है।", "tLiveFail": "लाइव बोर्ड शुरू नहीं हो सका", "liveSettings": "लाइव बोर्ड", "turnUrl": "TURN सर्वर (वैकल्पिक)", "turnUser": "TURN उपयोगकर्ता नाम", "turnPass": "TURN पासवर्ड", "turnNote": "केवल उन नेटवर्क पर ज़रूरी जो सीधे कनेक्शन रोकते हैं (कुछ स्कूल, विश्वविद्यालय और मोबाइल नेटवर्क)। अपना TURN सर्वर इस्तेमाल करें; यह केवल लाइव बोर्ड के लिए है और इसी डिवाइस पर रहता है।"});

  /* Live boards: what someone else is moving or editing can't be touched until they let go. */
  D.en.tLiveBusy = "Someone else is working on this right now";
  D.hu.tLiveBusy = "Ezen most épp valaki más dolgozik";
  D.de.tLiveBusy = "Daran arbeitet gerade jemand anderes";
  D.fr.tLiveBusy = "Quelqu’un d’autre travaille dessus en ce moment";
  D.it.tLiveBusy = "Qualcun altro ci sta lavorando in questo momento";
  D.es.tLiveBusy = "Otra persona está trabajando en esto ahora mismo";
  D.pt.tLiveBusy = "Outra pessoa está mexendo nisso agora";
  D.ru.tLiveBusy = "Сейчас с этим работает кто-то другой";
  D.uk.tLiveBusy = "Зараз із цим працює хтось інший";
  D.tr.tLiveBusy = "Şu anda bunun üzerinde başka biri çalışıyor";
  D.zh.tLiveBusy = "其他人正在处理此内容";
  D.ja.tLiveBusy = "ほかの人が今これを操作しています";
  D.ar.tLiveBusy = "شخص آخر يعمل على هذا الآن";
  D.hi.tLiveBusy = "इस पर अभी कोई और काम कर रहा है";

  /* Joining a live board from a phone (QR code) or by typing its code. */
  D.en.liveQrNote = "Scan with a phone camera to join, or type this code into “{m}” on another device."; D.en.openLinkNoteLive = "Paste a link someone shared with you, or type the code of a live board (like K7QM-4XHC) to join it.";
  D.hu.liveQrNote = "Olvasd be telefonnal a csatlakozáshoz, vagy egy másik eszközön írd be ezt a kódot ide: „{m}”."; D.hu.openLinkNoteLive = "Illeszd be a linket, amit megosztottak veled, vagy írd be egy élő tábla kódját (pl. K7QM-4XHC) a csatlakozáshoz.";
  D.de.liveQrNote = "Zum Beitreten mit der Handykamera scannen oder diesen Code auf einem anderen Gerät unter „{m}“ eingeben."; D.de.openLinkNoteLive = "Füge einen Link ein, den jemand mit dir geteilt hat, oder gib den Code einer Live-Tafel (z. B. K7QM-4XHC) ein, um beizutreten.";
  D.fr.liveQrNote = "Scannez avec l’appareil photo d’un téléphone pour rejoindre, ou saisissez ce code dans « {m} » sur un autre appareil."; D.fr.openLinkNoteLive = "Collez un lien qu’on vous a partagé, ou saisissez le code d’un tableau en direct (comme K7QM-4XHC) pour le rejoindre.";
  D.it.liveQrNote = "Inquadra con la fotocamera del telefono per unirti, oppure inserisci questo codice in “{m}” su un altro dispositivo."; D.it.openLinkNoteLive = "Incolla un link che ti hanno condiviso, oppure inserisci il codice di una lavagna live (come K7QM-4XHC) per unirti.";
  D.es.liveQrNote = "Escanéalo con la cámara del móvil para unirte, o escribe este código en «{m}» en otro dispositivo."; D.es.openLinkNoteLive = "Pega un enlace que te hayan compartido, o escribe el código de una pizarra en directo (como K7QM-4XHC) para unirte.";
  D.pt.liveQrNote = "Escaneie com a câmera do celular para entrar, ou digite este código em “{m}” em outro dispositivo."; D.pt.openLinkNoteLive = "Cole um link que compartilharam com você, ou digite o código de um quadro ao vivo (como K7QM-4XHC) para entrar.";
  D.ru.liveQrNote = "Отсканируйте камерой телефона, чтобы присоединиться, или введите этот код в «{m}» на другом устройстве."; D.ru.openLinkNoteLive = "Вставьте ссылку, которой с вами поделились, или введите код совместной доски (например, K7QM-4XHC), чтобы присоединиться.";
  D.uk.liveQrNote = "Відскануйте камерою телефона, щоб приєднатися, або введіть цей код у «{m}» на іншому пристрої."; D.uk.openLinkNoteLive = "Вставте посилання, яким із вами поділилися, або введіть код спільної дошки (наприклад, K7QM-4XHC), щоб приєднатися.";
  D.tr.liveQrNote = "Katılmak için telefon kamerasıyla tarayın ya da bu kodu başka bir cihazda “{m}” içine yazın."; D.tr.openLinkNoteLive = "Sizinle paylaşılan bir bağlantıyı yapıştırın ya da katılmak için canlı bir tahtanın kodunu (ör. K7QM-4XHC) yazın.";
  D.zh.liveQrNote = "用手机相机扫码加入，或在其他设备的“{m}”中输入此代码。"; D.zh.openLinkNoteLive = "粘贴别人分享给你的链接，或输入实时白板的代码（如 K7QM-4XHC）加入。";
  D.ja.liveQrNote = "スマートフォンのカメラで読み取って参加するか、別のデバイスの「{m}」でこのコードを入力してください。"; D.ja.openLinkNoteLive = "共有されたリンクを貼り付けるか、ライブボードのコード（例: K7QM-4XHC）を入力して参加します。";
  D.ar.liveQrNote = "امسح الرمز بكاميرا الهاتف للانضمام، أو اكتب هذا الرمز في «{m}» على جهاز آخر."; D.ar.openLinkNoteLive = "الصق رابطًا شاركه أحدهم معك، أو اكتب رمز لوح مباشر (مثل K7QM-4XHC) للانضمام إليه.";
  D.hi.liveQrNote = "जुड़ने के लिए फ़ोन के कैमरे से स्कैन करें, या किसी दूसरे डिवाइस पर “{m}” में यह कोड डालें।"; D.hi.openLinkNoteLive = "किसी का साझा किया लिंक चिपकाएँ, या जुड़ने के लिए किसी लाइव बोर्ड का कोड (जैसे K7QM-4XHC) लिखें।";

  /* Live boards: who is here (the badge's list, nicknames) and the board loading after joining. */
  Object.assign(D.en, {"peopleTitle": "On this board", "peopleYou": "you", "peopleGuest": "Guest {n}", "peopleSetName": "tap to set your name", "peopleNamePh": "Your name", "tLiveLoading": "Loading the board…", "tLiveLoadingPct": "Loading the board… {p} %", "tLiveNobody": "Nobody with this board is here yet. It loads as soon as someone who has it opens it."});
  Object.assign(D.hu, {"peopleTitle": "A táblán", "peopleYou": "te", "peopleGuest": "Vendég {n}", "peopleSetName": "koppints a neved megadásához", "peopleNamePh": "A neved", "tLiveLoading": "A tábla betöltése…", "tLiveLoadingPct": "A tábla betöltése… {p} %", "tLiveNobody": "Még senki sincs itt, akinél megvan a tábla. Betöltődik, amint valaki megnyitja, akinél megvan."});
  Object.assign(D.de, {"peopleTitle": "Auf dieser Tafel", "peopleYou": "du", "peopleGuest": "Gast {n}", "peopleSetName": "tippen, um deinen Namen festzulegen", "peopleNamePh": "Dein Name", "tLiveLoading": "Tafel wird geladen…", "tLiveLoadingPct": "Tafel wird geladen… {p} %", "tLiveNobody": "Noch ist niemand mit dieser Tafel hier. Sie lädt, sobald jemand, der sie hat, sie öffnet."});
  Object.assign(D.fr, {"peopleTitle": "Sur ce tableau", "peopleYou": "vous", "peopleGuest": "Invité {n}", "peopleSetName": "touchez pour indiquer votre nom", "peopleNamePh": "Votre nom", "tLiveLoading": "Chargement du tableau…", "tLiveLoadingPct": "Chargement du tableau… {p} %", "tLiveNobody": "Personne ayant ce tableau n’est encore là. Il se charge dès que quelqu’un qui l’a l’ouvre."});
  Object.assign(D.it, {"peopleTitle": "Su questa lavagna", "peopleYou": "tu", "peopleGuest": "Ospite {n}", "peopleSetName": "tocca per impostare il tuo nome", "peopleNamePh": "Il tuo nome", "tLiveLoading": "Caricamento della lavagna…", "tLiveLoadingPct": "Caricamento della lavagna… {p} %", "tLiveNobody": "Non c’è ancora nessuno con questa lavagna. Si carica appena qualcuno che ce l’ha la apre."});
  Object.assign(D.es, {"peopleTitle": "En esta pizarra", "peopleYou": "tú", "peopleGuest": "Invitado {n}", "peopleSetName": "toca para poner tu nombre", "peopleNamePh": "Tu nombre", "tLiveLoading": "Cargando la pizarra…", "tLiveLoadingPct": "Cargando la pizarra… {p} %", "tLiveNobody": "Todavía no hay nadie con esta pizarra. Se carga en cuanto alguien que la tenga la abra."});
  Object.assign(D.pt, {"peopleTitle": "Neste quadro", "peopleYou": "você", "peopleGuest": "Convidado {n}", "peopleSetName": "toque para definir seu nome", "peopleNamePh": "Seu nome", "tLiveLoading": "Carregando o quadro…", "tLiveLoadingPct": "Carregando o quadro… {p} %", "tLiveNobody": "Ainda não há ninguém com este quadro. Ele carrega assim que alguém que o tenha o abrir."});
  Object.assign(D.ru, {"peopleTitle": "На этой доске", "peopleYou": "вы", "peopleGuest": "Гость {n}", "peopleSetName": "нажмите, чтобы указать имя", "peopleNamePh": "Ваше имя", "tLiveLoading": "Загрузка доски…", "tLiveLoadingPct": "Загрузка доски… {p} %", "tLiveNobody": "Здесь пока нет никого с этой доской. Она загрузится, как только её откроет тот, у кого она есть."});
  Object.assign(D.uk, {"peopleTitle": "На цій дошці", "peopleYou": "ви", "peopleGuest": "Гість {n}", "peopleSetName": "торкніться, щоб указати ім’я", "peopleNamePh": "Ваше ім’я", "tLiveLoading": "Завантаження дошки…", "tLiveLoadingPct": "Завантаження дошки… {p} %", "tLiveNobody": "Тут поки немає нікого з цією дошкою. Вона завантажиться, щойно її відкриє той, у кого вона є."});
  Object.assign(D.tr, {"peopleTitle": "Bu tahtada", "peopleYou": "siz", "peopleGuest": "Misafir {n}", "peopleSetName": "adınızı yazmak için dokunun", "peopleNamePh": "Adınız", "tLiveLoading": "Tahta yükleniyor…", "tLiveLoadingPct": "Tahta yükleniyor… %{p}", "tLiveNobody": "Bu tahtaya sahip kimse henüz burada değil. Ona sahip biri açar açmaz yüklenir."});
  Object.assign(D.zh, {"peopleTitle": "在此白板上", "peopleYou": "你", "peopleGuest": "访客 {n}", "peopleSetName": "点按以设置名字", "peopleNamePh": "你的名字", "tLiveLoading": "正在加载白板…", "tLiveLoadingPct": "正在加载白板… {p}%", "tLiveNobody": "拥有此白板的人还没有在线。一旦有人打开它，就会开始加载。"});
  Object.assign(D.ja, {"peopleTitle": "このボードにいる人", "peopleYou": "あなた", "peopleGuest": "ゲスト {n}", "peopleSetName": "タップして名前を設定", "peopleNamePh": "あなたの名前", "tLiveLoading": "ボードを読み込み中…", "tLiveLoadingPct": "ボードを読み込み中… {p}%", "tLiveNobody": "このボードを持っている人はまだいません。持っている人が開くとすぐに読み込まれます。"});
  Object.assign(D.ar, {"peopleTitle": "على هذا اللوح", "peopleYou": "أنت", "peopleGuest": "ضيف {n}", "peopleSetName": "المس لتعيين اسمك", "peopleNamePh": "اسمك", "tLiveLoading": "جارٍ تحميل اللوح…", "tLiveLoadingPct": "جارٍ تحميل اللوح… ‎{p}‎%", "tLiveNobody": "لا يوجد هنا بعد أحد لديه هذا اللوح. سيُحمَّل فور أن يفتحه شخص لديه."});
  Object.assign(D.hi, {"peopleTitle": "इस बोर्ड पर", "peopleYou": "आप", "peopleGuest": "मेहमान {n}", "peopleSetName": "अपना नाम डालने के लिए टैप करें", "peopleNamePh": "आपका नाम", "tLiveLoading": "बोर्ड लोड हो रहा है…", "tLiveLoadingPct": "बोर्ड लोड हो रहा है… {p}%", "tLiveNobody": "इस बोर्ड वाला कोई अभी यहाँ नहीं है। जैसे ही कोई इसे खोलेगा, यह लोड हो जाएगा।"});

  /* Settings → Live boards: your name on live boards (the same one as in the people list). */
  Object.assign(D.en, {"liveName": "Your name, shown to the others"});
  Object.assign(D.hu, {"liveName": "A neved, ahogy a többiek látják"});
  Object.assign(D.de, {"liveName": "Dein Name, für die anderen sichtbar"});
  Object.assign(D.fr, {"liveName": "Votre nom, visible par les autres"});
  Object.assign(D.it, {"liveName": "Il tuo nome, visibile agli altri"});
  Object.assign(D.es, {"liveName": "Tu nombre, visible para los demás"});
  Object.assign(D.pt, {"liveName": "Seu nome, visível para os outros"});
  Object.assign(D.ru, {"liveName": "Ваше имя, видимое другим"});
  Object.assign(D.uk, {"liveName": "Ваше ім’я, видиме іншим"});
  Object.assign(D.tr, {"liveName": "Adın, diğerlerine görünür"});
  Object.assign(D.zh, {"liveName": "你的名字，其他人可见"});
  Object.assign(D.ja, {"liveName": "他の人に表示されるあなたの名前"});
  Object.assign(D.ar, {"liveName": "اسمك، كما يراه الآخرون"});
  Object.assign(D.hi, {"liveName": "आपका नाम, जो दूसरों को दिखता है"});

  /* Open from… opens only files with a board inside; a PDF to write on starts from the New sheet window. */
  Object.assign(D.en, {"tNoBoardInFile": "This file has no Whiteboard board inside, so it can’t be opened. To put it on the board, use “{m}”.", "sheetFromPdf": "From a PDF", "sheetPdfTitle": "Write on a PDF", "sheetPdfNote": "Each page of the PDF becomes a page of the sheet, to highlight, write and draw on.", "sheetPdfBtn": "Choose PDF…"});
  Object.assign(D.hu, {"tNoBoardInFile": "Ebben a fájlban nincs Whiteboard tábla, ezért nem nyitható meg. Ha a táblára tennéd, használd ezt: „{m}”.", "sheetFromPdf": "PDF-ből", "sheetPdfTitle": "Írás egy PDF-re", "sheetPdfNote": "A PDF minden oldala a lap egy oldala lesz, amin kiemelhetsz, írhatsz és rajzolhatsz.", "sheetPdfBtn": "PDF kiválasztása…"});
  Object.assign(D.de, {"tNoBoardInFile": "Diese Datei enthält keine Whiteboard-Tafel und kann daher nicht geöffnet werden. Um sie auf die Tafel zu bringen, nutze „{m}“.", "sheetFromPdf": "Aus einem PDF", "sheetPdfTitle": "Auf ein PDF schreiben", "sheetPdfNote": "Jede Seite des PDFs wird eine Seite des Blatts, zum Markieren, Schreiben und Zeichnen.", "sheetPdfBtn": "PDF auswählen…"});
  Object.assign(D.fr, {"tNoBoardInFile": "Ce fichier ne contient pas de tableau Whiteboard, il ne peut donc pas être ouvert. Pour le placer sur le tableau, utilisez « {m} ».", "sheetFromPdf": "À partir d’un PDF", "sheetPdfTitle": "Écrire sur un PDF", "sheetPdfNote": "Chaque page du PDF devient une page de la feuille, pour surligner, écrire et dessiner.", "sheetPdfBtn": "Choisir un PDF…"});
  Object.assign(D.it, {"tNoBoardInFile": "Questo file non contiene una lavagna di Whiteboard, quindi non si può aprire. Per metterlo sulla lavagna, usa “{m}”.", "sheetFromPdf": "Da un PDF", "sheetPdfTitle": "Scrivi su un PDF", "sheetPdfNote": "Ogni pagina del PDF diventa una pagina del foglio, da evidenziare, scrivere e disegnare.", "sheetPdfBtn": "Scegli PDF…"});
  Object.assign(D.es, {"tNoBoardInFile": "Este archivo no contiene una pizarra de Whiteboard, así que no se puede abrir. Para ponerlo en la pizarra, usa «{m}».", "sheetFromPdf": "Desde un PDF", "sheetPdfTitle": "Escribir sobre un PDF", "sheetPdfNote": "Cada página del PDF se convierte en una página de la hoja, para resaltar, escribir y dibujar.", "sheetPdfBtn": "Elegir PDF…"});
  Object.assign(D.pt, {"tNoBoardInFile": "Este arquivo não contém um quadro do Whiteboard, por isso não pode ser aberto. Para colocá-lo no quadro, use “{m}”.", "sheetFromPdf": "A partir de um PDF", "sheetPdfTitle": "Escrever sobre um PDF", "sheetPdfNote": "Cada página do PDF vira uma página da folha, para destacar, escrever e desenhar.", "sheetPdfBtn": "Escolher PDF…"});
  Object.assign(D.ru, {"tNoBoardInFile": "В этом файле нет доски Whiteboard, поэтому его нельзя открыть. Чтобы поместить его на доску, используйте «{m}».", "sheetFromPdf": "Из PDF", "sheetPdfTitle": "Писать поверх PDF", "sheetPdfNote": "Каждая страница PDF становится страницей листа: выделяйте, пишите и рисуйте на ней.", "sheetPdfBtn": "Выбрать PDF…"});
  Object.assign(D.uk, {"tNoBoardInFile": "У цьому файлі немає дошки Whiteboard, тому його не можна відкрити. Щоб додати його на дошку, скористайтеся «{m}».", "sheetFromPdf": "З PDF", "sheetPdfTitle": "Писати поверх PDF", "sheetPdfNote": "Кожна сторінка PDF стає сторінкою аркуша: виділяйте, пишіть і малюйте на ній.", "sheetPdfBtn": "Вибрати PDF…"});
  Object.assign(D.tr, {"tNoBoardInFile": "Bu dosyada bir Whiteboard tahtası yok, bu yüzden açılamıyor. Tahtaya koymak için “{m}” kullanın.", "sheetFromPdf": "Bir PDF’ten", "sheetPdfTitle": "Bir PDF’in üzerine yazın", "sheetPdfNote": "PDF’in her sayfası, vurgulayıp yazıp çizebileceğiniz bir sayfaya dönüşür.", "sheetPdfBtn": "PDF seç…"});
  Object.assign(D.zh, {"tNoBoardInFile": "此文件中没有 Whiteboard 白板，因此无法打开。要把它放到白板上，请使用“{m}”。", "sheetFromPdf": "从 PDF", "sheetPdfTitle": "在 PDF 上书写", "sheetPdfNote": "PDF 的每一页都会成为纸张的一页，可在上面标注、书写和绘画。", "sheetPdfBtn": "选择 PDF…"});
  Object.assign(D.ja, {"tNoBoardInFile": "このファイルには Whiteboard のボードが含まれていないため開けません。ボードに載せるには「{m}」を使ってください。", "sheetFromPdf": "PDF から", "sheetPdfTitle": "PDF に書き込む", "sheetPdfNote": "PDF の各ページが用紙のページになり、マーカーを引いたり書き込んだり描いたりできます。", "sheetPdfBtn": "PDF を選択…"});
  Object.assign(D.ar, {"tNoBoardInFile": "لا يحتوي هذا الملف على لوح Whiteboard، لذا لا يمكن فتحه. لوضعه على اللوح استخدم «{m}».", "sheetFromPdf": "من ملف PDF", "sheetPdfTitle": "اكتب على ملف PDF", "sheetPdfNote": "تصبح كل صفحة من ملف PDF صفحة من الورقة، لتظلل وتكتب وترسم عليها.", "sheetPdfBtn": "اختر ملف PDF…"});
  Object.assign(D.hi, {"tNoBoardInFile": "इस फ़ाइल में कोई Whiteboard बोर्ड नहीं है, इसलिए इसे खोला नहीं जा सकता। इसे बोर्ड पर रखने के लिए “{m}” का उपयोग करें।", "sheetFromPdf": "PDF से", "sheetPdfTitle": "PDF पर लिखें", "sheetPdfNote": "PDF का हर पेज शीट का एक पेज बन जाता है, जिस पर हाइलाइट करें, लिखें और बनाएँ।", "sheetPdfBtn": "PDF चुनें…"});

  /* The study buddy (js/buddy.js). {n} is its name. */
  const BUDDY = {
    en: { bAboutThis: 'About this', bSolveIt: 'Solve it', bExplainIt: 'Explain it', bCheckIt: 'Check my working', bLookAtThese: 'Have a look at this.', bReadingFile: 'Reading “{t}”…', bFileSkipped: 'Only pictures and PDFs, up to 6 at a time. Left out: {n}', bRemoveFile: 'Remove “{t}”', bNew: 'New', bActFailed: 'Couldn’t draw: {n}', bAct_draw: 'Drawings: {n}', mBuddy: 'Study buddy', bOpenChat: 'Study buddy', bChats: 'Chats', bNewChat: 'New chat', bClose: 'Close', bSend: 'Send', bStop: 'Stop',
      bHide: 'Hide {n}', bHidden: 'Bring Nova back any time from Menu → Study buddy.', bAskPh: 'Ask {n}…',
      bHello: 'Hi, I’m Nova! I can see this board, point things out on it and write on it. What are you working on?',
      bSuggest1: 'Explain what’s on the board', bSuggest2: 'Check my working', bSuggest3: 'Give me a practice question',
      bNoKey: 'Nova uses the AI key from Settings → AI. Add one there to start chatting.', bThinking: 'Nova is thinking…',
      bThisBoard: 'This board', bOtherBoards: 'Other boards', bNoChats: 'No chats yet.', bDeleteChat: 'Delete chat', bConfirmDelete: 'Delete this chat? This can’t be undone.',
      bOpenBoard: 'This chat belongs to the board “{t}”. Open that board?', bOpenBtn: 'Open board',
      bBoardUnsaved: 'This chat’s board, “{t}”, was never saved, so it can’t be opened.',
      bNotInGallery: '“{t}” isn’t in the gallery. If it’s saved as a file, open it from there.',
      bShowOnBoard: 'Show on the board', bDidBoard: 'Nova added to the board',
      bAct_write: 'Notes: {n}', bAct_arrow: 'Arrows: {n}', bAct_line: 'Lines: {n}', bAct_circle: 'Circles: {n}', bAct_box: 'Boxes: {n}', bAct_underline: 'Underlines: {n}',
      bAct_highlight: 'Highlights: {n}', bAct_graph: 'Graphs: {n}', bAct_erase: 'Rubbed out: {n}', peopleBuddy: 'study buddy' },
    hu: { bAboutThis: 'Erről', bSolveIt: 'Oldd meg', bExplainIt: 'Magyarázd el', bCheckIt: 'Nézd át a megoldásom', bLookAtThese: 'Nézd meg ezt.', bReadingFile: '„{t}” beolvasása…', bFileSkipped: 'Csak képek és PDF-ek, egyszerre legfeljebb 6. Kimaradt: {n}', bRemoveFile: '„{t}” eltávolítása', bNew: 'Új', bActFailed: 'Nem sikerült megrajzolni: {n}', bAct_draw: 'Rajzok: {n}', mBuddy: 'Tanulótárs', bOpenChat: 'Tanulótárs', bChats: 'Beszélgetések', bNewChat: 'Új beszélgetés', bClose: 'Bezárás', bSend: 'Küldés', bStop: 'Leállítás',
      bHide: '{n} elrejtése', bHidden: 'Novát bármikor visszahívhatod: Menü → Tanulótárs.', bAskPh: 'Kérdezd Novát…',
      bHello: 'Szia, Nova vagyok! Látom ezt a táblát, rá tudok mutatni dolgokra, és írni is tudok rá. Min dolgozol?',
      bSuggest1: 'Magyarázd el, mi van a táblán', bSuggest2: 'Nézd át a megoldásomat', bSuggest3: 'Adj egy gyakorló feladatot',
      bNoKey: 'Nova a Beállítások → MI résznél megadott kulcsot használja. Adj meg ott egyet a beszélgetéshez.', bThinking: 'Nova gondolkodik…',
      bThisBoard: 'Ez a tábla', bOtherBoards: 'Más táblák', bNoChats: 'Még nincs beszélgetés.', bDeleteChat: 'Beszélgetés törlése', bConfirmDelete: 'Törlöd ezt a beszélgetést? Ez nem vonható vissza.',
      bOpenBoard: 'Ez a beszélgetés a(z) „{t}” táblához tartozik. Megnyitod azt a táblát?', bOpenBtn: 'Tábla megnyitása',
      bBoardUnsaved: 'A beszélgetés táblája („{t}”) sosem lett mentve, ezért nem nyitható meg.',
      bNotInGallery: '„{t}” nincs a galériában. Ha fájlként mentetted, onnan nyisd meg.',
      bShowOnBoard: 'Mutasd a táblán', bDidBoard: 'Nova írt a táblára',
      bAct_write: 'Jegyzetek: {n}', bAct_arrow: 'Nyilak: {n}', bAct_line: 'Vonalak: {n}', bAct_circle: 'Karikák: {n}', bAct_box: 'Keretek: {n}', bAct_underline: 'Aláhúzások: {n}',
      bAct_highlight: 'Kiemelések: {n}', bAct_graph: 'Grafikonok: {n}', bAct_erase: 'Kiradírozva: {n}', peopleBuddy: 'tanulótárs' },
    de: { bAboutThis: 'Hierzu', bSolveIt: 'Löse es', bExplainIt: 'Erklär es', bCheckIt: 'Prüf meinen Rechenweg', bLookAtThese: 'Schau dir das an.', bReadingFile: '„{t}“ wird gelesen…', bFileSkipped: 'Nur Bilder und PDFs, bis zu 6 auf einmal. Ausgelassen: {n}', bRemoveFile: '„{t}“ entfernen', bNew: 'Neu', bActFailed: 'Nicht gezeichnet: {n}', bAct_draw: 'Zeichnungen: {n}', mBuddy: 'Lernbuddy', bOpenChat: 'Lernbuddy', bChats: 'Chats', bNewChat: 'Neuer Chat', bClose: 'Schließen', bSend: 'Senden', bStop: 'Stopp',
      bHide: '{n} ausblenden', bHidden: 'Nova kommt jederzeit zurück über Menü → Lernbuddy.', bAskPh: '{n} fragen…',
      bHello: 'Hallo, ich bin Nova! Ich sehe diese Tafel, kann auf Dinge zeigen und darauf schreiben. Woran arbeitest du?',
      bSuggest1: 'Erklär, was auf der Tafel steht', bSuggest2: 'Prüf meinen Rechenweg', bSuggest3: 'Gib mir eine Übungsaufgabe',
      bNoKey: 'Nova nutzt den KI-Schlüssel aus Einstellungen → KI. Trag dort einen ein, um zu chatten.', bThinking: 'Nova denkt nach…',
      bThisBoard: 'Diese Tafel', bOtherBoards: 'Andere Tafeln', bNoChats: 'Noch keine Chats.', bDeleteChat: 'Chat löschen', bConfirmDelete: 'Diesen Chat löschen? Das lässt sich nicht rückgängig machen.',
      bOpenBoard: 'Dieser Chat gehört zur Tafel „{t}“. Diese Tafel öffnen?', bOpenBtn: 'Tafel öffnen',
      bBoardUnsaved: 'Die Tafel dieses Chats, „{t}“, wurde nie gespeichert und kann daher nicht geöffnet werden.',
      bNotInGallery: '„{t}“ ist nicht in der Galerie. Wenn sie als Datei gespeichert ist, öffne sie von dort.',
      bShowOnBoard: 'Auf der Tafel zeigen', bDidBoard: 'Nova hat auf die Tafel geschrieben',
      bAct_write: 'Notizen: {n}', bAct_arrow: 'Pfeile: {n}', bAct_line: 'Linien: {n}', bAct_circle: 'Kreise: {n}', bAct_box: 'Rahmen: {n}', bAct_underline: 'Unterstreichungen: {n}',
      bAct_highlight: 'Markierungen: {n}', bAct_graph: 'Graphen: {n}', bAct_erase: 'Wegradiert: {n}', peopleBuddy: 'Lernbuddy' },
    fr: { bAboutThis: 'À ce sujet', bSolveIt: 'Résous-le', bExplainIt: 'Explique-le', bCheckIt: 'Vérifie mon raisonnement', bLookAtThese: 'Regarde ceci.', bReadingFile: 'Lecture de « {t} »…', bFileSkipped: 'Seulement des images et des PDF, jusqu’à 6 à la fois. Ignorés : {n}', bRemoveFile: 'Retirer « {t} »', bNew: 'Nouveau', bActFailed: 'Non dessinés : {n}', bAct_draw: 'Dessins : {n}', mBuddy: 'Copain d’étude', bOpenChat: 'Copain d’étude', bChats: 'Discussions', bNewChat: 'Nouvelle discussion', bClose: 'Fermer', bSend: 'Envoyer', bStop: 'Arrêter',
      bHide: 'Masquer {n}', bHidden: 'Nova revient quand vous voulez : Menu → Copain d’étude.', bAskPh: 'Demander à {n}…',
      bHello: 'Salut, je suis Nova ! Je vois ce tableau, je peux y montrer des choses et y écrire. Sur quoi travaillez-vous ?',
      bSuggest1: 'Explique ce qu’il y a au tableau', bSuggest2: 'Vérifie mon raisonnement', bSuggest3: 'Donne-moi un exercice',
      bNoKey: 'Nova utilise la clé d’IA de Réglages → IA. Ajoutez-en une pour discuter.', bThinking: 'Nova réfléchit…',
      bThisBoard: 'Ce tableau', bOtherBoards: 'Autres tableaux', bNoChats: 'Aucune discussion pour l’instant.', bDeleteChat: 'Supprimer la discussion', bConfirmDelete: 'Supprimer cette discussion ? C’est définitif.',
      bOpenBoard: 'Cette discussion appartient au tableau « {t} ». Ouvrir ce tableau ?', bOpenBtn: 'Ouvrir le tableau',
      bBoardUnsaved: 'Le tableau de cette discussion, « {t} », n’a jamais été enregistré : il ne peut pas être ouvert.',
      bNotInGallery: '« {t} » n’est pas dans la galerie. S’il est enregistré dans un fichier, ouvrez-le depuis celui-ci.',
      bShowOnBoard: 'Montrer sur le tableau', bDidBoard: 'Nova a écrit au tableau',
      bAct_write: 'Notes : {n}', bAct_arrow: 'Flèches : {n}', bAct_line: 'Traits : {n}', bAct_circle: 'Cercles : {n}', bAct_box: 'Cadres : {n}', bAct_underline: 'Soulignements : {n}',
      bAct_highlight: 'Surlignages : {n}', bAct_graph: 'Graphiques : {n}', bAct_erase: 'Effacés : {n}', peopleBuddy: 'copain d’étude' },
    it: { bAboutThis: 'Su questo', bSolveIt: 'Risolvilo', bExplainIt: 'Spiegalo', bCheckIt: 'Controlla i miei passaggi', bLookAtThese: 'Guarda questo.', bReadingFile: 'Lettura di “{t}”…', bFileSkipped: 'Solo immagini e PDF, fino a 6 alla volta. Esclusi: {n}', bRemoveFile: 'Rimuovi “{t}”', bNew: 'Nuova', bActFailed: 'Non disegnati: {n}', bAct_draw: 'Disegni: {n}', mBuddy: 'Compagno di studio', bOpenChat: 'Compagno di studio', bChats: 'Chat', bNewChat: 'Nuova chat', bClose: 'Chiudi', bSend: 'Invia', bStop: 'Interrompi',
      bHide: 'Nascondi {n}', bHidden: 'Nova torna quando vuoi da Menu → Compagno di studio.', bAskPh: 'Chiedi a {n}…',
      bHello: 'Ciao, sono Nova! Vedo questa lavagna, posso indicarti le cose e scriverci sopra. Su cosa stai lavorando?',
      bSuggest1: 'Spiega cosa c’è sulla lavagna', bSuggest2: 'Controlla i miei passaggi', bSuggest3: 'Dammi un esercizio',
      bNoKey: 'Nova usa la chiave IA di Impostazioni → IA. Aggiungine una per chattare.', bThinking: 'Nova sta pensando…',
      bThisBoard: 'Questa lavagna', bOtherBoards: 'Altre lavagne', bNoChats: 'Ancora nessuna chat.', bDeleteChat: 'Elimina chat', bConfirmDelete: 'Eliminare questa chat? Non si può annullare.',
      bOpenBoard: 'Questa chat appartiene alla lavagna “{t}”. Aprire quella lavagna?', bOpenBtn: 'Apri lavagna',
      bBoardUnsaved: 'La lavagna di questa chat, “{t}”, non è mai stata salvata, quindi non si può aprire.',
      bNotInGallery: '“{t}” non è nella galleria. Se è salvata come file, aprila da lì.',
      bShowOnBoard: 'Mostra sulla lavagna', bDidBoard: 'Nova ha scritto sulla lavagna',
      bAct_write: 'Note: {n}', bAct_arrow: 'Frecce: {n}', bAct_line: 'Linee: {n}', bAct_circle: 'Cerchi: {n}', bAct_box: 'Riquadri: {n}', bAct_underline: 'Sottolineature: {n}',
      bAct_highlight: 'Evidenziature: {n}', bAct_graph: 'Grafici: {n}', bAct_erase: 'Cancellati: {n}', peopleBuddy: 'compagno di studio' },
    es: { bAboutThis: 'Sobre esto', bSolveIt: 'Resuélvelo', bExplainIt: 'Explícalo', bCheckIt: 'Revisa mi desarrollo', bLookAtThese: 'Mira esto.', bReadingFile: 'Leyendo «{t}»…', bFileSkipped: 'Solo imágenes y PDF, hasta 6 a la vez. Omitidos: {n}', bRemoveFile: 'Quitar «{t}»', bNew: 'Nuevo', bActFailed: 'Sin dibujar: {n}', bAct_draw: 'Dibujos: {n}', mBuddy: 'Compañero de estudio', bOpenChat: 'Compañero de estudio', bChats: 'Chats', bNewChat: 'Nuevo chat', bClose: 'Cerrar', bSend: 'Enviar', bStop: 'Detener',
      bHide: 'Ocultar a {n}', bHidden: 'Nova vuelve cuando quieras desde Menú → Compañero de estudio.', bAskPh: 'Pregunta a {n}…',
      bHello: '¡Hola, soy Nova! Veo esta pizarra, puedo señalar cosas en ella y escribir. ¿En qué estás trabajando?',
      bSuggest1: 'Explica lo que hay en la pizarra', bSuggest2: 'Revisa mi desarrollo', bSuggest3: 'Ponme un ejercicio',
      bNoKey: 'Nova usa la clave de IA de Ajustes → IA. Añade una para chatear.', bThinking: 'Nova está pensando…',
      bThisBoard: 'Esta pizarra', bOtherBoards: 'Otras pizarras', bNoChats: 'Aún no hay chats.', bDeleteChat: 'Eliminar chat', bConfirmDelete: '¿Eliminar este chat? No se puede deshacer.',
      bOpenBoard: 'Este chat pertenece a la pizarra «{t}». ¿Abrir esa pizarra?', bOpenBtn: 'Abrir pizarra',
      bBoardUnsaved: 'La pizarra de este chat, «{t}», nunca se guardó, así que no se puede abrir.',
      bNotInGallery: '«{t}» no está en la galería. Si está guardada como archivo, ábrela desde ahí.',
      bShowOnBoard: 'Mostrar en la pizarra', bDidBoard: 'Nova escribió en la pizarra',
      bAct_write: 'Notas: {n}', bAct_arrow: 'Flechas: {n}', bAct_line: 'Líneas: {n}', bAct_circle: 'Círculos: {n}', bAct_box: 'Recuadros: {n}', bAct_underline: 'Subrayados: {n}',
      bAct_highlight: 'Resaltados: {n}', bAct_graph: 'Gráficas: {n}', bAct_erase: 'Borrados: {n}', peopleBuddy: 'compañero de estudio' },
    pt: { bAboutThis: 'Sobre isto', bSolveIt: 'Resolva', bExplainIt: 'Explique', bCheckIt: 'Confira minha resolução', bLookAtThese: 'Dê uma olhada nisto.', bReadingFile: 'Lendo “{t}”…', bFileSkipped: 'Só imagens e PDFs, até 6 por vez. Deixados de fora: {n}', bRemoveFile: 'Remover “{t}”', bNew: 'Nova', bActFailed: 'Não desenhados: {n}', bAct_draw: 'Desenhos: {n}', mBuddy: 'Parceiro de estudo', bOpenChat: 'Parceiro de estudo', bChats: 'Conversas', bNewChat: 'Nova conversa', bClose: 'Fechar', bSend: 'Enviar', bStop: 'Parar',
      bHide: 'Ocultar {n}', bHidden: 'A Nova volta quando quiser em Menu → Parceiro de estudo.', bAskPh: 'Pergunte à {n}…',
      bHello: 'Oi, eu sou a Nova! Vejo este quadro, posso apontar coisas nele e escrever. No que você está trabalhando?',
      bSuggest1: 'Explique o que há no quadro', bSuggest2: 'Confira minha resolução', bSuggest3: 'Me dê um exercício',
      bNoKey: 'A Nova usa a chave de IA de Ajustes → IA. Adicione uma para conversar.', bThinking: 'A Nova está pensando…',
      bThisBoard: 'Este quadro', bOtherBoards: 'Outros quadros', bNoChats: 'Nenhuma conversa ainda.', bDeleteChat: 'Excluir conversa', bConfirmDelete: 'Excluir esta conversa? Não dá para desfazer.',
      bOpenBoard: 'Esta conversa pertence ao quadro “{t}”. Abrir esse quadro?', bOpenBtn: 'Abrir quadro',
      bBoardUnsaved: 'O quadro desta conversa, “{t}”, nunca foi salvo, então não pode ser aberto.',
      bNotInGallery: '“{t}” não está na galeria. Se estiver salvo como arquivo, abra-o por lá.',
      bShowOnBoard: 'Mostrar no quadro', bDidBoard: 'A Nova escreveu no quadro',
      bAct_write: 'Notas: {n}', bAct_arrow: 'Setas: {n}', bAct_line: 'Linhas: {n}', bAct_circle: 'Círculos: {n}', bAct_box: 'Molduras: {n}', bAct_underline: 'Sublinhados: {n}',
      bAct_highlight: 'Destaques: {n}', bAct_graph: 'Gráficos: {n}', bAct_erase: 'Apagados: {n}', peopleBuddy: 'parceiro de estudo' },
    ru: { bAboutThis: 'Об этом', bSolveIt: 'Реши', bExplainIt: 'Объясни', bCheckIt: 'Проверь моё решение', bLookAtThese: 'Посмотри на это.', bReadingFile: 'Чтение «{t}»…', bFileSkipped: 'Только изображения и PDF, до 6 за раз. Пропущено: {n}', bRemoveFile: 'Убрать «{t}»', bNew: 'Новый', bActFailed: 'Не нарисовано: {n}', bAct_draw: 'Рисунки: {n}', mBuddy: 'Учебный помощник', bOpenChat: 'Учебный помощник', bChats: 'Чаты', bNewChat: 'Новый чат', bClose: 'Закрыть', bSend: 'Отправить', bStop: 'Остановить',
      bHide: 'Скрыть {n}', bHidden: 'Nova вернётся в любой момент: Меню → Учебный помощник.', bAskPh: 'Спросите {n}…',
      bHello: 'Привет, я Nova! Я вижу эту доску, могу показывать на ней и писать. Над чем работаете?',
      bSuggest1: 'Объясни, что на доске', bSuggest2: 'Проверь моё решение', bSuggest3: 'Дай задачу для практики',
      bNoKey: 'Nova использует ключ ИИ из «Настройки → ИИ». Добавьте его, чтобы начать.', bThinking: 'Nova думает…',
      bThisBoard: 'Эта доска', bOtherBoards: 'Другие доски', bNoChats: 'Чатов пока нет.', bDeleteChat: 'Удалить чат', bConfirmDelete: 'Удалить этот чат? Это нельзя отменить.',
      bOpenBoard: 'Этот чат относится к доске «{t}». Открыть её?', bOpenBtn: 'Открыть доску',
      bBoardUnsaved: 'Доска этого чата, «{t}», ни разу не сохранялась, поэтому её нельзя открыть.',
      bNotInGallery: '«{t}» нет в галерее. Если она сохранена в файле, откройте её оттуда.',
      bShowOnBoard: 'Показать на доске', bDidBoard: 'Nova написал на доске',
      bAct_write: 'Заметки: {n}', bAct_arrow: 'Стрелки: {n}', bAct_line: 'Линии: {n}', bAct_circle: 'Обводки: {n}', bAct_box: 'Рамки: {n}', bAct_underline: 'Подчёркивания: {n}',
      bAct_highlight: 'Выделения: {n}', bAct_graph: 'Графики: {n}', bAct_erase: 'Стёрто: {n}', peopleBuddy: 'учебный помощник' },
    uk: { bAboutThis: 'Про це', bSolveIt: 'Розв’яжи', bExplainIt: 'Поясни', bCheckIt: 'Перевір мій розв’язок', bLookAtThese: 'Поглянь на це.', bReadingFile: 'Читання «{t}»…', bFileSkipped: 'Лише зображення та PDF, до 6 за раз. Пропущено: {n}', bRemoveFile: 'Прибрати «{t}»', bNew: 'Новий', bActFailed: 'Не намальовано: {n}', bAct_draw: 'Малюнки: {n}', mBuddy: 'Навчальний помічник', bOpenChat: 'Навчальний помічник', bChats: 'Чати', bNewChat: 'Новий чат', bClose: 'Закрити', bSend: 'Надіслати', bStop: 'Зупинити',
      bHide: 'Сховати {n}', bHidden: 'Nova повернеться будь-коли: Меню → Навчальний помічник.', bAskPh: 'Запитайте {n}…',
      bHello: 'Привіт, я Nova! Я бачу цю дошку, можу показувати на ній і писати. Над чим працюєте?',
      bSuggest1: 'Поясни, що на дошці', bSuggest2: 'Перевір мій розв’язок', bSuggest3: 'Дай задачу для практики',
      bNoKey: 'Nova використовує ключ ШІ з «Налаштування → ШІ». Додайте його, щоб почати.', bThinking: 'Nova думає…',
      bThisBoard: 'Ця дошка', bOtherBoards: 'Інші дошки', bNoChats: 'Чатів поки немає.', bDeleteChat: 'Видалити чат', bConfirmDelete: 'Видалити цей чат? Це не можна скасувати.',
      bOpenBoard: 'Цей чат належить до дошки «{t}». Відкрити її?', bOpenBtn: 'Відкрити дошку',
      bBoardUnsaved: 'Дошку цього чату, «{t}», жодного разу не збережено, тому її не можна відкрити.',
      bNotInGallery: '«{t}» немає в галереї. Якщо її збережено у файлі, відкрийте її звідти.',
      bShowOnBoard: 'Показати на дошці', bDidBoard: 'Nova написав на дошці',
      bAct_write: 'Нотатки: {n}', bAct_arrow: 'Стрілки: {n}', bAct_line: 'Лінії: {n}', bAct_circle: 'Обведення: {n}', bAct_box: 'Рамки: {n}', bAct_underline: 'Підкреслення: {n}',
      bAct_highlight: 'Виділення: {n}', bAct_graph: 'Графіки: {n}', bAct_erase: 'Стерто: {n}', peopleBuddy: 'навчальний помічник' },
    tr: { bAboutThis: 'Bununla ilgili', bSolveIt: 'Çöz', bExplainIt: 'Açıkla', bCheckIt: 'Çözümümü kontrol et', bLookAtThese: 'Şuna bir bak.', bReadingFile: '“{t}” okunuyor…', bFileSkipped: 'Yalnızca resimler ve PDF’ler, bir seferde en fazla 6. Dışarıda kalan: {n}', bRemoveFile: '“{t}” kaldır', bNew: 'Yeni', bActFailed: 'Çizilemedi: {n}', bAct_draw: 'Çizimler: {n}', mBuddy: 'Çalışma arkadaşı', bOpenChat: 'Çalışma arkadaşı', bChats: 'Sohbetler', bNewChat: 'Yeni sohbet', bClose: 'Kapat', bSend: 'Gönder', bStop: 'Durdur',
      bHide: 'Nova’yı gizle', bHidden: 'Nova’yı istediğiniz zaman Menü → Çalışma arkadaşı ile geri getirebilirsiniz.', bAskPh: 'Nova’ya sorun…',
      bHello: 'Merhaba, ben Nova! Bu tahtayı görebiliyor, üzerinde bir şeyleri gösterebiliyor ve yazabiliyorum. Ne üzerinde çalışıyorsunuz?',
      bSuggest1: 'Tahtadakini açıkla', bSuggest2: 'Çözümümü kontrol et', bSuggest3: 'Bana alıştırma sorusu ver',
      bNoKey: 'Nova, Ayarlar → Yapay zekâ bölümündeki anahtarı kullanır. Sohbet için oraya bir anahtar ekleyin.', bThinking: 'Nova düşünüyor…',
      bThisBoard: 'Bu tahta', bOtherBoards: 'Diğer tahtalar', bNoChats: 'Henüz sohbet yok.', bDeleteChat: 'Sohbeti sil', bConfirmDelete: 'Bu sohbet silinsin mi? Geri alınamaz.',
      bOpenBoard: 'Bu sohbet “{t}” tahtasına ait. O tahta açılsın mı?', bOpenBtn: 'Tahtayı aç',
      bBoardUnsaved: 'Bu sohbetin tahtası (“{t}”) hiç kaydedilmedi, bu yüzden açılamıyor.',
      bNotInGallery: '“{t}” galeride yok. Dosya olarak kaydedildiyse oradan açın.',
      bShowOnBoard: 'Tahtada göster', bDidBoard: 'Nova tahtaya yazdı',
      bAct_write: 'Notlar: {n}', bAct_arrow: 'Oklar: {n}', bAct_line: 'Çizgiler: {n}', bAct_circle: 'Daireler: {n}', bAct_box: 'Çerçeveler: {n}', bAct_underline: 'Alt çizgiler: {n}',
      bAct_highlight: 'Vurgular: {n}', bAct_graph: 'Grafikler: {n}', bAct_erase: 'Silinen: {n}', peopleBuddy: 'çalışma arkadaşı' },
    zh: { bAboutThis: '关于这个', bSolveIt: '解出来', bExplainIt: '讲解一下', bCheckIt: '检查我的过程', bLookAtThese: '看看这个。', bReadingFile: '正在读取“{t}”…', bFileSkipped: '只支持图片和 PDF，一次最多 6 个。未加入：{n}', bRemoveFile: '移除“{t}”', bNew: '新建', bActFailed: '未能绘制：{n}', bAct_draw: '绘图：{n}', mBuddy: '学习伙伴', bOpenChat: '学习伙伴', bChats: '对话', bNewChat: '新对话', bClose: '关闭', bSend: '发送', bStop: '停止',
      bHide: '隐藏 {n}', bHidden: '随时可从“菜单 → 学习伙伴”叫回 Nova。', bAskPh: '问问 {n}…',
      bHello: '你好，我是 Nova！我能看到这块白板，能在上面指给你看，也能在上面写字。你在学什么？',
      bSuggest1: '讲讲白板上的内容', bSuggest2: '检查我的解题过程', bSuggest3: '给我出一道练习题',
      bNoKey: 'Nova 使用“设置 → AI”中的密钥。先在那里添加一个，就可以开始聊天了。', bThinking: 'Nova 正在思考…',
      bThisBoard: '此白板', bOtherBoards: '其他白板', bNoChats: '还没有对话。', bDeleteChat: '删除对话', bConfirmDelete: '删除此对话？此操作无法撤销。',
      bOpenBoard: '此对话属于白板“{t}”。要打开那块白板吗？', bOpenBtn: '打开白板',
      bBoardUnsaved: '此对话的白板“{t}”从未保存过，因此无法打开。',
      bNotInGallery: '图库中没有“{t}”。如果它保存为文件，请从文件打开。',
      bShowOnBoard: '在白板上显示', bDidBoard: 'Nova 在白板上写了内容',
      bAct_write: '笔记：{n}', bAct_arrow: '箭头：{n}', bAct_line: '线条：{n}', bAct_circle: '圈注：{n}', bAct_box: '方框：{n}', bAct_underline: '下划线：{n}',
      bAct_highlight: '高亮：{n}', bAct_graph: '图像：{n}', bAct_erase: '擦除：{n}', peopleBuddy: '学习伙伴' },
    ja: { bAboutThis: 'これについて', bSolveIt: '解いて', bExplainIt: '説明して', bCheckIt: '途中式を確認して', bLookAtThese: 'これを見て。', bReadingFile: '「{t}」を読み込み中…', bFileSkipped: '画像と PDF のみ、一度に 6 つまで。除外：{n}', bRemoveFile: '「{t}」を外す', bNew: '新規', bActFailed: '描けなかったもの：{n}', bAct_draw: '図：{n}', mBuddy: '学習バディ', bOpenChat: '学習バディ', bChats: 'チャット', bNewChat: '新しいチャット', bClose: '閉じる', bSend: '送信', bStop: '停止',
      bHide: '{n} を隠す', bHidden: 'Nova はいつでも「メニュー → 学習バディ」から呼び戻せます。', bAskPh: '{n} に質問…',
      bHello: 'こんにちは、Nova です！このボードが見えるので、指し示したり書き込んだりできます。何に取り組んでいますか？',
      bSuggest1: 'ボードの内容を説明して', bSuggest2: '途中式を確認して', bSuggest3: '練習問題を出して',
      bNoKey: 'Nova は「設定 → AI」のキーを使います。そこでキーを追加するとチャットできます。', bThinking: 'Nova が考えています…',
      bThisBoard: 'このボード', bOtherBoards: 'ほかのボード', bNoChats: 'まだチャットはありません。', bDeleteChat: 'チャットを削除', bConfirmDelete: 'このチャットを削除しますか？元に戻せません。',
      bOpenBoard: 'このチャットはボード「{t}」のものです。そのボードを開きますか？', bOpenBtn: 'ボードを開く',
      bBoardUnsaved: 'このチャットのボード「{t}」は一度も保存されていないため、開けません。',
      bNotInGallery: '「{t}」はギャラリーにありません。ファイルに保存してある場合は、そこから開いてください。',
      bShowOnBoard: 'ボード上で示す', bDidBoard: 'Nova がボードに書き込みました',
      bAct_write: 'メモ：{n}', bAct_arrow: '矢印：{n}', bAct_line: '線：{n}', bAct_circle: '丸囲み：{n}', bAct_box: '枠：{n}', bAct_underline: '下線：{n}',
      bAct_highlight: 'ハイライト：{n}', bAct_graph: 'グラフ：{n}', bAct_erase: '消去：{n}', peopleBuddy: '学習バディ' },
    ar: { bAboutThis: 'حول هذا', bSolveIt: 'حلّها', bExplainIt: 'اشرحها', bCheckIt: 'راجع حلّي', bLookAtThese: 'ألقِ نظرة على هذا.', bReadingFile: 'جارٍ قراءة «{t}»…', bFileSkipped: 'الصور وملفات PDF فقط، حتى 6 في كل مرة. لم يُضف: {n}', bRemoveFile: 'إزالة «{t}»', bNew: 'جديد', bActFailed: 'تعذّر رسمه: {n}', bAct_draw: 'رسوم: {n}', mBuddy: 'رفيق الدراسة', bOpenChat: 'رفيق الدراسة', bChats: 'المحادثات', bNewChat: 'محادثة جديدة', bClose: 'إغلاق', bSend: 'إرسال', bStop: 'إيقاف',
      bHide: 'إخفاء {n}', bHidden: 'أعد Nova متى شئت من القائمة ← رفيق الدراسة.', bAskPh: 'اسأل {n}…',
      bHello: 'مرحبًا، أنا Nova! أرى هذا اللوح، ويمكنني الإشارة إلى ما عليه والكتابة عليه. على ماذا تعمل؟',
      bSuggest1: 'اشرح ما على اللوح', bSuggest2: 'راجع حلّي', bSuggest3: 'أعطني سؤالًا للتمرين',
      bNoKey: 'يستخدم Nova مفتاح الذكاء الاصطناعي من الإعدادات ← الذكاء الاصطناعي. أضف مفتاحًا هناك لتبدأ.', bThinking: 'Nova يفكر…',
      bThisBoard: 'هذا اللوح', bOtherBoards: 'ألواح أخرى', bNoChats: 'لا محادثات بعد.', bDeleteChat: 'حذف المحادثة', bConfirmDelete: 'حذف هذه المحادثة؟ لا يمكن التراجع عن ذلك.',
      bOpenBoard: 'تنتمي هذه المحادثة إلى اللوح «{t}». هل تفتح ذلك اللوح؟', bOpenBtn: 'فتح اللوح',
      bBoardUnsaved: 'لوح هذه المحادثة «{t}» لم يُحفظ قط، لذا لا يمكن فتحه.',
      bNotInGallery: '«{t}» ليس في المعرض. إن كان محفوظًا كملف فافتحه من هناك.',
      bShowOnBoard: 'أظهِر على اللوح', bDidBoard: 'كتب Nova على اللوح',
      bAct_write: 'ملاحظات: {n}', bAct_arrow: 'أسهم: {n}', bAct_line: 'خطوط: {n}', bAct_circle: 'دوائر: {n}', bAct_box: 'إطارات: {n}', bAct_underline: 'تسطير: {n}',
      bAct_highlight: 'تظليل: {n}', bAct_graph: 'رسوم بيانية: {n}', bAct_erase: 'مُسح: {n}', peopleBuddy: 'رفيق الدراسة' },
    hi: { bAboutThis: 'इसके बारे में', bSolveIt: 'हल करो', bExplainIt: 'समझाओ', bCheckIt: 'मेरा हल जाँचो', bLookAtThese: 'इसे देखो।', bReadingFile: '“{t}” पढ़ा जा रहा है…', bFileSkipped: 'केवल चित्र और PDF, एक बार में 6 तक। छूट गए: {n}', bRemoveFile: '“{t}” हटाएँ', bNew: 'नई', bActFailed: 'नहीं बन पाया: {n}', bAct_draw: 'चित्र: {n}', mBuddy: 'पढ़ाई का साथी', bOpenChat: 'पढ़ाई का साथी', bChats: 'चैट', bNewChat: 'नई चैट', bClose: 'बंद करें', bSend: 'भेजें', bStop: 'रोकें',
      bHide: '{n} को छिपाएँ', bHidden: 'Nova को कभी भी मेनू → पढ़ाई का साथी से वापस लाएँ।', bAskPh: '{n} से पूछें…',
      bHello: 'नमस्ते, मैं Nova हूँ! मैं यह बोर्ड देख सकता हूँ, उस पर चीज़ें दिखा सकता हूँ और लिख सकता हूँ। आप किस पर काम कर रहे हैं?',
      bSuggest1: 'बोर्ड पर जो है उसे समझाओ', bSuggest2: 'मेरा हल जाँचो', bSuggest3: 'अभ्यास के लिए एक सवाल दो',
      bNoKey: 'Nova सेटिंग्स → AI की कुंजी इस्तेमाल करता है। चैट शुरू करने के लिए वहाँ एक कुंजी जोड़ें।', bThinking: 'Nova सोच रहा है…',
      bThisBoard: 'यह बोर्ड', bOtherBoards: 'दूसरे बोर्ड', bNoChats: 'अभी कोई चैट नहीं।', bDeleteChat: 'चैट हटाएँ', bConfirmDelete: 'यह चैट हटाएँ? इसे वापस नहीं लाया जा सकता।',
      bOpenBoard: 'यह चैट “{t}” बोर्ड की है। वह बोर्ड खोलें?', bOpenBtn: 'बोर्ड खोलें',
      bBoardUnsaved: 'इस चैट का बोर्ड “{t}” कभी सहेजा नहीं गया, इसलिए खोला नहीं जा सकता।',
      bNotInGallery: '“{t}” गैलरी में नहीं है। अगर यह फ़ाइल के रूप में सहेजा है, तो वहाँ से खोलें।',
      bShowOnBoard: 'बोर्ड पर दिखाएँ', bDidBoard: 'Nova ने बोर्ड पर लिखा',
      bAct_write: 'नोट: {n}', bAct_arrow: 'तीर: {n}', bAct_line: 'रेखाएँ: {n}', bAct_circle: 'घेरे: {n}', bAct_box: 'बॉक्स: {n}', bAct_underline: 'रेखांकन: {n}',
      bAct_highlight: 'हाइलाइट: {n}', bAct_graph: 'ग्राफ़: {n}', bAct_erase: 'मिटाए: {n}', peopleBuddy: 'पढ़ाई का साथी' },
  };
  for (const l in BUDDY) Object.assign(D[l], BUDDY[l]);

  /* Holding still to scratch out; hierarchical boards and sheets. */
  Object.assign(D.en, {"scratchNote": "Scribble back and forth over something, then hold the pen still for a moment to delete it, like crossing out on paper.", "scratchDelay": "Hold to scratch out", "scratchDelayNote": "Seconds to hold still at the end of the scribble before it deletes.", "hierAdd": "Add hierarchical…", "hierTitle": "Add hierarchical", "hierNote": "The shape will hold a board of its own: an infinite board, or a sheet of a set size. What you draw on the shape stays on it. Open it with Enter, or tap it three times.", "hierBoardCat": "Infinite board", "hierBoardTitle": "An infinite board", "hierBoardNote": "Room to draw in every direction, like a new board.", "hierBoardBtn": "Add board", "hierEnter": "Enter", "hierName": "Name", "hierBadName": "Names can’t contain / \\ : * ? \" < > |", "tHierMade": "“{t}” added. Tap it three times to open it", "hierDefBoard": "Board {n}", "hierDefSheet": "Sheet {n}", "navUp": "Up one level", "navAll": "All boards", "tHierLive": "Boards inside shapes can’t be opened on a live board", "expHier": "Hierarchical sheets", "expHierWarn": "Pictures show the top board only: the boards and sheets inside it are left out (the whole file still travels inside the picture). To include them all, export as PDF.", "expHierPdf": "Include hierarchical sheets", "expHierPdfNote": "Each one is added as pages of its own, marked with where it sits. Drag to change their order.", "expEmpty": "empty"});
  Object.assign(D.hu, {"scratchNote": "Firkálj át oda-vissza valamin, majd tartsd egy pillanatig egy helyben a tollat a törléséhez, mint amikor papíron kihúzol valamit.", "scratchDelay": "Kihúzás kitartással", "scratchDelayNote": "Hány másodpercig tartsd egy helyben a tollat a firka végén, mielőtt töröl.", "hierAdd": "Hierarchikus hozzáadása…", "hierTitle": "Hierarchikus hozzáadása", "hierNote": "Az alakzat egy saját táblát kap: végtelen táblát vagy adott méretű lapot. Amit az alakzatra rajzolsz, rajta marad. A Belépés gombbal vagy három koppintással nyithatod meg.", "hierBoardCat": "Végtelen tábla", "hierBoardTitle": "Végtelen tábla", "hierBoardNote": "Minden irányban van hely rajzolni, mint egy új táblán.", "hierBoardBtn": "Tábla hozzáadása", "hierEnter": "Belépés", "hierName": "Név", "hierBadName": "A név nem tartalmazhatja ezeket: / \\ : * ? \" < > |", "tHierMade": "„{t}” hozzáadva. Koppints rá háromszor a megnyitásához", "hierDefBoard": "{n}. tábla", "hierDefSheet": "{n}. lap", "navUp": "Egy szinttel feljebb", "navAll": "Minden tábla", "tHierLive": "Élő táblán az alakzatokban lévő táblák nem nyithatók meg", "expHier": "Hierarchikus lapok", "expHierWarn": "A képeken csak a legfelső tábla látszik, a benne lévő táblák és lapok kimaradnak (a teljes fájl azért benne utazik a képben). Ha mindet szeretnéd, exportálj PDF-be.", "expHierPdf": "Hierarchikus lapokkal együtt", "expHierPdfNote": "Mindegyik saját oldalakat kap, rajtuk a helyükkel. Húzással változtathatsz a sorrendjükön.", "expEmpty": "üres"});
  Object.assign(D.de, {"scratchNote": "Kritzle hin und her über etwas und halte den Stift dann kurz still, um es zu löschen, wie beim Durchstreichen auf Papier.", "scratchDelay": "Zum Durchstreichen halten", "scratchDelayNote": "Sekunden, die der Stift am Ende des Gekritzels stillhalten muss, bevor gelöscht wird.", "hierAdd": "Hierarchisch hinzufügen…", "hierTitle": "Hierarchisch hinzufügen", "hierNote": "Die Form enthält dann eine eigene Tafel: eine unendliche Tafel oder ein Blatt fester Größe. Was du auf die Form zeichnest, bleibt auf ihr. Öffne sie mit „Öffnen“ oder durch dreimaliges Tippen.", "hierBoardCat": "Unendliche Tafel", "hierBoardTitle": "Eine unendliche Tafel", "hierBoardNote": "Platz zum Zeichnen in alle Richtungen, wie eine neue Tafel.", "hierBoardBtn": "Tafel hinzufügen", "hierEnter": "Öffnen", "hierName": "Name", "hierBadName": "Namen dürfen nicht enthalten: / \\ : * ? \" < > |", "tHierMade": "„{t}“ hinzugefügt. Dreimal tippen zum Öffnen", "hierDefBoard": "Tafel {n}", "hierDefSheet": "Blatt {n}", "navUp": "Eine Ebene höher", "navAll": "Alle Tafeln", "tHierLive": "Tafeln in Formen lassen sich auf einer Live-Tafel nicht öffnen", "expHier": "Hierarchische Blätter", "expHierWarn": "Bilder zeigen nur die oberste Tafel: Tafeln und Blätter darin fehlen (die ganze Datei steckt trotzdem im Bild). Um alle einzuschließen, exportiere als PDF.", "expHierPdf": "Hierarchische Blätter einschließen", "expHierPdfNote": "Jedes bekommt eigene Seiten, beschriftet mit seinem Ort. Ziehen ändert die Reihenfolge.", "expEmpty": "leer"});
  Object.assign(D.fr, {"scratchNote": "Gribouillez d’avant en arrière sur un élément, puis gardez le stylet immobile un instant pour le supprimer, comme une rature sur papier.", "scratchDelay": "Maintien pour raturer", "scratchDelayNote": "Secondes d’immobilité à la fin du gribouillis avant la suppression.", "hierAdd": "Ajouter hiérarchique…", "hierTitle": "Ajouter hiérarchique", "hierNote": "La forme contiendra son propre tableau : un tableau infini ou une feuille de taille fixe. Ce que vous dessinez sur la forme y reste. Ouvrez-la avec Entrer ou en la touchant trois fois.", "hierBoardCat": "Tableau infini", "hierBoardTitle": "Un tableau infini", "hierBoardNote": "De la place pour dessiner dans toutes les directions, comme un nouveau tableau.", "hierBoardBtn": "Ajouter un tableau", "hierEnter": "Entrer", "hierName": "Nom", "hierBadName": "Un nom ne peut pas contenir / \\ : * ? \" < > |", "tHierMade": "« {t} » ajouté. Touchez-le trois fois pour l’ouvrir", "hierDefBoard": "Tableau {n}", "hierDefSheet": "Feuille {n}", "navUp": "Remonter d’un niveau", "navAll": "Tous les tableaux", "tHierLive": "Les tableaux dans des formes ne s’ouvrent pas sur un tableau en direct", "expHier": "Feuilles hiérarchiques", "expHierWarn": "Les images ne montrent que le tableau du haut : les tableaux et feuilles qu’il contient sont omis (le fichier entier voyage tout de même dans l’image). Pour tout inclure, exportez en PDF.", "expHierPdf": "Inclure les feuilles hiérarchiques", "expHierPdfNote": "Chacune devient des pages à part, marquées de leur emplacement. Faites glisser pour changer l’ordre.", "expEmpty": "vide"});
  Object.assign(D.it, {"scratchNote": "Scarabocchia avanti e indietro su qualcosa, poi tieni fermo il pennino un momento per eliminarlo, come cancellare su carta.", "scratchDelay": "Tieni per cancellare", "scratchDelayNote": "Secondi da tenere fermo alla fine dello scarabocchio prima che elimini.", "hierAdd": "Aggiungi gerarchico…", "hierTitle": "Aggiungi gerarchico", "hierNote": "La forma conterrà una lavagna sua: una lavagna infinita o un foglio di dimensioni fisse. Ciò che disegni sulla forma ci resta sopra. Aprila con Entra o toccandola tre volte.", "hierBoardCat": "Lavagna infinita", "hierBoardTitle": "Una lavagna infinita", "hierBoardNote": "Spazio per disegnare in ogni direzione, come una nuova lavagna.", "hierBoardBtn": "Aggiungi lavagna", "hierEnter": "Entra", "hierName": "Nome", "hierBadName": "I nomi non possono contenere / \\ : * ? \" < > |", "tHierMade": "“{t}” aggiunto. Toccalo tre volte per aprirlo", "hierDefBoard": "Lavagna {n}", "hierDefSheet": "Foglio {n}", "navUp": "Su di un livello", "navAll": "Tutte le lavagne", "tHierLive": "Le lavagne nelle forme non si aprono su una lavagna dal vivo", "expHier": "Fogli gerarchici", "expHierWarn": "Le immagini mostrano solo la lavagna principale: lavagne e fogli al suo interno restano fuori (il file intero viaggia comunque nell’immagine). Per includerli tutti, esporta in PDF.", "expHierPdf": "Includi i fogli gerarchici", "expHierPdfNote": "Ognuno diventa pagine proprie, con indicato dove si trova. Trascina per cambiarne l’ordine.", "expEmpty": "vuoto"});
  Object.assign(D.es, {"scratchNote": "Garabatea de un lado a otro sobre algo y luego mantén el lápiz quieto un momento para borrarlo, como al tachar en papel.", "scratchDelay": "Mantener para tachar", "scratchDelayNote": "Segundos que hay que mantener quieto al final del garabato antes de borrar.", "hierAdd": "Añadir jerárquico…", "hierTitle": "Añadir jerárquico", "hierNote": "La forma tendrá su propia pizarra: una pizarra infinita o una hoja de tamaño fijo. Lo que dibujes sobre la forma se queda en ella. Ábrela con Entrar o tocándola tres veces.", "hierBoardCat": "Pizarra infinita", "hierBoardTitle": "Una pizarra infinita", "hierBoardNote": "Espacio para dibujar en todas direcciones, como una pizarra nueva.", "hierBoardBtn": "Añadir pizarra", "hierEnter": "Entrar", "hierName": "Nombre", "hierBadName": "Los nombres no pueden contener / \\ : * ? \" < > |", "tHierMade": "«{t}» añadido. Tócalo tres veces para abrirlo", "hierDefBoard": "Pizarra {n}", "hierDefSheet": "Hoja {n}", "navUp": "Subir un nivel", "navAll": "Todas las pizarras", "tHierLive": "Las pizarras dentro de formas no se pueden abrir en una pizarra en vivo", "expHier": "Hojas jerárquicas", "expHierWarn": "Las imágenes muestran solo la pizarra superior: las pizarras y hojas que contiene quedan fuera (el archivo completo viaja igualmente dentro de la imagen). Para incluirlas todas, exporta en PDF.", "expHierPdf": "Incluir hojas jerárquicas", "expHierPdfNote": "Cada una se añade como páginas propias, marcadas con su ubicación. Arrastra para cambiar el orden.", "expEmpty": "vacía"});
  Object.assign(D.pt, {"scratchNote": "Rabisque de um lado para o outro sobre algo e depois mantenha a caneta parada por um instante para apagá-lo, como riscar no papel.", "scratchDelay": "Segurar para riscar", "scratchDelayNote": "Segundos parado no fim do rabisco antes de apagar.", "hierAdd": "Adicionar hierárquico…", "hierTitle": "Adicionar hierárquico", "hierNote": "A forma terá um quadro próprio: um quadro infinito ou uma folha de tamanho fixo. O que você desenha na forma fica nela. Abra com Entrar ou tocando três vezes.", "hierBoardCat": "Quadro infinito", "hierBoardTitle": "Um quadro infinito", "hierBoardNote": "Espaço para desenhar em todas as direções, como um quadro novo.", "hierBoardBtn": "Adicionar quadro", "hierEnter": "Entrar", "hierName": "Nome", "hierBadName": "Nomes não podem conter / \\ : * ? \" < > |", "tHierMade": "“{t}” adicionado. Toque três vezes para abrir", "hierDefBoard": "Quadro {n}", "hierDefSheet": "Folha {n}", "navUp": "Subir um nível", "navAll": "Todos os quadros", "tHierLive": "Quadros dentro de formas não abrem em um quadro ao vivo", "expHier": "Folhas hierárquicas", "expHierWarn": "Imagens mostram só o quadro de cima: os quadros e folhas dentro dele ficam de fora (o arquivo inteiro vai junto dentro da imagem). Para incluir todos, exporte em PDF.", "expHierPdf": "Incluir folhas hierárquicas", "expHierPdfNote": "Cada uma vira páginas próprias, marcadas com o lugar onde está. Arraste para mudar a ordem.", "expEmpty": "vazio"});
  Object.assign(D.ru, {"scratchNote": "Почеркайте туда-сюда поверх объекта, затем на мгновение задержите перо, чтобы удалить его, как зачёркивают на бумаге.", "scratchDelay": "Удержание для зачёркивания", "scratchDelayNote": "Сколько секунд держать перо неподвижно в конце каракулей перед удалением.", "hierAdd": "Добавить вложенное…", "hierTitle": "Добавить вложенное", "hierNote": "Фигура будет содержать собственную доску: бесконечную доску или лист заданного размера. Нарисованное на фигуре остаётся на ней. Откройте её кнопкой «Войти» или тройным касанием.", "hierBoardCat": "Бесконечная доска", "hierBoardTitle": "Бесконечная доска", "hierBoardNote": "Место для рисования во все стороны, как новая доска.", "hierBoardBtn": "Добавить доску", "hierEnter": "Войти", "hierName": "Имя", "hierBadName": "Имя не может содержать / \\ : * ? \" < > |", "tHierMade": "«{t}» добавлено. Коснитесь трижды, чтобы открыть", "hierDefBoard": "Доска {n}", "hierDefSheet": "Лист {n}", "navUp": "На уровень выше", "navAll": "Все доски", "tHierLive": "Доски внутри фигур нельзя открыть на совместной доске", "expHier": "Вложенные листы", "expHierWarn": "На изображениях видна только верхняя доска: доски и листы внутри неё не попадут (весь файл всё равно сохранится внутри изображения). Чтобы включить всё, экспортируйте в PDF.", "expHierPdf": "Включить вложенные листы", "expHierPdfNote": "Каждый добавляется своими страницами с подписью о его месте. Перетаскивайте, чтобы изменить порядок.", "expEmpty": "пусто"});
  Object.assign(D.uk, {"scratchNote": "Почеркайте туди-сюди поверх об’єкта, а потім на мить затримайте перо, щоб видалити його, як закреслюють на папері.", "scratchDelay": "Утримання для закреслення", "scratchDelayNote": "Скільки секунд тримати перо нерухомо в кінці каракулів перед видаленням.", "hierAdd": "Додати вкладене…", "hierTitle": "Додати вкладене", "hierNote": "Фігура міститиме власну дошку: нескінченну дошку або аркуш заданого розміру. Намальоване на фігурі лишається на ній. Відкрийте її кнопкою «Увійти» або потрійним дотиком.", "hierBoardCat": "Нескінченна дошка", "hierBoardTitle": "Нескінченна дошка", "hierBoardNote": "Місце для малювання в усі боки, як нова дошка.", "hierBoardBtn": "Додати дошку", "hierEnter": "Увійти", "hierName": "Назва", "hierBadName": "Назва не може містити / \\ : * ? \" < > |", "tHierMade": "«{t}» додано. Торкніться тричі, щоб відкрити", "hierDefBoard": "Дошка {n}", "hierDefSheet": "Аркуш {n}", "navUp": "На рівень вище", "navAll": "Усі дошки", "tHierLive": "Дошки всередині фігур не можна відкрити на спільній дошці", "expHier": "Вкладені аркуші", "expHierWarn": "На зображеннях видно лише верхню дошку: дошки й аркуші всередині неї не потраплять (увесь файл однаково зберігається всередині зображення). Щоб включити все, експортуйте в PDF.", "expHierPdf": "Включити вкладені аркуші", "expHierPdfNote": "Кожен додається власними сторінками з позначкою його місця. Перетягуйте, щоб змінити порядок.", "expEmpty": "порожньо"});
  Object.assign(D.tr, {"scratchNote": "Bir şeyin üzerine ileri geri karalayın, sonra silmek için kalemi bir an sabit tutun; kâğıtta üstünü çizer gibi.", "scratchDelay": "Karalamak için tut", "scratchDelayNote": "Karalamanın sonunda silmeden önce kaç saniye sabit tutulacağı.", "hierAdd": "Hiyerarşik ekle…", "hierTitle": "Hiyerarşik ekle", "hierNote": "Şeklin içinde kendine ait bir tahta olur: sonsuz bir tahta ya da sabit boyutlu bir sayfa. Şeklin üzerine çizdikleriniz onun üzerinde kalır. Gir ile ya da üç kez dokunarak açın.", "hierBoardCat": "Sonsuz tahta", "hierBoardTitle": "Sonsuz bir tahta", "hierBoardNote": "Yeni bir tahta gibi her yöne çizim alanı.", "hierBoardBtn": "Tahta ekle", "hierEnter": "Gir", "hierName": "Ad", "hierBadName": "Adlar şunları içeremez: / \\ : * ? \" < > |", "tHierMade": "“{t}” eklendi. Açmak için üç kez dokunun", "hierDefBoard": "Tahta {n}", "hierDefSheet": "Sayfa {n}", "navUp": "Bir üst seviye", "navAll": "Tüm tahtalar", "tHierLive": "Canlı tahtada şekillerin içindeki tahtalar açılamaz", "expHier": "Hiyerarşik sayfalar", "expHierWarn": "Resimler yalnızca en üstteki tahtayı gösterir: içindeki tahtalar ve sayfalar dışarıda kalır (tüm dosya yine de resmin içinde taşınır). Hepsini dahil etmek için PDF olarak dışa aktarın.", "expHierPdf": "Hiyerarşik sayfaları dahil et", "expHierPdfNote": "Her biri, yerini belirten kendi sayfalarıyla eklenir. Sıralarını değiştirmek için sürükleyin.", "expEmpty": "boş"});
  Object.assign(D.zh, {"scratchNote": "在对象上来回涂抹，然后让笔停住片刻即可删除，就像在纸上划掉一样。", "scratchDelay": "停笔划除", "scratchDelayNote": "涂抹结束后需停住多少秒才会删除。", "hierAdd": "添加层级…", "hierTitle": "添加层级", "hierNote": "该形状将包含一块自己的白板：无限白板或固定尺寸的纸张。画在形状上的内容会留在上面。点“进入”或连点三下即可打开。", "hierBoardCat": "无限白板", "hierBoardTitle": "无限白板", "hierBoardNote": "像新白板一样，可向任意方向绘画。", "hierBoardBtn": "添加白板", "hierEnter": "进入", "hierName": "名称", "hierBadName": "名称不能包含 / \\ : * ? \" < > |", "tHierMade": "已添加“{t}”。连点三下即可打开", "hierDefBoard": "白板 {n}", "hierDefSheet": "纸张 {n}", "navUp": "返回上一层", "navAll": "所有白板", "tHierLive": "实时白板上无法打开形状内的白板", "expHier": "层级纸张", "expHierWarn": "图片只显示最上层白板，其中的白板和纸张不会出现（完整文件仍保存在图片内）。如需全部包含，请导出为 PDF。", "expHierPdf": "包含层级纸张", "expHierPdfNote": "每个都会单独成页，并标明其位置。拖动可调整顺序。", "expEmpty": "空"});
  Object.assign(D.ja, {"scratchNote": "対象の上を往復して塗りつぶし、ペンを少し止めると削除されます。紙の上で線を引いて消すのと同じです。", "scratchDelay": "止めて塗り消し", "scratchDelayNote": "塗りつぶしの最後に、削除するまでペンを止めておく秒数。", "hierAdd": "階層を追加…", "hierTitle": "階層を追加", "hierNote": "この図形に専用のボードを持たせます：無限ボードか、決まったサイズの用紙です。図形の上に描いたものは図形に付いたままになります。「入る」か 3 回タップで開きます。", "hierBoardCat": "無限ボード", "hierBoardTitle": "無限ボード", "hierBoardNote": "新しいボードのように、どの方向にも描けます。", "hierBoardBtn": "ボードを追加", "hierEnter": "入る", "hierName": "名前", "hierBadName": "名前に使えない文字：/ \\ : * ? \" < > |", "tHierMade": "「{t}」を追加しました。3 回タップで開きます", "hierDefBoard": "ボード {n}", "hierDefSheet": "用紙 {n}", "navUp": "1 つ上の階層へ", "navAll": "すべてのボード", "tHierLive": "ライブボードでは図形内のボードを開けません", "expHier": "階層の用紙", "expHierWarn": "画像には最上位のボードだけが写り、その中のボードや用紙は含まれません（ファイル全体は画像の中に入っています）。すべて含めるには PDF で書き出してください。", "expHierPdf": "階層の用紙を含める", "expHierPdfNote": "それぞれが位置を記したページとして追加されます。ドラッグで順番を変えられます。", "expEmpty": "空"});
  Object.assign(D.ar, {"scratchNote": "اخربش ذهابًا وإيابًا فوق شيء، ثم ثبّت القلم لحظة لحذفه، كما تشطب على الورق.", "scratchDelay": "التثبيت للشطب", "scratchDelayNote": "عدد الثواني لتثبيت القلم في نهاية الخربشة قبل الحذف.", "hierAdd": "إضافة هرمي…", "hierTitle": "إضافة هرمي", "hierNote": "سيحتوي الشكل على لوح خاص به: لوح لا نهائي أو ورقة بحجم محدد. ما ترسمه على الشكل يبقى عليه. افتحه بزر «دخول» أو بالنقر عليه ثلاث مرات.", "hierBoardCat": "لوح لا نهائي", "hierBoardTitle": "لوح لا نهائي", "hierBoardNote": "مساحة للرسم في كل الاتجاهات، مثل لوح جديد.", "hierBoardBtn": "إضافة لوح", "hierEnter": "دخول", "hierName": "الاسم", "hierBadName": "لا يمكن أن يحتوي الاسم على / \\ : * ? \" < > |", "tHierMade": "تمت إضافة «{t}». انقر عليه ثلاث مرات لفتحه", "hierDefBoard": "لوح {n}", "hierDefSheet": "ورقة {n}", "navUp": "مستوى واحد للأعلى", "navAll": "كل الألواح", "tHierLive": "لا يمكن فتح الألواح داخل الأشكال على لوح مباشر", "expHier": "أوراق هرمية", "expHierWarn": "تُظهر الصور اللوح العلوي فقط: تُستبعد الألواح والأوراق التي بداخله (يبقى الملف كاملًا داخل الصورة). لتضمينها كلها صدّر بصيغة PDF.", "expHierPdf": "تضمين الأوراق الهرمية", "expHierPdfNote": "تُضاف كل واحدة كصفحات خاصة بها، مع بيان موضعها. اسحب لتغيير الترتيب.", "expEmpty": "فارغ"});
  Object.assign(D.hi, {"scratchNote": "किसी चीज़ पर आगे-पीछे घसीटें, फिर उसे हटाने के लिए पेन को पल भर स्थिर रखें, जैसे कागज़ पर काटते हैं।", "scratchDelay": "काटने के लिए रोकें", "scratchDelayNote": "घसीटने के अंत में हटाने से पहले पेन कितने सेकंड स्थिर रखें।", "hierAdd": "पदानुक्रमित जोड़ें…", "hierTitle": "पदानुक्रमित जोड़ें", "hierNote": "इस आकृति में अपना एक बोर्ड होगा: एक अनंत बोर्ड या तय आकार की शीट। आकृति पर जो बनाएँगे वह उसी पर रहेगा। “प्रवेश” से या तीन बार टैप करके खोलें।", "hierBoardCat": "अनंत बोर्ड", "hierBoardTitle": "एक अनंत बोर्ड", "hierBoardNote": "नए बोर्ड की तरह हर दिशा में बनाने की जगह।", "hierBoardBtn": "बोर्ड जोड़ें", "hierEnter": "प्रवेश", "hierName": "नाम", "hierBadName": "नाम में ये नहीं हो सकते: / \\ : * ? \" < > |", "tHierMade": "“{t}” जोड़ा गया। खोलने के लिए तीन बार टैप करें", "hierDefBoard": "बोर्ड {n}", "hierDefSheet": "शीट {n}", "navUp": "एक स्तर ऊपर", "navAll": "सभी बोर्ड", "tHierLive": "लाइव बोर्ड पर आकृतियों के अंदर के बोर्ड नहीं खुल सकते", "expHier": "पदानुक्रमित शीटें", "expHierWarn": "चित्रों में सिर्फ़ सबसे ऊपर का बोर्ड दिखता है: उसके अंदर के बोर्ड और शीटें छूट जाती हैं (पूरी फ़ाइल फिर भी चित्र के अंदर रहती है)। सब शामिल करने के लिए PDF में निर्यात करें।", "expHierPdf": "पदानुक्रमित शीटें शामिल करें", "expHierPdfNote": "हर एक अपने पेजों के रूप में जुड़ती है, उसकी जगह के साथ। क्रम बदलने के लिए खींचें।", "expEmpty": "खाली"});

  /* Built-in stickers: basic shapes. */
  Object.assign(D.en, {"bShapes": "Basic shapes", "bOval": "Oval", "bStar": "Star", "bDiamond": "Diamond"});
  Object.assign(D.hu, {"bShapes": "Alapformák", "bOval": "Ovális", "bStar": "Csillag", "bDiamond": "Rombusz"});
  Object.assign(D.de, {"bShapes": "Grundformen", "bOval": "Oval", "bStar": "Stern", "bDiamond": "Raute"});
  Object.assign(D.fr, {"bShapes": "Formes de base", "bOval": "Ovale", "bStar": "Étoile", "bDiamond": "Losange"});
  Object.assign(D.it, {"bShapes": "Forme di base", "bOval": "Ovale", "bStar": "Stella", "bDiamond": "Rombo"});
  Object.assign(D.es, {"bShapes": "Formas básicas", "bOval": "Óvalo", "bStar": "Estrella", "bDiamond": "Rombo"});
  Object.assign(D.pt, {"bShapes": "Formas básicas", "bOval": "Oval", "bStar": "Estrela", "bDiamond": "Losango"});
  Object.assign(D.ru, {"bShapes": "Простые фигуры", "bOval": "Овал", "bStar": "Звезда", "bDiamond": "Ромб"});
  Object.assign(D.uk, {"bShapes": "Прості фігури", "bOval": "Овал", "bStar": "Зірка", "bDiamond": "Ромб"});
  Object.assign(D.tr, {"bShapes": "Temel şekiller", "bOval": "Oval", "bStar": "Yıldız", "bDiamond": "Eşkenar dörtgen"});
  Object.assign(D.zh, {"bShapes": "基本形状", "bOval": "椭圆", "bStar": "五角星", "bDiamond": "菱形"});
  Object.assign(D.ja, {"bShapes": "基本図形", "bOval": "楕円", "bStar": "星", "bDiamond": "ひし形"});
  Object.assign(D.ar, {"bShapes": "أشكال أساسية", "bOval": "شكل بيضاوي", "bStar": "نجمة", "bDiamond": "معيّن"});
  Object.assign(D.hi, {"bShapes": "मूल आकृतियाँ", "bOval": "अंडाकार", "bStar": "तारा", "bDiamond": "समचतुर्भुज"});

  /* Deleting a hierarchical item with something inside it. */
  D.en.hierDeleteAsk = "Delete {t} and everything inside it? Undo brings it back.";
  D.hu.hierDeleteAsk = "Törlöd ezt: {t}, a teljes tartalmával együtt? A visszavonás visszahozza.";
  D.de.hierDeleteAsk = "{t} mit allem darin löschen? Rückgängig holt es zurück.";
  D.fr.hierDeleteAsk = "Supprimer {t} et tout ce qu’il contient ? Annuler le restaure.";
  D.it.hierDeleteAsk = "Eliminare {t} e tutto ciò che contiene? Annulla lo ripristina.";
  D.es.hierDeleteAsk = "¿Eliminar {t} y todo lo que contiene? Deshacer lo recupera.";
  D.pt.hierDeleteAsk = "Apagar {t} e tudo o que há dentro? Desfazer traz de volta.";
  D.ru.hierDeleteAsk = "Удалить {t} со всем содержимым? Отмена вернёт всё обратно.";
  D.uk.hierDeleteAsk = "Видалити {t} з усім вмістом? Скасування поверне все назад.";
  D.tr.hierDeleteAsk = "{t} ve içindeki her şey silinsin mi? Geri al ile geri gelir.";
  D.zh.hierDeleteAsk = "删除 {t} 及其中的全部内容？撤销可以恢复。";
  D.ja.hierDeleteAsk = "{t} と中身をすべて削除しますか？元に戻すで復元できます。";
  D.ar.hierDeleteAsk = "حذف {t} وكل ما بداخله؟ التراجع يعيده.";
  D.hi.hierDeleteAsk = "{t} और उसके अंदर का सब कुछ हटाएँ? पूर्ववत करने से वापस आ जाएगा।";

  /* Cloud sync (js/sync.js). */
  Object.assign(D.en, {"syncTitle": "Sync", "syncNote": "Keeps your gallery and stickers the same on all your devices, through your own Dropbox or Google Drive. Boards go straight from this browser to your account; no other server sees them.", "syncLocal": "Sync works in the web version of the app, not in a file opened from disk.", "syncOff": "Off. Connect an account to have the same gallery on your other devices.", "syncDropbox": "Connect Dropbox", "syncDrive": "Connect Google Drive", "syncNow": "Sync now", "syncDisconnect": "Disconnect", "syncReconnect": "Reconnect", "syncing": "Syncing…", "syncOffline": "Offline. Syncs when you’re back online.", "syncPaused": "Paused: sign in again to keep syncing.", "syncError": "The last sync failed. It will try again.", "syncSetup": "Open the gallery once on this device to choose where it lives; then it syncs.", "syncDone": "Synced {t}", "syncOn": "Connected", "syncJustNow": "just now", "syncConnected": "Connected to {p}. Syncing your gallery…", "syncDisconnected": "Disconnected from {p}. Your boards stay on this device and in {p}.", "syncExpired": "Sync with {p} is paused. Sign in again to continue.", "syncSignInFail": "Couldn’t sign in", "syncCancelled": "Sign-in cancelled.", "syncClose": "Connected. You can close this window.", "syncTryAgain": "Getting Google’s sign-in ready. Tap again in a moment.", "syncDriveScope": "Whiteboard needs permission to see the files it creates. Tick that box and try again.", "syncCopyName": "{t} (other device)", "syncBoardUpdated": "Updated from another device", "syncBoardChanged": "This board was changed on another device.", "syncLoad": "Show it"});
  Object.assign(D.hu, {"syncTitle": "Szinkronizálás", "syncNote": "A galériád és a matricáid minden eszközödön ugyanazok lesznek, a saját Dropboxodon vagy Google Drive-odon keresztül. A táblák közvetlenül ebből a böngészőből kerülnek a fiókodba; más szerver nem látja őket.", "syncLocal": "A szinkronizálás az alkalmazás webes változatában működik, nem a lemezről megnyitott fájlban.", "syncOff": "Kikapcsolva. Kapcsolj össze egy fiókot, hogy a többi eszközödön is ugyanez a galéria legyen.", "syncDropbox": "Dropbox csatlakoztatása", "syncDrive": "Google Drive csatlakoztatása", "syncNow": "Szinkronizálás most", "syncDisconnect": "Leválasztás", "syncReconnect": "Újracsatlakozás", "syncing": "Szinkronizálás…", "syncOffline": "Nincs internet. Ha újra lesz, szinkronizál.", "syncPaused": "Szünetel: jelentkezz be újra a folytatáshoz.", "syncError": "Az utolsó szinkronizálás nem sikerült. Újra próbálkozik.", "syncSetup": "Nyisd meg egyszer a galériát ezen az eszközön, és válaszd ki, hol legyen; utána szinkronizál.", "syncDone": "Szinkronizálva: {t}", "syncOn": "Csatlakoztatva", "syncJustNow": "az imént", "syncConnected": "Csatlakoztatva: {p}. A galéria szinkronizálása…", "syncDisconnected": "Leválasztva: {p}. A tábláid megmaradnak ezen az eszközön és a(z) {p} tárhelyen is.", "syncExpired": "A szinkronizálás ({p}) szünetel. A folytatáshoz jelentkezz be újra.", "syncSignInFail": "Nem sikerült bejelentkezni", "syncCancelled": "A bejelentkezés megszakadt.", "syncClose": "Csatlakoztatva. Ezt az ablakot bezárhatod.", "syncTryAgain": "A Google bejelentkezés készül. Koppints újra egy pillanat múlva.", "syncDriveScope": "A Whiteboardnak engedély kell az általa létrehozott fájlok eléréséhez. Jelöld be azt a négyzetet, és próbáld újra.", "syncCopyName": "{t} (másik eszköz)", "syncBoardUpdated": "Frissítve egy másik eszközről", "syncBoardChanged": "Ezt a táblát egy másik eszközön módosították.", "syncLoad": "Mutasd"});
  Object.assign(D.de, {"syncTitle": "Synchronisierung", "syncNote": "Hält deine Galerie und Sticker auf all deinen Geräten gleich, über deine eigene Dropbox oder dein Google Drive. Tafeln gehen direkt von diesem Browser in dein Konto; kein anderer Server sieht sie.", "syncLocal": "Die Synchronisierung funktioniert in der Webversion der App, nicht in einer von der Festplatte geöffneten Datei.", "syncOff": "Aus. Verbinde ein Konto, um dieselbe Galerie auf deinen anderen Geräten zu haben.", "syncDropbox": "Dropbox verbinden", "syncDrive": "Google Drive verbinden", "syncNow": "Jetzt synchronisieren", "syncDisconnect": "Trennen", "syncReconnect": "Erneut verbinden", "syncing": "Wird synchronisiert…", "syncOffline": "Offline. Synchronisiert, sobald du wieder online bist.", "syncPaused": "Pausiert: Melde dich erneut an, um weiter zu synchronisieren.", "syncError": "Die letzte Synchronisierung ist fehlgeschlagen. Sie wird erneut versucht.", "syncSetup": "Öffne die Galerie einmal auf diesem Gerät, um ihren Ort zu wählen; dann wird sie synchronisiert.", "syncDone": "Synchronisiert {t}", "syncOn": "Verbunden", "syncJustNow": "gerade eben", "syncConnected": "Mit {p} verbunden. Deine Galerie wird synchronisiert…", "syncDisconnected": "Von {p} getrennt. Deine Tafeln bleiben auf diesem Gerät und in {p}.", "syncExpired": "Die Synchronisierung mit {p} ist pausiert. Melde dich erneut an, um fortzufahren.", "syncSignInFail": "Anmeldung fehlgeschlagen", "syncCancelled": "Anmeldung abgebrochen.", "syncClose": "Verbunden. Du kannst dieses Fenster schließen.", "syncTryAgain": "Die Google-Anmeldung wird vorbereitet. Tippe gleich noch einmal.", "syncDriveScope": "Whiteboard braucht die Berechtigung, die von ihm erstellten Dateien zu sehen. Setze dieses Häkchen und versuche es erneut.", "syncCopyName": "{t} (anderes Gerät)", "syncBoardUpdated": "Von einem anderen Gerät aktualisiert", "syncBoardChanged": "Diese Tafel wurde auf einem anderen Gerät geändert.", "syncLoad": "Anzeigen"});
  Object.assign(D.fr, {"syncTitle": "Synchronisation", "syncNote": "Garde votre galerie et vos autocollants identiques sur tous vos appareils, via votre propre Dropbox ou Google Drive. Les tableaux vont directement de ce navigateur à votre compte ; aucun autre serveur ne les voit.", "syncLocal": "La synchronisation fonctionne dans la version web de l’app, pas dans un fichier ouvert depuis le disque.", "syncOff": "Désactivée. Connectez un compte pour retrouver la même galerie sur vos autres appareils.", "syncDropbox": "Connecter Dropbox", "syncDrive": "Connecter Google Drive", "syncNow": "Synchroniser", "syncDisconnect": "Déconnecter", "syncReconnect": "Reconnecter", "syncing": "Synchronisation…", "syncOffline": "Hors ligne. La synchronisation reprendra une fois en ligne.", "syncPaused": "En pause : reconnectez-vous pour continuer.", "syncError": "La dernière synchronisation a échoué. Nouvel essai bientôt.", "syncSetup": "Ouvrez une fois la galerie sur cet appareil pour choisir où elle se trouve ; ensuite elle se synchronise.", "syncDone": "Synchronisé {t}", "syncOn": "Connecté", "syncJustNow": "à l’instant", "syncConnected": "Connecté à {p}. Synchronisation de votre galerie…", "syncDisconnected": "Déconnecté de {p}. Vos tableaux restent sur cet appareil et dans {p}.", "syncExpired": "La synchronisation avec {p} est en pause. Reconnectez-vous pour continuer.", "syncSignInFail": "Connexion impossible", "syncCancelled": "Connexion annulée.", "syncClose": "Connecté. Vous pouvez fermer cette fenêtre.", "syncTryAgain": "Préparation de la connexion Google. Touchez à nouveau dans un instant.", "syncDriveScope": "Whiteboard a besoin d’accéder aux fichiers qu’il crée. Cochez cette case et réessayez.", "syncCopyName": "{t} (autre appareil)", "syncBoardUpdated": "Mis à jour depuis un autre appareil", "syncBoardChanged": "Ce tableau a été modifié sur un autre appareil.", "syncLoad": "Afficher"});
  Object.assign(D.it, {"syncTitle": "Sincronizzazione", "syncNote": "Mantiene galleria e adesivi uguali su tutti i tuoi dispositivi, tramite il tuo Dropbox o Google Drive. Le lavagne vanno direttamente da questo browser al tuo account; nessun altro server le vede.", "syncLocal": "La sincronizzazione funziona nella versione web dell’app, non in un file aperto dal disco.", "syncOff": "Disattivata. Collega un account per avere la stessa galleria sugli altri dispositivi.", "syncDropbox": "Collega Dropbox", "syncDrive": "Collega Google Drive", "syncNow": "Sincronizza ora", "syncDisconnect": "Scollega", "syncReconnect": "Ricollega", "syncing": "Sincronizzazione…", "syncOffline": "Offline. Si sincronizza quando torni online.", "syncPaused": "In pausa: accedi di nuovo per continuare.", "syncError": "L’ultima sincronizzazione non è riuscita. Verrà ritentata.", "syncSetup": "Apri una volta la galleria su questo dispositivo per scegliere dove tenerla; poi si sincronizza.", "syncDone": "Sincronizzato {t}", "syncOn": "Collegato", "syncJustNow": "proprio ora", "syncConnected": "Collegato a {p}. Sincronizzazione della galleria…", "syncDisconnected": "Scollegato da {p}. Le lavagne restano su questo dispositivo e in {p}.", "syncExpired": "La sincronizzazione con {p} è in pausa. Accedi di nuovo per continuare.", "syncSignInFail": "Accesso non riuscito", "syncCancelled": "Accesso annullato.", "syncClose": "Collegato. Puoi chiudere questa finestra.", "syncTryAgain": "Preparo l’accesso Google. Tocca di nuovo tra un attimo.", "syncDriveScope": "Whiteboard ha bisogno del permesso di vedere i file che crea. Spunta quella casella e riprova.", "syncCopyName": "{t} (altro dispositivo)", "syncBoardUpdated": "Aggiornata da un altro dispositivo", "syncBoardChanged": "Questa lavagna è stata modificata su un altro dispositivo.", "syncLoad": "Mostra"});
  Object.assign(D.es, {"syncTitle": "Sincronización", "syncNote": "Mantiene tu galería y tus pegatinas iguales en todos tus dispositivos, a través de tu propio Dropbox o Google Drive. Las pizarras van directamente de este navegador a tu cuenta; ningún otro servidor las ve.", "syncLocal": "La sincronización funciona en la versión web de la app, no en un archivo abierto desde el disco.", "syncOff": "Desactivada. Conecta una cuenta para tener la misma galería en tus otros dispositivos.", "syncDropbox": "Conectar Dropbox", "syncDrive": "Conectar Google Drive", "syncNow": "Sincronizar ahora", "syncDisconnect": "Desconectar", "syncReconnect": "Volver a conectar", "syncing": "Sincronizando…", "syncOffline": "Sin conexión. Se sincronizará cuando vuelvas a estar en línea.", "syncPaused": "En pausa: vuelve a iniciar sesión para seguir sincronizando.", "syncError": "La última sincronización falló. Se volverá a intentar.", "syncSetup": "Abre la galería una vez en este dispositivo para elegir dónde se guarda; después se sincroniza.", "syncDone": "Sincronizado {t}", "syncOn": "Conectado", "syncJustNow": "ahora mismo", "syncConnected": "Conectado a {p}. Sincronizando tu galería…", "syncDisconnected": "Desconectado de {p}. Tus pizarras siguen en este dispositivo y en {p}.", "syncExpired": "La sincronización con {p} está en pausa. Vuelve a iniciar sesión para continuar.", "syncSignInFail": "No se pudo iniciar sesión", "syncCancelled": "Inicio de sesión cancelado.", "syncClose": "Conectado. Puedes cerrar esta ventana.", "syncTryAgain": "Preparando el inicio de sesión de Google. Vuelve a tocar en un momento.", "syncDriveScope": "Whiteboard necesita permiso para ver los archivos que crea. Marca esa casilla e inténtalo de nuevo.", "syncCopyName": "{t} (otro dispositivo)", "syncBoardUpdated": "Actualizada desde otro dispositivo", "syncBoardChanged": "Esta pizarra se cambió en otro dispositivo.", "syncLoad": "Mostrar"});
  Object.assign(D.pt, {"syncTitle": "Sincronização", "syncNote": "Mantém sua galeria e seus adesivos iguais em todos os seus dispositivos, pelo seu próprio Dropbox ou Google Drive. Os quadros vão direto deste navegador para sua conta; nenhum outro servidor os vê.", "syncLocal": "A sincronização funciona na versão web do app, não em um arquivo aberto do disco.", "syncOff": "Desativada. Conecte uma conta para ter a mesma galeria nos seus outros dispositivos.", "syncDropbox": "Conectar Dropbox", "syncDrive": "Conectar Google Drive", "syncNow": "Sincronizar agora", "syncDisconnect": "Desconectar", "syncReconnect": "Reconectar", "syncing": "Sincronizando…", "syncOffline": "Offline. Sincroniza quando você voltar a ficar online.", "syncPaused": "Pausada: entre de novo para continuar sincronizando.", "syncError": "A última sincronização falhou. Vai tentar de novo.", "syncSetup": "Abra a galeria uma vez neste dispositivo para escolher onde ela fica; depois ela sincroniza.", "syncDone": "Sincronizado {t}", "syncOn": "Conectado", "syncJustNow": "agora mesmo", "syncConnected": "Conectado ao {p}. Sincronizando sua galeria…", "syncDisconnected": "Desconectado do {p}. Seus quadros continuam neste dispositivo e no {p}.", "syncExpired": "A sincronização com o {p} está pausada. Entre de novo para continuar.", "syncSignInFail": "Não foi possível entrar", "syncCancelled": "Login cancelado.", "syncClose": "Conectado. Você pode fechar esta janela.", "syncTryAgain": "Preparando o login do Google. Toque de novo em instantes.", "syncDriveScope": "O Whiteboard precisa de permissão para ver os arquivos que cria. Marque essa caixa e tente de novo.", "syncCopyName": "{t} (outro dispositivo)", "syncBoardUpdated": "Atualizado de outro dispositivo", "syncBoardChanged": "Este quadro foi alterado em outro dispositivo.", "syncLoad": "Mostrar"});
  Object.assign(D.ru, {"syncTitle": "Синхронизация", "syncNote": "Галерея и наклейки остаются одинаковыми на всех ваших устройствах через ваш собственный Dropbox или Google Диск. Доски идут прямо из этого браузера в ваш аккаунт; никакой другой сервер их не видит.", "syncLocal": "Синхронизация работает в веб-версии приложения, а не в файле, открытом с диска.", "syncOff": "Выключена. Подключите аккаунт, чтобы та же галерея была на других ваших устройствах.", "syncDropbox": "Подключить Dropbox", "syncDrive": "Подключить Google Диск", "syncNow": "Синхронизировать", "syncDisconnect": "Отключить", "syncReconnect": "Подключить снова", "syncing": "Синхронизация…", "syncOffline": "Нет сети. Синхронизация продолжится, когда появится интернет.", "syncPaused": "Приостановлена: войдите снова, чтобы продолжить.", "syncError": "Последняя синхронизация не удалась. Будет новая попытка.", "syncSetup": "Откройте галерею на этом устройстве один раз и выберите, где она хранится; после этого начнётся синхронизация.", "syncDone": "Синхронизировано {t}", "syncOn": "Подключено", "syncJustNow": "только что", "syncConnected": "Подключено к {p}. Синхронизация галереи…", "syncDisconnected": "Отключено от {p}. Доски остаются на этом устройстве и в {p}.", "syncExpired": "Синхронизация с {p} приостановлена. Войдите снова, чтобы продолжить.", "syncSignInFail": "Не удалось войти", "syncCancelled": "Вход отменён.", "syncClose": "Подключено. Это окно можно закрыть.", "syncTryAgain": "Готовим вход Google. Нажмите ещё раз через мгновение.", "syncDriveScope": "Whiteboard нужно разрешение видеть созданные им файлы. Отметьте этот пункт и попробуйте снова.", "syncCopyName": "{t} (другое устройство)", "syncBoardUpdated": "Обновлено с другого устройства", "syncBoardChanged": "Эту доску изменили на другом устройстве.", "syncLoad": "Показать"});
  Object.assign(D.uk, {"syncTitle": "Синхронізація", "syncNote": "Галерея й наліпки залишаються однаковими на всіх ваших пристроях через ваш власний Dropbox або Google Диск. Дошки йдуть просто з цього браузера у ваш обліковий запис; жоден інший сервер їх не бачить.", "syncLocal": "Синхронізація працює у вебверсії застосунку, а не у файлі, відкритому з диска.", "syncOff": "Вимкнено. Підключіть обліковий запис, щоб та сама галерея була на інших ваших пристроях.", "syncDropbox": "Підключити Dropbox", "syncDrive": "Підключити Google Диск", "syncNow": "Синхронізувати", "syncDisconnect": "Відключити", "syncReconnect": "Підключити знову", "syncing": "Синхронізація…", "syncOffline": "Немає мережі. Синхронізація продовжиться, коли з’явиться інтернет.", "syncPaused": "Призупинено: увійдіть знову, щоб продовжити.", "syncError": "Остання синхронізація не вдалася. Буде нова спроба.", "syncSetup": "Відкрийте галерею на цьому пристрої один раз і виберіть, де вона зберігається; після цього почнеться синхронізація.", "syncDone": "Синхронізовано {t}", "syncOn": "Підключено", "syncJustNow": "щойно", "syncConnected": "Підключено до {p}. Синхронізація галереї…", "syncDisconnected": "Відключено від {p}. Дошки залишаються на цьому пристрої та в {p}.", "syncExpired": "Синхронізацію з {p} призупинено. Увійдіть знову, щоб продовжити.", "syncSignInFail": "Не вдалося увійти", "syncCancelled": "Вхід скасовано.", "syncClose": "Підключено. Це вікно можна закрити.", "syncTryAgain": "Готуємо вхід Google. Торкніться ще раз за мить.", "syncDriveScope": "Whiteboard потрібен дозвіл бачити створені ним файли. Позначте цей пункт і спробуйте знову.", "syncCopyName": "{t} (інший пристрій)", "syncBoardUpdated": "Оновлено з іншого пристрою", "syncBoardChanged": "Цю дошку змінили на іншому пристрої.", "syncLoad": "Показати"});
  Object.assign(D.tr, {"syncTitle": "Eşitleme", "syncNote": "Galerinizi ve çıkartmalarınızı kendi Dropbox’ınız veya Google Drive’ınız üzerinden tüm cihazlarınızda aynı tutar. Panolar bu tarayıcıdan doğrudan hesabınıza gider; başka hiçbir sunucu onları görmez.", "syncLocal": "Eşitleme, uygulamanın web sürümünde çalışır; diskten açılan bir dosyada çalışmaz.", "syncOff": "Kapalı. Diğer cihazlarınızda da aynı galeri olsun diye bir hesap bağlayın.", "syncDropbox": "Dropbox’ı bağla", "syncDrive": "Google Drive’ı bağla", "syncNow": "Şimdi eşitle", "syncDisconnect": "Bağlantıyı kes", "syncReconnect": "Yeniden bağlan", "syncing": "Eşitleniyor…", "syncOffline": "Çevrimdışı. Yeniden çevrimiçi olunca eşitlenir.", "syncPaused": "Duraklatıldı: eşitlemeye devam etmek için yeniden oturum açın.", "syncError": "Son eşitleme başarısız oldu. Yeniden denenecek.", "syncSetup": "Galerinin nerede duracağını seçmek için bu cihazda galeriyi bir kez açın; ardından eşitlenir.", "syncDone": "Eşitlendi: {t}", "syncOn": "Bağlı", "syncJustNow": "az önce", "syncConnected": "{p} bağlandı. Galeriniz eşitleniyor…", "syncDisconnected": "{p} bağlantısı kesildi. Panolarınız bu cihazda ve {p} içinde kalır.", "syncExpired": "{p} ile eşitleme duraklatıldı. Devam etmek için yeniden oturum açın.", "syncSignInFail": "Oturum açılamadı", "syncCancelled": "Oturum açma iptal edildi.", "syncClose": "Bağlandı. Bu pencereyi kapatabilirsiniz.", "syncTryAgain": "Google oturum açma hazırlanıyor. Birazdan yeniden dokunun.", "syncDriveScope": "Whiteboard’un oluşturduğu dosyaları görme iznine ihtiyacı var. O kutuyu işaretleyip yeniden deneyin.", "syncCopyName": "{t} (diğer cihaz)", "syncBoardUpdated": "Başka bir cihazdan güncellendi", "syncBoardChanged": "Bu pano başka bir cihazda değiştirildi.", "syncLoad": "Göster"});
  Object.assign(D.zh, {"syncTitle": "同步", "syncNote": "通过你自己的 Dropbox 或 Google 云端硬盘，让你所有设备上的图库和贴纸保持一致。白板直接从此浏览器传到你的账号，其他服务器都看不到。", "syncLocal": "同步只在网页版应用中可用，从磁盘打开的文件中不可用。", "syncOff": "未开启。连接一个账号，即可在其他设备上使用同一个图库。", "syncDropbox": "连接 Dropbox", "syncDrive": "连接 Google 云端硬盘", "syncNow": "立即同步", "syncDisconnect": "断开连接", "syncReconnect": "重新连接", "syncing": "正在同步…", "syncOffline": "离线。恢复联网后会同步。", "syncPaused": "已暂停：请重新登录以继续同步。", "syncError": "上次同步失败，稍后会重试。", "syncSetup": "请先在此设备上打开一次图库并选择存放位置，之后即可同步。", "syncDone": "已同步：{t}", "syncOn": "已连接", "syncJustNow": "刚刚", "syncConnected": "已连接到 {p}。正在同步图库…", "syncDisconnected": "已断开与 {p} 的连接。你的白板仍保留在此设备和 {p} 中。", "syncExpired": "与 {p} 的同步已暂停。请重新登录以继续。", "syncSignInFail": "无法登录", "syncCancelled": "已取消登录。", "syncClose": "已连接。你可以关闭此窗口。", "syncTryAgain": "正在准备 Google 登录，请稍后再点一次。", "syncDriveScope": "Whiteboard 需要权限才能查看它创建的文件。请勾选该项后重试。", "syncCopyName": "{t}（其他设备）", "syncBoardUpdated": "已从其他设备更新", "syncBoardChanged": "此白板已在其他设备上更改。", "syncLoad": "显示"});
  Object.assign(D.ja, {"syncTitle": "同期", "syncNote": "自分の Dropbox または Google ドライブを通して、ギャラリーとステッカーをすべてのデバイスで同じに保ちます。ボードはこのブラウザから直接あなたのアカウントに送られ、ほかのサーバーには見えません。", "syncLocal": "同期はアプリのウェブ版で使えます。ディスクから開いたファイルでは使えません。", "syncOff": "オフです。アカウントを接続すると、ほかのデバイスでも同じギャラリーを使えます。", "syncDropbox": "Dropbox に接続", "syncDrive": "Google ドライブに接続", "syncNow": "今すぐ同期", "syncDisconnect": "接続を解除", "syncReconnect": "再接続", "syncing": "同期中…", "syncOffline": "オフラインです。オンラインに戻ると同期します。", "syncPaused": "一時停止中：同期を続けるには再度サインインしてください。", "syncError": "前回の同期に失敗しました。再試行します。", "syncSetup": "このデバイスで一度ギャラリーを開いて保存場所を選ぶと、同期が始まります。", "syncDone": "同期済み：{t}", "syncOn": "接続済み", "syncJustNow": "たった今", "syncConnected": "{p} に接続しました。ギャラリーを同期しています…", "syncDisconnected": "{p} との接続を解除しました。ボードはこのデバイスと {p} に残ります。", "syncExpired": "{p} との同期は一時停止中です。続けるには再度サインインしてください。", "syncSignInFail": "サインインできませんでした", "syncCancelled": "サインインをキャンセルしました。", "syncClose": "接続しました。このウィンドウは閉じてかまいません。", "syncTryAgain": "Google のサインインを準備しています。少ししてからもう一度タップしてください。", "syncDriveScope": "Whiteboard が作成したファイルを見る権限が必要です。そのチェックボックスをオンにして、もう一度お試しください。", "syncCopyName": "{t}（別のデバイス）", "syncBoardUpdated": "別のデバイスから更新されました", "syncBoardChanged": "このボードは別のデバイスで変更されました。", "syncLoad": "表示"});
  Object.assign(D.ar, {"syncTitle": "المزامنة", "syncNote": "تُبقي معرضك وملصقاتك متطابقة على كل أجهزتك عبر Dropbox أو Google Drive الخاص بك. تنتقل الألواح مباشرة من هذا المتصفح إلى حسابك، ولا يراها أي خادم آخر.", "syncLocal": "تعمل المزامنة في نسخة الويب من التطبيق، لا في ملف مفتوح من القرص.", "syncOff": "متوقفة. اربط حسابًا ليكون لديك المعرض نفسه على أجهزتك الأخرى.", "syncDropbox": "ربط Dropbox", "syncDrive": "ربط Google Drive", "syncNow": "زامن الآن", "syncDisconnect": "قطع الاتصال", "syncReconnect": "إعادة الاتصال", "syncing": "جارٍ المزامنة…", "syncOffline": "غير متصل. ستتم المزامنة عند عودة الاتصال.", "syncPaused": "متوقفة مؤقتًا: سجّل الدخول مجددًا لمواصلة المزامنة.", "syncError": "فشلت آخر مزامنة. ستُعاد المحاولة.", "syncSetup": "افتح المعرض مرة واحدة على هذا الجهاز لتختار مكانه، ثم تبدأ المزامنة.", "syncDone": "تمت المزامنة {t}", "syncOn": "متصل", "syncJustNow": "للتو", "syncConnected": "تم الاتصال بـ {p}. جارٍ مزامنة معرضك…", "syncDisconnected": "تم قطع الاتصال بـ {p}. تبقى ألواحك على هذا الجهاز وفي {p}.", "syncExpired": "المزامنة مع {p} متوقفة مؤقتًا. سجّل الدخول مجددًا للمتابعة.", "syncSignInFail": "تعذّر تسجيل الدخول", "syncCancelled": "أُلغي تسجيل الدخول.", "syncClose": "تم الاتصال. يمكنك إغلاق هذه النافذة.", "syncTryAgain": "جارٍ تجهيز تسجيل الدخول إلى Google. انقر مجددًا بعد لحظة.", "syncDriveScope": "يحتاج Whiteboard إلى إذن لرؤية الملفات التي ينشئها. حدّد ذلك المربع وحاول مجددًا.", "syncCopyName": "{t} (جهاز آخر)", "syncBoardUpdated": "حُدّث من جهاز آخر", "syncBoardChanged": "تم تغيير هذا اللوح على جهاز آخر.", "syncLoad": "إظهار"});
  Object.assign(D.hi, {"syncTitle": "सिंक", "syncNote": "आपके अपने Dropbox या Google Drive के ज़रिए आपकी गैलरी और स्टिकर आपके सभी डिवाइसों पर एक जैसे रखता है। बोर्ड इस ब्राउज़र से सीधे आपके खाते में जाते हैं; कोई और सर्वर उन्हें नहीं देखता।", "syncLocal": "सिंक ऐप के वेब संस्करण में काम करता है, डिस्क से खोली गई फ़ाइल में नहीं।", "syncOff": "बंद। अपने दूसरे डिवाइसों पर वही गैलरी पाने के लिए कोई खाता जोड़ें।", "syncDropbox": "Dropbox जोड़ें", "syncDrive": "Google Drive जोड़ें", "syncNow": "अभी सिंक करें", "syncDisconnect": "कनेक्शन हटाएँ", "syncReconnect": "फिर से जोड़ें", "syncing": "सिंक हो रहा है…", "syncOffline": "ऑफ़लाइन। ऑनलाइन होने पर सिंक होगा।", "syncPaused": "रुका हुआ: सिंक जारी रखने के लिए फिर से साइन इन करें।", "syncError": "पिछला सिंक विफल रहा। फिर से कोशिश होगी।", "syncSetup": "इस डिवाइस पर एक बार गैलरी खोलकर चुनें कि वह कहाँ रहे; फिर वह सिंक होगी।", "syncDone": "सिंक हुआ: {t}", "syncOn": "जुड़ा हुआ", "syncJustNow": "अभी-अभी", "syncConnected": "{p} से जुड़ गया। आपकी गैलरी सिंक हो रही है…", "syncDisconnected": "{p} से कनेक्शन हटाया गया। आपके बोर्ड इस डिवाइस पर और {p} में बने रहेंगे।", "syncExpired": "{p} के साथ सिंक रुका हुआ है। जारी रखने के लिए फिर से साइन इन करें।", "syncSignInFail": "साइन इन नहीं हो सका", "syncCancelled": "साइन इन रद्द किया गया।", "syncClose": "जुड़ गया। आप यह विंडो बंद कर सकते हैं।", "syncTryAgain": "Google साइन इन तैयार हो रहा है। थोड़ी देर में फिर से टैप करें।", "syncDriveScope": "Whiteboard को अपनी बनाई फ़ाइलें देखने की अनुमति चाहिए। वह बॉक्स चुनें और फिर से कोशिश करें।", "syncCopyName": "{t} (दूसरा डिवाइस)", "syncBoardUpdated": "दूसरे डिवाइस से अपडेट हुआ", "syncBoardChanged": "यह बोर्ड दूसरे डिवाइस पर बदला गया।", "syncLoad": "दिखाएँ"});

  /* Ink that changes with the board's colour; sheet pages (handles, sideways lock); copy and paste; LaTeX export. */
  Object.assign(D.en, {"tInkLight": "Black ink turned white, to show on the dark board", "tInkDark": "White ink turned black, to show on the light board",
    "hLock": "Lock sideways scrolling", "tHLockOn": "Sideways scrolling locked: the sheet stays in the middle", "tHLockOff": "Sideways scrolling unlocked",
    "pageMove": "Drag to move this page", "pageDelete": "Delete this page", "pageAbove": "Add a page above", "pageBelow": "Add a page below", "tPageMoved": "Page moved",
    "hlSheet": "Centre the sheet", "hlLatex": "Centre the LaTeX pages", "hlBoth": "Centre both", "hlOff": "Unlock sideways scrolling", "latexTag": "LaTeX", "latexStale": "Changed: export again to update",
    "copy": "Copy", "mCopy": "Copy", "mPaste": "Paste", "tCopied": "Copied: paste it into any app, or back here", "tCopiedHere": "Copied: paste it here with Ctrl V", "tCut": "Cut",
    "tCopiedBoard": "A picture of the board is on the clipboard", "tCopyFail": "This browser doesn't allow copying here", "tPasted": "Pasted", "tPasteKeys": "Press Ctrl V (Cmd V on a Mac) to paste",
    "nLatex": "AI (your own key) reads each page and writes it as LaTeX. Pages that haven't changed since the last time are reused.", "latexOut": "Output", "latexTex": ".tex file", "latexBoth": "Both",
    "latexNotePdf": "The PDF is compiled by the free YtoTech LaTeX service, which receives only the LaTeX text and the pictures on the sheet. Its pages then show beside the sheet.",
    "latexNoteTex": "The LaTeX source, to compile yourself (in Overleaf, for example). Open from… brings the sheet back from it.",
    "latexReading": "Reading page {n} of {t}…", "latexCompiling": "Compiling…", "latexShowing": "Laying out the pages…",
    "tLatexOffline": "The LaTeX service couldn't be reached", "tLatexFail": "LaTeX couldn't compile it: {e}", "latexSaveTex": "Save .tex", "tLatexDone": "LaTeX ready: {r} page(s) read, {k} reused"});
  Object.assign(D.hu, {"tInkLight": "A fekete tinta fehér lett, hogy látsszon a sötét táblán", "tInkDark": "A fehér tinta fekete lett, hogy látsszon a világos táblán",
    "hLock": "Oldalirányú görgetés zárolása", "tHLockOn": "Oldalirányú görgetés zárolva: a lap középen marad", "tHLockOff": "Oldalirányú görgetés feloldva",
    "pageMove": "Húzd az oldal áthelyezéséhez", "pageDelete": "Oldal törlése", "pageAbove": "Új oldal fölé", "pageBelow": "Új oldal alá", "tPageMoved": "Oldal áthelyezve",
    "hlSheet": "A lap középen", "hlLatex": "A LaTeX-oldalak középen", "hlBoth": "Mindkettő középen", "hlOff": "Oldalirányú görgetés feloldása", "latexTag": "LaTeX", "latexStale": "Módosult: exportáld újra a frissítéshez",
    "copy": "Másolás", "mCopy": "Másolás", "mPaste": "Beillesztés", "tCopied": "Másolva: beillesztheted bármelyik alkalmazásba, vagy ide vissza", "tCopiedHere": "Másolva: illeszd be itt Ctrl V-vel", "tCut": "Kivágva",
    "tCopiedBoard": "A tábla képe a vágólapon van", "tCopyFail": "Ez a böngésző itt nem engedi a másolást", "tPasted": "Beillesztve", "tPasteKeys": "Beillesztés: Ctrl V (Macen Cmd V)",
    "nLatex": "Az MI (a saját kulcsoddal) elolvassa az oldalakat, és LaTeX-be írja őket. A legutóbbi óta nem változott oldalakat újra felhasználja.", "latexOut": "Kimenet", "latexTex": ".tex fájl", "latexBoth": "Mindkettő",
    "latexNotePdf": "A PDF-et a YtoTech ingyenes LaTeX-szolgáltatása fordítja le, amely csak a LaTeX-szöveget és a lapon lévő képeket kapja meg. Az oldalai ezután a lap mellett jelennek meg.",
    "latexNoteTex": "A LaTeX-forrás, hogy magad fordítsd le (például az Overleafben). A Megnyitás… visszaadja belőle a lapot.",
    "latexReading": "{n}. oldal olvasása ({t})…", "latexCompiling": "Fordítás…", "latexShowing": "Az oldalak elrendezése…",
    "tLatexOffline": "A LaTeX-szolgáltatás nem érhető el", "tLatexFail": "A LaTeX nem tudta lefordítani: {e}", "latexSaveTex": ".tex mentése", "tLatexDone": "LaTeX kész: {r} oldal beolvasva, {k} újrahasznosítva"});
  Object.assign(D.de, {"tInkLight": "Schwarze Tinte wurde weiß, damit sie auf der dunklen Tafel sichtbar ist", "tInkDark": "Weiße Tinte wurde schwarz, damit sie auf der hellen Tafel sichtbar ist",
    "hLock": "Seitliches Scrollen sperren", "tHLockOn": "Seitliches Scrollen gesperrt: das Blatt bleibt in der Mitte", "tHLockOff": "Seitliches Scrollen freigegeben",
    "pageMove": "Ziehen, um diese Seite zu verschieben", "pageDelete": "Diese Seite löschen", "pageAbove": "Seite darüber einfügen", "pageBelow": "Seite darunter einfügen", "tPageMoved": "Seite verschoben",
    "hlSheet": "Blatt zentrieren", "hlLatex": "LaTeX-Seiten zentrieren", "hlBoth": "Beides zentrieren", "hlOff": "Seitliches Scrollen entsperren", "latexTag": "LaTeX", "latexStale": "Geändert: erneut exportieren zum Aktualisieren",
    "copy": "Kopieren", "mCopy": "Kopieren", "mPaste": "Einfügen", "tCopied": "Kopiert: in jede App einfügen oder hier zurück", "tCopiedHere": "Kopiert: hier mit Strg V einfügen", "tCut": "Ausgeschnitten",
    "tCopiedBoard": "Ein Bild der Tafel ist in der Zwischenablage", "tCopyFail": "Dieser Browser erlaubt hier kein Kopieren", "tPasted": "Eingefügt", "tPasteKeys": "Zum Einfügen Strg V drücken (Mac: Cmd V)",
    "nLatex": "Die KI (dein eigener Schlüssel) liest jede Seite und schreibt sie als LaTeX. Seiten, die sich seit dem letzten Mal nicht geändert haben, werden wiederverwendet.", "latexOut": "Ausgabe", "latexTex": ".tex-Datei", "latexBoth": "Beides",
    "latexNotePdf": "Das PDF wird vom kostenlosen LaTeX-Dienst von YtoTech erstellt, der nur den LaTeX-Text und die Bilder auf dem Blatt erhält. Seine Seiten erscheinen dann neben dem Blatt.",
    "latexNoteTex": "Der LaTeX-Quelltext zum selbst Kompilieren (zum Beispiel in Overleaf). Öffnen von… holt das Blatt daraus zurück.",
    "latexReading": "Seite {n} von {t} wird gelesen…", "latexCompiling": "Wird kompiliert…", "latexShowing": "Seiten werden angeordnet…",
    "tLatexOffline": "Der LaTeX-Dienst ist nicht erreichbar", "tLatexFail": "LaTeX konnte es nicht kompilieren: {e}", "latexSaveTex": ".tex speichern", "tLatexDone": "LaTeX fertig: {r} Seite(n) gelesen, {k} wiederverwendet"});
  Object.assign(D.fr, {"tInkLight": "L’encre noire est devenue blanche pour rester visible sur le tableau sombre", "tInkDark": "L’encre blanche est devenue noire pour rester visible sur le tableau clair",
    "hLock": "Bloquer le défilement horizontal", "tHLockOn": "Défilement horizontal bloqué : la feuille reste au centre", "tHLockOff": "Défilement horizontal débloqué",
    "pageMove": "Faire glisser pour déplacer cette page", "pageDelete": "Supprimer cette page", "pageAbove": "Ajouter une page au-dessus", "pageBelow": "Ajouter une page en dessous", "tPageMoved": "Page déplacée",
    "hlSheet": "Centrer la feuille", "hlLatex": "Centrer les pages LaTeX", "hlBoth": "Centrer les deux", "hlOff": "Déverrouiller le défilement horizontal", "latexTag": "LaTeX", "latexStale": "Modifiée : exportez à nouveau pour mettre à jour",
    "copy": "Copier", "mCopy": "Copier", "mPaste": "Coller", "tCopied": "Copié : collez-le dans n’importe quelle app, ou ici", "tCopiedHere": "Copié : collez-le ici avec Ctrl V", "tCut": "Coupé",
    "tCopiedBoard": "Une image du tableau est dans le presse-papiers", "tCopyFail": "Ce navigateur n’autorise pas la copie ici", "tPasted": "Collé", "tPasteKeys": "Appuyez sur Ctrl V (Cmd V sur Mac) pour coller",
    "nLatex": "L’IA (votre propre clé) lit chaque page et l’écrit en LaTeX. Les pages inchangées depuis la dernière fois sont réutilisées.", "latexOut": "Sortie", "latexTex": "Fichier .tex", "latexBoth": "Les deux",
    "latexNotePdf": "Le PDF est compilé par le service LaTeX gratuit de YtoTech, qui ne reçoit que le texte LaTeX et les images de la feuille. Ses pages s’affichent ensuite à côté de la feuille.",
    "latexNoteTex": "La source LaTeX, à compiler vous-même (dans Overleaf, par exemple). Ouvrir depuis… en restaure la feuille.",
    "latexReading": "Lecture de la page {n} sur {t}…", "latexCompiling": "Compilation…", "latexShowing": "Mise en place des pages…",
    "tLatexOffline": "Le service LaTeX est injoignable", "tLatexFail": "LaTeX n’a pas pu le compiler : {e}", "latexSaveTex": "Enregistrer le .tex", "tLatexDone": "LaTeX prêt : {r} page(s) lue(s), {k} réutilisée(s)"});
  Object.assign(D.it, {"tInkLight": "L’inchiostro nero è diventato bianco per vedersi sulla lavagna scura", "tInkDark": "L’inchiostro bianco è diventato nero per vedersi sulla lavagna chiara",
    "hLock": "Blocca lo scorrimento laterale", "tHLockOn": "Scorrimento laterale bloccato: il foglio resta al centro", "tHLockOff": "Scorrimento laterale sbloccato",
    "pageMove": "Trascina per spostare questa pagina", "pageDelete": "Elimina questa pagina", "pageAbove": "Aggiungi una pagina sopra", "pageBelow": "Aggiungi una pagina sotto", "tPageMoved": "Pagina spostata",
    "hlSheet": "Centra il foglio", "hlLatex": "Centra le pagine LaTeX", "hlBoth": "Centra entrambi", "hlOff": "Sblocca lo scorrimento laterale", "latexTag": "LaTeX", "latexStale": "Modificata: esporta di nuovo per aggiornare",
    "copy": "Copia", "mCopy": "Copia", "mPaste": "Incolla", "tCopied": "Copiato: incollalo in qualsiasi app, o di nuovo qui", "tCopiedHere": "Copiato: incollalo qui con Ctrl V", "tCut": "Tagliato",
    "tCopiedBoard": "Un’immagine della lavagna è negli appunti", "tCopyFail": "Questo browser non consente di copiare qui", "tPasted": "Incollato", "tPasteKeys": "Premi Ctrl V (Cmd V su Mac) per incollare",
    "nLatex": "L’IA (la tua chiave) legge ogni pagina e la scrive in LaTeX. Le pagine non cambiate dall’ultima volta vengono riutilizzate.", "latexOut": "Uscita", "latexTex": "File .tex", "latexBoth": "Entrambi",
    "latexNotePdf": "Il PDF è compilato dal servizio LaTeX gratuito di YtoTech, che riceve solo il testo LaTeX e le immagini sul foglio. Le sue pagine appaiono poi accanto al foglio.",
    "latexNoteTex": "Il sorgente LaTeX, da compilare tu (in Overleaf, per esempio). Apri da… ne riporta il foglio.",
    "latexReading": "Lettura della pagina {n} di {t}…", "latexCompiling": "Compilazione…", "latexShowing": "Disposizione delle pagine…",
    "tLatexOffline": "Il servizio LaTeX non è raggiungibile", "tLatexFail": "LaTeX non è riuscito a compilarlo: {e}", "latexSaveTex": "Salva .tex", "tLatexDone": "LaTeX pronto: {r} pagine lette, {k} riutilizzate"});
  Object.assign(D.es, {"tInkLight": "La tinta negra pasó a blanca para verse en la pizarra oscura", "tInkDark": "La tinta blanca pasó a negra para verse en la pizarra clara",
    "hLock": "Bloquear el desplazamiento lateral", "tHLockOn": "Desplazamiento lateral bloqueado: la hoja queda en el centro", "tHLockOff": "Desplazamiento lateral desbloqueado",
    "pageMove": "Arrastra para mover esta página", "pageDelete": "Eliminar esta página", "pageAbove": "Añadir una página encima", "pageBelow": "Añadir una página debajo", "tPageMoved": "Página movida",
    "hlSheet": "Centrar la hoja", "hlLatex": "Centrar las páginas LaTeX", "hlBoth": "Centrar ambas", "hlOff": "Desbloquear el desplazamiento lateral", "latexTag": "LaTeX", "latexStale": "Modificada: exporta de nuevo para actualizar",
    "copy": "Copiar", "mCopy": "Copiar", "mPaste": "Pegar", "tCopied": "Copiado: pégalo en cualquier app o aquí de nuevo", "tCopiedHere": "Copiado: pégalo aquí con Ctrl V", "tCut": "Cortado",
    "tCopiedBoard": "Hay una imagen de la pizarra en el portapapeles", "tCopyFail": "Este navegador no permite copiar aquí", "tPasted": "Pegado", "tPasteKeys": "Pulsa Ctrl V (Cmd V en Mac) para pegar",
    "nLatex": "La IA (tu propia clave) lee cada página y la escribe en LaTeX. Las páginas sin cambios desde la última vez se reutilizan.", "latexOut": "Salida", "latexTex": "Archivo .tex", "latexBoth": "Ambos",
    "latexNotePdf": "El PDF lo compila el servicio LaTeX gratuito de YtoTech, que solo recibe el texto LaTeX y las imágenes de la hoja. Después sus páginas aparecen junto a la hoja.",
    "latexNoteTex": "El código LaTeX, para compilarlo tú (en Overleaf, por ejemplo). Abrir desde… recupera la hoja a partir de él.",
    "latexReading": "Leyendo la página {n} de {t}…", "latexCompiling": "Compilando…", "latexShowing": "Colocando las páginas…",
    "tLatexOffline": "No se pudo contactar con el servicio LaTeX", "tLatexFail": "LaTeX no pudo compilarlo: {e}", "latexSaveTex": "Guardar .tex", "tLatexDone": "LaTeX listo: {r} página(s) leída(s), {k} reutilizada(s)"});
  Object.assign(D.pt, {"tInkLight": "A tinta preta virou branca para aparecer no quadro escuro", "tInkDark": "A tinta branca virou preta para aparecer no quadro claro",
    "hLock": "Travar a rolagem lateral", "tHLockOn": "Rolagem lateral travada: a folha fica no centro", "tHLockOff": "Rolagem lateral destravada",
    "pageMove": "Arraste para mover esta página", "pageDelete": "Apagar esta página", "pageAbove": "Adicionar uma página acima", "pageBelow": "Adicionar uma página abaixo", "tPageMoved": "Página movida",
    "hlSheet": "Centrar a folha", "hlLatex": "Centrar as páginas LaTeX", "hlBoth": "Centrar ambas", "hlOff": "Desbloquear a rolagem lateral", "latexTag": "LaTeX", "latexStale": "Alterada: exporte de novo para atualizar",
    "copy": "Copiar", "mCopy": "Copiar", "mPaste": "Colar", "tCopied": "Copiado: cole em qualquer app ou aqui de novo", "tCopiedHere": "Copiado: cole aqui com Ctrl V", "tCut": "Recortado",
    "tCopiedBoard": "Uma imagem do quadro está na área de transferência", "tCopyFail": "Este navegador não permite copiar aqui", "tPasted": "Colado", "tPasteKeys": "Pressione Ctrl V (Cmd V no Mac) para colar",
    "nLatex": "A IA (sua própria chave) lê cada página e a escreve em LaTeX. Páginas sem alterações desde a última vez são reaproveitadas.", "latexOut": "Saída", "latexTex": "Arquivo .tex", "latexBoth": "Ambos",
    "latexNotePdf": "O PDF é compilado pelo serviço LaTeX gratuito da YtoTech, que recebe apenas o texto LaTeX e as imagens da folha. Depois, suas páginas aparecem ao lado da folha.",
    "latexNoteTex": "O código LaTeX, para você compilar (no Overleaf, por exemplo). Abrir de… traz a folha de volta a partir dele.",
    "latexReading": "Lendo a página {n} de {t}…", "latexCompiling": "Compilando…", "latexShowing": "Organizando as páginas…",
    "tLatexOffline": "Não foi possível acessar o serviço LaTeX", "tLatexFail": "O LaTeX não conseguiu compilar: {e}", "latexSaveTex": "Salvar .tex", "tLatexDone": "LaTeX pronto: {r} página(s) lida(s), {k} reaproveitada(s)"});
  Object.assign(D.ru, {"tInkLight": "Чёрные чернила стали белыми, чтобы их было видно на тёмной доске", "tInkDark": "Белые чернила стали чёрными, чтобы их было видно на светлой доске",
    "hLock": "Запретить прокрутку вбок", "tHLockOn": "Прокрутка вбок запрещена: лист остаётся посередине", "tHLockOff": "Прокрутка вбок разрешена",
    "pageMove": "Перетащите, чтобы переместить страницу", "pageDelete": "Удалить эту страницу", "pageAbove": "Добавить страницу выше", "pageBelow": "Добавить страницу ниже", "tPageMoved": "Страница перемещена",
    "hlSheet": "Лист по центру", "hlLatex": "Страницы LaTeX по центру", "hlBoth": "Оба по центру", "hlOff": "Разблокировать прокрутку вбок", "latexTag": "LaTeX", "latexStale": "Изменено: экспортируйте снова, чтобы обновить",
    "copy": "Копировать", "mCopy": "Копировать", "mPaste": "Вставить", "tCopied": "Скопировано: вставьте в любое приложение или обратно сюда", "tCopiedHere": "Скопировано: вставьте сюда через Ctrl V", "tCut": "Вырезано",
    "tCopiedBoard": "Изображение доски в буфере обмена", "tCopyFail": "Этот браузер не разрешает копирование здесь", "tPasted": "Вставлено", "tPasteKeys": "Нажмите Ctrl V (Cmd V на Mac), чтобы вставить",
    "nLatex": "ИИ (ваш собственный ключ) читает каждую страницу и записывает её в LaTeX. Страницы, не изменившиеся с прошлого раза, используются повторно.", "latexOut": "Результат", "latexTex": "Файл .tex", "latexBoth": "Оба",
    "latexNotePdf": "PDF собирает бесплатный сервис LaTeX от YtoTech, который получает только текст LaTeX и изображения с листа. Затем его страницы показываются рядом с листом.",
    "latexNoteTex": "Исходник LaTeX, чтобы собрать его самостоятельно (например, в Overleaf). «Открыть из…» вернёт из него лист.",
    "latexReading": "Чтение страницы {n} из {t}…", "latexCompiling": "Сборка…", "latexShowing": "Раскладка страниц…",
    "tLatexOffline": "Сервис LaTeX недоступен", "tLatexFail": "LaTeX не смог это собрать: {e}", "latexSaveTex": "Сохранить .tex", "tLatexDone": "LaTeX готов: прочитано страниц: {r}, повторно использовано: {k}"});
  Object.assign(D.uk, {"tInkLight": "Чорне чорнило стало білим, щоб його було видно на темній дошці", "tInkDark": "Біле чорнило стало чорним, щоб його було видно на світлій дошці",
    "hLock": "Заборонити прокручування вбік", "tHLockOn": "Прокручування вбік заборонено: аркуш залишається посередині", "tHLockOff": "Прокручування вбік дозволено",
    "pageMove": "Перетягніть, щоб перемістити сторінку", "pageDelete": "Видалити цю сторінку", "pageAbove": "Додати сторінку вище", "pageBelow": "Додати сторінку нижче", "tPageMoved": "Сторінку переміщено",
    "hlSheet": "Аркуш по центру", "hlLatex": "Сторінки LaTeX по центру", "hlBoth": "Обидва по центру", "hlOff": "Розблокувати прокручування вбік", "latexTag": "LaTeX", "latexStale": "Змінено: експортуйте знову, щоб оновити",
    "copy": "Копіювати", "mCopy": "Копіювати", "mPaste": "Вставити", "tCopied": "Скопійовано: вставте в будь-який застосунок або назад сюди", "tCopiedHere": "Скопійовано: вставте сюди через Ctrl V", "tCut": "Вирізано",
    "tCopiedBoard": "Зображення дошки в буфері обміну", "tCopyFail": "Цей браузер не дозволяє копіювати тут", "tPasted": "Вставлено", "tPasteKeys": "Натисніть Ctrl V (Cmd V на Mac), щоб вставити",
    "nLatex": "ШІ (ваш власний ключ) читає кожну сторінку й записує її в LaTeX. Сторінки, що не змінилися з минулого разу, використовуються повторно.", "latexOut": "Результат", "latexTex": "Файл .tex", "latexBoth": "Обидва",
    "latexNotePdf": "PDF збирає безкоштовний сервіс LaTeX від YtoTech, який отримує лише текст LaTeX і зображення з аркуша. Потім його сторінки показуються поруч з аркушем.",
    "latexNoteTex": "Вихідний код LaTeX, щоб зібрати його самостійно (наприклад, в Overleaf). «Відкрити з…» поверне з нього аркуш.",
    "latexReading": "Читання сторінки {n} з {t}…", "latexCompiling": "Збирання…", "latexShowing": "Розкладання сторінок…",
    "tLatexOffline": "Сервіс LaTeX недоступний", "tLatexFail": "LaTeX не зміг це зібрати: {e}", "latexSaveTex": "Зберегти .tex", "tLatexDone": "LaTeX готовий: прочитано сторінок: {r}, повторно використано: {k}"});
  Object.assign(D.tr, {"tInkLight": "Siyah mürekkep koyu tahtada görünsün diye beyaz oldu", "tInkDark": "Beyaz mürekkep açık tahtada görünsün diye siyah oldu",
    "hLock": "Yana kaydırmayı kilitle", "tHLockOn": "Yana kaydırma kilitli: sayfa ortada kalır", "tHLockOff": "Yana kaydırma kilidi açıldı",
    "pageMove": "Bu sayfayı taşımak için sürükleyin", "pageDelete": "Bu sayfayı sil", "pageAbove": "Üstüne sayfa ekle", "pageBelow": "Altına sayfa ekle", "tPageMoved": "Sayfa taşındı",
    "hlSheet": "Sayfayı ortala", "hlLatex": "LaTeX sayfalarını ortala", "hlBoth": "İkisini de ortala", "hlOff": "Yatay kaydırma kilidini aç", "latexTag": "LaTeX", "latexStale": "Değişti: güncellemek için yeniden dışa aktarın",
    "copy": "Kopyala", "mCopy": "Kopyala", "mPaste": "Yapıştır", "tCopied": "Kopyalandı: herhangi bir uygulamaya veya buraya yapıştırın", "tCopiedHere": "Kopyalandı: buraya Ctrl V ile yapıştırın", "tCut": "Kesildi",
    "tCopiedBoard": "Tahtanın bir resmi panoda", "tCopyFail": "Bu tarayıcı burada kopyalamaya izin vermiyor", "tPasted": "Yapıştırıldı", "tPasteKeys": "Yapıştırmak için Ctrl V'ye (Mac'te Cmd V) basın",
    "nLatex": "Yapay zekâ (kendi anahtarınız) her sayfayı okur ve LaTeX olarak yazar. Son seferden beri değişmeyen sayfalar yeniden kullanılır.", "latexOut": "Çıktı", "latexTex": ".tex dosyası", "latexBoth": "İkisi de",
    "latexNotePdf": "PDF, yalnızca LaTeX metnini ve sayfadaki resimleri alan ücretsiz YtoTech LaTeX hizmeti tarafından derlenir. Ardından sayfaları sayfanın yanında görünür.",
    "latexNoteTex": "Kendiniz derlemeniz için LaTeX kaynağı (örneğin Overleaf'te). Şuradan aç… sayfayı ondan geri getirir.",
    "latexReading": "Sayfa {n}/{t} okunuyor…", "latexCompiling": "Derleniyor…", "latexShowing": "Sayfalar yerleştiriliyor…",
    "tLatexOffline": "LaTeX hizmetine ulaşılamadı", "tLatexFail": "LaTeX bunu derleyemedi: {e}", "latexSaveTex": ".tex kaydet", "tLatexDone": "LaTeX hazır: {r} sayfa okundu, {k} yeniden kullanıldı"});
  Object.assign(D.zh, {"tInkLight": "黑色墨迹已变为白色，以便在深色白板上看清", "tInkDark": "白色墨迹已变为黑色，以便在浅色白板上看清",
    "hLock": "锁定横向滚动", "tHLockOn": "横向滚动已锁定：页面保持居中", "tHLockOff": "横向滚动已解锁",
    "pageMove": "拖动以移动此页", "pageDelete": "删除此页", "pageAbove": "在上方添加一页", "pageBelow": "在下方添加一页", "tPageMoved": "页面已移动",
    "hlSheet": "居中显示纸张", "hlLatex": "居中显示 LaTeX 页面", "hlBoth": "两者都居中", "hlOff": "解除横向滚动锁定", "latexTag": "LaTeX", "latexStale": "已更改：重新导出以更新",
    "copy": "复制", "mCopy": "复制", "mPaste": "粘贴", "tCopied": "已复制：可粘贴到任何应用，或粘贴回这里", "tCopiedHere": "已复制：在这里按 Ctrl V 粘贴", "tCut": "已剪切",
    "tCopiedBoard": "白板的图片已在剪贴板上", "tCopyFail": "此浏览器不允许在这里复制", "tPasted": "已粘贴", "tPasteKeys": "按 Ctrl V（Mac 上为 Cmd V）粘贴",
    "nLatex": "AI（你自己的密钥）读取每一页并写成 LaTeX。自上次以来未更改的页面会被重复使用。", "latexOut": "输出", "latexTex": ".tex 文件", "latexBoth": "两者",
    "latexNotePdf": "PDF 由 YtoTech 的免费 LaTeX 服务编译，该服务只接收 LaTeX 文本和纸页上的图片。之后其页面会显示在纸页旁边。",
    "latexNoteTex": "LaTeX 源代码，可自行编译（例如在 Overleaf 中）。用“从…打开”可从中恢复纸页。",
    "latexReading": "正在读取第 {n} 页，共 {t} 页…", "latexCompiling": "正在编译…", "latexShowing": "正在排列页面…",
    "tLatexOffline": "无法连接 LaTeX 服务", "tLatexFail": "LaTeX 无法编译：{e}", "latexSaveTex": "保存 .tex", "tLatexDone": "LaTeX 已完成：读取 {r} 页，重复使用 {k} 页"});
  Object.assign(D.ja, {"tInkLight": "暗いボードで見えるよう、黒のインクを白にしました", "tInkDark": "明るいボードで見えるよう、白のインクを黒にしました",
    "hLock": "横スクロールをロック", "tHLockOn": "横スクロールをロックしました：用紙は中央に固定されます", "tHLockOff": "横スクロールのロックを解除しました",
    "pageMove": "ドラッグしてこのページを移動", "pageDelete": "このページを削除", "pageAbove": "上にページを追加", "pageBelow": "下にページを追加", "tPageMoved": "ページを移動しました",
    "hlSheet": "シートを中央に", "hlLatex": "LaTeX ページを中央に", "hlBoth": "両方を中央に", "hlOff": "横スクロールのロックを解除", "latexTag": "LaTeX", "latexStale": "変更あり：もう一度書き出すと更新されます",
    "copy": "コピー", "mCopy": "コピー", "mPaste": "貼り付け", "tCopied": "コピーしました：どのアプリにも、ここにも貼り付けられます", "tCopiedHere": "コピーしました：ここで Ctrl V で貼り付けられます", "tCut": "切り取りました",
    "tCopiedBoard": "ボードの画像をクリップボードにコピーしました", "tCopyFail": "このブラウザーではここでコピーできません", "tPasted": "貼り付けました", "tPasteKeys": "Ctrl V（Mac では Cmd V）で貼り付けます",
    "nLatex": "AI（自分のキー）が各ページを読み取り、LaTeX で書き出します。前回から変わっていないページは再利用されます。", "latexOut": "出力", "latexTex": ".tex ファイル", "latexBoth": "両方",
    "latexNotePdf": "PDF は YtoTech の無料 LaTeX サービスでコンパイルされます。送られるのは LaTeX のテキストと用紙上の画像だけです。その後、ページが用紙の横に表示されます。",
    "latexNoteTex": "自分でコンパイルするための LaTeX ソース（Overleaf など）。「ファイルから開く…」で用紙を復元できます。",
    "latexReading": "{t} ページ中 {n} ページ目を読み取り中…", "latexCompiling": "コンパイル中…", "latexShowing": "ページを並べています…",
    "tLatexOffline": "LaTeX サービスに接続できません", "tLatexFail": "LaTeX でコンパイルできませんでした：{e}", "latexSaveTex": ".tex を保存", "tLatexDone": "LaTeX 完了：{r} ページ読み取り、{k} ページ再利用"});
  Object.assign(D.ar, {"tInkLight": "صار الحبر الأسود أبيض ليظهر على اللوح الداكن", "tInkDark": "صار الحبر الأبيض أسود ليظهر على اللوح الفاتح",
    "hLock": "قفل التمرير الجانبي", "tHLockOn": "التمرير الجانبي مقفل: تبقى الورقة في المنتصف", "tHLockOff": "أُلغي قفل التمرير الجانبي",
    "pageMove": "اسحب لنقل هذه الصفحة", "pageDelete": "حذف هذه الصفحة", "pageAbove": "إضافة صفحة فوقها", "pageBelow": "إضافة صفحة تحتها", "tPageMoved": "نُقلت الصفحة",
    "hlSheet": "توسيط الورقة", "hlLatex": "توسيط صفحات LaTeX", "hlBoth": "توسيط الاثنين", "hlOff": "إلغاء قفل التمرير الأفقي", "latexTag": "LaTeX", "latexStale": "تغيّرت: صدّر مرة أخرى للتحديث",
    "copy": "نسخ", "mCopy": "نسخ", "mPaste": "لصق", "tCopied": "نُسخ: الصقه في أي تطبيق أو هنا مرة أخرى", "tCopiedHere": "نُسخ: الصقه هنا بـ Ctrl V", "tCut": "قُصّ",
    "tCopiedBoard": "صورة اللوح في الحافظة", "tCopyFail": "هذا المتصفح لا يسمح بالنسخ هنا", "tPasted": "لُصق", "tPasteKeys": "اضغط Ctrl V (أو Cmd V على Mac) للّصق",
    "nLatex": "يقرأ الذكاء الاصطناعي (بمفتاحك الخاص) كل صفحة ويكتبها بلغة LaTeX. تُعاد الاستفادة من الصفحات التي لم تتغير منذ المرة الأخيرة.", "latexOut": "الناتج", "latexTex": "ملف ‎.tex", "latexBoth": "كلاهما",
    "latexNotePdf": "تُترجم خدمة LaTeX المجانية من YtoTech ملف PDF، ولا تتلقى إلا نص LaTeX والصور الموجودة على الورقة. ثم تظهر صفحاته بجانب الورقة.",
    "latexNoteTex": "مصدر LaTeX لتترجمه بنفسك (في Overleaf مثلًا). «فتح من…» يعيد الورقة منه.",
    "latexReading": "قراءة الصفحة {n} من {t}…", "latexCompiling": "جارٍ الترجمة…", "latexShowing": "ترتيب الصفحات…",
    "tLatexOffline": "تعذّر الوصول إلى خدمة LaTeX", "tLatexFail": "تعذّر على LaTeX ترجمته: {e}", "latexSaveTex": "حفظ ‎.tex", "tLatexDone": "LaTeX جاهز: قُرئت {r} صفحة، وأُعيد استخدام {k}"});
  Object.assign(D.hi, {"tInkLight": "गहरे बोर्ड पर दिखने के लिए काली स्याही सफ़ेद हो गई", "tInkDark": "हल्के बोर्ड पर दिखने के लिए सफ़ेद स्याही काली हो गई",
    "hLock": "बगल में स्क्रॉल करना लॉक करें", "tHLockOn": "बगल में स्क्रॉल लॉक: शीट बीच में रहती है", "tHLockOff": "बगल में स्क्रॉल अनलॉक",
    "pageMove": "यह पेज खिसकाने के लिए खींचें", "pageDelete": "यह पेज हटाएँ", "pageAbove": "ऊपर एक पेज जोड़ें", "pageBelow": "नीचे एक पेज जोड़ें", "tPageMoved": "पेज खिसकाया गया",
    "hlSheet": "शीट को बीच में रखें", "hlLatex": "LaTeX पेज बीच में रखें", "hlBoth": "दोनों को बीच में रखें", "hlOff": "बग़ल की स्क्रॉलिंग अनलॉक करें", "latexTag": "LaTeX", "latexStale": "बदला गया: अपडेट करने के लिए फिर से एक्सपोर्ट करें",
    "copy": "कॉपी", "mCopy": "कॉपी", "mPaste": "पेस्ट", "tCopied": "कॉपी हुआ: किसी भी ऐप में या यहाँ वापस पेस्ट करें", "tCopiedHere": "कॉपी हुआ: यहाँ Ctrl V से पेस्ट करें", "tCut": "काटा गया",
    "tCopiedBoard": "बोर्ड की तस्वीर क्लिपबोर्ड पर है", "tCopyFail": "यह ब्राउज़र यहाँ कॉपी करने नहीं देता", "tPasted": "पेस्ट हुआ", "tPasteKeys": "पेस्ट करने के लिए Ctrl V (Mac पर Cmd V) दबाएँ",
    "nLatex": "AI (आपकी अपनी कुंजी) हर पेज पढ़ता है और उसे LaTeX में लिखता है। पिछली बार से न बदले पेज दोबारा इस्तेमाल होते हैं।", "latexOut": "आउटपुट", "latexTex": ".tex फ़ाइल", "latexBoth": "दोनों",
    "latexNotePdf": "PDF को YtoTech की मुफ़्त LaTeX सेवा कंपाइल करती है, जिसे केवल LaTeX टेक्स्ट और शीट पर मौजूद चित्र मिलते हैं। फिर उसके पेज शीट के बगल में दिखते हैं।",
    "latexNoteTex": "LaTeX सोर्स, ख़ुद कंपाइल करने के लिए (जैसे Overleaf में)। «यहाँ से खोलें…» उससे शीट वापस लाता है।",
    "latexReading": "{t} में से पेज {n} पढ़ा जा रहा है…", "latexCompiling": "कंपाइल हो रहा है…", "latexShowing": "पेज सजाए जा रहे हैं…",
    "tLatexOffline": "LaTeX सेवा तक नहीं पहुँच सके", "tLatexFail": "LaTeX इसे कंपाइल नहीं कर सका: {e}", "latexSaveTex": ".tex सहेजें", "tLatexDone": "LaTeX तैयार: {r} पेज पढ़े, {k} दोबारा इस्तेमाल हुए"});

  /* The best supported language for this device's preferences. */
  WB.systemLang = function () {
    for (const l of navigator.languages || [navigator.language || 'en']) {
      const code = String(l).toLowerCase().split('-')[0];
      if (D[code]) return code;
    }
    return 'en';
  };
  WB.setLang = function (code) { lang = D[code] ? code : 'en'; return lang; };
  WB.lang = () => lang;
  WB.t = function (key, vars) {
    const s = (D[lang] && D[lang][key]) || D.en[key] || key;
    return vars ? s.replace(/\{(\w+)\}/g, (_, n) => (n in vars ? vars[n] : '')) : s;
  };

  /* Fill every element that carries a translation key:
       data-i18n="key"        -> text
       data-i18n-label="key"  -> aria-label
       data-i18n-title="key"  -> tooltip (plus the shortcut in data-keys, if any) */
  WB.localize = function (root) {
    root = root || document;
    root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = WB.t(el.dataset.i18n); });
    root.querySelectorAll('[data-i18n-label]').forEach((el) => { el.setAttribute('aria-label', WB.t(el.dataset.i18nLabel)); });
    root.querySelectorAll('[data-i18n-ph]').forEach((el) => { el.placeholder = WB.t(el.dataset.i18nPh); });
    root.querySelectorAll('[data-i18n-title]').forEach((el) => {
      el.title = WB.t(el.dataset.i18nTitle) + (el.dataset.keys ? ` (${el.dataset.keys})` : '');
    });
    document.documentElement.lang = lang;
    const rtl = lang === 'ar';
    document.querySelectorAll('.sheet, .menu, #toast, #sel-bar, #buddy-panel').forEach((el) => { el.dir = rtl ? 'rtl' : 'ltr'; });
  };
})();
