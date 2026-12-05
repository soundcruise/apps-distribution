import {createViewerLibrary} from '../core/library.mjs';
import {createStudioViewerContract} from '../../cruise-studio/js/modules/sheet-cruise/viewer-contract.mjs';
import {createViewerTransport,syncViewerLibrary} from './library-sync.mjs';
import {readSyncCenterConfig} from '../../cruise-port/sync-center-controller.js';
import {PortAssetSync} from '../../cruise-port/port-asset-sync.js';
import {createGearPhotoStore} from '../../cruise-port/gear-photo-store.js';
import {createMyAppsIconStore} from '../../cruise-port/my-apps-icon-store.js';
import {createPracticeAttachmentStore} from '../../cruise-port/practice-menu-attachment-store.js';
import {validatePortLocalCollections} from '../../cruise-port/port-sync-local-validation.js';

async function connectedOwner(config){
    const shared=new URL('../../shared/',import.meta.url),port=new URL('../../cruise-port/',import.meta.url);
    for(const [file,installed] of [
        ['sync-account-core',()=>globalThis.SoundCruiseSyncAccount?.core],
        ['sync-account-db',()=>globalThis.SoundCruiseSyncAccount?.storage],
        ['sync-account-client',()=>globalThis.SoundCruiseSyncAccount?.AccountClient],
        ['multi-app-sync-db',()=>globalThis.SoundCruiseMultiAppSync?.dataStorage],
        ['multi-app-sync-runtime',()=>globalThis.SoundCruiseMultiAppSync?.MultiAppSyncRuntime]
    ])if(!installed())await import(new URL('sync-account/'+file+'.js',shared));
    if(!globalThis.SoundCruiseProBackendEntitlement)await import(new URL('pro-backend-entitlement.js',shared));
    if(!globalThis.SoundCruisePortSync?.PortSyncAdapter)await import(new URL('port-sync-adapter.js',port));
    if(!globalThis.SoundCruisePortSync?.createPortSyncController)await import(new URL('port-sync-controller.js',port));
    const ns=globalThis.SoundCruisePortSync;
    ns.validateLocalStorage??=validatePortLocalCollections;
    const canSync=()=>!!globalThis.SoundCruiseProBackendEntitlement?.readProCredential()
        &&!document.body.classList.contains('pro-gate-active');
    const controller=ns.createPortSyncController({config,canSync,deviceLabel:()=> '譜面ビューワー'});
    const assets=new PortAssetSync({controller,canSync,practiceAttachmentStore:createPracticeAttachmentStore(),gearPhotoStore:createGearPhotoStore(),myAppsIconStore:createMyAppsIconStore()});
    return {controller,assets};
}

export function mountLibraryCloud(config=readSyncCenterConfig()){
    if(!config.enabled||globalThis.CruiseViewerLibraryCloud)return;
    const C=globalThis.CruiseStudio;
    const library=createViewerLibrary({indexedDB,codec:createStudioViewerContract({schema:C.model.configureSchema2()}).codec});
    let owner,ownerFlight,flight,timer,subscribed=false,message='';
    const signal=()=>window.dispatchEvent(new Event('cruise-viewer-sync-status'));
    function status(text){if(message!==text){message=text;signal();}}
    async function account(){
        const storage=globalThis.SoundCruiseSyncAccount?.storage;
        if(!storage)return null;
        const value=await storage.getAccount();
        return value?.accountId||value?.accountCredential?.split('.')[1]||null;
    }
    async function run(){
        const saved=await library.readSyncState();
        if(!navigator.onLine){status('オフラインです。接続後に同期します。');return;}
        if(!owner){ownerFlight??=connectedOwner(config).catch(e=>{ownerFlight=null;throw e;});owner=await ownerFlight;}
        const id=await account();
        if(!id){status('Cruise Syncでこの端末を接続してください。');return;}
        if(saved&&saved.accountId!==id){status('このライブラリは別のアカウントに関連付けられています。同期を停止しました。');return;}
        const {controller,assets}=owner;
        if(!subscribed){
            subscribed=true;
            controller.subscribe?.(value=>{if(value.connected&&value.credentialState==='usable')schedule();});
            // Only resume an established Port membership with an initialized dataset.
            controller.bindAutoResume?.({assets});
        }
        if(!controller.runtime||!controller.getCachedStatus().connected){status('Cruise Syncの接続を確認しています。ポートで同期を完了してから再試行できます。');return;}
        const current=controller.runtime;
        if(current.identity?.accountId!==id){status('アカウントの切り替えを確認しています。');return;}
        const check=async()=>{
            if(controller.runtime!==current||current.disposed||await account()!==id)throw Error('viewer-sync-owner-changed');
            await current.assertCurrentAsync?.();
        };
        await current.runExclusive(async scoped=>{
            await check();
            if(!saved){
                await library.writeSyncState({accountId:id,entries:{},pending:{}},id,{initialize:true});
                await check();
            }
            status('ライブラリを同期中…');
            const result=await syncViewerLibrary({library,accountId:id,transport:createViewerTransport(scoped,assets),check});
            if(result.pulled)window.dispatchEvent(new Event('cruise-viewer-cloud-pulled'));
            status(result.conflicts.length?'両端末で変更された譜面があります。同期を保留中：'+result.conflicts.join('、'):'ライブラリは同期済みです。');
        });
    }
    let requested=false;
    function sync(){
        requested=true;
        if(!flight)flight=drain().finally(()=>{flight=null;signal();});
        return flight;
    }
    async function drain(){
        while(requested){
            requested=false;
            try{await run();}
            catch(error){
                status(error.message==='asset_quota_exceeded'
                    ?'クラウドの保存容量またはファイル数が上限に達しました。端末には保存されています。'
                    :'同期を完了できませんでした。端末の譜面を保持して再試行します。');
            }
        }
    }
    function schedule(){clearTimeout(timer);timer=setTimeout(()=>void sync(),350);}
    globalThis.CruiseViewerLibraryCloud={read:()=>({message}),sync};
    window.dispatchEvent(new Event('cruise-viewer-cloud-ready'));
    window.addEventListener('cruise-viewer-library-changed',schedule);
    window.addEventListener('online',schedule);
    window.addEventListener('focus',schedule);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule();});
    setInterval(()=>{if(!document.hidden&&navigator.onLine)schedule();},30000);
    schedule();
}
