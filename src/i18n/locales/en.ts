export const en = {
  common: {
    save: "Save",
    cancel: "Cancel",
    edit: "Edit",
    delete: "Delete",
    remove: "Remove",
    copy: "Copy",
    download: "Download",
    confirm: "Confirm",
    reset: "Reset",
    import: "Import",
    export: "Export",
    add: "Add",
    update: "Update",
    done: "Done",
    apply: "Apply",
    search: "Search...",
    noMatches: "Nothing matches the search.",
    clickAgain: "Click again",
    lastEdited: "Edited {{date}}",
    origin: "Created with {{system}}",
  },
  header: {
    title: "RAGold",
    importTooltip: "Add annotations and documents from a zip file to the current project",
    importConfirm:
      "Import {{annotations}} annotation(s) and {{documents}} document(s) from the archive?",
    importMerge:
      "Records with the same id are replaced unless the local one was edited later, and a document keeps its file.",
    importAdopt: 'The empty field {{field}} is filled with "{{value}}".',
    exportTooltip: "Export annotations and documents as zip",
    exportDisabledMeta: "Author and project must be filled in",
    exportDisabledEmpty: "No annotations available",
    resetTooltip: "Reset the app to its initial state",
    importSuccess:
      "Import complete. Annotations: {{annotations.added}} added, {{annotations.updated}} updated, {{annotations.skipped}} kept as edited here later. Documents: {{documents.added}} added, {{documents.updated}} updated, {{documents.skipped}} kept as edited here later.",
    importConflicts:
      "These documents were left out, since their file differs from the local document with the same id: {{names}}",
    importError: "Import failed: {{message}}",
    exportUnsavedWarning: "There are unsaved form changes that won't be included in this export.",
    exportSuccess: "Export complete.",
    exportMissingFiles:
      "Export complete, but the files of these documents are missing and were left out: {{names}}",
    exportError: "Export failed: {{message}}",
  },
  metadata: {
    author: "Author",
    authorPlaceholder: "Name of the annotator",
    project: "Project",
    projectPlaceholder: "Project name",
    notes: "Notes (optional)",
    notesPlaceholder: "Optional notes about this dataset...",
    language: "Content language (optional)",
    languagePlaceholder: "Language tag such as en, de, or en-US",
    languageInvalid: "Enter a language tag such as en, de, or en-US.",
    metadata: "Metadata",
  },
  tabs: {
    annotations: "Annotations ({{count}})",
    documents: "Documents ({{count}})",
    guide: "Guide",
  },
  form: {
    unsavedChangesTitle: "Unsaved Changes",
    unsavedChanges: "There are unsaved changes that will be lost. Do you want to continue?",
    validationError: "Please check the highlighted fields.",
    required: "Please fill in this field.",
    invalidFormat: "This value does not have the expected format.",
  },
  issues: {
    invalid: "Invalid value ({{detail}})",
    keyFactNotInResponse: "This key fact no longer appears in the answer.",
    keyFactDuplicate: "This key fact appears twice.",
    documentMissing: "The document of this passage was deleted.",
    locationOrder: "The location ends before it starts.",
  },
  errors: {
    archiveTooLarge: "The archive exceeds the limit of {{max}} MB for transfers from other apps.",
    archiveUnreadable: "The file is not a readable RAGold archive.",
    dataMissing: "The archive contains no annotations.json.",
    versionUnsupported:
      "The archive has format version {{version}}, but RAGold reads only version {{supported}}.",
    fileMissing: 'The file of "{{name}}" is missing.',
    fileMismatch: 'The file of "{{name}}" does not match its size or checksum.',
    fileTooLarge: '"{{name}}" exceeds the {{max}} MB size limit.',
    documentInvalid:
      "Passages refer to invalid documents. Export the invalid records to keep them, then remove them.",
  },
  questionTypes: {
    simple: {
      label: "A single fact",
      description: "When was the plant in Hamburg opened?",
    },
    simple_w_condition: {
      label: "A single fact under a condition",
      description: "What did the annual maintenance cost in 2023?",
    },
    comparison: {
      label: "Comparing two things",
      description: "Which of the two pumps uses less energy?",
    },
    aggregation: {
      label: "Counting or summing across several places",
      description: "How many sites does the company operate in Germany?",
    },
    set: {
      label: "Listing everything that matches",
      description: "Which departments take part in the pilot project?",
    },
    "multi-hop": {
      label: "Connecting several facts in sequence",
      description: "Who leads the department responsible for the pilot project?",
    },
    "post-processing": {
      label: "Calculating or transforming what was found",
      description: "How many days are left until the contract ends?",
    },
    false_premise: {
      label: "The question assumes something wrong",
      description: "Why was the pilot project stopped? (It never was.)",
    },
  },
  answerabilities: {
    answerable: {
      label: "Fully answerable",
      description: "The documents contain everything needed for a complete answer.",
    },
    partial: {
      label: "Partly answerable",
      description: "The documents answer only some parts of the question.",
    },
    unanswerable: {
      label: "Not answerable",
      description: "The documents do not contain the answer. The ideal answer should say so.",
    },
  },
  passageGrades: {
    needed: {
      label: "Needed",
      description: "Required to answer the question.",
    },
    helpful: {
      label: "Helpful",
      description: "Adds useful context but is not required.",
    },
    irrelevant: {
      label: "Irrelevant",
      description: "Does not help to answer the question.",
    },
    misleading: {
      label: "Misleading",
      description: "Looks relevant but would lead to a wrong answer.",
    },
  },
  keyFactImportances: {
    must: {
      label: "Must mention",
      description: "An answer without this fact is incomplete.",
    },
    nice: {
      label: "Nice to mention",
      description: "Improves the answer but is optional.",
    },
  },
  hints: {
    unanswerableWithNeeded:
      "The question is marked as not answerable, but some passages are marked as needed.",
    answerableWithoutNeeded:
      "The question is marked as fully or partly answerable, but no passage is marked as needed yet.",
  },
  transfer: {
    title: "Import from another app",
    description:
      "{{origin}} wants to add {{annotations}} annotation(s) and {{documents}} document(s) to the current project.",
    cancelled: "Import cancelled.",
  },
  annotationManager: {
    titleNew: "New Annotation",
    titleEdit: "Edit Annotation",
    query: "Question",
    queryDescription: "Phrase the question as a user would type it into a chat system.",
    queryPlaceholder: "How do I request vacation in the self-service portal?",
    questionType: "Kind of question",
    questionTypeDescription: "What does it take to answer the question?",
    answerability: "Can the documents answer it?",
    notes: "Notes (optional)",
    notesDescription:
      "Special considerations such as ambiguous terms, time dependencies, or unusual phrasings.",
    notesPlaceholder: "Optional notes...",
    library: "Annotation Library ({{count}})",
    empty: "No annotations yet.",
    emptyHint: "Add an annotation using the form above.",
    showDetails: "Show details",
    hideDetails: "Show less",
    created: "Created",
    updated: "Last updated",
    createSuccess: "Annotation created.",
    updateSuccess: "Annotation updated.",
    deleteSuccess: "Annotation deleted.",
    copySuccess: "Annotation copied to clipboard as JSON.",
    copyError: "Copying to clipboard failed.",
  },
  passages: {
    label: "Passages",
    description:
      "Mark the parts of your documents that matter for the question and grade each one.",
    empty: "No passages yet.",
    add: "Add passages",
    noDocuments:
      "No documents yet. Upload files or add references without a file in the Documents tab.",
    showInDocument: "Show in document",
    deletedDocument: "Deleted document",
    noLocation: "No location",
    added: "Passage added.",
    updated: "This passage was already added, its grade has been updated.",
    dialogTitle: "Add passages",
    dialogDescription:
      "Select text in the document, then add it with the button of its grade. Passages you added are highlighted by grade and listed next to the document.",
    document: "Document",
    searchDocuments: "Search documents...",
    noMatch: "No matching document.",
    choosePrompt: "Choose a document to select passages in it.",
    noFileDescription:
      "This document has no file. Enter its passages by hand below, or attach a file in the Documents tab.",
    listDocument: "In this document ({{count}})",
    selectHint: "Select text in the document to add it as a passage.",
    manualTitle: "Enter a passage by hand",
    manualDescription:
      "For files that cannot be shown here, or when selecting does not work, paste the text yourself.",
    manualText: "Passage text",
    manualTextPlaceholder: "Paste the text from the document...",
    manualAdd: "Add passage",
  },
  response: {
    label: "Ideal answer",
    description:
      "Write the answer the chat system should give, then select words in it to mark them as key facts.",
    placeholder: "Answer to the question...",
    emptyHint: "Write the answer first, then mark its key facts.",
    keyFacts: "Key facts",
    keyFactsDescription: "The parts of the answer that a good response has to contain.",
    noKeyFacts: "No key facts yet.",
    staleKeyFact: "No longer part of the answer. Mark it again in the answer and remove this one.",
  },
  matchQualities: {
    exact: {
      label: "Found",
      description: "The passage appears in the document as is.",
    },
    fuzzy: {
      label: "Similar",
      description: "Only a similar text was found in the document. Check the passage.",
    },
    none: {
      label: "Not found",
      description: "The passage does not appear in the document. Check the passage.",
    },
    incomplete: {
      label: "Not found (partially searched)",
      description:
        "The passage does not appear in the searched part of the document, which is too large to be searched completely. Check the passage.",
    },
  },
  location: {
    label: "Location (optional)",
    edit: "Edit location",
    type: "Kind of location",
    from: "From",
    to: "To",
    text: "Heading",
    invalid: "Enter a valid location or choose no location.",
    types: {
      none: "No location",
      page: "Pages",
      line: "Lines",
      heading: "Heading",
    },
  },
  viewer: {
    loading: "Opening document...",
    error: "This document could not be shown. You can still enter passages by hand.",
    page: "page {{from}}",
    pages: "pages {{from}}-{{to}}",
    line: "line {{from}}",
    lines: "lines {{from}}-{{to}}",
    textTruncated: "Showing {{shown}} of {{total}} lines.",
    sheetsTruncated:
      "Only the first {{rows}} rows and {{columns}} columns of each sheet are shown and searched.",
    showMore: "Show more",
    unsupported:
      "This file type cannot be shown here. Open the file, then enter passages by hand below.",
    openFile: "Open file",
    image: "Images cannot be selected. Describe or transcribe the relevant part by hand below.",
    notFound: "The file is missing from this browser.",
  },
  invalid: {
    title: "{{count}} stored record(s) do not match the format",
    description:
      "They are hidden until they are removed. Export the data to keep them, fix them in its annotations.json, and import the archive again.",
    remove: "Remove invalid records",
  },

  errorBoundary: {
    title: "Something went wrong",
    description: "An unexpected error occurred. You can export your data before resetting the app.",
    exportButton: "Export Data",
    exportSuccess: "Data exported successfully.",
    exportFailed: "Export failed.",
    resetButton: "Reset App",
    resetConfirm: "Confirm Reset",
    resetDescription: "Resetting clears all stored data and reloads the app.",
  },
  faq: {
    contact: "Send the exported file to",
  },
  documentManager: {
    titleNew: "Add Documents",
    titleEdit: "Edit Document",
    dropzoneLabel: "Drop files here or click to select",
    dropzoneHint: "Any file type, max {{max}} MB per file. Multiple files supported.",
    dropzoneHintAttach: "Drop a file to attach or click to select.",
    library: "Document Library ({{count}})",
    empty: "No documents yet.",
    emptyHint: "Upload documents using the area above.",
    uploadSuccess: "{{count}} document(s) uploaded.",
    duplicate: '"{{name}}" has the same content as "{{existing}}" and was not added again.',
    saved: "Document saved.",
    created: "Document added.",
    singleFile: "Drop a single file to attach to this document.",
    referenceDescription:
      "Or add a reference without a file, such as a printed source or a web page, whose passages you enter by hand.",
    addReference: "Add reference",
    noFile: "No file",
    deleteSuccess: "Document deleted.",
    deleteTitle: "Delete document?",
    deleteUnused: '"{{name}}" is not used by any passage and will be deleted.',
    deleteUsed:
      '"{{name}}" is used by {{passages}} passage(s) in {{annotations}} annotation(s). Deleting the document also removes these passages.',
    downloadError: "File not found.",
    name: "Name",
    url: "Link (optional)",
    notes: "Notes (optional)",
    notesPlaceholder: "Optional notes about this document...",
    fingerprint: "Fingerprint {{hash}}",
    fingerprintHint: "SHA-256 checksum, identical files have the same fingerprint",
    usage: "Used by {{count}} passage(s)",
  },
};

export type TranslationKeys = typeof en;
