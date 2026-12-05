// References travel with the practice menu; the viewer remains the owner of files.
export const SCORE_VIEWER_APP_ID = 'score-viewer';
export const SCORE_REFERENCE_LIMIT = 10;
const safeText = (value, max) => typeof value === 'string' && value.trim().length > 0
    && value.length <= max && !/[\u0000-\u001f\u007f-\u009f]/u.test(value);

export function isValidScoreReferences(value) {
    return value === undefined || (Array.isArray(value) && value.length <= SCORE_REFERENCE_LIMIT
        && value.every(row => row && safeText(row.entryId, 200) && safeText(row.title, 180))
        && new Set(value.map(row => row.entryId)).size === value.length);
}

export function getPracticeScoreReferences(item) {
    return isValidScoreReferences(item?.scoreReferences) ? item?.scoreReferences || [] : [];
}

export function scoreViewerHref({ edition = 'pro', entryId, practiceId } = {}) {
    const params = new URLSearchParams({ from: edition === 'pro' ? 'port-pro' : 'port' });
    if (entryId) params.set('entry', entryId);
    if (practiceId) params.set('practice', practiceId);
    return '/viewer-library/apps/score-viewer/standalone/?' + params;
}

export function practiceScoreLaunch(item, edition = 'pro') {
    const refs = getPracticeScoreReferences(item);
    return {
        choose: refs.length > 1,
        href: refs.length > 1 ? '#practice-menu/' + encodeURIComponent(item.id)
            : scoreViewerHref({ edition, practiceId: item.id, entryId: refs[0]?.entryId })
    };
}
