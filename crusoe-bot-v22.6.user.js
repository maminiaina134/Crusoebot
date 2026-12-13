// ==UserScript==
// @name         Crusoe Bot PR Social v22.6 (Optimisé single-account)
// @namespace    http://tampermonkey.net/
// @version      22.6
// @match        *://*.pr.social/*
// @match        *://*.instagram.com/*
// @match        *://*.tiktok.com/*
// @grant        GM_openInTab
// @grant        GM_setValue
// @grant        GM_getValue
// @run-at       document-idle
// ==/UserScript==

(function() {
    'use strict';

    if (window.__crusoeV === 22.6) return; window.__crusoeV = 22.6;

    const VUE = (typeof unsafeWindow !== 'undefined' && unsafeWindow) ? unsafeWindow : window;

    // ===== RÉGLAGES D'OPTIMISATION (à ajuster selon ta stratégie) =====
    const PRIX_MIN = 0.002;        // prix minimum d'une tâche en $ (0 = pas de filtre)
    const PLACES_MIN = 0;          // places restantes minimum (0 = pas de filtre ; ex. 500)
    const HC_DEBUT = 2, HC_FIN = 6; // heures creuses : pause entre 2h et 6h (valeurs identiques = désactivé)
    const BRUIT_PROBA = 0.10;      // probabilité de clic aléatoire "humain" (0 = désactivé)

    const sEco = document.createElement('style');
    sEco.textContent = 'img,video,picture{display:none!important}';
    document.documentElement.appendChild(sEco);

    const alea = (a, b) => Math.floor(Math.random() * ((b - a) * 1000 + 1)) + a * 1000;

    function simulerClic(el) {
        ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'].forEach(ev => {
            let evt;
            try { evt = new MouseEvent(ev, {bubbles: true, cancelable: true, view: VUE}); }
            catch (e) { evt = new MouseEvent(ev, {bubbles: true, cancelable: true}); }
            el.dispatchEvent(evt);
        });
        if (el.click) el.click();
    }

    // --- PARTIE 1 : INSTAGRAM / TIKTOK (UNIQUEMENT onglet ouvert par le bot) ---
    if (!location.hostname.includes('pr.social')) {
        let actifEnfant = sessionStorage.getItem('cb_tab') === '1';
        if (!actifEnfant) {
            try {
                const t = parseInt(GM_getValue('cb_enfant', '0'), 10);
                if (t && Date.now() - t < 60000) {
                    sessionStorage.setItem('cb_tab', '1');
                    GM_setValue('cb_enfant', '0');
                    actifEnfant = true;
                }
            } catch (e) {}
        }
        if (!actifEnfant) return;   // onglet manuel : le script ne fait RIEN

        let tentatives = 0, followClique = false, likeClique = false, cookiesOk = false;

        const finEnfant = (ok) => {
            try { GM_setValue('cb_done', ok ? 'ok' : 'ko'); } catch (e) {}
            sessionStorage.setItem('cb_nostart', '1');
            setTimeout(() => {
                try { window.close(); } catch (e) {}
                setTimeout(() => { location.href = 'https://pr.social/tasks'; }, 1000);
            }, 800);
        };

        const boucleInsta = setInterval(() => {
            tentatives++;
            const visibles = Array.from(document.querySelectorAll('button, div[role="button"]')).filter(b => b.offsetParent !== null);

            const dejaSuivi = visibles.find(b => ['suivi(e)', 'following', 'abonné(e)', 'demande envoyée'].some(m => b.textContent.trim().toLowerCase().includes(m)));
            if (dejaSuivi) { clearInterval(boucleInsta); finEnfant(true); return; }

            if (!cookiesOk) {
                const btnCookies = visibles.find(b => ['tout accepter', 'accept all', 'allow all cookies', 'accepter tout', 'tout autoriser', 'only allow essential'].some(m => b.textContent.trim().toLowerCase().includes(m)));
                if (btnCookies) { simulerClic(btnCookies); cookiesOk = true; return; }
            }

            const btnSuivre = visibles.find(b => ['suivre', 'follow', "s'abonner"].some(m => b.textContent.trim().toLowerCase().includes(m)));
            const btnLike = document.querySelector('svg[aria-label="J’aime"], svg[aria-label="Like"], svg[aria-label="Unlike"], [data-e2e="like-icon"]')?.closest('button, div[role="button"]');

            if (tentatives > 4 && !followClique && !btnSuivre) {
                const t = (document.body.innerText || '').toLowerCase();
                if (t.includes('se connecter') || t.includes('log in') || t.includes('sign up') || t.includes('créez un compte')) {
                    clearInterval(boucleInsta); finEnfant(false); return;
                }
            }

            if (btnSuivre && !followClique) {
                simulerClic(btnSuivre); followClique = true;
            } else if (followClique && !btnSuivre) {
                clearInterval(boucleInsta); finEnfant(true);
            } else if (!btnSuivre && btnLike && !likeClique) {
                simulerClic(btnLike); likeClique = true;
                clearInterval(boucleInsta); finEnfant(true);
            } else if (tentatives > 8) {
                clearInterval(boucleInsta); finEnfant(followClique || likeClique);
            }
        }, 1200);
        return;
    }

    // --- PARTIE 2 : BOT PRINCIPAL SUR PR.SOCIAL ---
    const R_MIN = 0.16, R_MAX = 0.95, D_MIN = 90, D_MAX = 180, C_T_MIN = 15, C_T_MAX = 22, C_P_MIN = 8, C_P_MAX = 12;

    const storedSeuil = localStorage.getItem('cb_s');
    let seuil = storedSeuil !== null ? parseFloat(storedSeuil) : parseFloat((Math.random() * (R_MAX - R_MIN) + R_MIN).toFixed(2));
    if (isNaN(seuil)) seuil = parseFloat((Math.random() * (R_MAX - R_MIN) + R_MIN).toFixed(2));
    localStorage.setItem('cb_s', seuil);

    let actif = false, pauseC = false, nbT = parseInt(localStorage.getItem('cb_nb') || '0', 10) || 0, tmr = null, stepTmr = null, last = Date.now(), ess = 0, pAbo = 0, scansVide = 0, ongletEnfant = null, echecs = 0;
    let ouvStrat = 0, ouvT = 0, lastRun = 0;

    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;bottom:75px;right:10px;z-index:2147483647;background:#141414;color:#f5b942;border:2px solid #f5b942;border-radius:12px;padding:10px;width:215px;font-family:sans-serif;font-size:12px;box-shadow:0 6px 18px rgba(0,0,0,0.9);touch-action:none;user-select:none';
    box.innerHTML = `<div id="cb-hdr" style="font-weight:bold;margin-bottom:4px;display:flex;justify-content:space-between;align-items:center;padding:4px 0;border-bottom:1px solid #333;touch-action:none"><span>✥ CRUSOE v22.6</span><div><span id="cb-st" style="color:#ff4d4d;margin-right:6px">OFF</span><button id="cb-min" type="button" style="background:#333;color:#fff;border:none;border-radius:4px;padding:1px 6px;font-weight:bold">—</button></div></div><div id="cb-body"><div style="color:#fff;margin-bottom:3px">Tâches: <b id="cb-nb">${nbT}</b> | Cible: <b id="cb-tg" style="color:#4dff88">$${seuil.toFixed(2)}</b></div><div style="color:#bbb;font-size:11px;margin-bottom:2px">🔄 Cycle: <b id="cb-cy" style="color:#4dff88">Prêt</b></div><div style="color:#bbb;font-size:11px;margin-bottom:6px">⏱ Fin: <b id="cb-tm" style="color:#f5b942">1h30-3h</b></div><div id="cb-lg" style="background:#222;padding:5px;border-radius:5px;font-size:11px;color:#ccc;margin-bottom:8px">Prêt.</div><button id="cb-bt" type="button" style="width:100%;padding:10px;background:#f5b942;color:#000;font-weight:bold;border:none;border-radius:6px">▶ START</button></div>`;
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

    if (localStorage.getItem('cb_on') === '1' && sessionStorage.getItem('cb_nostart') !== '1') start();

    const fmt = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}m${String(s % 60).padStart(2, '0')}s`; };

    function tick() {
        try { tickCore(); }
        catch (e) { lg.textContent = '⚠ ERR tick: ' + (e && e.message ? e.message : String(e)); }
    }

    function tickCore() {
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
        if (actif && !pauseC && lastRun && Date.now() - lastRun > 20000) { lg.textContent = '🐕 Watchdog: relance...'; clearTimeout(stepTmr); stepTmr = setTimeout(run, 500); lastRun = Date.now(); }
    }

    function start() {
        if (!localStorage.getItem('cb_fin')) localStorage.setItem('cb_fin', String(Date.now() + (Math.floor(Math.random() * (D_MAX - D_MIN + 1)) + D_MIN) * 60000));
        if (!localStorage.getItem('cb_fc')) localStorage.setItem('cb_fc', String(Date.now() + (Math.floor(Math.random() * (C_T_MAX - C_T_MIN + 1)) + C_T_MIN) * 60000));
        actif = true; last = Date.now(); lastRun = Date.now(); scansVide = 0; echecs = 0; bt.textContent = '⏹ STOP'; bt.style.background = '#ff4d4d'; bt.style.color = '#fff'; st.textContent = 'ON'; st.style.color = '#4dff88'; lg.textContent = 'Recherche...';
        clearInterval(tmr); clearTimeout(stepTmr); tick(); tmr = setInterval(tick, 1000); stepTmr = setTimeout(run, 1000);
    }

    function stop(m) { actif = false; clearInterval(tmr); clearTimeout(stepTmr); bt.textContent = '▶ START'; bt.style.background = '#f5b942'; bt.style.color = '#000'; st.textContent = 'OFF'; st.style.color = '#ff4d4d'; tm.textContent = '1h30-3h'; cy.textContent = 'Arrêté'; lg.textContent = m; }

    function clic(sel, txt) { const els = Array.from(document.querySelectorAll(sel)).filter(x => x.offsetParent !== null && !box.contains(x) && x.textContent.trim().toLowerCase().includes(txt)); const cible = els.sort((a, b) => a.textContent.length - b.textContent.length)[0]; if (cible) { simulerClic(cible); return cible; } return null; }

    const solde = () => {
        const lbl = Array.from(document.querySelectorAll('div,span,p,h1,h2,h3'))
            .find(e => e.children.length === 0 && /solde\s+disponible/i.test(e.textContent));
        if (!lbl) return null;
        let zone = lbl.parentElement;
        for (let i = 0; i < 3 && zone; i++) {
            const m = (zone.innerText || '').match(/\$\s?(\d+(?:[.,]\d{1,4})?)/);
            if (m) return parseFloat(m[1].replace(',', '.'));
            zone = zone.parentElement;
        }
        return null;
    };

    function quitter() { ess = 0; scansVide = 0; localStorage.removeItem('cb_visite'); if (clic('button,div[role="button"],a', 'trouver des tâches similaires') || clic('button,div[role="button"],a', "afficher d'autres tâches") || clic('button,div[role="button"],a', 'tâche suivante')) return; const x = Array.from(document.querySelectorAll('button,div[role="button"]')).find(e => e.offsetParent !== null && !box.contains(e) && ['×', '✕', 'X'].includes(e.textContent.trim())); if (x) simulerClic(x); else location.pathname = '/tasks'; }

    function tenterOuverture(carte) {
        const now = Date.now();
        if (now - ouvT < 9000) { lg.textContent = 'Ouverture en cours...'; stepTmr = setTimeout(run, alea(2, 3)); return; }
        ouvT = now;
        const hrefValide = a => { const h = a.getAttribute('href') || ''; return h.length > 1 && !h.startsWith('#') && !h.startsWith('javascript:'); };
        const strategies = [
            () => { const a = [carte.matches('a') ? carte : null, carte.closest('a[href]'), carte.querySelector('a[href]')].find(x => x && hrefValide(x)); if (a) { location.href = a.href; return true; } return false; },
            () => { simulerClic(carte); return true; },
            () => { const feuilles = Array.from(carte.querySelectorAll('*')).filter(e => e.children.length === 0 && e.textContent.trim().length > 4).sort((a, b) => b.textContent.length - a.textContent.length); if (feuilles[0]) { simulerClic(feuilles[0]); return true; } return false; },
            () => { if (carte.parentElement) { simulerClic(carte.parentElement); return true; } return false; }
        ];
        let i = ouvStrat % strategies.length, ok = false;
        while (!ok && i < strategies.length) { ok = strategies[i](); if (!ok) i++; }
        if (!ok) { i = 1; strategies[1](); }
        ouvStrat = i + 1;
        lg.textContent = `Ouverture S${i + 1} (${carte.tagName.toLowerCase()})...`;
        stepTmr = setTimeout(run, alea(3, 5));
    }

    function run() {
        lastRun = Date.now();
        try { runCore(); }
        catch (e) {
            lg.textContent = '⚠ ERR: ' + (e && e.message ? e.message : String(e));
            stepTmr = setTimeout(run, alea(3, 5));
        }
    }

    function runCore() {
        if (!actif || pauseC) return; last = Date.now(); const txt = document.body.innerText.toLowerCase();

        if (location.pathname.includes('/my-tasks')) { lg.textContent = 'Retour aux tâches...'; if (!clic('button,div[role="button"],a', 'trouver des tâches similaires')) location.pathname = '/tasks'; stepTmr = setTimeout(run, alea(2, 4)); return; }

        // Filet de sécurité : si un clic aléatoire a quitté /tasks, on y revient
        if (location.pathname === '/' || location.pathname.includes('/home')) { lg.textContent = 'Retour /tasks...'; location.pathname = '/tasks'; stepTmr = setTimeout(run, alea(2, 4)); return; }

        if (location.pathname.includes('/wallet')) {
            const s = solde();
            lg.textContent = 'Solde: ' + (s !== null ? '$' + s.toFixed(2) : '?');
            if (s !== null && s >= seuil) {
                if (clic('button,div[role="button"],a', 'retirer')) {
                    seuil = parseFloat((Math.random() * (R_MAX - R_MIN) + R_MIN).toFixed(2));
                    localStorage.setItem('cb_s', seuil);
                    tg.textContent = '$' + seuil.toFixed(2);
                    lg.textContent = 'Retrait OK !';
                }
                stepTmr = setTimeout(() => { location.pathname = '/tasks'; }, alea(4, 7));
            } else {
                stepTmr = setTimeout(() => { location.pathname = '/tasks'; }, alea(3, 5));
            }
            return;
        }

        // ⏰ HEURES CREUSES : pause longue (comportement humain)
        const hNow = new Date().getHours();
        if (hNow >= HC_DEBUT && hNow < HC_FIN) { lg.textContent = 'Heures creuses, pause...'; stepTmr = setTimeout(run, alea(60, 90)); return; }

        // 🔁 TROP D'ÉCHECS consécutifs : pause longue pour casser le pattern
        if (echecs >= 3) { echecs = 0; lg.textContent = "Trop d'échecs, pause longue..."; stepTmr = setTimeout(run, alea(30, 60)); return; }

        if (txt.includes('en cours de vérification') && txt.includes('patienter')) { lg.textContent = 'Vérif -> Autres'; pAbo = Date.now() + 300000; quitter(); stepTmr = setTimeout(run, alea(2, 4)); return; }
        if (txt.includes('trop vite')) { if (++ess <= 2) { const p = alea(14, 22); lg.textContent = `Trop vite (${Math.round(p / 1000)}s)...`; stepTmr = setTimeout(() => { clic('button,div[role="button"],a', 'réessayer'); stepTmr = setTimeout(run, alea(2, 4)); }, p); } else { quitter(); stepTmr = setTimeout(run, alea(2, 4)); } return; }
        if (txt.includes('impossible de commencer') || txt.includes('places sont prises') || txt.includes('plus disponible') || txt.includes('pas pu confirmer')) { echecs++; lg.textContent = 'Indispo/Rejet -> Suivante'; quitter(); stepTmr = setTimeout(run, alea(2, 4)); return; }

        if (clic('button,div[role="button"],a', 'tâche suivante')) { ess = 0; scansVide = 0; localStorage.removeItem('cb_visite'); lg.textContent = 'Suivante...'; stepTmr = setTimeout(run, alea(3, 7)); return; }

        const btnVerifier = Array.from(document.querySelectorAll('button,div[role="button"],a')).find(x => x.offsetParent !== null && !box.contains(x) && x.textContent.trim().toLowerCase().startsWith('vérifier'));
        if (btnVerifier) {
            if (localStorage.getItem('cb_visite') !== '1') {
                const blocLien = Array.from(document.querySelectorAll('a,div,span')).find(e => e.offsetParent !== null && !box.contains(e) && (e.textContent.includes('www.instagram.co') || e.textContent.includes('tiktok.com') || e.textContent.includes('youtu')));
                if (blocLien) {
                    const href = (blocLien.closest('a') || blocLien).href || null;
                    localStorage.setItem('cb_visite', '1');
                    localStorage.setItem('cb_touv', String(Date.now()));
                    try { GM_setValue('cb_done', ''); } catch (e) {}
                    try { GM_setValue('cb_enfant', String(Date.now())); } catch (e) {}
                    if (href && typeof GM_openInTab === 'function') {
                        ongletEnfant = GM_openInTab(href, { active: true, insert: true, setParent: false });
                        lg.textContent = 'Nouvel onglet ouvert...';
                    } else if (href) {
                        lg.textContent = 'Ouverture lien...'; location.href = href;
                    } else {
                        lg.textContent = 'Ouverture lien...';
                        simulerClic(blocLien.closest('a, button, div[role="button"]') || blocLien);
                    }
                    stepTmr = setTimeout(run, alea(3, 5));
                    return;
                } else {
                    lg.textContent = 'Lien introuvable, tâche suivante...';
                    quitter(); stepTmr = setTimeout(run, alea(2, 4)); return;
                }
            }
            let done = '';
            try { done = GM_getValue('cb_done', ''); } catch (e) { done = 'ok'; }
            const attente = Date.now() - parseInt(localStorage.getItem('cb_touv') || '0', 10);

            if (done === 'ko') {
                echecs++;
                if (ongletEnfant) { try { ongletEnfant.close(); } catch (e) {} ongletEnfant = null; }
                localStorage.removeItem('cb_visite');
                lg.textContent = 'Échec onglet -> suivante';
                if (!clic('button,div[role="button"],a', 'annuler la tâche')) quitter();
                stepTmr = setTimeout(run, alea(2, 4));
                return;
            }

            if (done === 'ok' || attente > 40000) {
                if (ongletEnfant) { try { ongletEnfant.close(); } catch (e) {} ongletEnfant = null; }
                lg.textContent = done === 'ok' ? 'Validation en cours...' : 'Timeout -> vérif...';
                simulerClic(btnVerifier);
                stepTmr = setTimeout(() => {
                    nb.textContent = ++nbT; localStorage.setItem('cb_nb', String(nbT));
                    localStorage.removeItem('cb_visite'); ess = 0; scansVide = 0; echecs = 0;
                    if (nbT % 15 === 0) { lg.textContent = 'Check solde...'; stepTmr = setTimeout(() => { location.href = '/wallet'; }, alea(2, 4)); return; }
                    const p = alea(10, 20); lg.textContent = `Validé ! (${Math.round(p / 1000)}s)`; stepTmr = setTimeout(run, p);
                }, alea(2, 4));
            } else {
                lg.textContent = `Attente onglet (${Math.round(attente / 1000)}s)...`;
                stepTmr = setTimeout(run, alea(2, 3));
            }
            return;
        }

        if (clic('button,div[role="button"],a', 'commencer')) { localStorage.removeItem('cb_visite'); lg.textContent = 'Démarrage tâche...'; stepTmr = setTimeout(run, alea(2, 4)); return; }

        // 🧍 BRUIT HUMAIN : parfois un clic aléatoire anodin (jamais sur zones dangereuses)
        if (BRUIT_PROBA > 0 && location.pathname.includes('/tasks') && Math.random() < BRUIT_PROBA) {
            const dangereux = ['déconnexion', 'logout', 'se déconnecter', 'supprimer', 'annuler', 'retirer', 'paramètres', 'stop', 'wallet', 'solde'];
            const cibles = Array.from(document.querySelectorAll('button, a')).filter(e => {
                if (e.offsetParent === null || box.contains(e)) return false;
                const tl = e.textContent.toLowerCase();
                return tl.length > 0 && tl.length < 40 && !dangereux.some(d => tl.includes(d));
            });
            if (cibles.length > 4) {
                simulerClic(cibles[Math.floor(Math.random() * Math.min(cibles.length, 10))]);
                lg.textContent = 'Bruit humain...';
                stepTmr = setTimeout(run, alea(2, 4));
                return;
            }
        }

        // --- DÉTECTION DE CARTE + FILTRES PRIX / PLACES ---
        const cartes = Array.from(document.querySelectorAll('a, li, div, article, button, tr')).filter(e => {
            if (box.contains(e) || e.offsetParent === null) return false;
            const t = e.textContent, tl = t.toLowerCase();
            if (t.length > 140) return false;
            if (!(tl.includes('restantes') || tl.includes('places'))) return false;
            const prixM = t.match(/\$\s?(\d+(?:[.,]\d{1,4})?)/);
            if (!prixM) return false;
            const prix = parseFloat(prixM[1].replace(',', '.'));
            if (PRIX_MIN > 0 && prix < PRIX_MIN) return false;              // filtre prix
            const mRest = tl.match(/(\d+)\s*restantes/);
            const mPlc = tl.match(/places\s*:\s*([\d.,]+)/);
            let places = null;
            if (mRest) places = parseInt(mRest[1].replace(/\D/g, ''), 10);
            else if (mPlc) places = parseInt(mPlc[1].replace(/\D/g, ''), 10);
            if (places === 0) return false;                                 // épuisée
            if (PLACES_MIN > 0 && places !== null && places < PLACES_MIN) return false;  // filtre places
            return true;
        });
        if (cartes.length) {
            const premier = cartes[0];
            const carte = cartes.filter(c => c === premier || premier.contains(c)).pop() || premier;
            ess = 0; scansVide = 0;
            // Tâche renouvelable (>10 000 places) : mémorisée pour info
            const tC = carte.textContent.toLowerCase();
            const mR = tC.match(/(\d+)\s*restantes/) || tC.match(/places\s*:\s*([\d.,]+)/);
            if (mR && parseInt(mR[1].replace(/\D/g, ''), 10) > 10000) {
                localStorage.setItem('cb_renouvelable', (carte.textContent || '').substring(0, 50));
            }
            try { carte.scrollIntoView({ block: 'center' }); } catch (e) {}
            tenterOuverture(carte);
            return;
        }

        scansVide++;
        const nbLignes = (document.body.innerText.match(/restantes|places/gi) || []).length;
        if (scansVide <= 3) { lg.textContent = `Scan ${scansVide}/3 · ${nbLignes} lignes`; window.scrollBy(0, 350); stepTmr = setTimeout(run, alea(2, 4)); }
        else { scansVide = 0; lg.textContent = 'Retour en haut...'; window.scrollTo(0, 0); stepTmr = setTimeout(run, alea(2, 4)); }
    }
})();
