CruiseDiagnostics.start({
  observe(record) {
    const ids = new Map(Object.entries({
      'btn-category-melody':'melody','btn-category-chord':'chord','preview-sound':'sound-check',
      'top-btn':'home','replay-btn':'replay','home-settings-btn':'settings','settings-btn':'settings'
    }));
    document.addEventListener('click',event=>{
      const button=event.target.closest?.('button');
      if (!button) return;
      if (ids.has(button.id)) record(ids.get(button.id));
      else if (/^btn-level-\d+$/.test(button.id)) record('start');
      else if (button.closest('#note-buttons-container,.chord-buttons')) record('answer');
    },true);
    let observed;
    function watch() {
      const ctx=window.game?.audio?.ctx;
      if (!ctx || observed===ctx) return;
      observed=ctx;
      record(ctx.state);
      ctx.addEventListener('statechange',()=>{if(window.game?.audio?.ctx===ctx)record(ctx.state)});
    }
    addEventListener('load',watch);
    document.addEventListener('click',watch,true);
    document.addEventListener('visibilitychange',watch);
  },
  snapshot() {
    const game=window.game;
    const visible=id=>document.getElementById(id)?.getClientRects().length;
    const playing=game?.isPlaying;
    return {screen:visible('settings-modal')?'settings':playing?
      (game.standardProPreviewMode?'pro-preview':'practice'):
      ['home','melody','chord'].find(s=>visible('screen-'+s)),
      stage:playing?game.stage:0,sequenceLength:playing?game.currentSequence?.length:0,
      audio:game?.audio?.ctx?.state,blocked:playing && game.isBlockingInput};
  }
});
