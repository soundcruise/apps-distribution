export async function readPracticeScoreLibrary() {
    const { createViewerLibrary } = await import('/viewer-library/apps/score-viewer/core/library.mjs');
    const library = createViewerLibrary({ indexedDB: globalThis.indexedDB });
    try {
        const owner = await library.readSyncState();
        if (owner?.accountId) {
            const account = await globalThis.SoundCruiseSyncAccount?.storage?.getAccount();
            const id = account?.accountId || account?.accountCredential?.split('.')[1];
            if (id !== owner.accountId) throw Error('viewer-library-account-mismatch');
        }
        const [entries, folders] = await Promise.all([library.list(), library.listFolders()]);
        return { entries, folders };
    } finally { await library.close(); }
}

function createDialog(title, trigger, documentObject = document) {
    const dialog = documentObject.createElement('dialog');
    dialog.className = 'practice-score-dialog';
    dialog.setAttribute('aria-label', title);
    const heading = documentObject.createElement('h2');
    heading.textContent = title;
    const close = documentObject.createElement('button');
    close.type = 'button';
    close.textContent = '閉じる';
    close.className = 'practice-score-close';
    close.onclick = () => dialog.close();
    dialog.append(heading, close);
    documentObject.body.append(dialog);
    dialog.addEventListener('keydown', event => event.stopPropagation());
    dialog.addEventListener('click', event => { if (event.target === dialog) {
        const r = dialog.getBoundingClientRect();
        if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
    } });
    dialog.addEventListener('close', () => { dialog.remove(); trigger?.focus({ preventScroll: true }); }, { once: true });
    // Navigation invalidates the selection even if the user returns to the same menu.
    const cancel = () => dialog.close();
    window.addEventListener('hashchange', cancel);
    dialog.addEventListener('close', () => window.removeEventListener('hashchange', cancel), { once: true });
    return dialog;
}

export function choosePracticeFileSource(trigger, input, onLibrary) {
    const dialog = createDialog('ファイルを追加', trigger);
    const choices = document.createElement('div');
    choices.className = 'practice-score-choices';
    for (const [label, run] of [['端末のファイル', () => input.click()], ['譜面ライブラリ', onLibrary]]) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = label;
        button.onclick = () => { dialog.close(); run(); };
        choices.append(button);
    }
    dialog.append(choices);
    dialog.showModal();
}

export function choosePracticeScores({ trigger, entries, folders = [], existingIds = [], limit = 10, launch = false, hrefFor, onAdd }) {
    const dialog = createDialog(launch ? '開く譜面を選択' : '譜面ライブラリ', trigger);
    const search = document.createElement('input');
    search.type = 'search';
    search.placeholder = '譜面名で検索';
    search.setAttribute('aria-label', '譜面名で検索');
    const folder = document.createElement('select');
    folder.setAttribute('aria-label', 'フォルダ');
    const path = id => {
        const names = [];
        const seen = new Set();
        while (id && !seen.has(id)) {
            seen.add(id);
            const row = folders.find(f => f.folderId === id);
            if (!row) break;
            names.unshift(row.name);
            id = row.parentId;
        }
        return names.join(' / ') || '未分類';
    };
    for (const [value, label] of [['*', 'すべてのフォルダ'], ['', '未分類'], ...folders.map(f => [f.folderId, path(f.folderId)])]) {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = label;
        folder.append(option);
    }
    const list = document.createElement('div');
    list.className = 'practice-score-picker-list';
    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    const selected = new Map();
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'practice-score-confirm';
    let busy = false;
    function update() {
        add.textContent = selected.size ? '選択した譜面を追加（' + selected.size + '）' : '選択した譜面を追加';
        add.disabled = busy || selected.size === 0;
    }
    function render() {
        list.replaceChildren();
        const rows = entries.filter(row => (folder.value === '*' || (row.folderId || '') === folder.value)
            && row.title.toLocaleLowerCase().includes(search.value.trim().toLocaleLowerCase()));
        for (const row of rows) {
            const item = document.createElement(launch ? 'a' : 'label');
            item.className = 'practice-score-choice';
            if (launch) item.href = hrefFor(row.entryId);
            else {
                const input = document.createElement('input');
                input.type = 'checkbox';
                input.value = row.entryId;
                input.checked = selected.has(row.entryId) || existingIds.includes(row.entryId);
                input.disabled = busy || existingIds.includes(row.entryId);
                input.onchange = () => {
                    if (input.checked && selected.size >= limit) {
                        input.checked = false;
                        status.textContent = '追加できるのはあと' + limit + '件です。';
                        return;
                    }
                    if (input.checked) selected.set(row.entryId, { entryId: row.entryId, title: row.title });
                    else selected.delete(row.entryId);
                    status.textContent = '';
                    update();
                };
                item.append(input);
            }
            const copy = document.createElement('span');
            const name = document.createElement('strong');
            name.textContent = row.title;
            const detail = document.createElement('small');
            detail.textContent = row.missing ? '未同期または削除済み' : path(row.folderId) + (row.kind === 'pdf' ? ' · PDF' : '');
            copy.append(name, detail);
            item.append(copy);
            list.append(item);
        }
        if (!rows.length) {
            const empty = document.createElement('p');
            empty.textContent = entries.length ? '一致する譜面はありません。' : '譜面がありません。ビューワーのライブラリに保存・同期してから選択してください。';
            list.append(empty);
        }
    }
    search.oninput = render;
    folder.onchange = render;
    add.onclick = async () => {
        if (busy || !selected.size) return;
        busy = true; update(); render();
        try {
            const result = await onAdd([...selected.values()]);
            if (result !== false) dialog.close();
            else status.textContent = '追加できませんでした。保存状態を確認して、もう一度選択してください。';
        } catch (_) { status.textContent = '追加できませんでした。保存状態を確認してください。'; }
        finally { busy = false; update(); render(); }
    };
    dialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
    dialog.append(search, folder, list, status);
    if (!launch) dialog.append(add);
    update(); render(); dialog.showModal();
    return dialog;
}
