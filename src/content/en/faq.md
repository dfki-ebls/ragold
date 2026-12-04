# Guide

RAGold creates test examples for Retrieval-Augmented Generation (RAG) systems.
Each example consists of a question, the graded passages of your documents that matter for it, and the ideal answer with its key facts.
Everything is stored in this browser until you reset the app, and changes made in another tab show up right away.

## Workflow

1. Fill in **Author** and **Project** at the top.
   The optional **Content language** is the language tag of your data, such as `en` or `de-AT`.
2. Add your sources in the **Documents** tab, either as files of up to 50 MB or as references without a file, such as a printed source or a web page.
   A file whose content already exists is not added twice.
   A document keeps its file, so add a new version of a file as a new document.
   Deleting a document also removes the passages that refer to it.
3. Create annotations in the **Annotations** tab.
   Nothing is preselected, so every choice is deliberate.
4. Click **Export** in the header to download the dataset as a zip archive.
   It requires an author, a project, and at least one annotation.

Both lists show the last edited records first, and every deletion asks for confirmation.
Unsaved form changes survive switching tabs, and cancelling a form or leaving the page asks before they are discarded.

### Passages

Click **Add passages** and pick a document.
PDF files, Word documents, Excel workbooks, and text files are shown directly, a workbook as one table per sheet.
Select the relevant text, then click the button of its grade above the document.
Selecting an existing passage again changes its grade instead of adding it twice.
RAGold records where a passage was found, such as the pages of a PDF, the lines of a text file, the nearest heading of a Word document, or the sheet of a workbook.
Click the pin of a passage to correct its location.
Each passage shows whether RAGold finds it in its document, also when line breaks, hyphenation, or formatting differ.
Images are previewed without selection, so enter their passages with **Enter a passage by hand**, and use **Open file** for other file types.

### Key facts

Select words in the ideal answer, then click **Must mention** or **Nice to mention** below it.
Key facts must appear verbatim in the answer.
If you change their wording in the answer, mark them again and remove the outdated ones.

## Import, transfer, and reset

**Import** adds the records of an exported archive, replacing a record with the same id unless you edited it here later.
It fills only empty project fields, and a single imported annotation opens in the form.
A document whose file differs from the local one with the same id is left out, and so are the annotations that refer to it.
Other apps such as hivegent can send an archive with any number of annotations and documents to RAGold in a new tab, which asks before adding them.
**Reset** deletes all data after you confirm it.
Stored records that no longer match the format are listed at the top of the page, where you can export or remove them.

## Background and tips

The kinds of questions follow CRAG ([Yang et al. 2024](https://doi.org/10.52202/079017-0335)), the answerability follows MTRAG ([Katsis et al. 2025](https://arxiv.org/abs/2501.03468)), and the export uses their original names.

- Write questions as real users would phrase them.
- Select passages generously enough that the answer can be derived from them.
- Add misleading passages to create challenging examples.
- For unanswerable questions, the ideal answer explains why.
- Keep key facts short, such as a name, a number, or a short statement.
- AI tools may draft ideal answers if your organization allows it, but check that the answer is accurate and grounded in your passages.
