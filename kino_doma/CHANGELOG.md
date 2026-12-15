## 1.8.4

- Původní kodiutils.py načítá nastavení z paměti a identifikátor instalace Kino doma.

## 1.8.3

- Výběr verze a získání streamu přes původní system.py a requests. Přesměrování jsou vypnutá.

## 1.8.2

- Python dědí omezená oprávnění aplikace.

## 1.8.1

- Stažení archivu při sestavení uvádí název a verzi Kino doma.

## 1.8.0

- Výpis verzí a získání streamu přes Python s ověřeným modulem sc.py a funkcí z gui/item.py. Účet a SC Helper obsluhuje Kino doma.

## 1.7.4

- Aktualizace registrace před načtením verzí filmu. Rozlišení chyb služby a čas odpovědi pro podporu.

## 1.7.3

- U filmu v Novinkách lze stáhnout soubor STRM pro Kodi se Stream Cinema. Kvalitu vybereš v Kodi. Přímé přehrávání na N100 může stále vrátit 503.

## 1.7.2

- Trvalé ID instalace, aktualizace registrace a filtry streamu.

## 1.7.1

- Upřesněná diagnostika nedostupnosti služby bez předání chybového obsahu prohlížeči.
- Test s vypnutou předvolbou Dolby Vision a anglickým jazykem katalogového požadavku. Aplikace dál vybírá české názvy a zobrazuje jazyk každé verze.

## 1.7.0

- Novinky a Novinky dabované v přihlášeném rozhraní, hledání podle názvů a roku, načítání dalších stran.
- Výběr dostupné verze KRA.sk a spuštění ve webovém přehrávači bez zadávání ID.
- Samostatné zprávy pro chyby seznamu, verzí, zdroje, Helperu a přehrávače.
- Delší místní přístup k přehrávání a oddělení od seznamu vlastních souborů.

## 1.6.1

- Test obnovení registrace ze sc.json bez zápisu do účtu. Opraven nadpis přihlášení.

## 1.6.0

- Volitelný test registrace Stream Cinema a výběru Facing El Chapo 4K CZ přes přihlášené rozhraní.

## 1.5.0

- Volitelné spuštění SC Helperu bez Kodi a kontrola jeho stavu na stránce přehrávače.

## 1.4.0

- Přihlášení ke KRA.sk přes zabezpečené webové rozhraní aplikace. Klient na N100 vyřizuje dotazy k účtu a souborům.
- Port 18746 zůstává pro katalog a Media Station X.

## 1.3.0

- Výpis složek a souborů přihlášeného účtu KRA.sk. Video lze vybrat přímo ze seznamu.
- Pro dostupný sdílený soubor lze vložit celý odkaz https://kra.sk/file/ID místo opisování ID.
- Vyhledávání filtruje aktuální složku. Výpis nezahrnuje katalog Stream Cinema.
## 1.2.0

- Oprava EACCES při čtení nastavení. Síťový server běží jako uživatel 1000.
- Přihlášení ke KRA.sk přímo ve webovém přehrávači, kontrola předplatného a přehrání dostupného souboru podle identifikátoru.
- Aplikace nepřijímá ani neukládá heslo v Home Assistantu. Relace se nesdílí s televizí.
## 1.1.0

- Media Station X nabízí kontrolní MP4 a HLS.
- Volitelně lze do domácí sítě nasdílet jeden přímý odkaz na video KRA.sk. Ve výchozím stavu je sdílení vypnuté.
- Web rozlišuje vypnuté sdílení, neplatný odkaz a nastavený odkaz. Dostupnost ověří až přehrání.
- Jde o test přenosu. Automatické získávání zdrojů ze Stream Cinema ani SC Helper nejsou součástí této verze.


