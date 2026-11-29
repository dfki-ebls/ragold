import type { TranslationKeys } from "./en";

export const de: TranslationKeys = {
  common: {
    save: "Speichern",
    cancel: "Abbrechen",
    edit: "Bearbeiten",
    delete: "Löschen",
    remove: "Entfernen",
    copy: "Kopieren",
    download: "Herunterladen",
    confirm: "Bestätigen",
    reset: "Reset",
    import: "Import",
    export: "Export",
    add: "Hinzufügen",
    update: "Aktualisieren",
    done: "Fertig",
    apply: "Übernehmen",
    search: "Suchen...",
    noMatches: "Nichts passt zur Suche.",
    clickAgain: "Nochmal klicken",
    lastEdited: "Bearbeitet {{date}}",
    origin: "Erstellt mit {{system}}",
  },
  header: {
    title: "RAGold",
    importTooltip:
      "Fügt Annotationen und Dokumente aus einer Zip-Datei zum aktuellen Projekt hinzu",
    importConfirm:
      "{{annotations}} Annotation(en) und {{documents}} Dokument(e) aus dem Archiv importieren?",
    importMerge:
      "Einträge mit derselben ID werden ersetzt, außer wenn der hiesige später bearbeitet wurde, und ein Dokument behält seine Datei.",
    importAdopt: 'Das leere Feld {{field}} wird mit "{{value}}" gefüllt.',
    exportTooltip: "Exportiert Annotationen und Dokumente als Zip",
    exportDisabledMeta: "Autor und Projekt müssen ausgefüllt sein",
    exportDisabledEmpty: "Keine Annotationen vorhanden",
    resetTooltip: "Setzt die App auf den Ausgangszustand zurück",
    importSuccess:
      "Import abgeschlossen. Annotationen: {{annotations.added}} hinzugefügt, {{annotations.updated}} aktualisiert, {{annotations.skipped}} beibehalten, da hier später bearbeitet. Dokumente: {{documents.added}} hinzugefügt, {{documents.updated}} aktualisiert, {{documents.skipped}} beibehalten, da hier später bearbeitet.",
    importConflicts:
      "Diese Dokumente wurden ausgelassen, da sich ihre Datei vom hiesigen Dokument mit derselben ID unterscheidet: {{names}}",
    importError: "Import fehlgeschlagen: {{message}}",
    exportUnsavedWarning:
      "Es gibt ungespeicherte Formularänderungen, die nicht im Export enthalten sein werden.",
    exportSuccess: "Export abgeschlossen.",
    exportMissingFiles:
      "Export abgeschlossen, aber die Dateien dieser Dokumente fehlen und wurden ausgelassen: {{names}}",
    exportError: "Export fehlgeschlagen: {{message}}",
  },
  metadata: {
    author: "Autor",
    authorPlaceholder: "Name des Annotators",
    project: "Projekt",
    projectPlaceholder: "Projektname",
    notes: "Anmerkungen (optional)",
    notesPlaceholder: "Optionale Anmerkungen zu diesem Datensatz...",
    language: "Sprache der Inhalte (optional)",
    languagePlaceholder: "Sprachkürzel wie de, en oder de-AT",
    languageInvalid: "Geben Sie ein Sprachkürzel wie de, en oder de-AT ein.",
    metadata: "Metadaten",
  },
  tabs: {
    annotations: "Annotationen ({{count}})",
    documents: "Dokumente ({{count}})",
    guide: "Anleitung",
  },
  form: {
    unsavedChangesTitle: "Ungespeicherte Änderungen",
    unsavedChanges:
      "Es gibt ungespeicherte Änderungen, die verloren gehen. Möchten Sie fortfahren?",
    validationError: "Bitte prüfen Sie die markierten Felder.",
    required: "Bitte füllen Sie dieses Feld aus.",
    invalidFormat: "Dieser Wert hat nicht das erwartete Format.",
  },
  issues: {
    invalid: "Ungültiger Wert ({{detail}})",
    keyFactNotInResponse: "Diese Kernaussage kommt in der Antwort nicht mehr vor.",
    keyFactDuplicate: "Diese Kernaussage kommt doppelt vor.",
    documentMissing: "Das Dokument dieser Passage wurde gelöscht.",
    locationOrder: "Die Fundstelle endet, bevor sie beginnt.",
  },
  errors: {
    archiveTooLarge:
      "Das Archiv überschreitet das Limit von {{max}} MB für Übertragungen aus anderen Apps.",
    archiveUnreadable: "Die Datei ist kein lesbares RAGold-Archiv.",
    dataMissing: "Das Archiv enthält keine annotations.json.",
    versionUnsupported:
      "Das Archiv hat die Formatversion {{version}}, RAGold liest aber nur Version {{supported}}.",
    fileMissing: 'Die Datei von "{{name}}" fehlt.',
    fileMismatch: 'Die Datei von "{{name}}" passt nicht zu ihrer Größe oder Prüfsumme.',
    fileTooLarge: '"{{name}}" überschreitet das Limit von {{max}} MB.',
    documentInvalid:
      "Passagen verweisen auf ungültige Dokumente. Exportieren Sie die ungültigen Einträge, um sie zu behalten, und entfernen Sie sie dann.",
  },
  questionTypes: {
    simple: {
      label: "Ein einzelner Fakt",
      description: "Wann wurde das Werk in Hamburg eröffnet?",
    },
    simple_w_condition: {
      label: "Ein einzelner Fakt unter einer Bedingung",
      description: "Was kostete die jährliche Wartung im Jahr 2023?",
    },
    comparison: {
      label: "Zwei Dinge vergleichen",
      description: "Welche der beiden Pumpen verbraucht weniger Energie?",
    },
    aggregation: {
      label: "Über mehrere Stellen zählen oder summieren",
      description: "Wie viele Standorte betreibt das Unternehmen in Deutschland?",
    },
    set: {
      label: "Alles Zutreffende auflisten",
      description: "Welche Abteilungen nehmen am Pilotprojekt teil?",
    },
    "multi-hop": {
      label: "Mehrere Fakten nacheinander verknüpfen",
      description: "Wer leitet die Abteilung, die für das Pilotprojekt zuständig ist?",
    },
    "post-processing": {
      label: "Gefundenes berechnen oder umformen",
      description: "Wie viele Tage läuft der Vertrag noch?",
    },
    false_premise: {
      label: "Die Frage setzt etwas Falsches voraus",
      description: "Warum wurde das Pilotprojekt eingestellt? (Es wurde nie eingestellt.)",
    },
  },
  answerabilities: {
    answerable: {
      label: "Vollständig beantwortbar",
      description: "Die Dokumente enthalten alles für eine vollständige Antwort.",
    },
    partial: {
      label: "Teilweise beantwortbar",
      description: "Die Dokumente beantworten nur einen Teil der Frage.",
    },
    unanswerable: {
      label: "Nicht beantwortbar",
      description:
        "Die Dokumente enthalten die Antwort nicht. Die ideale Antwort sollte das sagen.",
    },
  },
  passageGrades: {
    needed: {
      label: "Notwendig",
      description: "Wird für die Antwort zwingend gebraucht.",
    },
    helpful: {
      label: "Hilfreich",
      description: "Liefert nützlichen Kontext, ist aber nicht zwingend.",
    },
    irrelevant: {
      label: "Irrelevant",
      description: "Hilft nicht, die Frage zu beantworten.",
    },
    misleading: {
      label: "Irreführend",
      description: "Wirkt relevant, würde aber zu einer falschen Antwort führen.",
    },
  },
  keyFactImportances: {
    must: {
      label: "Muss erwähnt werden",
      description: "Ohne diesen Fakt ist die Antwort unvollständig.",
    },
    nice: {
      label: "Sollte erwähnt werden",
      description: "Verbessert die Antwort, ist aber optional.",
    },
  },
  hints: {
    unanswerableWithNeeded:
      "Die Frage ist als nicht beantwortbar markiert, aber einige Passagen sind als notwendig markiert.",
    answerableWithoutNeeded:
      "Die Frage ist als ganz oder teilweise beantwortbar markiert, aber noch keine Passage ist als notwendig markiert.",
  },
  transfer: {
    title: "Import aus einer anderen Anwendung",
    description:
      "{{origin}} möchte {{annotations}} Annotation(en) und {{documents}} Dokument(e) zum aktuellen Projekt hinzufügen.",
    cancelled: "Import abgebrochen.",
  },
  annotationManager: {
    titleNew: "Neue Annotation",
    titleEdit: "Annotation bearbeiten",
    query: "Frage",
    queryDescription:
      "Formulieren Sie die Frage so, wie ein Nutzer sie in ein Chat-System eingeben würde.",
    queryPlaceholder: "Wie beantrage ich Urlaub im Self-Service-Portal?",
    questionType: "Art der Frage",
    questionTypeDescription: "Was braucht es, um die Frage zu beantworten?",
    answerability: "Können die Dokumente sie beantworten?",
    notes: "Anmerkungen (optional)",
    notesDescription:
      "Besonderheiten wie mehrdeutige Begriffe, Zeitabhängigkeit oder ungewöhnliche Formulierungen.",
    notesPlaceholder: "Optionale Hinweise...",
    library: "Annotationsbibliothek ({{count}})",
    empty: "Noch keine Annotationen vorhanden.",
    emptyHint: "Erstellen Sie über das Formular oben eine Annotation.",
    showDetails: "Details anzeigen",
    hideDetails: "Weniger anzeigen",
    created: "Erstellt",
    updated: "Zuletzt aktualisiert",
    createSuccess: "Annotation erstellt.",
    updateSuccess: "Annotation aktualisiert.",
    deleteSuccess: "Annotation gelöscht.",
    copySuccess: "Annotation als JSON in die Zwischenablage kopiert.",
    copyError: "Kopieren in die Zwischenablage fehlgeschlagen.",
  },
  passages: {
    label: "Passagen",
    description:
      "Markieren Sie die Stellen Ihrer Dokumente, auf die es für die Frage ankommt, und stufen Sie jede ein.",
    empty: "Noch keine Passagen.",
    add: "Passagen hinzufügen",
    noDocuments:
      "Noch keine Dokumente. Laden Sie im Tab Dokumente Dateien hoch oder fügen Sie Verweise ohne Datei hinzu.",
    showInDocument: "Im Dokument zeigen",
    deletedDocument: "Gelöschtes Dokument",
    noLocation: "Ohne Fundstelle",
    added: "Passage hinzugefügt.",
    updated: "Diese Passage war bereits vorhanden, ihre Einstufung wurde aktualisiert.",
    dialogTitle: "Passagen hinzufügen",
    dialogDescription:
      "Markieren Sie Text im Dokument und fügen Sie ihn mit dem Button seiner Einstufung hinzu. Hinzugefügte Passagen sind nach Einstufung hervorgehoben und neben dem Dokument aufgelistet.",
    document: "Dokument",
    searchDocuments: "Dokumente durchsuchen...",
    noMatch: "Kein passendes Dokument.",
    choosePrompt: "Wählen Sie ein Dokument, um darin Passagen zu markieren.",
    noFileDescription:
      "Dieses Dokument hat keine Datei. Geben Sie seine Passagen unten von Hand ein oder hängen Sie im Tab Dokumente eine Datei an.",
    listDocument: "In diesem Dokument ({{count}})",
    selectHint: "Markieren Sie Text im Dokument, um ihn als Passage hinzuzufügen.",
    manualTitle: "Passage von Hand eingeben",
    manualDescription:
      "Für Dateien, die hier nicht angezeigt werden können, oder wenn das Markieren nicht klappt, fügen Sie den Text selbst ein.",
    manualText: "Text der Passage",
    manualTextPlaceholder: "Text aus dem Dokument einfügen...",
    manualAdd: "Passage hinzufügen",
  },
  response: {
    label: "Ideale Antwort",
    description:
      "Schreiben Sie die Antwort, die das Chat-System geben sollte, und markieren Sie dann Wörter darin, um sie als Kernaussagen festzulegen.",
    placeholder: "Antwort auf die Frage...",
    emptyHint: "Schreiben Sie zuerst die Antwort und markieren Sie dann ihre Kernaussagen.",
    keyFacts: "Kernaussagen",
    keyFactsDescription: "Die Teile der Antwort, die eine gute Antwort enthalten muss.",
    noKeyFacts: "Noch keine Kernaussagen.",
    staleKeyFact:
      "Kommt in der Antwort nicht mehr vor. Markieren Sie sie in der Antwort neu und entfernen Sie diese.",
  },
  matchQualities: {
    exact: {
      label: "Gefunden",
      description: "Die Passage steht genau so im Dokument.",
    },
    fuzzy: {
      label: "Ähnlich",
      description: "Im Dokument wurde nur ein ähnlicher Text gefunden. Prüfen Sie die Passage.",
    },
    none: {
      label: "Nicht gefunden",
      description: "Die Passage steht nicht im Dokument. Prüfen Sie die Passage.",
    },
    incomplete: {
      label: "Nicht gefunden (teilweise durchsucht)",
      description:
        "Die Passage steht nicht im durchsuchten Teil des Dokuments, das zu groß ist, um vollständig durchsucht zu werden. Prüfen Sie die Passage.",
    },
  },
  location: {
    label: "Fundstelle (optional)",
    edit: "Fundstelle bearbeiten",
    type: "Art der Fundstelle",
    from: "Von",
    to: "Bis",
    text: "Überschrift",
    invalid: "Geben Sie eine gültige Fundstelle ein oder wählen Sie keine Fundstelle.",
    types: {
      none: "Keine Fundstelle",
      page: "Seiten",
      line: "Zeilen",
      heading: "Überschrift",
    },
  },
  viewer: {
    loading: "Dokument wird geöffnet...",
    error:
      "Dieses Dokument kann nicht angezeigt werden. Sie können Passagen weiterhin von Hand eingeben.",
    page: "Seite {{from}}",
    pages: "Seiten {{from}}-{{to}}",
    line: "Zeile {{from}}",
    lines: "Zeilen {{from}}-{{to}}",
    textTruncated: "{{shown}} von {{total}} Zeilen werden angezeigt.",
    sheetsTruncated:
      "Nur die ersten {{rows}} Zeilen und {{columns}} Spalten jedes Tabellenblatts werden angezeigt und durchsucht.",
    showMore: "Mehr anzeigen",
    unsupported:
      "Dieser Dateityp kann hier nicht angezeigt werden. Öffnen Sie die Datei und geben Sie Passagen unten von Hand ein.",
    openFile: "Datei öffnen",
    image:
      "Bilder können nicht markiert werden. Beschreiben oder übertragen Sie die relevante Stelle unten von Hand.",
    notFound: "Die Datei fehlt in diesem Browser.",
  },
  invalid: {
    title: "{{count}} gespeicherte(r) Eintrag/Einträge entsprechen nicht dem Format",
    description:
      "Sie bleiben ausgeblendet, bis sie entfernt werden. Exportieren Sie die Daten, um sie zu behalten, korrigieren Sie sie in der annotations.json und importieren Sie das Archiv erneut.",
    remove: "Ungültige Einträge entfernen",
  },

  errorBoundary: {
    title: "Etwas ist schiefgelaufen",
    description:
      "Ein unerwarteter Fehler ist aufgetreten. Sie können Ihre Daten exportieren, bevor Sie die App zurücksetzen.",
    exportButton: "Daten exportieren",
    exportSuccess: "Daten erfolgreich exportiert.",
    exportFailed: "Export fehlgeschlagen.",
    resetButton: "App zurücksetzen",
    resetConfirm: "Zurücksetzen bestätigen",
    resetDescription: "Das Zurücksetzen löscht alle gespeicherten Daten und lädt die App neu.",
  },
  faq: {
    contact: "Senden Sie die exportierte Datei an",
  },
  documentManager: {
    titleNew: "Dokumente hinzufügen",
    titleEdit: "Dokument bearbeiten",
    dropzoneLabel: "Dateien hierher ziehen oder klicken zum Auswählen",
    dropzoneHint: "Beliebiger Dateityp, max. {{max}} MB pro Datei. Mehrere Dateien möglich.",
    dropzoneHintAttach: "Datei zum Anhängen hierher ziehen oder klicken zum Auswählen.",
    library: "Dokumentbibliothek ({{count}})",
    empty: "Noch keine Dokumente vorhanden.",
    emptyHint: "Laden Sie Dokumente über den Bereich oben hoch.",
    uploadSuccess: "{{count}} Dokument(e) hochgeladen.",
    duplicate:
      '"{{name}}" hat denselben Inhalt wie "{{existing}}" und wurde nicht erneut hinzugefügt.',
    saved: "Dokument gespeichert.",
    created: "Dokument hinzugefügt.",
    singleFile: "Ziehen Sie eine einzelne Datei hierher, um sie diesem Dokument anzuhängen.",
    referenceDescription:
      "Oder fügen Sie einen Verweis ohne Datei hinzu, etwa eine gedruckte Quelle oder eine Webseite, deren Passagen Sie von Hand eingeben.",
    addReference: "Verweis hinzufügen",
    noFile: "Keine Datei",
    deleteSuccess: "Dokument gelöscht.",
    deleteTitle: "Dokument löschen?",
    deleteUnused: '"{{name}}" wird von keiner Passage verwendet und wird gelöscht.',
    deleteUsed:
      '"{{name}}" wird von {{passages}} Passage(n) in {{annotations}} Annotation(en) verwendet. Beim Löschen des Dokuments werden auch diese Passagen entfernt.',
    downloadError: "Datei nicht gefunden.",
    name: "Name",
    url: "Link (optional)",
    notes: "Anmerkungen (optional)",
    notesPlaceholder: "Optionale Anmerkungen zu diesem Dokument...",
    fingerprint: "Fingerabdruck {{hash}}",
    fingerprintHint: "SHA-256-Prüfsumme, identische Dateien haben denselben Fingerabdruck",
    usage: "Von {{count}} Passage(n) verwendet",
  },
};
