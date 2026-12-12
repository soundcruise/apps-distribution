// Studio is a reader of released versions. Only this side owns the projections.
function mirror(componentId, displayName, path, symbol, expectedValue) {
    return Object.freeze({
        componentId, displayName, appVersion: expectedValue,
        versionSource: Object.freeze({
            type: 'source-mirror', path, symbol,
            extraction: path.endsWith('/index.html') ? 'pro-html' : 'string-constant', expectedValue
        })
    });
}

const components = Object.freeze([
    mirror('cruise-port', 'Cruise Port', 'apps/cruise-port/app-version.js',
        'PORT_PRO_VERSION', '2.1.15'),
    mirror('chord-cruise', 'Chord Cruise', 'apps/chord-cruise/pro_k7m4q9v2x8/index.html',
        'data-app-version', '1.27.4'),
    mirror('pitch-cruise', 'Pitch Cruise', 'apps/pitch-cruise/pro_x9v7q2m8/index.html',
        'data-app-version', '2.34.4'),
    mirror('fretboard-cruise', 'Fretboard Cruise', 'apps/fretboard_cruise/pro_a9f4k7q2m8z/index.html',
        'data-app-version', '2.29.4'),
    mirror('rhythm-cruise', 'Rhythm Cruise', 'apps/rhythm-cruise/pro_r4m8k7n2q9x/index.html',
        'data-app-version', '1.25.4'),
    mirror('cruise-studio', 'Cruise Studio', 'apps/cruise-studio/js/core/song-model.js',
        'APP_VERSION', '1.11.8')
]);

// The index is private; callers only receive deeply frozen descriptors.
const byId = new Map(components.map(component => [component.componentId, component]));

export function listComponents() { return components; }
export function getComponentMetadata(componentId) { return byId.get(componentId) ?? null; }
export function getAppVersion(componentId) { return getComponentMetadata(componentId)?.appVersion ?? null; }

// The bundled form library has its own provenance, independent of the linked Pro app.
export const CHORD_FORM_OWNER_VERSION = '1.23.1';
