(() => {
 const el = selector => document.querySelector(selector);
 const link = (label, page='compare', cls='') =>
  '<button type="button" class="sp-link '+cls+'" data-offer="'+page+'">'+label+'</button>';
 const pro = link('Pro版はこちら →','join','sp-gold');
 const compare = link('通常版とPro版の違い');
 el('.studio-header-eyebrow').firstChild.textContent='STANDARD ';
 el('.studio-header-title').insertAdjacentHTML('beforeend',
  `<aside class="sp-mini" aria-label="Pro版のご案内">${pro}${compare}</aside>`);
 el('.studio-nav-safety').insertAdjacentHTML('afterbegin',link('✦  Pro版はこちら','join','sp-side'));
 el('#studio-information nav').insertAdjacentHTML('afterbegin',compare+pro);
 el('#screen-sheet-cruise .screen-header').insertAdjacentHTML('beforeend','<div id="sp-meter"></div>');
 const dialog = document.createElement('dialog');
 dialog.id='sp-dialog';
 dialog.setAttribute('aria-labelledby','sp-title');
 document.body.append(dialog);
 const rows = [
 ['1曲の編集上限','32小節','制限なし'],
 ['高度なコードフォーム','×','○'],
 ['クレジットなしで印刷・PDF保存','×','○'],
 ['譜面・PDFの端末間同期','×','○'],
 ['練習メニュー','5件','制限なし'],
 ['My Apps','5件','100件'],
 ['練習ファイル・機材写真の追加','×','○'],
 ['チューナーのカポ対応','×','○'],
 ['メトロノームの詳細設定・保存','×','○'],
 ['Cruise apps シリーズ<small class="sp-series-names">音感・指板・リズム・コード</small>','通常版','Pro版']
 ];
 const cell=value=>['○','×'].includes(value)
  ? `<td class="sp-mark" aria-label="${value==='○'?'利用可':'利用不可'}">${value}</td>`
  : `<td>${value}</td>`;
 const external=(url,text)=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${text} ↗</a>`;
 const step=(n,title,body,url,label)=>`<section><b>${n}</b><div><h3>${title}</h3><p>${body}</p>${external(url,label)}</div></section>`;
 const pages = {
 compare:['通常版とPro版の違い',`
 <p class="sp-lead">Pro版なら、32小節を超える曲も最後まで編集できます。</p>
 <table><thead><tr><th>機能</th><th>通常版</th><th>Pro版</th></tr></thead><tbody>
 ${rows.map(([name,a,b])=>`<tr><th scope="row">${name}</th>${cell(a)}${cell(b)}</tr>`).join('')}
 </tbody></table><p>どちらも保存曲数は無制限。一括入力・移調・再生も使えます。</p>
 <div class="sp-more">${[['pitch-cruise','音感'],['fretboard_cruise','指板'],['rhythm-cruise','リズム'],['chord-cruise','コード']].map(([path,title])=>external('../'+path+'/pro-access.html',title+'クルーズ')).join(' ')}</div>`,pro],
 join:['Pro版の入手方法',`
 <p>フルコーラスの譜面制作と、クルーズシリーズのPro機能を利用できます。</p>
 ${link('すでにメンバーの方はこちら','member')}
 ${step(1,'YouTubeのチャンネルメンバーシップに登録','登録ページで、Pro版が特典に含まれるプランを選びます。','https://www.youtube.com/channel/UC4ncQuk56I8SK6lJGZcGwJQ/join','登録ページへ')}
 ${step(2,'会員限定投稿を確認','投稿に記載されたPro版のURLとパスワードを確認します。','https://www.youtube.com/post/UgkxGGd0QKGyDd3-mMWvhusmK4ZvqmH8I6Er','限定投稿へ')}
 ${step(3,'クルーズスタジオ Proを開く','別タブで開きます。曲・下書き・譜面ライブラリは版ごとに保存されます。編集を引き継ぐにはJSONを書き出し、Pro版で開いてください。','https://soundcruise.jp/apps/cruise-studio/pro_969e958c31433f99c30b/','Pro版を開く')}`,compare],
 limit:['32小節を超える編集です',`<p>通常版は1曲32小節までです。変更前の譜面を保持しています。</p><section><div><h3>Pro版なら、曲の続きをそのまま作れます。</h3><p>小節数の制限を解除。高度なコードフォームやクレジットなしの印刷も利用できます。</p>${compare}</div></section>`,pro],
 read:['この譜面は閲覧・再生専用です','<p>33小節以上の曲を編集するにはPro版をご利用ください。</p>'+compare,pro],
 forms:['高度なコードフォーム','<p>このフォームの選択・編集にはPro版が必要です。通常版でもコード名は入力できます。</p>'+compare,pro]
 };
 function show(page) {
  if(page==='close')return dialog.close();
  if(page==='member')return dialog.querySelectorAll('section a')[1].focus();
  const [title,content,action]=pages[page];
  dialog.innerHTML=`<header><div><strong>CRUISE STUDIO <em>PRO</em></strong><h2 id="sp-title">${title}</h2></div><button aria-label="閉じる" data-offer="close">×</button></header><article>${content}</article><footer>${link(el('#screen-sheet-cruise').hidden?'戻る':'譜面に戻る','close')}${action}</footer>`;
  if(!dialog.open)dialog.showModal();
  dialog.querySelector('header button').focus();
 }
 document.addEventListener('click',e=>{
  const btn=e.target.closest('[data-offer]');
  if(btn){e.preventDefault();e.stopPropagation();show(btn.dataset.offer);}
 },true);
 dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
 if(location.search==='?compare')show('compare');
 if(location.search==='?join')show('join');
 window.standardStudio={
  show,
  meter(n){
   const box=el('#sp-meter');
   box.dataset.warn=n>=25;
   box.innerHTML='<b>'+n+(n>32?'':' / 32')+' 小節</b>'+(n>32?'閲覧・再生専用':n>=25&&n<32?'残り'+(32-n)+'小節':'')+link(n===32?'Pro版で制限を解除 →':'Pro版はこちら →','join');
  }
 };
})();
