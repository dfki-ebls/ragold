# Anleitung

RAGold erstellt Testbeispiele für RAG-Systeme (Retrieval-Augmented Generation).
Jedes Beispiel besteht aus einer Frage, den eingestuften Passagen Ihrer Dokumente, auf die es ankommt, und der idealen Antwort mit ihren Kernaussagen.
Alles wird in diesem Browser gespeichert, bis Sie die App zurücksetzen, und Änderungen in einem anderen Tab erscheinen sofort.

## Ablauf

1. Füllen Sie oben **Autor** und **Projekt** aus.
   Die optionale **Sprache der Inhalte** ist das Sprachkürzel Ihrer Daten, etwa `de` oder `en-US`.
2. Fügen Sie Ihre Quellen im Tab **Dokumente** hinzu, entweder als Dateien bis 50 MB oder als Verweise ohne Datei, etwa eine gedruckte Quelle oder eine Webseite.
   Eine Datei, deren Inhalt bereits vorhanden ist, wird nicht doppelt hinzugefügt.
   Ein Dokument behält seine Datei, fügen Sie eine neue Fassung einer Datei daher als neues Dokument hinzu.
   Beim Löschen eines Dokuments werden auch die Passagen entfernt, die darauf verweisen.
3. Erstellen Sie Annotationen im Tab **Annotationen**.
   Nichts ist vorausgewählt, daher ist jede Wahl eine bewusste Entscheidung.
4. Klicken Sie in der Kopfzeile auf **Export**, um den Datensatz als Zip-Archiv herunterzuladen.
   Dafür sind ein Autor, ein Projekt und mindestens eine Annotation erforderlich.

Beide Listen zeigen die zuletzt bearbeiteten Einträge zuerst, und jedes Löschen wird zuvor bestätigt.
Ungespeicherte Änderungen in Formularen bleiben beim Wechsel des Tabs erhalten, und beim Abbrechen eines Formulars oder Verlassen der Seite wird vor dem Verwerfen nachgefragt.

### Passagen

Klicken Sie auf **Passagen hinzufügen** und wählen Sie ein Dokument.
PDF-Dateien, Word-Dokumente, Excel-Arbeitsmappen und Textdateien werden direkt angezeigt, eine Arbeitsmappe als eine Tabelle pro Tabellenblatt.
Markieren Sie den relevanten Text und klicken Sie dann über dem Dokument auf die Schaltfläche seiner Einstufung.
Markieren Sie eine vorhandene Passage erneut, ändert sich ihre Einstufung, statt sie doppelt hinzuzufügen.
RAGold merkt sich, wo eine Passage gefunden wurde, etwa die Seiten eines PDFs, die Zeilen einer Textdatei, die nächste Überschrift eines Word-Dokuments oder das Tabellenblatt einer Arbeitsmappe.
Klicken Sie auf die Stecknadel einer Passage, um ihre Fundstelle zu korrigieren.
Jede Passage zeigt, ob RAGold sie in ihrem Dokument findet, auch wenn Zeilenumbrüche, Silbentrennung oder Formatierung abweichen.
Bilder werden ohne Markierung angezeigt, geben Sie ihre Passagen daher mit **Passage von Hand eingeben** ein, und nutzen Sie **Datei öffnen** bei anderen Dateitypen.

### Kernaussagen

Markieren Sie Wörter in der idealen Antwort und klicken Sie dann darunter auf **Muss erwähnt werden** oder **Kann erwähnt werden**.
Kernaussagen müssen wörtlich in der Antwort vorkommen.
Ändern Sie ihren Wortlaut in der Antwort, markieren Sie sie neu und entfernen Sie die veralteten.

## Import, Übernahme und Zurücksetzen

**Import** fügt die Einträge eines exportierten Archivs hinzu und ersetzt einen Eintrag mit derselben ID, außer wenn Sie ihn hier später bearbeitet haben.
Er füllt nur leere Projektfelder, und eine einzelne importierte Annotation öffnet sich im Formular.
Ein Dokument, dessen Datei sich vom lokalen mit derselben ID unterscheidet, wird ausgelassen, ebenso die Annotationen, die darauf verweisen.
Andere Apps wie hivegent können ein Archiv mit beliebig vielen Annotationen und Dokumenten in einem neuen Tab an RAGold senden, das vor dem Hinzufügen nachfragt.
**Zurücksetzen** löscht nach einer Bestätigung alle Daten.
Gespeicherte Einträge, die nicht mehr zum Format passen, werden oben auf der Seite aufgelistet, wo Sie sie exportieren oder entfernen können.

## Hintergrund und Tipps

Die Arten von Fragen folgen CRAG ([Yang et al. 2024](https://doi.org/10.52202/079017-0335)), die Beantwortbarkeit folgt MTRAG ([Katsis et al. 2025](https://arxiv.org/abs/2501.03468)), und der Export verwendet deren Originalbezeichnungen.

- Schreiben Sie Fragen so, wie echte Nutzer sie formulieren würden.
- Wählen Sie Passagen großzügig genug, dass sich die Antwort daraus ableiten lässt.
- Fügen Sie irreführende Passagen hinzu, um herausfordernde Beispiele zu erstellen.
- Bei unbeantwortbaren Fragen erklärt die ideale Antwort, warum.
- Halten Sie Kernaussagen kurz, etwa ein Name, eine Zahl oder eine kurze Aussage.
- KI-Tools dürfen ideale Antworten entwerfen, wenn Ihre Organisation es erlaubt, prüfen Sie aber, dass die Antwort korrekt ist und auf Ihren Passagen beruht.
