/* Revalidate the deployed document without discarding any active Project draft. */
(function () {
    'use strict';
    var button = document.getElementById('studio-refresh'), status = document.getElementById('studio-refresh-status');
    document.querySelectorAll('[data-studio-refresh]').forEach(function (logo) {
        logo.addEventListener('click', function () { button.click(); });
    });
    button.addEventListener('click', function () {
        var studio = window.CruiseStudio;
        var sessions = studio?.sessions?.listSessions() || [];
        if (sessions.some(function (session) { return session.commitInFlight; })) {
            status.textContent = '保存中です。保存が終わったら更新してください。';
            return;
        }
        if (studio?.shellHost?.keyboard.isIMEBlocked({})) {
            status.textContent = '入力を確定してから更新してください。';
            return;
        }
        // The same beforeunload handlers protect unsaved work on browser refresh.
        location.reload();
    });
})();
