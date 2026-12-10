/* Hlasy pro Gemini 4 Live Translate: rychlá volba (Napodobit / Mužský / Ženský) a 30 hlasů z tabulky Googlu.
 * Stejný seznam jako v aplikaci DAB pro Android (VoiceCatalog.java). Pohlaví podle tabulky Googlu
 * „Chirp 3: HD voices“, přečteno 6. 12. 2026. Načítá ho okno rozšíření, nastavení i offscreen. */
const GeminiVoices = (() => {
  const MALE = 'Charon', FEMALE = 'Kore';
  const FEMALES = ' Achernar Aoede Autonoe Callirrhoe Despina Erinome Gacrux Kore Laomedeia Leda Pulcherrima Sulafat Vindemiatrix Zephyr ';
  const LIST = [
    ['Kore','pevný'],['Puck','svižný'],['Charon','věcný'],['Zephyr','jasný'],['Fenrir','vzrušený'],['Leda','mladistvý'],
    ['Orus','pevný'],['Aoede','svěží'],['Callirrhoe','pohodový'],['Autonoe','jasný'],['Enceladus','dýchavý'],['Iapetus','čistý'],
    ['Umbriel','pohodový'],['Algieba','hladký'],['Despina','hladký'],['Erinome','čistý'],['Algenib','chraplavý'],['Rasalgethi','věcný'],
    ['Laomedeia','svižný'],['Achernar','měkký'],['Alnilam','pevný'],['Schedar','vyrovnaný'],['Gacrux','zralý'],['Pulcherrima','výrazný'],
    ['Achird','přátelský'],['Zubenelgenubi','ležérní'],['Vindemiatrix','jemný'],['Sadachbia','živý'],['Sadaltager','znalý'],['Sulafat','vřelý']
  ];
  const female = id => FEMALES.includes(' ' + id + ' ');
  const known = id => LIST.some(([name]) => name === id);
  return {
    MALE, FEMALE,
    /** Všech 30 hlasů: [{id, female, about, label}]. */
    list: () => LIST.map(([id, about]) => ({ id, female: female(id), about, label: id + ' · ' + (female(id) ? 'žena' : 'muž') + ' — ' + about })),
    /** Volba z nastavení → jméno hlasu pro Google; "" znamená napodobit mluvčího. Neznámé jméno se nepošle. */
    resolve: choice => choice === 'male' ? MALE : choice === 'female' ? FEMALE : known(choice) ? choice : '',
    /** Volba z nastavení → rychlá volba v okně rozšíření: auto / male / female / custom. */
    mode: choice => choice === 'male' || choice === 'female' ? choice : known(choice) ? 'custom' : 'auto',
    /** Popis jednoho hlasu, např. „Puck · muž — svižný“. */
    describe: id => { const row = LIST.find(([name]) => name === id); return row ? id + ' · ' + (female(id) ? 'žena' : 'muž') + ' — ' + row[1] : id; }
  };
})();
