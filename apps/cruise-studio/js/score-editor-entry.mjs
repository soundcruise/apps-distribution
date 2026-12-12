import {createOwnerUI, ownerCSS, exportBookmarklet, createFormRenderer} from './chord-owner.mjs?v=1.11.8';
import {createPaperLayout} from './modules/sheet-cruise/paper-layout.mjs?v=1.11.8';
import {createPaperForms} from './modules/sheet-cruise/paper-forms.mjs?v=1.11.8';
import {createFormAuthoring} from './modules/chord/form-authoring.mjs?v=1.11.8';
import {bindScoreEditor} from './score-editor-integration.mjs?v=1.11.8';

const studio = window.CruiseStudio;
studio.localChordOwner = Object.freeze({createOwnerUI, ownerCSS, exportBookmarklet, createFormRenderer});
studio.localPaperForms = createPaperForms(createFormRenderer({ChordCruise:{ui:{},state:{settings:{}}}}, document));
studio.localChordForms = createFormAuthoring(studio, window.ChordCruise);
studio.localPaperLayout = createPaperLayout(studio);
studio.sheetCruise.connectPaperLayout();
bindScoreEditor(studio);
