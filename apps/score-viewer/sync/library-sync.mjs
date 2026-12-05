import {canonicalJSON} from '../core/json.mjs';
import {createPDFLoader} from '../core/pdf-loader.mjs';

const formats={viewer_score:'application/vnd.sound-cruise.score+json',viewer_pdf:'application/pdf'};
const typedKey=(type,id)=>type+'/'+id;
const signature=value=>value===null?null:canonicalJSON(value);
function localValue(type,row){
    if(!row)return null;
    if(type==='viewer_folder')return {title:row.name,folderId:row.parentId};
    return {title:row.title,folderId:row.folderId,hash:row.byteHash};
}
function remoteValue(type,record){
    if(!record||record.deletedAt!=null)return null;
    const value=record.payload.value;
    return type==='viewer_folder'?value:{title:value.title,folderId:value.folderId,hash:value.asset.hash};
}

// The caller serializes reconciliation with the Port dataset lock. A saved base
// links an individual local library entry to the acknowledged cloud revision.
export async function syncViewerLibrary({library,accountId,transport,check,readPDFPages=pdfPages}){
    const state=await library.readSyncState();
    if(!state||state.accountId!==accountId)throw Error('viewer-sync-account-mismatch');
    const persist=async()=>{await check();await library.writeSyncState(state,accountId);};
    const releases=new Set(state.releases||[]);
    function unlink(asset){if(asset?.assetId)releases.add(asset.assetId);state.releases=[...releases];}
    const remote=new Map(),local=new Map(),conflicts=[];
    for(const record of await transport.list()){
        if(['viewer_folder','viewer_document'].includes(record.recordType))
            remote.set(typedKey(record.recordType,record.recordId),record);
    }
    for(const row of await library.listFolders())local.set(typedKey('viewer_folder',row.folderId),row);
    for(const row of await library.list())local.set(typedKey('viewer_document',row.entryId),row);
    let pulled=false;
    const keys=new Set([...local.keys(),...remote.keys(),...Object.keys(state.entries),...Object.keys(state.pending)]);
    function order(key){
        const [type]=key.split('/');
        if(type==='viewer_document')return 100;
        const rec=remote.get(key),row=local.get(key);
        const removing=state.entries[key]?.value!=null&&(!row||(rec&&rec.deletedAt!=null));
        let depth=0,parent=remoteValue(type,rec)?.folderId??row?.parentId??state.entries[key]?.parentId;
        const seen=new Set();
        while(parent&&!seen.has(parent)){
            seen.add(parent);depth++;
            const k=typedKey(type,parent);
            parent=remoteValue(type,remote.get(k))?.folderId??local.get(k)?.parentId??state.entries[k]?.parentId;
        }
        return removing?200-depth:depth;
    }
    for(const key of Array.from(keys).sort((a,b)=>order(a)-order(b))){
        await check();
        const [type,id]=key.split('/'),folder=type==='viewer_folder';
        const row=local.get(key),rec=remote.get(key),old=state.entries[key];
        const ours=localValue(type,row),theirs=remoteValue(type,rec),ourSig=signature(ours),theirSig=signature(theirs);
        const revision=rec?.revision||0;
        if(ourSig===theirSig){
            if(old?.revision===revision&&old?.value===ourSig&&!state.pending[key])continue;
        }else if((!old&&rec&&row)||(old&&ourSig!==old.value&&revision!==old.revision)){
            conflicts.push(ours?.title||theirs?.title||id);continue;
        }else if(!row&&!old&&rec?.deletedAt!=null){
            continue;
        }else if(revision!==(old?.revision||0)){
            if(!rec){conflicts.push(ours?.title||id);continue;}
            try{
                if(!theirs){
                    if(row)await library.remove(folder?'folder':'entry',id,row.version);
                }else if(folder){
                    if(row)await library.organize({kind:'folder',id,name:theirs.title,parentId:theirs.folderId,expectedVersion:row.version});
                    else await library.createFolder(theirs.title,theirs.folderId,id);
                }else if(row&&row.byteHash===theirs.hash){
                    await library.organize({kind:'entry',id,name:theirs.title,parentId:theirs.folderId,expectedVersion:row.version});
                }else{
                    const asset=rec.payload.value.asset,bytes=await transport.download(asset);
                    const options={entryId:id,name:theirs.title,folderId:theirs.folderId,expectedVersion:row?.version,newEntry:!row,select:false};
                    if(asset.kind==='viewer_pdf'){
                        const pages=await readPDFPages(bytes,theirs.title);
                        await check();await library.savePDF(bytes,{name:theirs.title,pages},options);
                    }else {await check();await library.save(bytes,options);}
                }
                pulled=true;
            }catch(error){
                if(!['folder-name-conflict','folder-not-empty','folder-missing','folder-cycle','folder-depth','viewer-entry-conflict','viewer-revision-conflict'].includes(error.message))throw error;
                conflicts.push(ours?.title||theirs?.title||id);continue;
            }
        }else{
            let value=ours;
            if(ours&&!folder){
                let asset=rec?.payload?.value?.asset;
                if(asset?.hash!==row.byteHash){
                    const file=await library.read(id,row.revisionId);
                    let pending=state.pending[key];
                    if(pending?.hash!==row.byteHash){
                        unlink(pending);
                        pending=transport.prepareUpload(id,row.byteHash);state.pending[key]=pending;await persist();
                    }
                    const kind=row.kind==='pdf'?'viewer_pdf':'viewer_score';
                    asset=await transport.upload(id,file.bytes,kind,pending);
                    if(asset.hash!==row.byteHash)throw Error('viewer-sync-file-changed');
                }
                value={title:ours.title,folderId:ours.folderId,asset};
            }
            if(!ours&&!old)continue;
            await check();
            const updated=await transport.push(type,id,value,revision);
            if(updated===null){conflicts.push(ours?.title||theirs?.title||id);continue;}
            if(old?.assetId!==value?.asset?.assetId)unlink(old);
            state.entries[key]={value:ourSig,revision:updated,assetId:value?.asset?.assetId,parentId:ours?.folderId};
            delete state.pending[key];await persist();continue;
        }
        const assetId=rec?.payload?.value?.asset?.assetId;
        if(state.pending[key]?.assetId!==assetId)unlink(state.pending[key]);
        if(old?.assetId!==assetId)unlink(old);
        state.entries[key]={value:theirSig,revision,assetId,parentId:theirs?.folderId};
        delete state.pending[key];await persist();
    }
    for(const id of releases){
        await check();await transport.release(id);releases.delete(id);state.releases=[...releases];await persist();
    }
    return {conflicts,pulled};
}

async function pdfPages(bytes,name){
    const file=await createPDFLoader().open(bytes,{name});
    try{return file.sizes.length;}finally{await file.dispose();}
}

export function createViewerTransport(runtime,assets){
    const capabilities=['viewer_library_v1'];
    return {
        async list(){
            const result=await runtime.request('GET','/v1/sync/snapshot?appId=port&capabilities=viewer_library_v1');
            if(result.datasetState!=='ready')throw Error('viewer-sync-not-ready');
            return result.records;
        },
        prepareUpload(localId,hash){
            return {localId,hash,assetId:crypto.randomUUID(),operationId:crypto.randomUUID(),...assets.pendingAuthority()};
        },
        async upload(id,bytes,kind,pending){
            const blob=new Blob([bytes],{type:formats[kind]});
            const {asset}=await assets.upload({id,blob,width:1,height:1},kind,pending);
            return {assetId:asset.assetId,kind,hash:asset.hash,byteSize:asset.byteSize};
        },
        release(id){return assets.json('/v1/sync/assets/unreference',{appId:'port',assetIds:[id]});},
        async download(asset){
            const blob=await assets.download({...asset,mime:formats[asset.kind]});
            return new Uint8Array(await blob.arrayBuffer());
        },
        async push(recordType,recordId,value,baseRevision){
            const payload=value===null?null:{id:recordId,value},schemaVersion=1,appId='port';
            const encoded=canonicalJSON({appId,recordType,recordId,schemaVersion,payload});
            const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(encoded));
            const payloadHash=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
            const operation={operationId:crypto.randomUUID(),recordType,recordId,schemaVersion,baseRevision,payload,payloadHash,deleted:payload===null};
            const response=await runtime.pushRequest({appId,mode:'sync',capabilities,operations:[operation]});
            const result=response.results[0];
            if(result.status==='conflict')return null;
            if(!['applied','duplicate'].includes(result.status))throw Error('viewer-sync-save-failed');
            if(!Number.isSafeInteger(result.record?.revision)||result.record.revision<=baseRevision)throw Error('viewer-sync-invalid-revision');
            return result.record.revision;
        }
    };
}
