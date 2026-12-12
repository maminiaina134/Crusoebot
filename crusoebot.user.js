// ==UserScript==
// @name         Crusoe Bot PR Social v21.0 (Calibré Captures)
// @namespace    http://tampermonkey.net
// @version      21.0
// @match        *://*.pr.social/*
// @match        https://instagram.com*
// @match        https://instagram.com*
// @match        https://tiktok.com*
// @grant        none
// ==/UserScript==

(function() {
    'use strict';

    const sEco = document.createElement('style');
    sEco.textContent = 'img,video,picture{display:none!important}';
    document.documentElement.appendChild(sEco);

    const alea = (a, b) => Math.floor(Math.random() * ((b - a) * 1000 + 1)) + a * 1000;
    function simulerClic(el) { ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'].forEach(ev => el.dispatchEvent(new MouseEvent(ev, {bubbles: true, cancelable: true, view: window}))); if (el.click) el.click(); }

    // --- PARTIE 1 : EXÉCUTION SUR INSTAGRAM / TIKTOK (CAPTURES 3 & 4) ---
    if (!location.hostname.includes('pr.social')) {
        let tentatives = 0;
        const boucleInsta = setInterval(() => {
            tentatives++;
            const btns = Array.from(document.querySelectorAll('button, div[role="button"]'));
            // Si déjà passé à "Suivi(e)" ou "Following", on revient sur pr.social
            const dejaSuivi = btns.find(b => b.offsetParent !== null && ['suivi(e)', 'following', 'abonné(e)'].some(m => b.textContent.trim().toLowerCase().includes(m)));
            if (dejaSuivi) {
                clearInterval(boucleInsta);
                setTimeout(() => { location.href = 'https://pr.social'; }, alea(2, 4));
                return;
            }
            // Sinon clique sur le bouton bleu "Suivre" ou le coeur "J’aime"
            const btnSuivre = btns.find(b => b.offsetParent !== null && ['suivre', 'follow', "s'abonner"].includes(b.textContent.trim().toLowerCase()));
            const btnLike = document.querySelector('svg[aria-label="J’aime"], svg[aria-label="Like"]')?.closest('button, div[role="button"]');
            if (btnSuivre) {
                simulerClic(btnSuivre);
            } else if (btnLike) {
                simulerClic(btnLike);
                clearInterval(boucleInsta);
                setTimeout(() => { location.href = 'https://pr.social'; }, alea(3, 5));
            } else if (tentatives > 12) {
                clearInterval(boucleInsta);
                location.href = 'https://pr.social';
            }
        }, 1500);
        return;
    }

    // --- PARTIE 2 : BOT PRINCIPAL SUR PR.SOCIAL (CAPTURES 1, 2 & 6) ---
    const R_MIN = 0.16, R_MAX = 0.95, D_MIN = 90, D_MAX = 180, C_T_MIN = 15, C_T_MAX = 22, C_P_MIN = 8, C_P_MAX = 12;
    let seuil = parseFloat(localStorage.getItem('cb_s')) || parseFloat((Math.random() * (R_MAX - R_MIN) + R_MIN).toFixed(2));
    localStorage.setItem('cb_s', seuil);
    let actif = false, pauseC = false, nbT = parseInt(localStorage.getItem('cb_nb') || '0', 10), tmr = null, stepTmr = null, last = Date.now(), ess = 0, pAbo = 0, scansVide = 0;

    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;bottom:75px;right:10px;z-index:2147483647;background:#141414;color:#f5b942;border:2px solid #f5b942;border-radius:12px;padding:10px;width:215px;font-family:sans-serif;font-size:12px;box-shadow:0 6px 18px rgba(0,0,0,0.9);touch-action:none;user-select:none';
    box.innerHTML = `<div id="cb-hdr" style="font-weight:bold;margin-bottom:4px;display:flex;justify-content:space-between;align-items:center;padding:4px 0;border-bottom:1px solid #333;touch-action:none"><span>✥ CRUSOE v21.0</span><div><span id="cb-st" style="color:#ff4d4d;margin-right:6px">OFF</span><button id="cb-min" type="button" style="background:#333;color:#fff;border:none;border-radius:4px;padding:1px 6px;font-weight:bold">—</button></div></div><div id="cb-body"><div style="color:#fff;margin-bottom:3px">Tâches: <b id="cb-nb">${nbT}</b> | Cible: <b id="cb-tg" style="color:#4dff88">$${seuil.toFixed(2)}</b></div><div style="color:#bbb;font-size:11px;margin-bottom:2px">🔄 Cycle: <b id="cb-cy" style="color:#4dff88">Prêt</b></div><div style="color:#bbb;font-size:11px;margin-bottom:6px">⏱ Fin: <b id="cb-tm" style="color:#f5b942">1h30-3h</b></div><div id="cb-lg" style="background:#222;padding:5px;border-radius:5px;font-size:11px;color:#ccc;margin-bottom:8px">Prêt.</div><button id="cb-bt" type="button" style="width:100%;padding:10px;background:#f5b942;color:#000;font-weight:bold;border:none;border-radius:6px">▶ START</button></div>`;
    document.body.appendChild(box);
    let drag = false, offX = 0, offY = 0;
    const hdr = document.getElementById('cb-hdr');
    hdr.addEventListener('pointerdown', e => { if (e.target.id === 'cb-min') return; drag = true; hdr.setPointerCapture(e.pointerId); const r = box.getBoundingClientRect(); offX = e.clientX - r.left; offY = e.clientY - r.top; });
    hdr.addEventListener('pointermove', e => { if (!drag) return; e.preventDefault(); box.style.left = Math.max(0, Math.min(window.innerWidth - box.offsetWidth, e.clientX - offX)) + 'px'; box.style.top = Math.max(0, Math.min(window.innerHeight - box.offsetHeight, e.clientY - offY)) + 'px'; box.style.right = 'auto'; box.style.bottom = 'auto'; });
    hdr.addEventListener('pointerup', () => { drag = false; });

    const bodyDiv = document.getElementById('cb-body'), minBtn = document.getElementById('cb-min');
    minBtn.onclick = () => { const c = bodyDiv.style.display === 'none'; bodyDiv.style.display = c ? 'block' : 'none'; box.style.width = c ? '215px' : '155px'; minBtn.textContent = c ? '—' : '+'; };

    const bt = document.getElementById('cb-bt'), st = document.getElementById('cb-st'), lg = document.getElementById('cb-lg'), nb = document.getElementById('cb-nb'), tg = document.getElementById('cb-tg'), tm = document.getElementById('cb-tm'), cy = document.getElementById('cb-cy');

    bt.addEventListener('click', e => {
        e.preventDefault(); e.stopImmediatePropagation();
        if (!actif) {
            localStorage.setItem('cb_fin', String(Date.now() + (Math.floor(Math.random() * (D_MAX - D_MIN + 1)) + D_MIN) * 60000));
            localStorage.setItem('cb_fc', String(Date.now() + (Math.floor(Math.random() * (C_T_MAX - C_T_MIN + 1)) + C_T_MIN) * 60000));
            localStorage.setItem('cb_mp', '0'); localStorage.setItem('cb_on', '1'); localStorage.removeItem('cb_visite'); start();
        } else {
            localStorage.setItem('cb_on', '0'); localStorage.removeItem('cb_fin'); localStorage.removeItem('cb_fc'); localStorage.removeItem('cb_visite'); stop('Arrêté.');
        }
    }, true);
    if (localStorage.getItem('cb_on') === '1') start();

    const fmt = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}m${String(s % 60).padStart(2, '0')}s`; };

    function tick() {
        const now = Date.now(), rTot = parseInt(localStorage.getItem('cb_fin') || '0', 10) - now;
        if (rTot <= 0) { localStorage.setItem('cb_on', '0'); stop('⏱ Terminé !'); return; }
        const s = Math.floor(rTot / 1000); tm.textContent = `${Math.floor(s / 3600)}h${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}m`;
        const fc = parseInt(localStorage.getItem('cb_fc') || '0', 10); pauseC = localStorage.getItem('cb_mp') === '1';
        if (now >= fc) {
            if (!pauseC) { const pm = Math.floor(Math.random() * (C_P_MAX - C_P_MIN + 1)) + C_P_MIN; localStorage.setItem('cb_fc', String(now + pm * 60000)); localStorage.setItem('cb_mp', '1'); pauseC = true; lg.textContent = `☕ Pause (${pm}m)...`; }
            else { const tmMin = Math.floor(Math.random() * (C_T_MAX - C_T_MIN + 1)) + C_T_MIN; localStorage.setItem('cb_fc', String(now + tmMin * 60000)); localStorage.setItem('cb_mp', '0'); pauseC = false; last = now; lg.textContent = 'Reprise !'; stepTmr = setTimeout(run, 1500); }
        }
        const rc = parseInt(localStorage.getItem('cb_fc') || '0', 10) - now;
        cy.textContent = pauseC ? `Pause (${fmt(rc)})` : `Actif (${fmt(rc)})`; cy.style.color = pauseC ? '#f5b942' : '#4dff88';
        if (actif && !pauseC && now - last > 50000) { last = now; lg.textContent = 'Déblocage...'; quitter(); }
    }

    function start() {
        if (!localStorage.getItem('cb_fin')) localStorage.setItem('cb_fin', String(Date.now() + (Math.floor(Math.random() * (D_MAX - D_MIN + 1)) + D_MIN) * 60000));
        if (!localStorage.getItem('cb_fc')) localStorage.setItem('cb_fc', String(Date.now() + (Math.floor(Math.random() * (C_T_MAX - C_T_MIN + 1)) + C_T_MIN) * 60000));
        actif = true; last = Date.now(); scansVide = 0; bt.textContent = '⏹ STOP'; bt.style.background = '#ff4d4d'; bt.style.color = '#fff'; st.textContent = 'ON'; st.style.color = '#4dff88'; lg.textContent = 'Recherche...';
        clearInterval(tmr); clearTimeout(stepTmr); tick(); tmr = setInterval(tick, 1000); stepTmr = setTimeout(run, 1000);
    }

    function stop(m) { actif = false; clearInterval(tmr); clearTimeout(stepTmr); bt.textContent = '▶ START'; bt.style.background = '#f5b942'; bt.style.color = '#000'; st.textContent = 'OFF'; st.style.color = '#ff4d4d'; tm.textContent = '1h30-3h'; cy.textContent = 'Arrêté'; lg.textContent = m; }
    function clic(sel, txt) { const els = Array.from(document.querySelectorAll(sel)).filter(x => x.offsetParent !== null && !box.contains(x) && x.textContent.trim().toLowerCase().includes(txt)); const cible = els.sort((a, b) => a.textContent.length - b.textContent.length)[0]; if (cible) { simulerClic(cible); return cible; } return null; }
    const solde = () => { const m = document.body.innerText.match(/\$\s?(\d+\.\d{2,4})/); return m ? parseFloat(m[1]) : 0; };
    function quitter() { ess = 0; scansVide = 0; localStorage.removeItem('cb_visite'); if (clic('button,div[role="button"],a', 'trouver des tâches similaires') || clic('button,div[role="button"],a', "afficher d'autres tâches") || clic('button,div[role="button"],a', 'tâche suivante')) return; const x = Array.from(document.querySelectorAll('button,div[role="button"]')).find(e => e.offsetParent !== null && !box.contains(e) && ['×', '✕', 'X'].includes(e.textContent.trim())); if (x) simulerClic(x); else location.pathname = '/tasks'; }

    function run() {
        if (!actif || pauseC) return; last = Date.now(); const txt = document.body.innerText.toLowerCase();
        if (location.pathname.includes('/my-tasks')) { lg.textContent = 'Retour aux tâches...'; if (!clic('button,div[role="button"],a', 'trouver des tâches similaires')) location.pathname = '/tasks'; stepTmr = setTimeout(run, alea(2, 4)); return; }
        if (location.pathname.includes('/wallet')) { if (clic('button,div[role="button"],a', 'retirer') && solde() >= seuil) { seuil = parseFloat((Math.random() * (R_MAX - R_MIN) + R_MIN).toFixed(2)); localStorage.setItem('cb_s', seuil); tg.textContent = '$' + seuil.toFixed(2); lg.textContent = 'Retrait OK !'; } stepTmr = setTimeout(() => { location.pathname = '/tasks'; }, alea(3, 5)); return; }
        if (solde() >= seuil) { lg.textContent = `Cible $${seuil.toFixed(2)} !`; stepTmr = setTimeout(() => { location.href = '/wallet?do=withdraw'; }, alea(2, 4)); return; }
        if (txt.includes('en cours de vérification') && txt.includes('patienter')) { lg.textContent = 'Vérif -> Autres'; pAbo = Date.now() + 300000; quitter(); stepTmr = setTimeout(run, alea(2, 4)); return; }
        if (txt.includes('trop vite')) { if (++ess <= 2) { const p = alea(14, 22); lg.textContent = `Trop vite (${Math.round(p / 1000)}s)...`; stepTmr = setTimeout(() => { clic('button,div[role="button"],a', 'réessayer'); stepTmr = setTimeout(run, alea(2, 4)); }, p); } else { quitter(); stepTmr = setTimeout(run, alea(2, 4)); } return; }
        if (txt.includes('impossible de commencer') || txt.includes('places sont prises') || txt.includes('plus disponible') || txt.includes('pas pu confirmer')) { lg.textContent = 'Indispo/Rejet -> Suivante'; quitter(); stepTmr = setTimeout(run, alea(2, 4)); return; }

        // Capture 6 : Clic sur "Tâche suivante"
        if (clic('button,div[role="button"],a', 'tâche suivante')) { ess = 0; scansVide = 0; localStorage.removeItem('cb_visite'); lg.textContent = 'Suivante...'; stepTmr = setTimeout(run, alea(3, 7)); return; }

        // Capture 2 : Si la tâche est "En cours" (bouton "Vérifier mon..." visible)
        const btnVerifier = Array.from(document.querySelectorAll('button,div[role="button"],a')).find(x => x.offsetParent !== null && !box.contains(x) && x.textContent.trim().toLowerCase().startsWith('vérifier'));
        if (btnVerifier) {
            // Si on n'a pas encore visité le lien Instagram, on clique sur la carte "www.instagram.co..."
            if (localStorage.getItem('cb_visite') !== '1') {
                const blocLien = Array.from(document.querySelectorAll('a,div,span')).find(e => e.offsetParent !== null && !box.contains(e) && (e.textContent.includes('www.instagram.co') || e.textContent.includes('tiktok.com') || e.textContent.includes('youtu')));
                if (blocLien) {
                    localStorage.setItem('cb_visite', '1');
                    lg.textContent = 'Ouverture lien Insta...';
                    simulerClic(blocLien.closest('a, button, div[role="button"]') || blocLien);
                    stepTmr = setTimeout(run, alea(6, 10));
                    return;
                }
            }
            // Une fois revenu d'Instagram, on clique sur "Vérifier mon abonnement"
            lg.textContent = 'Validation en cours...';
            simulerClic(btnVerifier);
            stepTmr = setTimeout(() => { nb.textContent = ++nbT; localStorage.setItem('cb_nb', String(nbT)); localStorage.removeItem('cb_visite'); ess = 0; scansVide = 0; const p = alea(10, 20); lg.textContent = `Validé ! (${Math.round(p / 1000)}s)`; stepTmr = setTimeout(run, p); }, alea(2, 4));
            return;
        }

        // Capture 1 : Clic sur "Commencer"
        if (clic('button,div[role="button"],a', 'commencer')) { localStorage.removeItem('cb_visite'); lg.textContent = 'Démarrage tâche...'; stepTmr = setTimeout(run, alea(2, 4)); return; }

        // Liste principale : clic sur la carte de tâche via "places :"
        const lignePlace = Array.from(document.querySelectorAll('*')).find(e => e.children.length === 0 && e.offsetParent !== null && !box.contains(e) && e.textContent.toLowerCase().includes('places :') && !e.textContent.includes('places : 0') && !(Date.now() < pAbo && (e.parentElement?.innerText || '').toLowerCase().includes('abonnement')));
        if (lignePlace) { ess = 0; scansVide = 0; lg.textContent = 'Ouverture tâche...'; const carte = lignePlace.closest('a, button, [role="button"], li') || lignePlace.parentElement?.parentElement || lignePlace; simulerClic(carte); stepTmr = setTimeout(run, alea(2, 4)); return; }

        scansVide++;
        if (scansVide <= 3) { lg.textContent = `Scan (${scansVide}/3)...`; window.scrollBy(0, 350); stepTmr = setTimeout(run, alea(2, 4)); } else { scansVide = 0; lg.textContent = 'Retour en haut...'; window.scrollTo(0, 0); stepTmr = setTimeout(run, alea(2, 4)); }
    }
})();
