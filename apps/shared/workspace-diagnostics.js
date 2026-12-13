// Never serialize DOM text, URLs, exception messages or raw user agents.
(() => {
  const states = ['running','suspended','interrupted','closed'];
  const actions = ['open','hidden','visible','restored','offline','online','script-error',
    'rejection','resource-error','settings','sound-check','melody','chord','start','replay',
    'answer','home','quiz','cruise','rhythm','tap','stroke','library','explore','back','play','stop','stage-select','history','practice','timer','sync','metronome','tuner','sheet','save','undo','redo','new-project','print',...states];
  const pick = (value, allowed) => allowed.includes(value) ? value : 'unknown';
  const number = (n,max) => Number.isInteger(n) && n >= 0 && n <= max ? n : 0;
  const version = v => typeof v === 'string' && /^\d{1,3}(\.\d{1,3}){0,2}$/.test(v) ? v : '?';
  function environment() {
    const ua = navigator.userAgent;
    const ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    const device = ipad ? 'iPad' : /iPhone/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android' :
      /Windows|Macintosh|X11/.test(ua) ? 'PC' : 'unknown';
    const os = ipad || device === 'iPhone' ? 'iOS' : /Android/.test(ua) ? 'Android' :
      /Windows/.test(ua) ? 'Windows' : /Macintosh/.test(ua) ? 'macOS' : 'Other';
    const osVersion = (ipad && !/iPad/.test(ua) ? '' :
      ua.match(/(?:CPU (?:iPhone )?OS |Android |Windows NT |Mac OS X )([\d._]+)/)?.[1])?.replaceAll('_','.');
    const match = ua.match(/Edg(?:A|iOS)?\/([\d.]+)/) || ua.match(/(?:Firefox|FxiOS)\/([\d.]+)/) ||
      ua.match(/(?:Chrome|CriOS)\/([\d.]+)/) || (ua.includes('Safari') && ua.match(/Version\/([\d.]+)/));
    const browser = !match ? 'Other' : /^Edg/.test(match[0]) ? 'Edge' : /^F/.test(match[0]) ? 'Firefox' :
      /^C/.test(match[0]) ? 'Chrome' : 'Safari';
    return {device,os,osVersion:version(osVersion),browser,browserVersion:version(match?.[1].split('.').slice(0,2).join('.'))};
  }
  function clean(d) {
    return {
      device:pick(d.device,['iPhone','iPad','Android','PC']),
      os:pick(d.os,['iOS','Android','Windows','macOS','Other']),osVersion:version(d.osVersion),
      browser:pick(d.browser,['Safari','Chrome','Firefox','Edge','Other']),browserVersion:version(d.browserVersion),
      width:number(d.width,32000),height:number(d.height,32000),online:d.online===true,
      screen:pick(d.screen,['home','settings','melody','chord','practice','pro-preview','quiz','cruise','stage-select','library','explore','board','tap','stroke',
        'practice-list','practice-hidden','practice-history','practice-detail','practice-form','sync-center',
        'tuner','metronome','news','news-article','wishlist','gear-form','my-apps-manage','my-apps-form',
        'sheet-cruise','score-viewer','port-sync','port-practice']),
      account:pick(d.account,['unset','active','deleting','checking','invalid']),
      sync:pick(d.sync,['synced','syncing','checking','unstarted','attention','detached','deleting']),
      timer:pick(d.timer,['started','idle']),
      editor:pick(d.editor,['melody','drawer','score']),
      playback:pick(d.playback,['playing','stopped']),
      stage:number(d.stage,199),sequenceLength:number(d.sequenceLength,100),
      audio:pick(d.audio,states),blocked:d.blocked===true,
      events:Array.isArray(d.events) ? d.events.slice(-15).filter(e=>Array.isArray(e)&&actions.includes(e[1]))
        .map(([age,name])=>[number(age,86400),name]) : []
    };
  }
  function start(adapter) {
    const events = [];
    function record(action) {
      if (!actions.includes(action)) return;
      events.push([performance.now(),action]);
      if (events.length>15) events.shift();
    }
    record('open');
    for (const name of ['online','offline']) addEventListener(name,()=>record(name));
    addEventListener('error',e=>record(e.target===window?'script-error':'resource-error'),true);
    addEventListener('unhandledrejection',()=>record('rejection'));
    addEventListener('pageshow',e=>{if(e.persisted)record('restored')});
    document.addEventListener('visibilitychange',()=>record(document.hidden?'hidden':'visible'));
    adapter.observe(record);
    document.addEventListener('click',e=>{
      const link=e.target.closest?.('a.cruise-report-link');
      if (!link) return;
      const url=new URL(link.href);
      if (url.origin!==location.origin || !/\/report(?:-\d+\.\d+\.\d+)?\.html$/.test(url.pathname)) return;
      const now=performance.now();
      const data=clean({...environment(),...adapter.snapshot(),width:innerWidth,height:innerHeight,
        online:navigator.onLine,events:events.map(([t,a])=>[Math.min(86400,Math.round((now-t)/1000)),a])});
      const original=link.href;
      url.hash='diag='+encodeURIComponent(JSON.stringify(data));
      link.href=url.href;
      setTimeout(()=>{link.href=original},0);
    },true);
  }
  function read() {
    if (!location.hash.startsWith('#diag=')) return null;
    try {
      const raw=location.hash.slice(6);
      history.replaceState(null,'',location.pathname+location.search);
      if(raw.length>4096)return null;
      const d=clean(JSON.parse(decodeURIComponent(raw)));
      return d.os==='unknown'||d.browser==='unknown'?null:d;
    } catch {return null}
  }
  window.CruiseDiagnostics={start,read,environment};
})();
