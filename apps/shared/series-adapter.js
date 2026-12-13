// Map known controls, never their labels, values or DOM text.
(() => {
  const app=document.currentScript.dataset.app;
  const ids=new Map(Object.entries({
    'btn-quiz-mode':'quiz','btn-cruise-mode':'cruise','btn-settings-home':'settings',
    'rhythm-train-btn':'rhythm','rhythm-mode-tap':'tap','rhythm-mode-stroke':'stroke',
    'settings-btn':'settings','cc-go-explore':'explore','cc-go-library':'library',
    'cc-nav-back':'back','cc-settings-btn':'settings'
  }));
  const visible=id=>!!document.getElementById(id)?.getClientRects().length;
  const sources={
    fretboard(){
      const playing=state.course==='memorize';
      const screen=playing?state.memorize.playMode:({
        stageSelect:'stage-select',settings:'settings',visualize:'board'
      })[state.course] || (visible('btn-quiz-mode')?'home':'unknown');
      return {screen,stage:playing?state.memorize.stage:0,audio:audioCtx?.state};
    },
    rhythm(){
      const playing=currentScreen==='practice';
      const screen=playing?state.inputMode:visible('home-rhythm')?'stage-select':currentScreen;
      return {screen,stage:playing?state.currentStage:0,audio:state.audioCtx?.state};
    },
    chord(){
      const screen=visible('cc-settings-overlay')?'settings':
        ['home','library','explore'].find(id=>visible('cc-screen-'+id));
      return {screen};
    }
  };
  CruiseDiagnostics.start({
    snapshot:sources[app],
    observe(record){
      document.addEventListener('click',e=>{
        const el=e.target.closest('button,[data-fret],.stage-card');
        if(!el)return;
        if(ids.has(el.id)) record(ids.get(el.id));
        else if(el.matches('.stage-btn[data-stage],.stage-card')) record('start');
        else if(el.matches('[data-fret][data-string]')) record('answer');
        else if(el.id==='play-btn')record(state.running?'stop':'play');
      },true);
    }
  });
})();
