// Explicit practice selections must never fall back to a different score.
export async function readInitialViewerFile(library, entryId = null) {
    if (entryId !== null) {
        if (typeof entryId !== 'string' || !entryId.trim() || entryId.length > 200
            || /[\u0000-\u001f\u007f-\u009f]/u.test(entryId)) throw Error('viewer-practice-file-missing');
        const row = await library.entry(entryId);
        if (!row) throw Error('viewer-practice-file-missing');
        return library.read(row.entryId, row.revisionId);
    }
    const last = await library.getLast() || (await library.list())[0];
    if (!last) return null;
    const id = last.entryId || last.documentId;
    // Sync can replace the content of the same entry without changing this
    // device's "last opened" state. Restore that entry's current revision.
    const row = await library.entry(id);
    return library.read(id, row?.revisionId || last.revisionId);
}
