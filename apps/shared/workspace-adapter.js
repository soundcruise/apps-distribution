// No titles, form values, account identifiers, filenames or score content.
(() => {
  const studio = document.currentScript.dataset.reportApp === 'studio';
  const visible = el => !!el?.getClientRects().length && !el.closest('[hidden],.hidden');
  const byId = id => document.getElementById(id);
  const controls = new Map(Object.entries({
    'practice-menu-card':'practice','practice-history-open':'history','practice-timer-toggle':'timer',
    'practice-timer-stop':'stop','home-settings-button':'settings','settings-sync-center-open':'sync',
    'sync-center-back':'home','metronome-card':'metronome','tuner-card':'tuner',
    'open-sheet-cruise':'sheet','sc-save':'save','sc-undo':'undo','sc-redo':'redo',
    'sc-new-project':'new-project','sc-print':'print','sc-chord-forms':'chord'
  }));
  CruiseDiagnostics.start({
    observe(record) {
      document.addEventListener('click', e => {
        const el = e.target.closest?.('button,a');
        if (!el) return;
        if (el.id === 'sc-song-preview') record(el.getAttribute('aria-pressed')==='true'?'stop':'play');
        else if (controls.has(el.id)) record(controls.get(el.id));
        else if (el.dataset.workspace === 'sheetCruise') record('sheet');
        else if (el.dataset.workspace === 'home') record('home');
        else if (el.dataset.workspace === 'portSync') record('sync');
      },true);
    },
    snapshot() {
      if (studio) {
        const screen = ['sheet-cruise','score-viewer','port-sync','port-practice','metronome','tuner','home']
          .find(key => visible(byId('screen-'+key)));
        if (screen !== 'sheet-cruise') return {screen};
        const preview = byId('sc-song-preview')?.getAttribute('aria-pressed');
        return {screen, editor:visible(byId('sc-melody-inspector'))?'melody':
          visible(byId('sc-editor-drawer'))?'drawer':'score',
          playback:preview==='true'?'playing':preview==='false'?'stopped':'unknown'};
      }
      const screen = [...document.querySelectorAll('main.port-view')].find(visible)?.id.replace(/-view$/,'');
      const sync = screen === 'sync-center';
      return {screen,account:sync?byId('sync-center-account-status')?.dataset.syncAccountState:undefined,
        sync:sync?document.querySelector('#sync-center-view [data-sync-port-status]')?.dataset.syncPortStatus:undefined,
        timer:screen==='practice-list'?(visible(byId('practice-timer-stop'))?'started':'idle'):undefined};
    }
  });
})();
