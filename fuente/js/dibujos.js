// Retratos de las piezas. El color del bando llega por la variable CSS --bando.
(function () {
  'use strict';

  const PIEL = '#e9b98f', PIEL_CLARA = '#f3d2b3', OJO = '#231a14';
  const ojos = (y, a = 27, b = 37) => `<circle cx="${a}" cy="${y}" r="1.9" fill="${OJO}"/><circle cx="${b}" cy="${y}" r="1.9" fill="${OJO}"/>`;

  const DIBUJOS = {
    bufon: `
      <path d="M10 60q3-18 22-18t22 18" fill="var(--bando)"/>
      <path d="M12 43l9 12 5-6 6 10 6-10 5 6 9-12z" fill="#e9b93f"/>
      <ellipse cx="32" cy="33" rx="14" ry="15" fill="#fff3d4"/>
      <path d="M17 29q8-2 15 3 7-5 15-3l-5 9-10-3-10 3z" fill="#52336c"/>
      <path d="M23 32l6 1-4 2zm18 0-6 1 4 2z" fill="white"/>
      <path d="M27 40q5 5 10 0" fill="none" stroke="#9e2934" stroke-width="2"/>
      <path d="M16 28Q14 15 5 20q9-17 24-5L33 5l7 10q14-9 19 5-8-4-11 8z" fill="#703b88"/>
      <path d="M23 27L33 5l8 22z" fill="var(--bando)"/>
      <path d="M16 26h32" stroke="#da9e2f" stroke-width="4"/>
      <g fill="#ffd257"><circle cx="6" cy="20" r="3"/><circle cx="58" cy="20" r="3"/><circle cx="33" cy="6" r="3"/></g>`,
    enano: `
      <path d="M10 60q2-15 22-15t22 15z" fill="var(--bando)"/>
      <path d="M17 24Q7 22 7 9q5 8 14 8zM47 24q10-2 10-15-5 8-14 8z" fill="#efe3c4"/>
      <rect x="19" y="24" width="26" height="17" rx="5" fill="${PIEL}"/>
      <path d="M17 33q5 5 15 4 10 1 15-4 3 17-15 27Q14 50 17 33z" fill="#c4622a"/>
      <path d="M22 38q5-5 10-1 5-4 10 1-5 4-10 1-5 3-10-1z" fill="#e08a48"/>
      <circle cx="32" cy="34" r="3.4" fill="#d99a72"/>
      ${ojos(30)}
      <path d="M16 27q0-18 16-18t16 18z" fill="#8f9ba6"/>
      <path d="M16 23h32v5H16z" fill="#5f6b76"/><path d="M30 9h4v19h-4z" fill="#d9a83f"/>`,
    elfo: `
      <path d="M12 60q2-14 20-14t20 14z" fill="var(--bando)"/>
      <path d="M17 52Q11 14 32 10q21 4 15 42z" fill="#e6c665"/>
      <path d="M22 32 7 22q3 14 16 15zM42 32l15-10q-3 14-16 15z" fill="${PIEL_CLARA}"/>
      <path d="M21 28q0-12 11-12t11 12q0 14-11 20-11-6-11-20z" fill="${PIEL_CLARA}"/>
      <path d="M20 31q1-17 13-17-3 9-13 17zM44 31q0-14-11-17 2 9 11 17z" fill="#f2d980"/>
      <path d="M20 25q12-6 24 0" fill="none" stroke="#3f8f62" stroke-width="2.4"/><path d="m32 19 3 4-3 5-3-5z" fill="#6fd29a"/>
      ${ojos(33, 27.5, 36.5)}
      <path d="M29 41q3 2 6 0" fill="none" stroke="#a5563f" stroke-width="1.6" stroke-linecap="round"/>`,
    mago: `
      <path d="M11 60q2-14 21-14t21 14z" fill="var(--bando)"/>
      <rect x="21" y="25" width="22" height="16" rx="6" fill="${PIEL}"/>
      <path d="M19 32q13 9 26 0 2 18-13 29-15-11-13-29z" fill="#eef0f2"/>
      <path d="M23 38q5-4 9 0 4-4 9 0-5 4-9 1-4 3-9-1z" fill="#cfd5db"/>
      ${ojos(31)}
      <path d="M22 27.500q5-3 8 0M34 27.500q3-3 8 0" stroke="#eef0f2" stroke-width="2.200" fill="none"/>
      <path d="M19 25Q26 12 40 3q-4 9 5 22z" fill="var(--bando)"/>
      <path d="M20.500 22q12 4 23 0l1.500 4H19z" fill="#d9a83f"/>
      <ellipse cx="32" cy="26" rx="20" ry="3.400" fill="var(--bando-osc)"/>
      <path d="m33 11 1.300 2.700 3 .4-2.200 2.100.5 3-2.600-1.400-2.600 1.400.5-3-2.200-2.100 3-.4z" fill="#f4d77c"/>`,
    golem: `
      <path d="M6 60V46l9-6h34l9 6v14z" fill="#6f7a75"/>
      <path d="M6 46l9-6 5 6-6 6zM58 46l-9-6-5 6 6 6z" fill="#8d9994"/>
      <path d="M17 14l8-6h16l7 7v22l-7 6H23l-7-7z" fill="#98a59f"/>
      <path d="M17 14l8-6h16l-6 7-10 2z" fill="#b9c4bf"/><path d="M16 36V24l5 3 2 16z" fill="#7d8984"/>
      <path d="M21 24h9v5h-8zM34 24h9l-1 5h-8z" fill="#28302d"/>
      <circle cx="26" cy="26.500" r="2" fill="#ffd257"/><circle cx="38" cy="26.500" r="2" fill="#ffd257"/>
      <path d="M25 36h14" stroke="#28302d" stroke-width="2.600"/>
      <path d="m42 9-3 6 4 4" fill="none" stroke="#5c6762" stroke-width="1.600"/>
      <path d="m32 45 6 6-6 7-6-7z" fill="var(--bando)"/><path d="M13 16q4-7 11-8-3 5-9 9z" fill="#5f9450"/>`,
    dragon: `
      <path d="M12 60q-2-20 14-24l18 2q9 8 6 22z" fill="var(--bando)"/>
      <path d="M26 60q-3-12 4-18l10 1q6 7 3 17z" fill="#ecd39a"/>
      <path d="M22 18Q12 14 11 3q8 7 17 9zM42 18q10-4 11-15-8 7-17 9z" fill="#ecd39a"/>
      <path d="M17 28 6 23l8 13zM47 28l11-5-8 13z" fill="var(--bando-osc)"/>
      <path d="M16 24q3-13 16-13t16 13q1 9-5 13 0 11-11 11T21 37q-6-4-5-13z" fill="var(--bando)"/>
      <path d="M22 37q10-6 20 0 0 10-10 10t-10-10z" fill="var(--bando-osc)"/>
      <path d="m20 23 9 4q-4 5-8 1zM44 23l-9 4q4 5 8 1z" fill="#ffd257"/>
      <path d="M25.500 25v4M38.500 25v4" stroke="${OJO}" stroke-width="1.800"/>
      <circle cx="28.500" cy="38" r="1.400" fill="${OJO}"/><circle cx="35.500" cy="38" r="1.400" fill="${OJO}"/>
      <path d="m26 43 2 5 2-4M34 44l2 4 2-5" fill="#fff"/>`,
    rey: `
      <path d="M8 60q2-16 24-16t24 16z" fill="var(--bando)"/>
      <path d="M17 48q15 9 30 0l4 6q-19 9-38 0z" fill="#f5f1e6"/>
      <path d="M22 53v3M32 55v3M42 53v3" stroke="#2a2a2a" stroke-width="2"/>
      <path d="M18 24h28v16q-5 6-14 6t-14-6z" fill="#7a4a28"/>
      <rect x="21" y="22" width="22" height="17" rx="5" fill="${PIEL}"/>
      <path d="M20 34q12 5 24 0 0 14-12 18-12-4-12-18z" fill="#7a4a28"/>
      <path d="M28 40q4 2.500 8 0" stroke="#e9a58a" stroke-width="2" fill="none" stroke-linecap="round"/>
      ${ojos(30)}
      <path d="M16 25 14 7l9 8 9-12 9 12 9-8-2 18z" fill="#e9b93f"/>
      <path d="M16 21h32v5H16z" fill="#b98420"/>
      <circle cx="32" cy="15" r="2.600" fill="var(--bando)"/><circle cx="23" cy="23.500" r="1.500" fill="#fff"/><circle cx="41" cy="23.500" r="1.500" fill="#fff"/>`
  };

  window.dibujo = tipo => `<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">${DIBUJOS[tipo]}</svg>`;
})();
