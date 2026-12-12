// Only retry an explicit user action. Never delete other data to free space.
(() => {
    'use strict';
    let active;
    window.showCruiseStorageFailure = (retry) => {
        if (active?.open) return;
        const dialog = document.createElement('dialog');
        active = dialog;
        dialog.style.cssText = 'max-width:min(24rem,88vw);box-sizing:border-box;background:#192332;color:#f4f6fa;border:1px solid #526178;border-radius:16px;padding:20px;font:16px/1.6 system-ui';
        dialog.setAttribute('aria-label', '端末への保存に失敗しました');
        const message = document.createElement('p');
        message.style.margin = '0 0 16px';
        message.textContent = 'この端末に保存できませんでした。空き容量とブラウザの保存設定を確認してください。';
        dialog.append(message);
        for (const label of ['閉じる', '再試行']) {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = label;
            button.style.cssText = 'margin:4px;padding:10px 16px;border-radius:8px;color:white;background:#354962;border:1px solid #77869a;font:inherit;cursor:pointer';
            if (label === '再試行') button.dataset.storageRetry = '';
            button.onclick = () => {
                dialog.close();
                if (button.hasAttribute('data-storage-retry')) retry();
            };
            dialog.append(button);
        }
        dialog.onclose = () => {
            dialog.remove();
            if (active === dialog) active = null;
        };
        document.body.append(dialog);
        dialog.showModal();
    };
})();
