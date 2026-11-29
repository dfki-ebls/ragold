# Benutzeranleitung

RAGold erstellt Testbeispiele für Retrieval-Augmented Generation (RAG) Systeme.
Jedes Beispiel besteht aus einer Frage, den eingestuften Passagen Ihrer Dokumente, auf die es ankommt, und der idealen Antwort mit ihren Kernaussagen.
Alles wird in diesem Browser gespeichert, bis Sie die App zurücksetzen, und Änderungen in einem anderen Tab erscheinen sofort.

## Ablauf

1. Füllen Sie oben **Autor** und **Projekt** aus, sie sind für den Export erforderlich.
2. Fügen Sie Ihre Quellen im Tab **Dokumente** hinzu, entweder als Dateien bis 50 MB oder als Verweise ohne Datei, etwa eine gedruckte Quelle oder eine Webseite.
   Eine Datei, deren Inhalt bereits vorhanden ist, wird nicht doppelt hinzugefügt.
   Ein Dokument behält seine Datei, fügen Sie eine neue Fassung einer Datei daher als neues Dokument hinzu.
3. Erstellen Sie Annotationen im Tab **Annotationen**.
   Nichts ist vorausgewählt, daher ist jede Wahl eine bewusste Entscheidung.
4. Klicken Sie in der Kopfzeile auf **Export**, um den Datensatz als Zip-Archiv herunterzuladen.

{{CONTACT_NOTE}}

### Passagen

Klicken Sie auf **Passagen hinzufügen** und wählen Sie ein Dokument.
PDF-Dateien, Word-Dokumente, Excel-Arbeitsmappen und Textdateien werden direkt angezeigt, eine Arbeitsmappe als eine Tabelle pro Tabellenblatt.
Markieren Sie den relevanten Text und klicken Sie dann über dem Dokument auf den Button seiner Einstufung.
Markieren Sie eine vorhandene Passage erneut, ändert sich ihre Einstufung, statt sie doppelt hinzuzufügen.
RAGold merkt sich, wo eine Passage gefunden wurde, etwa die Seiten eines PDFs, die Zeilen einer Textdatei, die nächste Überschrift eines Word-Dokuments oder das Tabellenblatt einer Arbeitsmappe.
Klicken Sie auf die Stecknadel einer Passage, um ihre Fundstelle zu korrigieren.
Jede Passage zeigt, ob RAGold sie in ihrem Dokument findet, auch wenn Zeilenumbrüche, Silbentrennung oder Formatierung abweichen.
Bilder werden ohne Markierung angezeigt, geben Sie ihre Passagen daher mit **Passage von Hand eingeben** ein, und nutzen Sie **Datei öffnen** bei anderen Dateitypen.

### Kernaussagen

Markieren Sie Wörter in der idealen Antwort und klicken Sie dann darunter auf **Muss erwähnt werden** oder **Sollte erwähnt werden**.
Kernaussagen müssen wörtlich in der Antwort vorkommen.
Ändern Sie ihren Wortlaut in der Antwort, markieren Sie sie neu und entfernen Sie die veralteten.

## Import, Übernahme und Zurücksetzen

**Import** fügt die Einträge eines exportierten Archivs hinzu und ersetzt einen Eintrag mit derselben ID, außer wenn Sie ihn hier später bearbeitet haben.
Er füllt nur leere Projektfelder, und eine einzelne importierte Annotation öffnet sich im Formular.
Ein Dokument, dessen Datei sich vom hiesigen mit derselben ID unterscheidet, wird ausgelassen.
hivegent sendet eine einzelne Antwort in einem neuen Tab an RAGold, das vor dem Hinzufügen mitsamt ihren Dokumenten nachfragt.
**Reset** löscht nach einem zweiten Klick alle Daten.
Gespeicherte Einträge, die nicht mehr zum Format passen, werden über dem Formular aufgelistet, wo Sie sie exportieren oder entfernen können.

## Hintergrund und Tipps

Die Arten von Fragen folgen CRAG ([Yang et al. 2024](https://doi.org/10.52202/079017-0335)), die Beantwortbarkeit folgt MTRAG ([Katsis et al. 2025](https://arxiv.org/abs/2501.03468)), und der Export verwendet deren Originalbezeichnungen.

- Schreiben Sie Fragen so, wie echte Nutzer sie formulieren würden.
- Wählen Sie Passagen großzügig genug, dass sich die Antwort daraus ableiten lässt.
- Fügen Sie irreführende Passagen hinzu, um herausfordernde Beispiele zu erstellen.
- Bei unbeantwortbaren Fragen erklärt die ideale Antwort, warum.
- Halten Sie Kernaussagen kurz, etwa ein Name, eine Zahl oder eine kurze Aussage.
- KI-Tools dürfen ideale Antworten entwerfen, wenn Ihre Organisation es erlaubt, prüfen Sie aber, dass die Antwort korrekt ist und auf Ihren Passagen beruht.
